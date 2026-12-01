// The realtime room (WebSocket) client both page editors share: the socket's lifecycle, its keepalive, the
// reconnect backoff, the outbox and the sequence acks. Each editor's `lib/api/room.ts` stays the door: it binds
// its wire (close codes, the ping frames, its op filters, its presence split, its release notes, its timings, its
// socket URL) with `connectRoomClient` and keeps its own exports. Wire-format types live in each product's
// api-schema; the frame shapes below are only the ones this client reads and builds.
import type { AgentPresence } from '@liveworkspace/api-schema/agent-presence';
import { isCollabKey, type CollabKeyMessage } from '@liveworkspace/api-schema/collab-key';
import {
  ROOM_FULL_CLOSE,
  ROOM_FULL_MESSAGE,
  ROOM_FULL_RETRY_MS,
} from '@liveworkspace/api-schema/room-capacity';
import { ITEM_ARCHIVED_CLOSE, SNAPSHOT_REVERTED_CLOSE } from '@liveworkspace/api-schema/room-wire';
import type { OpRefusedMessage } from '@liveworkspace/api-schema/room-refusal';
import type { TimingHandle } from '@liveworkspace/telemetry-client';
import { debugLog } from './debug-log';
import { getOnline } from './online-status';

/** The shape every room op has: the client reads only its kind. */
export type RoomClientOp = { kind: string };

/** Who this client says it is to the room: the room overrides `id` (see connectRoomClient). `picture`: the
 *  published Google picture, which the room keeps only from an account. */
export type RoomClientSelf = {
  id: string;
  name: string;
  color: string;
  key?: string;
  picture?: string;
};

export type RoomClientHandlers<Op, Participant> = {
  // The room's agents arrive apart from the sessions (docs/specs/024-agents/agent-presence.md "In the editor").
  onPresence: (participants: Participant[], agents: AgentPresence[]) => void;
  onOp: (from: string, op: Op) => void;
  // Somebody has freed an element we were holding (the lock in docs/specs/007-editor/editor-app.md, live-app.md
  // in livedesign). Sent to this socket alone, so being called IS the addressing: there is no id to check against
  // our own, which we do not know (docs/specs/015-api/public-api-and-tokens.md §6).
  onSelectionReleased?: (msg: { elementId: string; by: string }) => void;
  // Who follows us (docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom"), by presence id. Sent to
  // this socket alone, on every change; emptied when a new socket opens, since nobody follows its new id yet.
  onFollowers?: (ids: string[]) => void;
  // A Sheet a linked chart in the item reads changed (liveworkspace/docs/specs/004-index/sheet-sources.md "Keeping
  // in step"): ids only; the editor reads the range again with this person's own access.
  // A plan's sent cards changed too (send-to-plan.md "The chip"): their ids in `cards`.
  onSourceChanged?: (msg: {
    app: string;
    itemId: string;
    sheetIds: string[];
    cards?: string[];
    calls?: true;
  }) => void;
  // The collab key the room pinned on this session (docs/specs/013-workspace/share-roles.md "The collab key"),
  // sent to this socket alone after each hello: our answers and reactions are recorded under it.
  onCollabKey?: (key: string) => void;
  onClose?: () => void;
  // An access change ended this session (docs/specs/015-api/api.md "Access changes end the sessions
  // they affect"): a share password was set, or the member left the team that owns it. The room
  // closed it with ACCESS_CHANGED_CLOSE; the connector stops, and the caller reloads into the
  // ordinary access path (a password prompt, a refusal page, or the editor again).
  onAccessChanged?: () => void;
  // A workbench session's pairing or token ended (docs/specs/013-workspace/workbench-embeds.md): the
  // room closed it with WORKBENCH_ENDED_CLOSE; the connector stops and the page turns read-only.
  onWorkbenchEnded?: () => void;
  // A snapshot's revert replaced the item in place (liveworkspace/docs/specs/014-snapshots/snapshots.md "Every open
  // client"): the room closed every session with SNAPSHOT_REVERTED_CLOSE. The connector stops; the page reloads onto
  // the reverted content unless the caller handles it.
  onSnapshotReverted?: () => void;
  // The item was archived from anywhere (liveworkspace/docs/specs/004-index/one-explorer.md "Archived from elsewhere
  // while open"): the room closed every session with ITEM_ARCHIVED_CLOSE. The connector stops for good, and the
  // caller leaves for the Explorer.
  onItemArchived?: () => void;
  // The room already holds ROOM_MAX_CONNECTIONS (docs/specs/015-api/api.md "Room size") and closed this
  // connection with ROOM_FULL_CLOSE. Called once per spell of being turned away (a join resets it); the
  // connector keeps trying every ROOM_FULL_RETRY_MS, and whenever the tab is shown again.
  onRoomFull?: () => void;
  // The room refused to open this connection (it closed before ever opening): the join was turned away
  // at the upgrade, which the browser reports only as an abnormal close. The caller finds out why over
  // REST, which names a trashed file (docs/specs/013-workspace/trash.md). Retrying carries on as usual.
  onRefused?: () => void;
  // The room could not bridge our reconnect gap from its op log (docs/specs/012-collaboration/realtime-conflict-resolution.md,
  // Level 1): we're too far behind, or it restarted. The caller re-hydrates
  // from D1 (the same recovery the error boundary uses: a full reload).
  onResync?: () => void;
};

// connectRoomClient's options: the ticket that admits the socket, and how to mint a fresh one for a reconnect.
export type RoomConnectOptions = {
  // One-time room ticket (docs/specs/015-api/api.md "Realtime model"), minted over authenticated REST via
  // apiCreateRoomTicket: the REST gates (the guest signature, the share code and its password, team
  // membership) all ran there, so the upgrade URL carries nothing but this. Null when the mint failed; the
  // upgrade is then refused and the reconnect mints again.
  ticket?: string | null;
  // A ticket is spent by the upgrade it admits (ws-tickets.ts deletes it), so a reconnect that sent the
  // first one again was refused, and the session lost the room for good. Called before every reconnect.
  // Null when the api refused the mint (that upgrade is then refused, and the refusal path runs); throws when the
  // mint never got an answer, which opens no socket and waits out the backoff.
  mintTicket?: () => Promise<string | null>;
  // Who we follow, read at every (re)connect: the room keeps a follow on the socket, so a new socket says it again.
  readFollowing?: () => string | null;
  // A fresh grant for the room when it asks (GrantRenewMessage, liveworkspace/docs/specs/004-index/one-explorer-contracts.md
  // "Carrying a grant to the app"): without one before the old lapses, the room drops the socket and the
  // reconnect mints anew.
  renewGrant?: () => Promise<string | null>;
};

/** What a product binds the client with: its wire's facts and the editor hooks the room's frames reach. */
export type RoomClientWire<
  Op extends RoomClientOp,
  Participant,
  Handlers extends RoomClientHandlers<Op, Participant>,
> = {
  // The close codes that end the session for good: trashed, an access change, a workbench pairing ended.
  trashedClose: number;
  accessChangedClose: number;
  workbenchEndedClose: number;
  // The keepalive's text frames.
  ping: string;
  pong: string;
  // Whether an op changes the file (so is held in the outbox while the socket is down).
  isMutationOpKind: (kind: unknown) => boolean;
  // Strips what must not leave this browser from an op (see send).
  opForTheWire: (op: Op) => Op;
  // A presence frame's sessions and its agents, apart.
  splitPresenceFrame: (frame: { participants: Participant[]; agents?: unknown }) => {
    participants: Participant[];
    agents: AgentPresence[];
  };
  // The server release signal (docs/specs/016-platform/new-version-prompt.md, stale-builds.md).
  noteServerFormat: (format: unknown) => void;
  noteServerBuild: (build: unknown) => void;
  startTiming: (metric: 'RoomConnect' | 'RoomReconnect') => TimingHandle;
  // The room socket's URL for this file, with the query string (empty when there is none).
  socketUrl: (roomId: string, query: string) => string;
  // The product's trashed handler (each names it after its own noun).
  onTrashed: (handlers: Handlers) => void;
};

// The frames this client reads.
type RoomClientIncoming<Op, Participant> =
  | { kind: 'presence'; participants: Participant[]; agents?: unknown }
  | { kind: 'op'; from: string; op: Op; seq?: number; epoch?: string }
  | {
      kind: 'catchup';
      epoch: string;
      seq: number;
      ops: { from: string; op: Op; seq: number }[];
      resync: boolean;
    }
  | { kind: 'selection-released'; elementId: string; by: string }
  | { kind: 'followers'; ids: string[] }
  | {
      kind: 'source-changed';
      app: string;
      itemId: string;
      sheetIds: string[];
      cards?: string[];
      calls?: true;
    }
  | { kind: 'cursor'; epoch: string; seq: number; ref?: number }
  | { kind: 'format'; format: number; build?: string }
  | { kind: 'grant-renew'; expiresAt: number }
  | CollabKeyMessage
  | OpRefusedMessage;

// The frames this client builds itself.
type OpFrame<Op> = { kind: 'op'; op: Op; ref?: number };
type RoomClientOutgoing<Op, Self> =
  | { kind: 'hello'; participant: Self }
  | { kind: 'identity'; participant: Self }
  | OpFrame<Op>
  | { kind: 'sync'; epoch: string | null; lastSeq: number }
  | { kind: 'grant'; grant: string };

// The room WebSocket's query string. Browsers can't set headers on a WebSocket upgrade, so whatever
// admits the socket rides the URL, and a URL is logged (edge logs, Logpush, tail). Only the ticket rides
// it: single-use, scoped to one file and a minute long, so a logged one is already spent. The share code,
// the owner id, its signature and the share password used to ride here as `s`, `o`, `os` and `p`; they
// now go to the ticket mint as headers (docs/specs/015-api/api.md "Realtime model").
export function roomQueryString(ticket: string | null): string {
  return ticket ? new URLSearchParams({ t: ticket }).toString() : '';
}

// Reconnect backoff: a dropped socket auto-reopens so a brief network blip
// doesn't silently end a collaborative session. Capped attempts + capped
// delay so a hard-rejected upgrade (revoked share, lost membership) stops
// retrying rather than hammering the worker forever. Out of attempts, the
// connector waits for a sign the cause may have passed (the browser back
// online, the tab shown again: a laptop waking, wifi returning after the
// ~30 s the attempts span) and starts a fresh round then, so a longer outage
// no longer ends live collaboration for the rest of the session.
const MAX_RECONNECT_ATTEMPTS = 6;

// Ops held while the socket is down (docs/specs/012-collaboration/collab-race-hardening.md). A change made in that window
// used to be dropped on the floor: the save still carried it to D1, but no
// peer saw it until they reloaded, and a dot or an answer never reached the
// room's ledger at all. Only what changes the file is held: a
// cursor or a selection from a minute ago means nothing. Bounded, so a long
// outage can't grow it without end; past the bound, newer ops are dropped
// and the next save still carries the state to D1.
const OUTBOX_MAX = 500;
// How long a save waits for the room to say it sequenced a delta (docs/specs/012-collaboration/collab-race-hardening.md
// phase 6). A healthy room answers in one socket round trip, tens of milliseconds; past this the save
// goes ahead unconfirmed rather than hold the person's work back. Safe range: 500 ms to 10 s.
export const ROOM_SEQUENCE_ACK_TIMEOUT_MS = 2_000;
const RECONNECT_BASE_MS = 500;
// The keepalive (docs/specs/012-collaboration/realtime-conflict-resolution.md "Keepalive"). A socket can die
// without a close event (a laptop asleep, a NAT or proxy that dropped an idle connection): it reads OPEN while
// nothing arrives, so collaborators' changes silently stop until a reload. After ROOM_KEEPALIVE_IDLE_MS with
// nothing heard the client sends ROOM_PING, which the room's runtime answers without waking; a ping with no
// answer at all within ROOM_KEEPALIVE_TIMEOUT_MS ends the socket as a drop, and the reconnect takes over. Only an
// unanswered ping counts, never silence alone, so a background tab whose timers the browser slows to once a minute
// is never dropped for being quiet. Safe ranges: idle 10 s to 60 s, timeout 5 s to 30 s.
export const ROOM_KEEPALIVE_IDLE_MS = 20_000;
export const ROOM_KEEPALIVE_TIMEOUT_MS = 10_000;
const ROOM_KEEPALIVE_TICK_MS = 5_000;
const RECONNECT_MAX_MS = 15_000;
// What the editor says when the room turns it away as full: the page still works, without the live room. A
// connection turned away waits ROOM_FULL_RETRY_MS (@liveworkspace/api-schema/room-capacity) before trying again:
// slow on purpose, so a crowd outside a full room costs one ticket and one upgrade a minute each.
export const ROOM_FULL_NOTICE = `${ROOM_FULL_MESSAGE}, so you can't join it live right now. We'll keep trying.`;

export function connectRoomClient<
  Op extends RoomClientOp,
  Out extends { kind: string },
  Participant,
  Self extends RoomClientSelf,
  Handlers extends RoomClientHandlers<Op, Participant>,
>(
  wire: RoomClientWire<Op, Participant, Handlers>,
  roomId: string,
  // The room OVERRIDES `id` with its own per-socket presence id (docs/specs/015-api/public-api-and-tokens.md §6).
  initialParticipant: Self,
  handlers: Handlers,
  options: RoomConnectOptions = {},
): {
  send: (msg: Out) => void;
  close: () => void;
  cursor: () => { epoch: string; seq: number } | null;
  sequence: (op: Op) => Promise<boolean>;
  updateSelf: (participant: Self) => void;
} {
  type Outgoing = RoomClientOutgoing<Op, Self>;
  const isOpFrame = (msg: { kind: string }): msg is OpFrame<Op> => msg.kind === 'op';
  const isOutboxOp = (msg: { kind: string }): boolean => {
    if (!isOpFrame(msg)) return false;
    const kind = (msg.op as { kind?: unknown }).kind;
    return wire.isMutationOpKind(kind);
  };

  // Read at every (re)connect, and replaced by updateSelf, so a reconnect says hello as we are now.
  let participant = initialParticipant;
  // The ticket rides the query string (see roomQueryString); every reconnect mints a fresh one,
  // even after a mint that failed.
  let ticket = options.ticket ?? null;
  const urlNow = () => wire.socketUrl(roomId, roomQueryString(ticket));

  // Null until the first ticket is minted and the first socket made.
  let ws: WebSocket | null = null;
  const isOpen = () => ws?.readyState === WebSocket.OPEN;
  // The latest selection and tab focus we told the room, said again on every new socket (see send).
  const lastSaid = new Map<string, { kind: string }>();
  let closed = false; // the caller called close(): never reconnect after that
  let opened = false; // we've had at least one successful session (so reconnects sync)
  let attempts = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  // Out of attempts and waiting for the network or the tab to come back (see MAX_RECONNECT_ATTEMPTS).
  let parked = false;
  // Turned away from a full room since we last joined: onRoomFull is said once per spell.
  let roomFull = false;

  // Ordering cursor for reconnect catch-up (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1): the last
  // epoch + seq we applied off an ordered op. On reopen we hand these to the
  // room, which replays what we missed or tells us to re-hydrate.
  let lastEpoch: string | null = null;
  let lastSeq = 0;
  // See OUTBOX_MAX. Flushed, in order, once a (re)opened socket has said
  // hello and asked for what it missed.
  let outbox: { kind: string }[] = [];
  // Ops waiting for the room to say it sequenced them, by the `ref` each was sent with. A socket that
  // drops answers them all false: the room may never have read them.
  let lastRef = 0;
  const awaitingRef = new Map<number, (sequenced: boolean) => void>();
  const settleAll = (sequenced: boolean) => {
    const waiting = [...awaitingRef.values()];
    awaitingRef.clear();
    for (const settle of waiting) settle(sequenced);
  };

  // How long the room takes to come alive, and to come back after a drop
  // (docs/specs/017-telemetry/timing-telemetry.md): to the first roster frame, retries and back-off
  // included. A connection that is closed or never lands records nothing.
  let connectTiming: TimingHandle | null = wire.startTiming('RoomConnect');
  let reconnectTiming: TimingHandle | null = null;
  const settleTimings = (live: boolean) => {
    for (const timing of [connectTiming, reconnectTiming]) {
      if (live) timing?.end();
      else timing?.cancel();
    }
    connectTiming = null;
    reconnectTiming = null;
  };

  const applyOp = (from: string, op: Op, seq?: number, epoch?: string) => {
    if (typeof seq === 'number') lastSeq = seq;
    if (typeof epoch === 'string') lastEpoch = epoch;
    handlers.onOp(from, op);
  };

  // The current socket's keepalive, stopped when the caller closes the connector (a dead socket may never fire close).
  let stopSocketKeepalive = () => {};
  // Ends the current socket as a drop now, when something other than its close event knows it is dead.
  let dropSocket = () => {};
  const open = () => {
    const socket = new WebSocket(urlNow());
    ws = socket;
    // This socket, as opposed to `opened` (any session so far).
    let socketOpened = false;
    // The close of this socket is handled once: by its close event, or first by the keepalive finding it dead.
    let closeHandled = false;
    // The keepalive's view of this socket: when anything last arrived, and the ping awaiting an answer.
    let lastHeard = Date.now();
    let pingSentAt: number | null = null;
    let keepalive: ReturnType<typeof setInterval> | null = null;
    const stopKeepalive = () => {
      if (keepalive !== null) clearInterval(keepalive);
      keepalive = null;
    };
    stopSocketKeepalive = stopKeepalive;
    // A dead socket can read as open: closed here, and handled as the drop it is (its close event may come late).
    const drop = () => {
      stopKeepalive();
      try {
        socket.close();
      } catch {
        // Already closing.
      }
      onClose({ code: 1006 } as CloseEvent);
    };
    dropSocket = () => {
      if (socket.readyState === WebSocket.OPEN) drop();
    };
    const checkAlive = () => {
      if (socket.readyState !== WebSocket.OPEN) return;
      const now = Date.now();
      if (pingSentAt !== null) {
        if (lastHeard >= pingSentAt) pingSentAt = null;
        else if (now - pingSentAt >= ROOM_KEEPALIVE_TIMEOUT_MS) {
          debugLog('[room] keepalive unanswered; treating the socket as dropped');
          drop();
          return;
        }
      }
      if (pingSentAt === null && now - lastHeard >= ROOM_KEEPALIVE_IDLE_MS) {
        pingSentAt = now;
        socket.send(wire.ping);
      }
    };
    socket.addEventListener('open', () => {
      socketOpened = true;
      lastHeard = Date.now();
      keepalive = setInterval(checkAlive, ROOM_KEEPALIVE_TICK_MS);
      attempts = 0;
      socket.send(JSON.stringify({ kind: 'hello', participant } satisfies Outgoing));
      // A reconnect (not the first open): ask the room for the ops we missed
      // while we were gone before resuming live traffic.
      if (opened) {
        socket.send(JSON.stringify({ kind: 'sync', epoch: lastEpoch, lastSeq } satisfies Outgoing));
      }
      opened = true;
      // A new socket is a new presence id: nobody follows it yet, and our own follow is said again.
      handlers.onFollowers?.([]);
      const following = options.readFollowing?.();
      if (following) {
        socket.send(
          JSON.stringify({
            kind: 'op',
            op: { kind: 'follow', target: following } as unknown as Op,
          } satisfies Outgoing),
        );
      }
      // A new socket is a session the room knows nothing about: our selection (which holds elements
      // from an agent, docs/specs/024-agents/agent-changesets.md "Held elements") and our tab are
      // said again, including when they were set before this socket first opened.
      for (const msg of lastSaid.values()) socket.send(JSON.stringify(msg));
      const held = outbox;
      outbox = [];
      for (const msg of held) socket.send(JSON.stringify(msg));
    });
    socket.addEventListener('message', (e) => {
      lastHeard = Date.now();
      // The keepalive's answer: proof of life, nothing to apply.
      if (e.data === wire.pong) return;
      // The room speaks JSON text frames; anything else is no message of ours.
      const data: unknown = e.data;
      if (typeof data !== 'string') {
        debugLog('[room] non-text frame ignored');
        return;
      }
      try {
        const msg = JSON.parse(data) as RoomClientIncoming<Op, Participant>;
        if (msg.kind === 'presence') {
          roomFull = false;
          settleTimings(true);
          const frame = wire.splitPresenceFrame(msg);
          handlers.onPresence(frame.participants, frame.agents);
        } else if (msg.kind === 'selection-released') handlers.onSelectionReleased?.(msg);
        else if (msg.kind === 'followers') handlers.onFollowers?.(msg.ids);
        else if (msg.kind === 'source-changed') {
          handlers.onSourceChanged?.({
            app: msg.app,
            itemId: msg.itemId,
            sheetIds: msg.sheetIds,
            ...(Array.isArray(msg.cards) ? { cards: msg.cards } : {}),
            ...(msg.calls === true ? { calls: true as const } : {}),
          });
        }
        // The server release signal (docs/specs/016-platform/new-version-prompt.md, stale-builds.md).
        else if (msg.kind === 'format') {
          wire.noteServerFormat(msg.format);
          wire.noteServerBuild(msg.build);
        } else if (msg.kind === 'op') applyOp(msg.from, msg.op, msg.seq, msg.epoch);
        else if (msg.kind === 'grant-renew') {
          const asking = socket;
          void options.renewGrant?.().then((grant) => {
            if (grant && asking.readyState === WebSocket.OPEN) {
              asking.send(JSON.stringify({ kind: 'grant', grant } satisfies Outgoing));
            }
          });
        } else if (msg.kind === 'cursor') {
          // Our own op's seq, or where the stream stood when we joined. A
          // different epoch is a restarted room: leave the cursor for the
          // sync / catchup exchange to reconcile.
          if (lastEpoch === null || lastEpoch === msg.epoch) {
            lastEpoch = msg.epoch;
            if (msg.seq > lastSeq) lastSeq = msg.seq;
          }
          if (msg.ref !== undefined) awaitingRef.get(msg.ref)?.(true);
        } else if (msg.kind === 'collab-key') {
          // A key of the wrong shape is no key of ours: the one we hold stays.
          if (isCollabKey(msg.key)) handlers.onCollabKey?.(msg.key);
        } else if (msg.kind === 'op-refused') {
          // An element op the room refused (docs/specs/012-collaboration/realtime-conflict-resolution.md "An
          // invalid element"): it reached nobody, so a save waiting on it stops waiting.
          console.warn('[room] op refused', { op: msg.op, reason: msg.reason, field: msg.field });
          if (msg.ref !== undefined) awaitingRef.get(msg.ref)?.(false);
        } else if (msg.kind === 'catchup') {
          if (msg.resync) {
            // Adopt the room's cursor first so we don't loop on the same
            // gap, then hand off to the caller's full re-hydrate.
            lastEpoch = msg.epoch;
            lastSeq = msg.seq;
            handlers.onResync?.();
          } else {
            for (const o of msg.ops) applyOp(o.from, o.op, o.seq, msg.epoch);
            lastEpoch = msg.epoch;
            if (msg.seq > lastSeq) lastSeq = msg.seq;
          }
        }
      } catch {
        debugLog('[room] malformed frame ignored');
      }
    });
    const onClose = (event: CloseEvent) => {
      if (closeHandled) return;
      closeHandled = true;
      stopKeepalive();
      settleAll(false);
      handlers.onClose?.();
      if (closed) {
        settleTimings(false);
        return;
      }
      if (event?.code === wire.trashedClose) {
        closed = true;
        settleTimings(false);
        wire.onTrashed(handlers);
        return;
      }
      if (event?.code === wire.accessChangedClose) {
        closed = true;
        settleTimings(false);
        handlers.onAccessChanged?.();
        return;
      }
      if (event?.code === wire.workbenchEndedClose) {
        closed = true;
        settleTimings(false);
        handlers.onWorkbenchEnded?.();
        return;
      }
      if (event?.code === ITEM_ARCHIVED_CLOSE) {
        closed = true;
        settleTimings(false);
        handlers.onItemArchived?.();
        return;
      }
      if (event?.code === SNAPSHOT_REVERTED_CLOSE) {
        closed = true;
        settleTimings(false);
        if (handlers.onSnapshotReverted) handlers.onSnapshotReverted();
        else globalThis.location?.reload();
        return;
      }
      // A full room: say so once, then wait parked for the tab to be shown again or the minute's retry, whichever
      // comes first; a fast backoff would only hammer a room that is still full.
      if (event?.code === ROOM_FULL_CLOSE) {
        settleTimings(false);
        if (!roomFull) handlers.onRoomFull?.();
        roomFull = true;
        parked = true;
        if (reconnectTimer !== null) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(resume, ROOM_FULL_RETRY_MS, true);
        return;
      }
      if (!socketOpened) handlers.onRefused?.();
      // A live session dropped by itself: time the outage until the roster is back.
      if (socketOpened && connectTiming === null)
        reconnectTiming ??= wire.startTiming('RoomReconnect');
      backOff();
    };
    socket.addEventListener('close', onClose);
  };
  // The next attempt after the backoff's wait, or, out of attempts, parked until the network or the tab is back.
  // Offline, an attempt can only fail: none is spent until the browser is back online.
  const backOff = () => {
    if (attempts >= MAX_RECONNECT_ATTEMPTS || !getOnline()) {
      settleTimings(false);
      parked = true;
      debugLog('[room] waiting for the network or the tab to reconnect');
      return;
    }
    const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** attempts);
    attempts++;
    reconnectTimer = setTimeout(() => void reopen(), delay);
  };
  // A reconnect, with a fresh ticket: the room spends each one it admits. A mint that throws never reached the api
  // (see mintTicket), so no socket opens: one without a ticket is always refused, and a refusal sends the editor
  // off to ask whether the file was trashed. The attempt waits out the backoff instead.
  const reopen = async () => {
    reconnectTimer = null;
    if (options.mintTicket) {
      try {
        ticket = await options.mintTicket();
      } catch {
        if (closed) return;
        debugLog('[room] ticket mint unreachable; backing off');
        backOff();
        return;
      }
      if (closed) return;
    }
    open();
  };
  // Without a ticket in hand, the first socket waits for one; the connector exists meanwhile, so what
  // the editor says before the room opens (its selection, its tab) is kept and said on open.
  if (ticket === null && options.mintTicket) void reopen();
  else open();

  // A fresh round of attempts once the browser is back online or the tab is shown again, only while parked.
  // `timed`: the full room's retry, which runs whether or not the tab is in view.
  const resume = (timed = false) => {
    if (closed || !parked) return;
    if (!timed && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (reconnectTimer !== null) clearTimeout(reconnectTimer);
    reconnectTimer = null;
    parked = false;
    attempts = 0;
    debugLog('[room] reconnecting after a wait');
    void reopen();
  };
  // A wake is never the timed retry (the listeners would otherwise hand `resume` their event).
  const onWake = () => resume();
  // The browser offline: an open socket's network is gone, though it may read as open until the keepalive finds it
  // dead. Ended now, what the editor sends meanwhile waits in the outbox instead of going nowhere.
  const onOffline = () => {
    if (!closed) dropSocket();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onWake);
    window.addEventListener('offline', onOffline);
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onWake);
  const stopResuming = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onWake);
      window.removeEventListener('offline', onOffline);
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onWake);
  };

  const send = (raw: { kind: string } | Outgoing) => {
    // No comment author id leaves this browser: it is its author's owner
    // id, a guest's credential, and the room hands every op to every socket
    // (docs/specs/012-collaboration/collab-race-hardening.md). One choke point for every send path.
    const msg = isOpFrame(raw) ? { ...raw, op: wire.opForTheWire(raw.op) } : raw;
    // State, not events: only the latest of each counts, so it is kept to say again on the next socket.
    if (isOpFrame(msg) && (msg.op.kind === 'select' || msg.op.kind === 'tab-focus')) {
      lastSaid.set(msg.op.kind, msg);
    }
    if (ws && isOpen()) ws.send(JSON.stringify(msg));
    else if (!closed && isOutboxOp(msg) && outbox.length < OUTBOX_MAX) outbox.push(msg);
  };

  return {
    send,
    // Send one op and learn whether the room sequenced it (docs/specs/012-collaboration/collab-race-hardening.md
    // phase 6): true once the room's `cursor` frame echoes the op's `ref`; false when the socket is down
    // (the op waits in the outbox, unconfirmed), drops, or the room stays silent past the timeout.
    sequence: (op) => {
      if (closed) return Promise.resolve(false);
      if (!isOpen()) {
        send({ kind: 'op', op } satisfies Outgoing);
        return Promise.resolve(false);
      }
      const ref = ++lastRef;
      return new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => {
          awaitingRef.delete(ref);
          console.warn('[room] op not confirmed in time', {
            kind: op.kind,
            timeoutMs: ROOM_SEQUENCE_ACK_TIMEOUT_MS,
          });
          resolve(false);
        }, ROOM_SEQUENCE_ACK_TIMEOUT_MS);
        awaitingRef.set(ref, (sequenced) => {
          clearTimeout(timer);
          awaitingRef.delete(ref);
          resolve(sequenced);
        });
        send({ kind: 'op', op, ref } satisfies Outgoing);
      });
    },
    // Where this client stands in the room's ordered stream, for a save to
    // tell the api what it has seen (docs/specs/012-collaboration/collab-race-hardening.md phase 3). Null while the socket
    // is down: a save made then is not merged with the room's ledger, because
    // what the client changed offline must not be overruled by the room.
    cursor: (): { epoch: string; seq: number } | null =>
      isOpen() && lastEpoch !== null ? { epoch: lastEpoch, seq: lastSeq } : null,
    // An identity change over the open socket (Show My Google Picture flipped): the room updates the roster in
    // place. A closed socket just remembers it for the next hello.
    updateSelf: (next) => {
      participant = next;
      if (ws && isOpen()) {
        ws.send(JSON.stringify({ kind: 'identity', participant } satisfies Outgoing));
      }
    },
    close: () => {
      closed = true;
      stopResuming();
      settleTimings(false);
      outbox = [];
      settleAll(false);
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      stopSocketKeepalive();
      ws?.close();
    },
  };
}
