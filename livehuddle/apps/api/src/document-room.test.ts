import { MAX_TAB_ID_LEN } from './document-room-rules';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DOCUMENT_FORMAT,
  GAME_EVENT_CAP,
  GAME_EVENT_WINDOW_MS,
  ROOM_FULL_CLOSE,
  ROOM_MAX_CONNECTIONS,
} from '@livehuddle/api-schema';
import type { ParticipantPresence, RoomIncoming } from '@livehuddle/api-schema';
import {
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@livehuddle/api-schema';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import { DocumentRoom } from './document-room/document-room';
import type { Env } from './types';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// PRESENCE_OP_KINDS is a readonly array (it has to be, to derive the type), so
// membership reads through this rather than `.has`.
const isPresenceKind = (kind: string): boolean =>
  (PRESENCE_OP_KINDS as readonly string[]).includes(kind);

// The DocumentRoom Durable Object is the realtime hub for one document.
// Most of its surface is straightforward fan-out, but two pieces carry
// real security weight:
//
//   1. The hello frame: the server-resolved role (set by the api worker
//      at the upgrade, pinned in the socket attachment) MUST overwrite
//      whatever role the client typed into its own hello payload. A
//      regression here lets a view-role visitor display itself as
//      Editor in peer presence, and the live-app Viewer / Editor badges
//      become spoofable.
//
//   2. `/broadcast` POST endpoint: the api worker calls this from the
//      share-revoke handler to push a `share-revoked` op into the
//      room so visitors with the revoked code disconnect. A regression
//      that silently drops the broadcast leaves revoked viewers
//      reading the document until their next refresh.
//
// Both go without alternative coverage today (no integration test
// exercises the DO and the route-level tests stub the room entirely).
// Pinned here with fake WebSocket + DurableObjectState shims because
// constructing real WebSocketPair / hibernatable sockets in node-vitest
// isn't worth the setup. The room uses the HIBERNATION API, so the shims
// cover exactly what it touches: `send` / `serializeAttachment` /
// `deserializeAttachment` on sockets, `acceptWebSocket` / `getWebSockets`
// on the state, and events are driven by calling the class-level
// `webSocketMessage` handler directly (which is precisely what the
// runtime does after a hibernation wake).

// Minimal socket stub. Captures sent payloads plus the serialized
// attachment (the hibernation-proof per-session store) so tests can
// simulate inbound frames and inspect both outbound traffic and what
// the room decided to persist.
type FakeSocket = {
  send: (data: string) => void;
  serializeAttachment: (value: unknown) => void;
  deserializeAttachment: () => unknown;
  sent: string[];
  attachment: unknown;
  // Toggle to make the next `send()` throw, mimicking a closed WS so
  // the DO's dead-socket cleanup branch can be exercised.
  failSend?: boolean;
};

// What the room sent a socket, read as the messages the room speaks.
const received = (ws: FakeSocket): RoomIncoming[] =>
  ws.sent.map((raw) => JSON.parse(raw) as RoomIncoming);
const receivedOf = <K extends RoomIncoming['kind']>(ws: FakeSocket, kind: K) =>
  received(ws).filter((m): m is Extract<RoomIncoming, { kind: K }> => m.kind === kind);

// Fake DurableObjectState covering the two hibernation members the room
// uses. `getWebSockets()` is the runtime-managed connected set; the fake
// simply returns everything accepted (the real runtime also prunes
// closed sockets — that pruning is the runtime's job, not the room's).
type FakeState = {
  sockets: WebSocket[];
  acceptWebSocket: (ws: WebSocket) => void;
  getWebSockets: () => WebSocket[];
  // Backs the persisted epoch/seq (docs/specs/012-collaboration/resync-without-reload.md). Shared across DocumentRoom
  // instances built from the same FakeState, which is exactly what a
  // hibernation wake looks like: same storage, fresh instance.
  store: Map<string, unknown>;
  // The room's one alarm: the facilitator grace period (docs/specs/012-collaboration/facilitator.md) and agent
  // presence expiries; a cleared alarm records null.
  alarms: (number | null)[];
  storage: {
    get: (key: string) => Promise<unknown>;
    put: (key: string, value: unknown) => Promise<void>;
    delete: (key: string) => Promise<boolean>;
    list: (opts: { prefix: string }) => Promise<Map<string, unknown>>;
    setAlarm: (when: number) => Promise<void>;
    deleteAlarm: () => Promise<void>;
    deleteAll: () => Promise<void>;
  };
  blockConcurrencyWhile: (fn: () => Promise<void>) => Promise<void>;
  // The last blockConcurrencyWhile's work: the runtime delivers no request until it settles.
  gate: Promise<void>;
  waitUntil: (promise: Promise<unknown>) => void;
};

const asWs = (s: FakeSocket) => s as unknown as WebSocket;

function makeSocket(): FakeSocket {
  const sent: string[] = [];
  const socket: FakeSocket = {
    sent,
    attachment: null,
    send: (data) => {
      if (socket.failSend) throw new Error('socket closed');
      sent.push(data);
    },
    serializeAttachment: (value) => {
      socket.attachment = value;
    },
    deserializeAttachment: () => socket.attachment,
  };
  return socket;
}

function makeState(store: Map<string, unknown> = new Map()): FakeState {
  const state: FakeState = {
    sockets: [],
    acceptWebSocket: (ws) => {
      state.sockets.push(ws);
    },
    getWebSockets: () => [...state.sockets],
    store,
    alarms: [],
    storage: {
      get: (key) => Promise.resolve(store.get(key)),
      put: (key, value) => {
        store.set(key, value);
        return Promise.resolve();
      },
      delete: (key) => Promise.resolve(store.delete(key)),
      list: ({ prefix }) =>
        Promise.resolve(new Map([...store].filter(([key]) => key.startsWith(prefix)))),
      setAlarm: (when) => {
        state.alarms.push(when);
        return Promise.resolve();
      },
      deleteAlarm: () => {
        state.alarms.push(null);
        return Promise.resolve();
      },
      deleteAll: () => {
        store.clear();
        return Promise.resolve();
      },
    },
    blockConcurrencyWhile: (fn) => {
      state.gate = fn();
      return state.gate;
    },
    gate: Promise.resolve(),
    waitUntil: () => {},
  };
  return state;
}

function newRoom(): { room: DocumentRoom; state: FakeState } {
  const state = makeState();
  // Only acceptWebSocket / getWebSockets are read off the state, so the
  // fake above suffices for unit coverage.
  const room = new DocumentRoom(state as unknown as DurableObjectState);
  // The input gate: as the runtime does, a request waits for the constructor's restore, which would
  // otherwise race it (an agent's presence written, then cleared by the restore's reload).
  const fetch = room.fetch.bind(room);
  room.fetch = async (request) => {
    await state.gate;
    return fetch(request);
  };
  return { room, state };
}

function presence(id: string, role?: 'edit' | 'view'): ParticipantPresence {
  return { id, name: `Name ${id}`, color: '#abc', role };
}

// Seed a fully-established session directly (attachment + connected set),
// the hibernation-API equivalent of the old `sessions.set(ws, presence)`.
function seedSession(
  state: FakeState,
  ws: FakeSocket,
  p: ParticipantPresence | null,
  isOwner = false,
): void {
  ws.attachment = { presenceId: p?.id ?? 'pre-hello', verifiedRole: p?.role, presence: p, isOwner };
  state.sockets.push(asWs(ws));
}

// What the room persisted for this socket (the attachment's presence).
function storedPresence(ws: FakeSocket): ParticipantPresence | null {
  return (ws.attachment as { presence: ParticipantPresence | null }).presence;
}

function sendFrame(room: DocumentRoom, ws: FakeSocket, frame: unknown): void {
  room.webSocketMessage(asWs(ws), JSON.stringify(frame));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DocumentRoom /broadcast endpoint', () => {
  it('fans the op out to every connected session with from: "system"', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'view'));

    const res = await room.fetch(
      new Request('https://room/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: { kind: 'share-revoked', code: 'CODE-123' } }),
      }),
    );

    expect(res.status).toBe(204);
    expect(a.sent).toHaveLength(1);
    expect(b.sent).toHaveLength(1);
    // The `from: 'system'` stamp is what lets the live editor
    // distinguish a server-originated op from a peer's op; pinning it
    // here means a future refactor can't silently drop it.
    expect(received(a)[0]).toMatchObject({
      kind: 'op',
      from: 'system',
      op: { kind: 'share-revoked', code: 'CODE-123' },
    });
  });

  it('returns 400 when the body is not valid JSON', async () => {
    const { room } = newRoom();
    const res = await room.fetch(
      new Request('https://room/broadcast', { method: 'POST', body: 'not json at all' }),
    );
    expect(res.status).toBe(400);
  });

  it('returns 400 when the body parses but is missing the op field', async () => {
    const { room } = newRoom();
    const res = await room.fetch(
      new Request('https://room/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ somethingElse: true }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it('sheds a dead socket rate entry when its send throws', () => {
    const { room, state } = newRoom();
    const live = makeSocket();
    const dead = makeSocket();
    dead.failSend = true;
    seedSession(state, live, presence('p-live'));
    seedSession(state, dead, presence('p-dead'));
    // Simulate an in-flight rate window for the dead peer: the entry must
    // not leak once its socket dies. (Under hibernation the connected set
    // itself is runtime-managed — getWebSockets() prunes closed sockets —
    // so the rate map is the only room-owned state left to reap.)
    room.opRates.set(asWs(dead), { count: 3, windowStart: Date.now() });

    room.broadcastSystemOp({ kind: 'share-revoked', code: 'X' });

    expect(live.sent).toHaveLength(1);
    expect(room.opRates.has(asWs(dead))).toBe(false);
  });
});

describe('DocumentRoom presence broadcast', () => {
  // Each client must NOT receive its own entry: the broadcast presence id is a
  // fresh server-random (docs/specs/015-api/public-api-and-tokens.md §6), so a client can't recognise its own entry
  // by id to filter it — including it makes the user show up as a participant
  // twice (once here, once from the local self entry the editor always renders).
  it('sends each client the roster minus its own entry', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'view'));

    room.broadcastPresence();

    const ids = (s: FakeSocket) =>
      (
        JSON.parse(s.sent.at(-1)!) as { kind: string; participants: ParticipantPresence[] }
      ).participants.map((p) => p.id);
    expect(ids(a)).toEqual(['p-b']);
    expect(ids(b)).toEqual(['p-a']);
  });

  it('omits sessions that have not said hello yet (null presence)', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a'));
    // Connected but no hello yet: invisible to peers and shows no one itself.
    seedSession(state, b, null);

    room.broadcastPresence();

    const aFrame = JSON.parse(a.sent.at(-1)!) as { participants: ParticipantPresence[] };
    const bFrame = JSON.parse(b.sent.at(-1)!) as { participants: ParticipantPresence[] };
    expect(aFrame.participants).toEqual([]);
    expect(bFrame.participants.map((p) => p.id)).toEqual(['p-a']);
  });

  it('excludes a departing socket from the roster it announces on close', () => {
    const { room, state } = newRoom();
    const leaver = makeSocket();
    const stayer = makeSocket();
    seedSession(state, leaver, presence('p-leaver', 'edit'));
    seedSession(state, stayer, presence('p-stayer', 'edit'));
    room.opRates.set(asWs(leaver), { count: 1, windowStart: Date.now() });

    // The runtime may not have pruned the closing socket from
    // getWebSockets() yet when webSocketClose fires (the fake never
    // prunes), so the room must exclude it explicitly.
    room.webSocketClose(asWs(leaver));

    const frame = JSON.parse(stayer.sent.at(-1)!) as { participants: ParticipantPresence[] };
    expect(frame.participants).toEqual([]);
    // The close handler is also the rate-map cleanup point.
    expect(room.opRates.has(asWs(leaver))).toBe(false);
  });
});

describe('DocumentRoom non-WebSocket upgrades', () => {
  it('rejects plain HTTP requests on the WS path with 426', async () => {
    const { room } = newRoom();
    const res = await room.fetch(new Request('https://room/ws'));
    expect(res.status).toBe(426);
  });
});

describe('DocumentRoom repeat hello', () => {
  // docs/specs/015-api/api.md "Realtime model": a hello that changes nothing on the roster sends nobody a new one,
  // so one socket at the frame-rate cap cannot make the room rebuild every roster; a real change still does.
  it('sends nobody a new roster for a repeat hello that changes nothing, and everyone one for a change', () => {
    const { room } = newRoom();
    const viewer = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(viewer), 'view');
    room.acceptSession(asWs(peer), 'edit');
    const hello = (ws: FakeSocket, name: string, color = '#000') =>
      sendFrame(room, ws, { kind: 'hello', participant: { id: 'x', name, color } });
    hello(viewer, 'Vic');
    hello(peer, 'Pat');
    const rosters = () => [
      receivedOf(viewer, 'presence').length,
      receivedOf(peer, 'presence').length,
    ];
    const before = rosters();
    // A hello's name is never read (docs/specs/014-identity/auth-and-guest-access.md "Presence names"), so a new
    // one changes nothing on the roster either.
    for (let i = 0; i < 20; i++) hello(viewer, i % 2 ? 'Vic' : 'Victor');
    expect(rosters()).toEqual(before);
    hello(viewer, 'Vic', '#111');
    expect(rosters()).toEqual([before[0]! + 1, before[1]! + 1]);
    expect(
      receivedOf(peer, 'presence')
        .at(-1)!
        .participants.map((p) => p.color),
    ).toEqual(['#111']);
  });
});

describe('DocumentRoom hello frame role forcing', () => {
  it('overrides whatever role the client claims with the server-resolved role', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    // The api worker forwards X-Verified-Role='view' when the visitor
    // joined with a view-only share code; the DO reads it at the upgrade,
    // pins it in the socket attachment, and stamps it onto presence
    // regardless of what the client claims below.
    room.acceptSession(asWs(ws), 'view');

    // Client tries to claim 'edit' (the spoof attempt that justified
    // the role-forcing in the first place).
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'lying-peer', name: 'L', color: '#000', role: 'edit' },
    });

    const stored = storedPresence(ws);
    expect(stored?.role).toBe('view');
    // The client-claimed id is replaced by a server-assigned ephemeral id
    // (docs/specs/015-api/public-api-and-tokens.md §6), so the spoofed value never reaches presence.
    expect(stored?.id).not.toBe('lying-peer');
    expect(stored?.id).toBeTruthy();
  });

  it('tells a joining socket the document format number', () => {
    // docs/specs/016-platform/new-version-prompt.md: a deploy restarts the room, so every editor
    // hears the server's number again on reconnect.
    const { room } = newRoom();
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    sendFrame(room, ws, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#000' } });
    const sent = ws.sent.map((f) => JSON.parse(f) as Record<string, unknown>);
    // `leanAvatars`: docs/specs/015-api/api.md "A busy room bounds its presence fan-out".
    expect(sent).toContainEqual({ kind: 'format', format: DOCUMENT_FORMAT, leanAvatars: true });
  });

  it('adds the live build id when the deploy set one', () => {
    // docs/specs/016-platform/stale-builds.md "Knowing which build is live".
    const room = new DocumentRoom(
      makeState() as unknown as DurableObjectState,
      { BUILD_ID: 'abc123' } as unknown as Env,
    );
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    sendFrame(room, ws, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#000' } });
    const sent = ws.sent.map((f) => JSON.parse(f) as Record<string, unknown>);
    expect(sent).toContainEqual({
      kind: 'format',
      format: DOCUMENT_FORMAT,
      build: 'abc123',
      leanAvatars: true,
    });
  });

  it('replaces the client participant id with a server-assigned ephemeral id', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    // The DO assigns each session a fresh ephemeral presence id (docs/specs/015-api/public-api-and-tokens.md §6):
    // the real owner id is never broadcast, and a client can't impersonate
    // another peer because its claimed id is discarded.
    room.acceptSession(asWs(ws), 'edit');

    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'victim-peer-id', name: 'L', color: '#000' },
    });

    const stored = storedPresence(ws);
    expect(stored?.id).not.toBe('victim-peer-id');
    expect(stored?.id).toBeTruthy();
  });

  it('leaves role undefined when the upgrade carried no X-Verified-Role', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    room.acceptSession(asWs(ws));

    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'p', name: 'P', color: '#fff', role: 'edit' },
    });

    const stored = storedPresence(ws);
    // Owner sessions (no share code, just X-Owner-Id match) intentionally
    // arrive with no verified role; the editor surfaces no peer badge
    // for them rather than defaulting to 'edit', so this null case
    // matters and is the reason `role` is optional on presence.
    expect(stored?.role).toBeUndefined();
  });

  it('never stores an oversized hello name, so the attachment stays under the size limit', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');

    // serializeAttachment enforces a small per-socket limit. The hello's name is never read now, and the room's own
    // pick is at most MAX_PARTICIPANT_NAME_LEN, so a hostile hello cannot make the persist throw.
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'p', name: 'x'.repeat(5000), color: '#fff' },
    });

    const stored = storedPresence(ws);
    expect(stored?.name).not.toContain('xxx');
    expect(stored!.name.length).toBeLessThanOrEqual(120);
  });

  it('forwards op messages to peers but never echoes back to the sender', () => {
    const { room } = newRoom();
    const sender = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(sender), 'edit');
    room.acceptSession(asWs(peer), 'view');

    // Sender introduces itself; the peer must already be in the connected
    // set (acceptSession admits it with a null presence) so the op handler
    // can find a recipient. The hello also registers `sender` properly so
    // the op handler can derive a non-null `from`.
    sendFrame(room, sender, {
      kind: 'hello',
      participant: { id: 'sender', name: 'S', color: '#abc' },
    });
    sendFrame(room, peer, {
      kind: 'hello',
      participant: { id: 'peer', name: 'P', color: '#def' },
    });

    // Reset captured frames AFTER the hello presence broadcasts so the
    // op assertions below don't conflate the two payload kinds.
    sender.sent.length = 0;
    peer.sent.length = 0;

    sendFrame(room, sender, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 1, y: 2 } });

    // Sender must not see its own op (echo would re-render its cursor
    // for itself, and worse, fight with whatever local-first state the
    // editor already applied optimistically).
    expect(sender.sent).toHaveLength(0);
    expect(peer.sent).toHaveLength(1);
    // `from` is the sender's server-assigned ephemeral id (not the claimed
    // 'sender'), so peers still get a stable per-session attribution key.
    const senderId = storedPresence(sender)?.id;
    expect(received(peer)[0]).toMatchObject({ kind: 'op', from: senderId });
    expect(senderId).not.toBe('sender');
  });

  it('ignores op messages from a session that never sent hello', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    room.acceptSession(asWs(peer), 'edit');

    sendFrame(room, ws, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 0, y: 0 } });

    // Without a hello, the sender has no participant id, so the op
    // can't be attributed and gets dropped silently. Critical because
    // otherwise a malformed early frame could broadcast under a null
    // `from` and confuse every peer's presence-keyed handler.
    expect(peer.sent).toHaveLength(0);
  });
});

describe('DocumentRoom op-role enforcement', () => {
  // Drive a fully-connected session (hello sent) at a given verified
  // role, returning a `sendOp` that pushes an op frame from it.
  function connect(room: DocumentRoom, id: string, role?: 'edit' | 'participate' | 'view') {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), role);
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
    return {
      ws,
      sendOp: () => sendFrame(room, ws, { kind: 'op', op: { kind: 'move', id, x: 1 } }),
    };
  }

  function opsReceived(ws: FakeSocket): unknown[] {
    return receivedOf(ws, 'op');
  }

  // docs/specs/012-collaboration/realtime-conflict-resolution.md "An invalid element".
  it("refuses an editor's element op the validator refuses: not relayed or sequenced, answered and logged", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const other = connect(room, 'other', 'edit');
      editor.ws.sent.length = 0;
      other.ws.sent.length = 0;
      const arrow = { id: 'r', type: 'arrow', from: 'a', to: { kind: 'free', x: 0, y: 0 } };
      const op = { kind: 'el', tabId: 't', op: { kind: 'add', element: arrow } };

      sendFrame(room, editor.ws, { kind: 'op', op, ref: 4 });

      expect(opsReceived(other.ws)).toHaveLength(0);
      expect(receivedOf(editor.ws, 'cursor')).toHaveLength(0);
      expect(room.seq).toBe(0);
      expect(receivedOf(editor.ws, 'op-refused')).toEqual([
        {
          kind: 'op-refused',
          op: 'el',
          reason: 'invalid-element',
          tabId: 't',
          elementId: 'r',
          field: 'from',
          ref: 4,
        },
      ]);
      expect(warn).toHaveBeenCalledWith('[room] element op refused', {
        op: 'el',
        reason: 'invalid-element',
        field: 'from',
      });
    } finally {
      warn.mockRestore();
    }
  });

  it("relays an editor's valid element op, and one of a kind the room does not know", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const other = connect(room, 'other', 'edit');
    other.ws.sent.length = 0;
    const shape = { id: 'a', type: 'shape', shape: 'signpost', x: 0, y: 0, width: 10, height: 10 };
    const add = (element: unknown) => ({ kind: 'el', tabId: 't', op: { kind: 'add', element } });

    sendFrame(room, editor.ws, { kind: 'op', op: add(shape) });
    sendFrame(room, editor.ws, { kind: 'op', op: add({ id: 'h', type: 'hologram', from: 'a' }) });

    expect(opsReceived(other.ws)).toHaveLength(2);
    expect(receivedOf(editor.ws, 'op-refused')).toHaveLength(0);
  });

  it('relays an op from an edit-role session to peers', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    editor.ws.sent.length = 0;
    viewer.ws.sent.length = 0;

    editor.sendOp();

    expect(opsReceived(viewer.ws)).toHaveLength(1);
  });

  it('drops an op from a view-role session so it never reaches peers', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    editor.ws.sent.length = 0;
    viewer.ws.sent.length = 0;

    // A view-only visitor tries to inject an edit op. Viewers can read
    // live ops but must not write to peers' canvases.
    viewer.sendOp();

    expect(opsReceived(editor.ws)).toHaveLength(0);
  });

  it('drops ops from a session the upgrade admitted with no role', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const noRole = connect(room, 'no-role', undefined);
    editor.ws.sent.length = 0;

    noRole.sendOp();

    expect(opsReceived(editor.ws)).toHaveLength(0);
  });

  // Presence ops are ephemeral (cursor / selection / tab-focus / laser /
  // avatar) and must relay from a view-role session too, otherwise a viewer is
  // invisible to peers — no cursor, no selection highlight, no "which tab
  // they're on", and no walking character (docs/specs/008-canvas/avatar-mode.md).
  // Driven off the real set, so a presence kind added to the gate joins this
  // loop automatically instead of shipping untested. `avatar-push` is the one
  // exclusion: it is ADDRESSED rather than broadcast (see its own tests just
  // below), so "a peer received it" is not the right assertion for it.
  // A let-speak (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Raise hand") is addressed too.
  // So is an Editor's stop-share (video-and-screen-bubbles.md "Share roles"; document-room-calls.test.ts).
  // A knock's answer goes to the knocker alone; the knock itself is throttled and needs its room (both pinned below).
  const ADDRESSED_PRESENCE_KINDS = [
    'avatar-push',
    'avatar-let-speak',
    'call-stop-share',
    'avatar-knock-answer',
  ];
  // `drag-preview` is presence an editor alone may send: a viewer's would make others' elements appear
  // to move (docs/specs/008-canvas/drag-preview.md). Its own test below pins both halves.
  const EDITOR_ONLY_PRESENCE_KINDS = ['drag-preview', 'focus-here'];
  // `follow` is the room's alone: never relayed, it tells the person followed (the "DocumentRoom follow" block).
  // `calls-check` is the room's too: never relayed, it reads the calls kill switch (document-room-fanout.test.ts).
  // `call-session` too: the room checks and keeps it, never relays it (document-room-calls.test.ts).
  // A knock and a reception bell are throttled per sender and need their room or desk (both pinned below).
  const ROOM_DECIDED_PRESENCE_KINDS = [
    'follow',
    'calls-check',
    'call-session',
    'avatar-knock',
    'avatar-bell',
    // A nudge is addressed, from an Editor or a Participant, once per 2 minutes per pair (pinned below).
    'nudge',
  ];
  // Speaking is taking part (docs/specs/008-canvas/avatar-mode.md "Who may speak"): a Participant's, never a
  // Viewer's (docs/specs/013-workspace/share-roles.md).
  const PARTICIPANT_PRESENCE_KINDS = ['avatar-say'];
  // Playing a game at a piece is taking part too (docs/specs/009-elements/social-pieces.md "Share roles"), pinned just
  // below; the paddle is a tab-scoped sample.
  const GAME_PRESENCE_KINDS = ['game-input', 'game-event'];
  // Drawing on a Whiteboard is taking part too (docs/specs/009-elements/whiteboard.md "Share roles"): its live ink is
  // a Participant's or an Editor's, parsed at the gate (room-op-gate.test.ts), pinned just below.
  const INK_PRESENCE_KINDS = ['board-ink'];
  it("drops a Viewer's Whiteboard ink and relays a Participant's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    editor.ws.sent.length = 0;
    const op = {
      kind: 'board-ink',
      tabId: 't',
      boardId: 'wb',
      x: 5,
      y: 6,
      down: true,
      tool: 'pen',
      ink: 'blue',
      size: 1,
      pts: [5, 6],
    };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(1);
  });
  it("drops a Viewer's game paddle and moments and relays a Participant's to the tab", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    editor.ws.sent.length = 0;
    const input = { kind: 'game-input', tabId: 't', pieceId: 'table-1', seat: 1, axis: 0.4 };
    const miss = {
      kind: 'game-event',
      tabId: 't',
      pieceId: 'table-1',
      seat: 1,
      game: 'ping-pong',
      match: 'm1',
      seq: 2,
      event: 'miss',
      score: [1, 0],
    };
    for (const op of [input, miss]) sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    for (const op of [input, miss]) sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(2);
  });
  for (const kind of PARTICIPANT_PRESENCE_KINDS) {
    it(`drops a '${kind}' from a Viewer and relays a Participant's`, () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const participant = connect(room, 'participant', 'participate');
      editor.ws.sent.length = 0;
      const op = { kind, tabId: 't', id: 'b1', text: 'hi', x: 1, y: 2 };
      sendFrame(room, viewer.ws, { kind: 'op', op });
      expect(opsReceived(editor.ws)).toHaveLength(0);
      sendFrame(room, participant.ws, { kind: 'op', op });
      expect(opsReceived(editor.ws)).toHaveLength(1);
    });
  }
  // Proximity audio (docs/specs/012-collaboration/proximity-audio.md "Share roles"): a Viewer listens, so its
  // talking level and microphone locator are dropped; a Participant's are relayed. The level is a tab-scoped sample,
  // pinned in document-room-fanout.test.ts.
  // A raised hand is taking part too (meeting-rooms-and-stage.md "Share roles"), pinned just below.
  const CALL_PRESENCE_KINDS = ['avatar-voice', 'call-track', 'avatar-hand'];
  it("drops a Viewer's raised hand and relays a Participant's to everyone", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const other = connect(room, 'other', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    for (const c of [editor, other]) c.ws.sent.length = 0;
    const op = { kind: 'avatar-hand', tabId: 't', raised: true };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(1);
    expect(opsReceived(other.ws)).toHaveLength(1);
  });
  it("drops a Viewer's call-track and relays a Participant's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    editor.ws.sent.length = 0;
    const op = {
      kind: 'call-track',
      tabId: 't',
      track: { sessionId: 's1', trackName: 'mic', token: 'tok' },
    };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(0);
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(editor.ws)).toHaveLength(1);
  });
  it('drops a malformed avatar-say even from an editor', () => {
    const { room } = newRoom();
    const speaker = connect(room, 'speaker', 'edit');
    const peer = connect(room, 'peer', 'edit');
    peer.ws.sent.length = 0;
    for (const bad of [{ text: 'x'.repeat(301) }, { text: '   ' }, { text: 7 }, { x: 'left' }]) {
      sendFrame(room, speaker.ws, {
        kind: 'op',
        op: { kind: 'avatar-say', tabId: 't', id: 'b1', text: 'hi', x: 1, y: 2, ...bad },
      });
    }
    expect(opsReceived(peer.ws)).toHaveLength(0);
  });
  for (const kind of [...PRESENCE_OP_KINDS].filter(
    (k) =>
      !ADDRESSED_PRESENCE_KINDS.includes(k) &&
      !EDITOR_ONLY_PRESENCE_KINDS.includes(k) &&
      !ROOM_DECIDED_PRESENCE_KINDS.includes(k) &&
      !PARTICIPANT_PRESENCE_KINDS.includes(k) &&
      !GAME_PRESENCE_KINDS.includes(k) &&
      !INK_PRESENCE_KINDS.includes(k) &&
      !CALL_PRESENCE_KINDS.includes(k),
  )) {
    it(`relays a '${kind}' presence op from a view-role session`, () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      editor.ws.sent.length = 0;

      // A camera is parsed at the gate (follow-me-viewport.md), so its well-formed shape is sent.
      const op =
        kind === 'viewport'
          ? { kind, tabId: 't', pan: { x: 1, y: 2 }, zoom: 1 }
          : { kind, tabId: 't', x: 1, y: 2 };
      sendFrame(room, viewer.ws, { kind: 'op', op });

      expect(opsReceived(editor.ws)).toHaveLength(1);
    });
  }

  // A knock (docs/specs/012-collaboration/knock.md): a Viewer walks too, so it may knock; once per 10 seconds, and its
  // answer reaches the knocker alone.
  it("relays a Viewer's knock once per 10 seconds, and sends its answer to the knocker alone", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const bystander = connect(room, 'bystander', 'edit');
    for (const c of [editor, viewer, bystander]) c.ws.sent.length = 0;
    const knock = { kind: 'avatar-knock', tabId: 't', roomId: 'room-1' };
    sendFrame(room, viewer.ws, { kind: 'op', op: knock });
    sendFrame(room, viewer.ws, { kind: 'op', op: knock });
    expect(opsReceived(editor.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(1);
    editor.ws.sent.length = 0;
    bystander.ws.sent.length = 0;
    const knockerId = storedPresence(viewer.ws)?.id;
    expect(knockerId).toBeTruthy();
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: {
        kind: 'avatar-knock-answer',
        tabId: 't',
        targetId: knockerId,
        roomId: 'room-1',
        answer: 'in',
      },
    });
    expect(opsReceived(viewer.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(0);
  });

  // A reception bell (docs/specs/009-elements/workday-pieces.md "The wire"): a Viewer walks too, so it may ring; once
  // per 5 seconds per sender, to everyone, who each decide whether they stand in earshot.
  it("relays a Viewer's reception bell to everyone once per 5 seconds, and nothing malformed", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(1_000_000));
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const viewer = connect(room, 'viewer', 'view');
      const bystander = connect(room, 'bystander', 'edit');
      for (const c of [editor, viewer, bystander]) c.ws.sent.length = 0;
      const bell = { kind: 'avatar-bell', tabId: 't', deskId: 'desk-1' };
      sendFrame(room, viewer.ws, { kind: 'op', op: bell });
      sendFrame(room, viewer.ws, { kind: 'op', op: bell });
      sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'avatar-bell', tabId: 't' } });
      expect(opsReceived(editor.ws)).toHaveLength(1);
      expect(opsReceived(bystander.ws)).toHaveLength(1);
      vi.setSystemTime(new Date(1_005_001));
      sendFrame(room, viewer.ws, { kind: 'op', op: bell });
      expect(opsReceived(editor.ws)).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  // A game's moments (docs/specs/009-elements/social-pieces.md "A cap per sender", Work Tracker 624): at most
  // GAME_EVENT_CAP per sender per second, so a flood from one screen stops at the cap and a real rally never meets it.
  describe('game-event cap', () => {
    const moment = (seq: number) => ({
      kind: 'op',
      op: {
        kind: 'game-event',
        tabId: 't',
        pieceId: 'table-1',
        seat: 0,
        game: 'ping-pong',
        match: 'm1',
        seq,
        event: 'miss',
        score: [0, 1],
      },
    });
    const withClock = (run: () => void) => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date(1_000_000));
        run();
      } finally {
        vi.useRealTimers();
      }
    };

    it('relays at most the cap from one flooding sender, and the others still play', () => {
      withClock(() => {
        const { room } = newRoom();
        const flooder = connect(room, 'flooder', 'participate');
        const other = connect(room, 'other', 'edit');
        const watcher = connect(room, 'watcher', 'view');
        for (const c of [flooder, other, watcher]) c.ws.sent.length = 0;
        for (let seq = 1; seq <= 100; seq += 1) sendFrame(room, flooder.ws, moment(seq));
        expect(opsReceived(watcher.ws)).toHaveLength(GAME_EVENT_CAP);
        sendFrame(room, other.ws, moment(1));
        expect(opsReceived(watcher.ws)).toHaveLength(GAME_EVENT_CAP + 1);
        vi.setSystemTime(new Date(1_000_000 + GAME_EVENT_WINDOW_MS));
        sendFrame(room, flooder.ws, moment(101));
        expect(opsReceived(watcher.ws)).toHaveLength(GAME_EVENT_CAP + 2);
      });
    });

    it('lets a fast rally through untouched', () => {
      withClock(() => {
        const { room } = newRoom();
        const left = connect(room, 'left', 'participate');
        const right = connect(room, 'right', 'participate');
        const watcher = connect(room, 'watcher', 'view');
        for (const c of [left, right, watcher]) c.ws.sent.length = 0;
        // A minute of the fastest rally (a strike from each end every 300 ms), then a miss and its serve together.
        let seq = 0;
        for (let at = 0; at < 60_000; at += 300) {
          vi.setSystemTime(new Date(1_000_000 + at));
          sendFrame(room, at % 600 === 0 ? left.ws : right.ws, moment((seq += 1)));
        }
        sendFrame(room, right.ws, moment((seq += 1)));
        sendFrame(room, right.ws, moment((seq += 1)));
        expect(opsReceived(watcher.ws)).toHaveLength(seq);
      });
    });
  });

  // A nudge (docs/specs/012-collaboration/nudge.md "The wire", "Share roles"): to its target alone, once per 2 minutes
  // per pair; a second is refused back to the sender alone with the time left; a Viewer's is dropped.
  describe('nudge', () => {
    it("delivers a Participant's nudge to its target alone, and refuses a second inside 2 minutes", () => {
      vi.useFakeTimers();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        vi.setSystemTime(new Date(1_000_000));
        const { room } = newRoom();
        const sender = connect(room, 'sender', 'participate');
        const target = connect(room, 'target', 'view');
        const bystander = connect(room, 'bystander', 'edit');
        for (const c of [sender, target, bystander]) c.ws.sent.length = 0;
        const targetId = storedPresence(target.ws)!.id;
        const senderId = storedPresence(sender.ws)!.id;
        sendFrame(room, sender.ws, { kind: 'op', op: { kind: 'nudge', targetId, extra: 'x' } });
        expect(opsReceived(target.ws)).toEqual([
          { kind: 'op', from: senderId, op: { kind: 'nudge', targetId } },
        ]);
        expect(opsReceived(bystander.ws)).toHaveLength(0);
        expect(opsReceived(sender.ws)).toHaveLength(0);

        vi.setSystemTime(new Date(1_000_000 + 18_000));
        sendFrame(room, sender.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
        expect(opsReceived(target.ws)).toHaveLength(1);
        expect(opsReceived(sender.ws)).toEqual([
          {
            kind: 'op',
            from: targetId,
            op: { kind: 'nudge-refused', targetId, retryInMs: 102_000 },
          },
        ]);
        expect(warn).toHaveBeenCalledWith('[nudge] refused', { retryInMs: 102_000 });

        vi.setSystemTime(new Date(1_000_000 + 120_000));
        sendFrame(room, sender.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
        expect(opsReceived(target.ws)).toHaveLength(2);
      } finally {
        warn.mockRestore();
        vi.useRealTimers();
      }
    });

    it("drops a Viewer's nudge, one to yourself, one to nobody and a malformed one; an Editor's passes", () => {
      const { room } = newRoom();
      const viewer = connect(room, 'viewer', 'view');
      const editor = connect(room, 'editor', 'edit');
      const target = connect(room, 'target', 'participate');
      for (const c of [viewer, editor, target]) c.ws.sent.length = 0;
      const targetId = storedPresence(target.ws)!.id;
      const editorId = storedPresence(editor.ws)!.id;
      sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
      expect(opsReceived(target.ws)).toHaveLength(0);
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId: editorId } });
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId: 'nobody' } });
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId: '' } });
      expect(opsReceived(editor.ws)).toHaveLength(0);
      expect(opsReceived(viewer.ws)).toHaveLength(0);
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'nudge', targetId } });
      expect(opsReceived(target.ws)).toHaveLength(1);
    });

    it('holds the window across a second socket of the same person, and drops a nudge to your own other tab', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { room } = newRoom();
        const hello = (id: string, key: string, role: 'edit' | 'participate') => {
          const ws = makeSocket();
          // The key is the session's, pinned at the upgrade (docs/specs/013-workspace/share-roles.md "The collab key").
          room.acceptSession(asWs(ws), role, false, null, null, null, null, null, null, key);
          sendFrame(room, ws, { kind: 'hello', participant: { id, name: id, color: '#000' } });
          ws.sent.length = 0;
          return ws;
        };
        const tabOne = hello('a1', 'a'.repeat(32), 'edit');
        const tabTwo = hello('a2', 'a'.repeat(32), 'edit');
        const target = hello('b', 'b'.repeat(32), 'participate');
        const targetId = storedPresence(target)!.id;
        sendFrame(room, tabOne, { kind: 'op', op: { kind: 'nudge', targetId } });
        sendFrame(room, tabTwo, { kind: 'op', op: { kind: 'nudge', targetId } });
        expect(opsReceived(target)).toHaveLength(1);
        expect(opsReceived(tabTwo)).toHaveLength(1);
        sendFrame(room, tabOne, {
          kind: 'op',
          op: { kind: 'nudge', targetId: storedPresence(tabTwo)!.id },
        });
        expect(opsReceived(tabTwo)).toHaveLength(1);
      } finally {
        warn.mockRestore();
      }
    });

    it("drops a client's forged nudge-refused", () => {
      const { room } = newRoom();
      const editor = connect(room, 'editor', 'edit');
      const other = connect(room, 'other', 'edit');
      other.ws.sent.length = 0;
      const op = { kind: 'nudge-refused', targetId: storedPresence(other.ws)!.id, retryInMs: 5 };
      sendFrame(room, editor.ws, { kind: 'op', op });
      expect(opsReceived(other.ws)).toHaveLength(0);
    });
  });

  // Avatar-mode shove (docs/specs/008-canvas/avatar-mode.md). It is ADDRESSED, not broadcast: the room
  // delivers it to the named presence and nobody else. That routing has to live
  // here because presence ids are server-minted (docs/specs/015-api/public-api-and-tokens.md §6) — a client never
  // learns its own, so it cannot recognise a push aimed at it, and an earlier
  // build that made the receiver check `targetId` against its local id dropped
  // every real push on the floor.
  it('delivers an avatar-push only to the addressed session', () => {
    const { room } = newRoom();
    const pusher = connect(room, 'pusher', 'edit');
    const target = connect(room, 'target', 'edit');
    const bystander = connect(room, 'bystander', 'edit');
    for (const c of [pusher, target, bystander]) c.ws.sent.length = 0;

    const targetId = storedPresence(target.ws)?.id;
    sendFrame(room, pusher.ws, {
      kind: 'op',
      op: { kind: 'avatar-push', tabId: 't', targetId, dx: 1, dy: 0 },
    });

    expect(opsReceived(target.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(0);
    expect(opsReceived(pusher.ws)).toHaveLength(0);
  });

  // The room checks the sender may let anyone speak (#495): an Editor here; a Participant off a stage is refused in
  // document-room-calls.test.ts.
  it('delivers a let-speak only to the hand’s owner, and never a Viewer’s', () => {
    const { room } = newRoom();
    const speaker = connect(room, 'speaker', 'edit');
    const target = connect(room, 'target', 'participate');
    const bystander = connect(room, 'bystander', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    for (const c of [speaker, target, bystander]) c.ws.sent.length = 0;

    const targetId = storedPresence(target.ws)?.id;
    const op = { kind: 'avatar-let-speak', tabId: 't', targetId, on: true };
    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(target.ws)).toHaveLength(0);
    sendFrame(room, speaker.ws, { kind: 'op', op });

    expect(opsReceived(target.ws)).toHaveLength(1);
    expect(opsReceived(bystander.ws)).toHaveLength(0);
    expect(opsReceived(speaker.ws)).toHaveLength(0);
  });

  // A knock, a ring, a let-speak and a hand reach peers as the wire defines them: the copy the gate parsed, never the
  // frame as sent, so a field a client adds (a forged name, a payload) reaches nobody.
  it('relays a knock, its answer, a ring and a let-speak as parsed, without fields the wire lacks', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const guest = connect(room, 'guest', 'participate');
    for (const c of [editor, guest]) c.ws.sent.length = 0;
    const guestId = storedPresence(guest.ws)?.id;
    const extra = { name: 'The Owner', html: '<b>x</b>' };
    sendFrame(room, guest.ws, {
      kind: 'op',
      op: { kind: 'avatar-knock', tabId: 't', roomId: 'room-1', ...extra },
    });
    sendFrame(room, guest.ws, {
      kind: 'op',
      op: { kind: 'avatar-bell', tabId: 't', deskId: 'desk-1', ...extra },
    });
    sendFrame(room, guest.ws, {
      kind: 'op',
      op: { kind: 'avatar-hand', tabId: 't', raised: true, ...extra },
    });
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: {
        kind: 'avatar-knock-answer',
        tabId: 't',
        targetId: guestId,
        roomId: 'room-1',
        answer: 'in',
        ...extra,
      },
    });
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: { kind: 'avatar-let-speak', tabId: 't', targetId: guestId, on: true, ...extra },
    });
    const opsOf = (ws: FakeSocket) => opsReceived(ws).map((f) => (f as { op: unknown }).op);
    expect(opsOf(editor.ws)).toEqual([
      { kind: 'avatar-knock', tabId: 't', roomId: 'room-1' },
      { kind: 'avatar-bell', tabId: 't', deskId: 'desk-1' },
      { kind: 'avatar-hand', tabId: 't', raised: true },
    ]);
    expect(opsOf(guest.ws)).toEqual([
      {
        kind: 'avatar-knock-answer',
        tabId: 't',
        targetId: guestId,
        roomId: 'room-1',
        answer: 'in',
      },
      { kind: 'avatar-let-speak', tabId: 't', targetId: guestId, on: true },
    ]);
  });

  it('drops an avatar-push aimed at nobody rather than broadcasting it', () => {
    const { room } = newRoom();
    const pusher = connect(room, 'pusher', 'edit');
    const peer = connect(room, 'peer', 'edit');
    peer.ws.sent.length = 0;

    sendFrame(room, pusher.ws, {
      kind: 'op',
      op: { kind: 'avatar-push', tabId: 't', targetId: 'nobody-here', dx: 1, dy: 0 },
    });

    expect(opsReceived(peer.ws)).toHaveLength(0);
  });

  // A shove relays from a view-role session too: an audience member walking a
  // document someone linked them to can push back.
  // Keeps the exclusion above honest: if an addressed kind is ever removed from
  // the gate, or renamed, this fails rather than silently excluding nothing.
  it('excludes only kinds that really are in the presence set', () => {
    expect(ADDRESSED_PRESENCE_KINDS.filter((k) => !isPresenceKind(k))).toEqual([]);
    expect(EDITOR_ONLY_PRESENCE_KINDS.filter((k) => !isPresenceKind(k))).toEqual([]);
  });

  // The dangerous direction. Everything in PRESENCE_OP_KINDS is relayed from a
  // view-role session without an edit check, so a MUTATION kind landing in that
  // set silently hands every read-only visitor a write path into the document.
  // Both lists are imported from the schema package now, so this compares two
  // lists instead of restating one — it used to hand-list the mutation kinds
  // because the only definition was a type union that could not be enumerated
  // at runtime.
  it('lets no document-mutating op kind into the presence set', () => {
    expect(MUTATION_OP_KINDS.filter(isPresenceKind)).toEqual([]);
  });

  it('lets no system-only op kind into the presence set either', () => {
    // A system op reaching the relay from a client socket is a forgery; being
    // ALSO classified as presence would mean no role check stood in its way.
    expect(SYSTEM_OP_KINDS.filter(isPresenceKind)).toEqual([]);
  });

  // `tab-focus` is deliberately both: it rides the op channel like a mutation
  // but changes nothing in the document, so a viewer may send it. Pinned so the
  // exception stays a decision rather than an accident.
  it('keeps tab-focus on the presence side of the gate', () => {
    expect(isPresenceKind('tab-focus')).toBe(true);
  });

  // The OTHER direction, which is how `viewport` slipped through: only the
  // dangerous side was guarded, so a kind whose own wire contract calls it
  // ephemeral presence could sit outside this set indefinitely and be treated
  // as an ordered mutation by the fall-through.
  //
  // That direction cannot be checked from a list kept here — restating the nine
  // presence kinds would only prove the restatement agrees. What catches it is
  // the editor's own vocabulary: every op kind it sends or handles must appear
  // in one of the three schema lists, checked in
  // apps/editor/app/document/[id]/room-op-vocabulary.test.ts. What this file can
  // still pin is that the gate reads the schema's list at all.
  it('classifies every op kind in the shared vocabulary, and only those', () => {
    const classified = [...PRESENCE_OP_KINDS, ...MUTATION_OP_KINDS, ...SYSTEM_OP_KINDS];
    expect([...classified].sort()).toEqual([...ROOM_OP_KINDS].sort());
    // No kind may be two things at once — which of the three it is decides its
    // ordering, its role gate, and whether a client may send it at all.
    expect(new Set(classified).size).toBe(classified.length);
  });

  // Follow-me (docs/specs/012-collaboration/follow-me-viewport.md). Two properties, and both were broken while
  // `viewport` sat outside the presence set.
  it('relays a viewport from a view-role session, unordered and unlogged', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    editor.ws.sent.length = 0;

    sendFrame(room, viewer.ws, {
      kind: 'op',
      op: { kind: 'viewport', tabId: 't', pan: { x: 10, y: 20 }, zoom: 1.5 },
    });

    // Followable at view role: the role gate drops any non-presence op from a
    // viewer, so this arrived nowhere — on a link whose whole audience is the
    // people most likely to want following.
    const received = opsReceived(editor.ws);
    expect(received).toHaveLength(1);
    // Unordered: a `seq` would put it in the ordered stream, and at 10 Hz it
    // would push every real mutation out of the 256-slot catch-up log within
    // half a minute of somebody scrolling, forcing the next reconnecting peer
    // into a full D1 re-hydrate.
    expect(received[0]).not.toHaveProperty('seq');
  });

  // docs/specs/008-canvas/drag-preview.md: an editor's live drag relays unordered, and a viewer's never
  // relays at all — a viewer must not make others' elements appear to move.
  it("relays an editor's drag preview unordered, and drops a viewer's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const other = connect(room, 'other', 'edit');
    other.ws.sent.length = 0;
    const op = { kind: 'drag-preview', tabId: 't', patches: [{ id: 'a', x: 10, y: 20 }] };

    sendFrame(room, viewer.ws, { kind: 'op', op });
    expect(opsReceived(other.ws)).toHaveLength(0);

    sendFrame(room, editor.ws, { kind: 'op', op });
    const received = opsReceived(other.ws);
    expect(received).toHaveLength(1);
    expect(received[0]).not.toHaveProperty('seq');
  });

  // docs/specs/012-collaboration/bring-focus.md + share-roles.md: moving everyone's view runs the session.
  it("relays an editor's Bring Focus and drops a Viewer's and a Participant's", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    const participant = connect(room, 'participant', 'participate');
    const other = connect(room, 'other', 'edit');
    other.ws.sent.length = 0;
    const op = { kind: 'focus-here', tabId: 't', at: { x: 10, y: 20 }, zoom: 1 };

    sendFrame(room, viewer.ws, { kind: 'op', op });
    sendFrame(room, participant.ws, { kind: 'op', op });
    expect(opsReceived(other.ws)).toHaveLength(0);

    sendFrame(room, editor.ws, { kind: 'op', op });
    expect(opsReceived(other.ws)).toHaveLength(1);
  });

  it('keeps viewports out of the catch-up log entirely', () => {
    // The expensive half. Every ordered op costs a `seq` and a slot in the
    // 256-entry log, and at 10 Hz a scrolling editor filled the whole thing
    // with camera positions in ~26s, pushing `floor` past every real mutation
    // so the next reconnecting peer got `resync` and re-hydrated from D1.
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    sendFrame(room, editor.ws, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    for (let i = 0; i < 5; i++) {
      sendFrame(room, editor.ws, {
        kind: 'op',
        op: { kind: 'viewport', tabId: 't', pan: { x: i, y: i }, zoom: 1 },
      });
    }

    // A peer that has seen nothing asks for the delta. It should be the one
    // real mutation, with the viewports consuming neither a seq nor a slot.
    const back = connect(room, 'back', 'edit');
    sendFrame(room, back.ws, { kind: 'sync', epoch: room.epoch, lastSeq: 0 });
    type Catchup = { kind: string; resync: boolean; seq: number; ops: { op: { kind: string } }[] };
    const catchup = back.ws.sent
      .map((s) => JSON.parse(s) as Catchup)
      .filter((m) => m.kind === 'catchup')
      .at(-1)!;
    expect(catchup.resync).toBe(false);
    expect(catchup.seq).toBe(1);
    expect(catchup.ops.map((o) => o.op.kind)).toEqual(['el']);
  });

  it('relays an avatar-push from a view-role session', () => {
    const { room } = newRoom();
    const viewer = connect(room, 'viewer', 'view');
    const target = connect(room, 'target', 'edit');
    target.ws.sent.length = 0;

    sendFrame(room, viewer.ws, {
      kind: 'op',
      op: {
        kind: 'avatar-push',
        tabId: 't',
        targetId: storedPresence(target.ws)?.id,
        dx: 0,
        dy: 1,
      },
    });

    expect(opsReceived(target.ws)).toHaveLength(1);
  });

  it('still drops a mutation op from a view-role session', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const viewer = connect(room, 'viewer', 'view');
    editor.ws.sent.length = 0;

    // A view-only visitor must not inject canvas edits into peers.
    sendFrame(room, viewer.ws, { kind: 'op', op: { kind: 'tab', tabId: 't', tab: { id: 't' } } });

    expect(opsReceived(editor.ws)).toHaveLength(0);
  });

  it("never relays 'share-revoked' from a client socket, even at edit role", () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const victim = connect(room, 'victim', 'view');
    victim.ws.sent.length = 0;

    // share-revoked is system-only (worker /broadcast). An edit-role peer
    // forging it with the code from their own URL would force-redirect
    // every collaborator out of the session.
    sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'share-revoked', code: 'CODE-1' } });

    expect(opsReceived(victim.ws)).toHaveLength(0);
  });

  it("never relays 'document-trashed' from a client socket, even at edit role", () => {
    // A forged one would end everyone's session with the deleted state.
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const victim = connect(room, 'victim', 'view');
    victim.ws.sent.length = 0;

    sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'document-trashed' } });

    expect(opsReceived(victim.ws)).toHaveLength(0);
  });

  it('drops frames over the size cap before they fan out', () => {
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const peer = connect(room, 'peer', 'edit');
    peer.ws.sent.length = 0;

    // Ops re-broadcast opaquely to every peer, so an uncapped frame lets
    // one socket fan a multi-MB payload out to the whole room.
    room.webSocketMessage(
      asWs(editor.ws),
      JSON.stringify({
        kind: 'op',
        op: { kind: 'cursor', tabId: 'x'.repeat(300 * 1024), x: 1, y: 2 },
      }),
    );

    expect(opsReceived(peer.ws)).toHaveLength(0);
  });

  it('caps the per-session frame rate inside one sliding window', () => {
    // Freeze the clock so every frame lands in a single 1s window and the
    // over-cap count is deterministic.
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const { room } = newRoom();
    const editor = connect(room, 'editor', 'edit');
    const peer = connect(room, 'peer', 'edit');
    peer.ws.sent.length = 0;

    // The hello above consumed 1 slot of the 240-frame window, so of 300
    // ops only 239 relay; the rest silently drop (no disconnect).
    for (let i = 0; i < 300; i++) {
      sendFrame(room, editor.ws, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: i, y: 0 } });
    }

    expect(opsReceived(peer.ws)).toHaveLength(239);
  });
});

describe('DocumentRoom tab-focus presence echo', () => {
  // A late joiner only gets the presence list, never the tab-focus ops
  // that fired before they connected. So the room must remember each
  // session's current tab and echo it in presence, or joiners default
  // existing peers to the first tab until they next switch (the bug).
  it("remembers a session's tab-focus and echoes it in later presence frames", () => {
    const { room } = newRoom();
    const a = makeSocket();
    room.acceptSession(asWs(a), 'edit');
    sendFrame(room, a, { kind: 'hello', participant: { id: 'p-a', name: 'A', color: '#abc' } });
    sendFrame(room, a, { kind: 'op', op: { kind: 'tab-focus', tabId: 'tab-2' } });

    // Persisted into the session ATTACHMENT (not memory) so future
    // broadcasts still carry it after a hibernation cycle.
    expect(storedPresence(a)?.tabId).toBe('tab-2');

    // A second peer joining triggers a presence broadcast; the frame it
    // receives must report A on tab-2, not the first-tab default.
    const b = makeSocket();
    room.acceptSession(asWs(b), 'edit');
    sendFrame(room, b, { kind: 'hello', participant: { id: 'p-b', name: 'B', color: '#def' } });
    // A's broadcast id is its server-assigned ephemeral id (docs/specs/015-api/public-api-and-tokens.md §6), not
    // the claimed 'p-a' — find its row by the stored id.
    const aId = storedPresence(a)?.id;
    const aRow = receivedOf(b, 'presence')
      .at(-1)!
      .participants.find((p) => p.id === aId);
    expect(aRow?.tabId).toBe('tab-2');
  });

  // Side by side (docs/specs/007-editor/split-view.md "Presence"): the tab in the other pane rides the
  // same op, is remembered the same way, and clears when the split closes.
  it('remembers and clears the tab beside, clamped like tabId', () => {
    const { room } = newRoom();
    const a = makeSocket();
    room.acceptSession(asWs(a), 'edit');
    sendFrame(room, a, { kind: 'hello', participant: { id: 'p-a', name: 'A', color: '#abc' } });
    sendFrame(room, a, {
      kind: 'op',
      op: { kind: 'tab-focus', tabId: 'tab-1', besideTabId: 'tab-3' },
    });
    expect(storedPresence(a)?.besideTabId).toBe('tab-3');

    const b = makeSocket();
    room.acceptSession(asWs(b), 'edit');
    sendFrame(room, b, { kind: 'hello', participant: { id: 'p-b', name: 'B', color: '#def' } });
    const aId = storedPresence(a)?.id;
    const aRow = receivedOf(b, 'presence')
      .at(-1)!
      .participants.find((p) => p.id === aId);
    expect(aRow?.besideTabId).toBe('tab-3');

    sendFrame(room, a, { kind: 'op', op: { kind: 'tab-focus', tabId: 'tab-1' } });
    expect(storedPresence(a)?.besideTabId).toBeUndefined();

    sendFrame(room, a, {
      kind: 'op',
      op: { kind: 'tab-focus', tabId: 'tab-1', besideTabId: 'x'.repeat(5000) },
    });
    expect((storedPresence(a)?.besideTabId ?? '').length).toBeLessThanOrEqual(MAX_TAB_ID_LEN);
  });
});

describe('DocumentRoom hibernation survival', () => {
  // The whole point of the hibernation migration: the runtime may evict
  // the DO between messages and re-construct it on the next frame. All
  // per-session state (ephemeral id, verified role, presence incl. the
  // remembered tab) must come back off the socket attachments; only the
  // rate window resets. Simulated here by building a SECOND DocumentRoom
  // over the same state + sockets — exactly what a wake-from-hibernation
  // does — and asserting behaviour is unchanged.
  it('keeps identity, role, and tab across a simulated eviction', () => {
    const state = makeState();
    const before = new DocumentRoom(state as unknown as DurableObjectState);
    const viewer = makeSocket();
    const editor = makeSocket();
    before.acceptSession(asWs(viewer), 'view');
    before.acceptSession(asWs(editor), 'edit');
    sendFrame(before, viewer, {
      kind: 'hello',
      participant: { id: 'v', name: 'V', color: '#111' },
    });
    sendFrame(before, editor, {
      kind: 'hello',
      participant: { id: 'e', name: 'E', color: '#222' },
    });
    sendFrame(before, editor, { kind: 'op', op: { kind: 'tab-focus', tabId: 'tab-9' } });
    const editorId = storedPresence(editor)?.id;

    // --- hibernation: in-memory state is gone, attachments survive ---
    const after = new DocumentRoom(state as unknown as DurableObjectState);
    viewer.sent.length = 0;
    editor.sent.length = 0;

    // The viewer still can't inject a mutation op (verified role survived) ...
    sendFrame(after, viewer, { kind: 'op', op: { kind: 'tab', tabId: 't', tab: { id: 't' } } });
    expect(editor.sent).toHaveLength(0);
    // ... the editor still relays under the SAME ephemeral id ...
    sendFrame(after, editor, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 1, y: 2 } });
    expect(received(viewer).at(-1)).toMatchObject({ from: editorId });
    // ... and the remembered tab still reaches late joiners via presence.
    const joiner = makeSocket();
    after.acceptSession(asWs(joiner), 'edit');
    sendFrame(after, joiner, { kind: 'hello', participant: { id: 'j', name: 'J', color: '#333' } });
    // The presence frame by kind, not by position: a hello is also answered
    // with the facilitator state (docs/specs/012-collaboration/facilitator.md), so "the last frame" is not it.
    const frame = joiner.sent
      .map((raw) => JSON.parse(raw) as { kind: string; participants?: ParticipantPresence[] })
      .findLast((f) => f.kind === 'presence')!;
    expect(frame.participants!.find((p) => p.id === editorId)?.tabId).toBe('tab-9');
  });
});

describe('DocumentRoom op ordering + reconnect catch-up (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1)', () => {
  // Drive an established edit-role session and expose helpers to push ops
  // and read the frames a peer receives.
  function editorAndPeer(room: DocumentRoom) {
    const editor = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(editor), 'edit');
    room.acceptSession(asWs(peer), 'edit');
    sendFrame(room, editor, { kind: 'hello', participant: { id: 'e', name: 'E', color: '#000' } });
    sendFrame(room, peer, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#111' } });
    editor.sent.length = 0;
    peer.sent.length = 0;
    return { editor, peer };
  }
  const opFrames = (ws: FakeSocket) => receivedOf(ws, 'op');
  const lastCatchup = (ws: FakeSocket) => receivedOf(ws, 'catchup').at(-1)!;

  it('stamps a monotonic seq + epoch on mutation ops as it relays them', () => {
    const { room } = newRoom();
    const { editor, peer } = editorAndPeer(room);

    sendFrame(room, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    sendFrame(room, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'b' } },
    });

    const frames = opFrames(peer);
    expect(frames.map((f) => f.seq)).toEqual([1, 2]);
    expect(frames.map((f) => f.epoch)).toEqual([room.epoch, room.epoch]);
  });

  it('tells the sender the seq its own op took, and a joiner where the stream stands', () => {
    // The relay skips the sender, so without this a client only learned seqs
    // from other people's ops and a reconnect replayed its own delta ops
    // back at it, counting each one twice.
    const { room } = newRoom();
    const { editor, peer } = editorAndPeer(room);
    sendFrame(room, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    const cursors = (ws: FakeSocket) => receivedOf(ws, 'cursor');
    expect(cursors(editor)).toEqual([{ kind: 'cursor', epoch: room.epoch, seq: 1 }]);
    // Peers learn the seq from the op itself, not a cursor.
    expect(cursors(peer)).toEqual([]);

    const late = makeSocket();
    room.acceptSession(asWs(late), 'view');
    sendFrame(room, late, { kind: 'hello', participant: { id: 'l', name: 'L', color: '#333' } });
    expect(cursors(late)).toEqual([{ kind: 'cursor', epoch: room.epoch, seq: 1 }]);
  });

  // A save waits for its ledger deltas to be sequenced before it writes
  // (docs/specs/012-collaboration/collab-race-hardening.md phase 6): the sender names each op with a
  // `ref`, and the cursor frame answering that op carries it back. Only a positive safe integer.
  it("echoes the op's ref on the sender's cursor frame, and nothing else", () => {
    const { room } = newRoom();
    const { editor, peer } = editorAndPeer(room);
    const remove = (id: string) => ({ kind: 'el', tabId: 't', op: { kind: 'remove', id } });
    sendFrame(room, editor, { kind: 'op', op: remove('a'), ref: 7 });
    for (const ref of [0, -1, 1.5, '8', Number.MAX_SAFE_INTEGER + 2]) {
      sendFrame(room, editor, { kind: 'op', op: remove('b'), ref });
    }
    const cursors = receivedOf(editor, 'cursor');
    expect(cursors).toEqual([
      { kind: 'cursor', epoch: room.epoch, seq: 1, ref: 7 },
      ...[2, 3, 4, 5, 6].map((seq) => ({ kind: 'cursor', epoch: room.epoch, seq })),
    ]);
    // The ref is the sender's alone: peers get the op without it.
    expect(received(peer).filter((m) => 'ref' in m)).toEqual([]);
  });

  it('never stamps a seq on an ephemeral presence op', () => {
    const { room } = newRoom();
    const { editor, peer } = editorAndPeer(room);

    sendFrame(room, editor, { kind: 'op', op: { kind: 'cursor', tabId: 't', x: 1, y: 2 } });

    const frame = opFrames(peer)[0];
    expect(frame).toBeDefined();
    expect(frame?.seq).toBeUndefined();
    expect(frame?.epoch).toBeUndefined();
    // A presence op must not advance the mutation sequence.
    expect(room.seq).toBe(0);
  });

  it('replays the delta a same-epoch client missed on reconnect', () => {
    const { room } = newRoom();
    const { editor } = editorAndPeer(room);
    // Three mutations land (seq 1..3).
    for (const id of ['a', 'b', 'c']) {
      sendFrame(room, editor, {
        kind: 'op',
        op: { kind: 'el', tabId: 't', op: { kind: 'remove', id } },
      });
    }
    // A peer that had applied up to seq 1 reconnects and asks for the rest.
    const back = makeSocket();
    room.acceptSession(asWs(back), 'edit');
    sendFrame(room, back, { kind: 'hello', participant: { id: 'b2', name: 'B', color: '#222' } });
    back.sent.length = 0;

    sendFrame(room, back, { kind: 'sync', epoch: room.epoch, lastSeq: 1 });

    const catchup = lastCatchup(back);
    expect(catchup.resync).toBe(false);
    expect(catchup.seq).toBe(3);
    expect(catchup.ops.map((o) => o.seq)).toEqual([2, 3]);
  });

  it('returns an empty non-resync delta when the client is already current', () => {
    const { room } = newRoom();
    const { editor } = editorAndPeer(room);
    sendFrame(room, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    editor.sent.length = 0;

    sendFrame(room, editor, { kind: 'sync', epoch: room.epoch, lastSeq: 1 });

    const catchup = lastCatchup(editor);
    expect(catchup.resync).toBe(false);
    expect(catchup.ops).toEqual([]);
  });

  it('replays the whole log (idempotent) for a fresh client with no epoch', () => {
    const { room } = newRoom();
    const { editor } = editorAndPeer(room);
    sendFrame(room, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });

    const fresh = makeSocket();
    room.acceptSession(asWs(fresh), 'edit');
    sendFrame(room, fresh, { kind: 'hello', participant: { id: 'f', name: 'F', color: '#333' } });
    fresh.sent.length = 0;

    sendFrame(room, fresh, { kind: 'sync', epoch: null, lastSeq: 0 });

    const catchup = lastCatchup(fresh);
    expect(catchup.resync).toBe(false);
    expect(catchup.ops.map((o) => o.seq)).toEqual([1]);
  });

  it('tells a client from a previous room instance (stale epoch) to re-hydrate', () => {
    const { room } = newRoom();
    const { editor } = editorAndPeer(room);
    sendFrame(room, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    editor.sent.length = 0;

    // A different epoch with prior progress can't be mapped onto our seq.
    sendFrame(room, editor, { kind: 'sync', epoch: 'a-previous-epoch', lastSeq: 5 });

    const catchup = lastCatchup(editor);
    expect(catchup.resync).toBe(true);
    expect(catchup.ops).toEqual([]);
    expect(catchup.epoch).toBe(room.epoch);
  });

  it('re-hydrates a same-epoch client that fell behind the trimmed log floor', () => {
    const { room } = newRoom();
    const { editor } = editorAndPeer(room);
    // Simulate a room whose bounded log has already trimmed its oldest ops:
    // seq has advanced to 300 but the log only still holds 200.. onward.
    // (Driving 300 real ops would hit the per-window rate cap; the floor
    // logic is what's under test here, so seed it directly.)
    room.seq = 300;
    room.opLog = Array.from({ length: 100 }, (_, i) => ({
      seq: 200 + i,
      from: 'e',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: `n${i}` } },
    }));
    editor.sent.length = 0;

    // lastSeq 1 is older than anything still in the log (floor 200) → resync.
    sendFrame(room, editor, { kind: 'sync', epoch: room.epoch, lastSeq: 1 });

    expect(lastCatchup(editor).resync).toBe(true);
  });

  // docs/specs/012-collaboration/resync-without-reload.md: the room used to mint a fresh epoch on every hibernation
  // wake, so any client reconnecting afterwards mismatched and resynced —
  // which cost it a full page reload. Both values now survive the wake.
  it('keeps its epoch and seq across a simulated hibernation wake', async () => {
    const store = new Map<string, unknown>();
    const before = new DocumentRoom(makeState(store) as unknown as DurableObjectState);
    await Promise.resolve();
    const { editor } = editorAndPeer(before);
    sendFrame(before, editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });
    expect(before.seq).toBe(1);

    const after = new DocumentRoom(makeState(store) as unknown as DurableObjectState);
    await Promise.resolve();
    expect(after.epoch).toBe(before.epoch);
    expect(after.seq).toBe(before.seq);
    // The replay buffer is deliberately NOT persisted — it's a cache of
    // ops, not the ordering identity.
    expect(after.opLog).toEqual([]);
  });

  it('sends a caught-up client an empty delta after a wake, not a resync', async () => {
    const store = new Map<string, unknown>();
    const before = new DocumentRoom(makeState(store) as unknown as DurableObjectState);
    await Promise.resolve();
    const seeded = editorAndPeer(before);
    sendFrame(before, seeded.editor, {
      kind: 'op',
      op: { kind: 'el', tabId: 't', op: { kind: 'remove', id: 'a' } },
    });

    const after = new DocumentRoom(makeState(store) as unknown as DurableObjectState);
    await Promise.resolve();
    const { editor } = editorAndPeer(after);
    editor.sent.length = 0;
    // The client reconnects having seen everything the room issued.
    sendFrame(after, editor, { kind: 'sync', epoch: before.epoch, lastSeq: 1 });

    const catchup = lastCatchup(editor);
    expect(catchup.resync).toBe(false);
    expect(catchup.ops).toEqual([]);
  });
});

// ── The facilitator baton (docs/specs/012-collaboration/facilitator.md) ──────────────────────────────────
//
// The room is the only thing that can arbitrate this, so these cover what
// only it can get wrong: who is told, who is told the TOKEN, and the one op
// it can enforce.

const frames = (ws: FakeSocket) => ws.sent.map((s) => JSON.parse(s) as Record<string, unknown>);
const facFrames = (ws: FakeSocket) => frames(ws).filter((f) => f.kind === 'facilitator');

describe('DocumentRoom facilitator', () => {
  it('hands the baton to an editor who claims it, and the token to them alone', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));

    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

    // Everybody learns who holds it...
    expect(facFrames(b)).toEqual([
      { kind: 'facilitator', holder: 'p-a', reason: 'claim', by: 'p-a' },
    ]);
    // ...and only the holder is ever sent the token, which is the whole
    // security model: no other socket can present it later.
    const mine = facFrames(a);
    expect(mine.at(-1)).toMatchObject({ holder: 'p-a', token: expect.any(String) });
    expect(JSON.stringify(b.sent)).not.toContain(String(mine.at(-1)!.token));
  });

  it('refuses a view-role claim', () => {
    const { room, state } = newRoom();
    const v = makeSocket();
    seedSession(state, v, presence('p-v', 'view'));
    sendFrame(room, v, { kind: 'facilitator', action: 'claim' });
    expect(facFrames(v)).toEqual([]);
  });

  it('refuses a second editor but lets the owner take it back', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    const o = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));
    seedSession(state, o, presence('p-o', 'edit'), true);

    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    sendFrame(room, b, { kind: 'facilitator', action: 'claim' });
    expect(facFrames(b).filter((f) => f.holder === 'p-b')).toEqual([]);

    sendFrame(room, o, { kind: 'facilitator', action: 'claim' });
    expect(facFrames(b).at(-1)).toMatchObject({ holder: 'p-o', reason: 'claim' });
  });

  it('leaves every other op alone: the baton is not an edit permission', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

    sendFrame(room, b, { kind: 'op', op: { kind: 'el', tabId: 't', ops: [] } });
    expect(frames(a).some((f) => f.kind === 'op')).toBe(true);
  });

  it('tells a holder their own state frame carries the token', () => {
    // Without it the holder's own client would read "somebody else is
    // facilitating" off its own baton: a client cannot recognise its presence
    // id, so the token is the only thing that says the baton is theirs.
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    const token = facFrames(a).at(-1)!.token as string;

    sendFrame(room, a, { kind: 'hello', participant: presence('p-a', 'edit') });
    expect(facFrames(a).at(-1)).toMatchObject({ holder: 'p-a', reason: 'state', token });
  });

  it('announces nothing when a refresh brings the baton home', async () => {
    // A reload is not an event. Everybody's badge still has to follow the new
    // presence id, so the frame goes out — as state, which nobody toasts.
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    const token = facFrames(a).at(-1)!.token as string;
    const before = facFrames(b).length;

    const back = makeSocket();
    seedSession(state, back, presence('p-a2', 'edit'));
    sendFrame(room, back, {
      kind: 'hello',
      participant: presence('p-a2', 'edit'),
      facilitatorToken: token,
    });
    expect(facFrames(b).slice(before)).toEqual([
      { kind: 'facilitator', holder: 'p-a2', reason: 'state' },
    ]);
  });

  it('refuses a token whose grace period ran out while the room slept', async () => {
    // The alarm is what normally releases it, and an alarm needs a room. If
    // the DO was evicted first, the next read is what has to notice.
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    const token = facFrames(a).at(-1)!.token as string;
    room.webSocketClose(asWs(a));

    vi.setSystemTime(new Date(Date.now() + 91_000));
    const back = makeSocket();
    seedSession(state, back, presence('p-a2', 'edit'));
    sendFrame(room, back, {
      kind: 'hello',
      participant: presence('p-a2', 'edit'),
      facilitatorToken: token,
    });
    expect(room.facilitator.holder).toBeNull();
    expect(facFrames(back).at(-1)).toMatchObject({ holder: null, reason: 'state' });
    vi.useRealTimers();
  });

  it('gives a refreshing holder their baton back when they present the token', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    const token = facFrames(a).at(-1)!.token as string;

    // The refresh: a brand new socket, a brand new presence id, and the one
    // thing that survived in sessionStorage.
    const back = makeSocket();
    seedSession(state, back, presence('p-a2', 'edit'));
    sendFrame(room, back, {
      kind: 'hello',
      participant: presence('p-a2', 'edit'),
      facilitatorToken: token,
    });
    expect(facFrames(back).at(-1)).toMatchObject({ holder: 'p-a2', token });
  });

  it('ignores a token somebody else guessed', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const thief = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, thief, presence('p-t', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

    sendFrame(room, thief, {
      kind: 'hello',
      participant: presence('p-t', 'edit'),
      facilitatorToken: 'not-the-token',
    });
    // They are told the state, and it is not them.
    expect(facFrames(thief).at(-1)).toMatchObject({ holder: 'p-a', reason: 'state' });
  });

  it('tells a joiner who is facilitating without announcing anything', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

    const late = makeSocket();
    seedSession(state, late, presence('p-l', 'edit'));
    sendFrame(room, late, { kind: 'hello', participant: presence('p-l', 'edit') });
    expect(facFrames(late)).toEqual([{ kind: 'facilitator', holder: 'p-a', reason: 'state' }]);
  });

  it('starts a grace clock when the holder leaves, and releases when it fires', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });

    room.webSocketClose(asWs(a));
    // Still theirs: a refresh and a dropped connection look identical here.
    expect(state.alarms).toHaveLength(1);
    expect(room.facilitator.holder).toBe('p-a');

    vi.setSystemTime(new Date(Date.now() + 91_000));
    await room.alarm();
    expect(room.facilitator.holder).toBeNull();
    expect(facFrames(b).at(-1)).toMatchObject({ holder: null, reason: 'left' });
    vi.useRealTimers();
  });

  it('does nothing on an alarm whose holder came back', async () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    sendFrame(room, a, { kind: 'facilitator', action: 'claim' });
    const token = facFrames(a).at(-1)!.token as string;
    room.webSocketClose(asWs(a));

    const back = makeSocket();
    seedSession(state, back, presence('p-a2', 'edit'));
    sendFrame(room, back, {
      kind: 'hello',
      participant: presence('p-a2', 'edit'),
      facilitatorToken: token,
    });

    await room.alarm();
    expect(room.facilitator.holder).toBe('p-a2');
  });
});

describe('DocumentRoom multiplayer telemetry (docs/specs/017-telemetry/telemetry.md)', () => {
  // Telemetry on, with every event the room posts to the telemetry service recorded.
  function envWithRows(): { env: Env; rows: TelemetryWireEvent[] } {
    return { env: { ...TELEMETRY_ON } as unknown as Env, rows: captureTelemetry() };
  }

  function join(room: DocumentRoom, name: string): FakeSocket {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    sendFrame(room, ws, { kind: 'hello', participant: { id: name, name, color: '#000' } });
    return ws;
  }

  const multiplayerRows = (rows: TelemetryWireEvent[]) =>
    rows.filter(
      (r) => r.category === 'Document' && r.action === 'Used' && r.type === 'Multiplayer',
    );

  it('counts a five-person session once, not once per participant', async () => {
    const { env, rows } = envWithRows();
    const room = new DocumentRoom(makeState() as unknown as DurableObjectState, env);
    join(room, 'a');
    await Promise.resolve();
    expect(multiplayerRows(rows)).toHaveLength(0);
    for (const name of ['b', 'c', 'd', 'e']) join(room, name);
    await Promise.resolve();
    expect(multiplayerRows(rows)).toHaveLength(1);
  });

  it('counts a new session once the room has emptied and filled again', async () => {
    const { env, rows } = envWithRows();
    const state = makeState();
    const room = new DocumentRoom(state as unknown as DurableObjectState, env);
    join(room, 'a');
    join(room, 'b');
    // Everybody leaves: the runtime drops closed sockets from the set.
    state.sockets.length = 0;
    join(room, 'c');
    join(room, 'd');
    await Promise.resolve();
    expect(multiplayerRows(rows)).toHaveLength(2);
  });

  it('writes nothing when telemetry is off', async () => {
    const { env, rows } = envWithRows();
    const room = new DocumentRoom(makeState() as unknown as DurableObjectState, {
      ...env,
      TELEMETRY_ENABLED: undefined,
    });
    join(room, 'a');
    join(room, 'b');
    await Promise.resolve();
    expect(rows).toHaveLength(0);
  });
});

describe('DocumentRoom freeing a selection lock (docs/specs/007-editor/editor-app.md + docs/specs/012-collaboration/facilitator.md)', () => {
  // Sent frames as the fake socket recorded them.
  const framesOf = (ws: FakeSocket) => ws.sent.map((raw) => JSON.parse(raw) as { kind: string });
  const released = (ws: FakeSocket) => framesOf(ws).filter((f) => f.kind === 'selection-released');

  function room3() {
    const { room, state } = newRoom();
    const host = makeSocket();
    const holder = makeSocket();
    const bystander = makeSocket();
    seedSession(state, host, presence('host', 'edit'));
    seedSession(state, holder, presence('holder', 'edit'));
    seedSession(state, bystander, presence('bystander', 'edit'));
    return { room, host, holder, bystander };
  }

  const unlock = (target = 'holder', elementId = 'el-1') => ({
    kind: 'facilitator',
    action: 'unlock',
    target,
    elementId,
  });

  it('tells the holder alone, and nobody else', () => {
    // The addressing IS the delivery: a client is never told its own presence
    // id (docs/specs/015-api/public-api-and-tokens.md §6), so a broadcast naming a target would reach nobody able
    // to recognise itself in it.
    const { room, host, holder, bystander } = room3();
    sendFrame(room, host, unlock());
    expect(released(holder)).toEqual([
      { kind: 'selection-released', elementId: 'el-1', by: 'host' },
    ]);
    expect(released(bystander)).toEqual([]);
    expect(released(host)).toEqual([]);
  });

  it('refuses a view-role visitor, even while nobody is facilitating', () => {
    const { room, state } = newRoom();
    const viewer = makeSocket();
    const holder = makeSocket();
    seedSession(state, viewer, presence('viewer', 'view'));
    seedSession(state, holder, presence('holder', 'edit'));
    sendFrame(room, viewer, unlock());
    expect(released(holder)).toEqual([]);
  });

  it('refuses somebody who is not running the session', () => {
    const { room, host, holder, bystander } = room3();
    // Give the baton to `host`, then have a bystander try to use it.
    sendFrame(room, host, { kind: 'facilitator', action: 'claim' });
    sendFrame(room, bystander, unlock());
    expect(released(holder)).toEqual([]);
  });

  it('lets the facilitator use it once they hold the baton', () => {
    const { room, host, holder } = room3();
    sendFrame(room, host, { kind: 'facilitator', action: 'claim' });
    sendFrame(room, host, unlock());
    expect(released(holder)).toHaveLength(1);
  });

  it("lets a tab-scoped editor free a hold on its own tab only, never on one it can't reach", () => {
    const { room, state } = newRoom();
    const scoped = makeSocket();
    const onOther = makeSocket();
    const onMine = makeSocket();
    seedSession(state, scoped, presence('scoped', 'edit'));
    (scoped.attachment as { tabScope?: string }).tabScope = 't1';
    seedSession(state, onOther, { ...presence('other', 'edit'), tabId: 't2' });
    seedSession(state, onMine, { ...presence('mine', 'edit'), tabId: 't1' });
    sendFrame(room, scoped, unlock('other'));
    sendFrame(room, scoped, unlock('mine'));
    expect(released(onOther)).toEqual([]);
    expect(released(onMine)).toEqual([
      { kind: 'selection-released', elementId: 'el-1', by: 'scoped' },
    ]);
  });

  it('ignores an unlock aimed at yourself', () => {
    const { room, host } = room3();
    sendFrame(room, host, unlock('host'));
    expect(released(host)).toEqual([]);
  });

  it('ignores a target who has already left, silently', () => {
    // Answering would tell a peer which presence ids are live.
    const { room, host, holder, bystander } = room3();
    sendFrame(room, host, unlock('ghost'));
    expect(released(holder)).toEqual([]);
    expect(released(bystander)).toEqual([]);
    expect(released(host)).toEqual([]);
  });

  it('ignores a missing or empty elementId', () => {
    const { room, host, holder } = room3();
    sendFrame(room, host, { kind: 'facilitator', action: 'unlock', target: 'holder' });
    sendFrame(room, host, unlock('holder', ''));
    expect(released(holder)).toEqual([]);
  });

  it('moves no baton — it uses one', () => {
    const { room, host, holder } = room3();
    sendFrame(room, host, unlock());
    // A facilitator frame would have gone out had the baton changed hands.
    expect(framesOf(holder).some((f) => f.kind === 'facilitator')).toBe(false);
  });
});

describe('DocumentRoom collaboration ledger (docs/specs/012-collaboration/collab-race-hardening.md phase 3)', () => {
  function editor(room: DocumentRoom) {
    const ws = makeSocket();
    room.acceptSession(asWs(ws), 'edit');
    sendFrame(room, ws, { kind: 'hello', participant: { id: 'e', name: 'E', color: '#000' } });
    return ws;
  }
  // One notice board note unpinned, a multi-writer change a room records (the `notice-unpin` delta).
  const answer = (noteId: string) => ({
    kind: 'op',
    op: {
      kind: 'el-delta',
      tabId: 't1',
      elementId: 'card',
      delta: { kind: 'notice-unpin', noteId, by: 'e' },
    },
  });
  const ledger = async (room: DocumentRoom, epoch = room.epoch) =>
    (await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${epoch}`))).json();

  it('records each answer with the seq it took, and serves the tab ledger', async () => {
    const { room } = newRoom();
    const ws = editor(room);
    sendFrame(room, ws, answer('a'));
    sendFrame(room, ws, answer('b'));
    const body = (await ledger(room)) as {
      elements: Record<string, { notes: { unpins: Record<string, { seq: number }> } }>;
    };
    expect(body.elements.card!.notes.unpins).toEqual({
      a: { by: 'e', seq: 1 },
      b: { by: 'e', seq: 2 },
    });
  });

  // docs/specs/009-elements/social-pieces.md "The author is the sender's", "Trust" (Work Tracker 624): a note and a
  // score posted under someone else's name are stored, and relayed, under the sender's own.
  it("stores and relays a pinned note's author and a posted score's name as the sender's, not the frame's", async () => {
    const { room } = newRoom();
    const ws = makeSocket();
    // Ann's name is her profile's, as the api stamped it on the upgrade; her hello claims another.
    room.acceptSession(
      asWs(ws),
      'participate',
      false,
      null,
      null,
      'tag-ann',
      'adder-ann',
      null,
      null,
      null,
      null,
      'Ann',
    );
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'p', name: 'Their Boss', color: '#000' },
    });
    const peer = editor(room);
    peer.sent.length = 0;
    const note = { id: 'n1', text: 'Lunch?', author: 'Their Boss', by: 'adder-ann', at: 1 };
    const score = { id: 's1', name: 'Their Boss', score: 50, ms: 2000, by: 'adder-ann', at: 1 };
    const delta = (elementId: string, d: unknown) => ({
      kind: 'op',
      op: { kind: 'el-delta', tabId: 't1', elementId, delta: d },
    });
    sendFrame(room, ws, delta('board', { kind: 'notice-pin', note }));
    sendFrame(room, ws, delta('machine', { kind: 'arcade-score', score }));
    const body = (await ledger(room)) as {
      elements: Record<
        string,
        {
          notes?: { pins: Record<string, { note: { author: string } }> };
          arcade?: { scores: Record<string, { score: { name: string } }> };
        }
      >;
    };
    expect(body.elements.board!.notes!.pins.n1!.note.author).toBe('Ann');
    expect(body.elements.machine!.arcade!.scores.s1!.score.name).toBe('Ann');
    const relayed = receivedOf(peer, 'op').map(
      (m) => (m.op as { delta: { note?: { author: string }; score?: { name: string } } }).delta,
    );
    expect(relayed.map((d) => d.note?.author ?? d.score?.name)).toEqual(['Ann', 'Ann']);
  });

  it('serves nothing to a cursor from another epoch', async () => {
    const { room } = newRoom();
    sendFrame(room, editor(room), answer('a'));
    expect(await ledger(room, 'some-other-epoch')).toEqual({ elements: {} });
  });

  // liveworkspace/docs/specs/002-architecture/architecture.md "A room's collaboration ledger".
  const DAY = 24 * 60 * 60 * 1000;
  const since = async (room: DocumentRoom, seq: number) =>
    (
      await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${room.epoch}&since=${seq}`))
    ).json();
  const elementIds = (body: unknown) => Object.keys((body as { elements: object }).elements);
  // A woken room whose daily upkeep is due, `days` on.
  async function upkeepAfter(state: FakeState, days: number) {
    vi.setSystemTime(Date.now() + days * DAY);
    state.store.set('maintenance-at', Date.now() - 1);
    const woken = new DocumentRoom(state as unknown as DurableObjectState);
    await state.gate;
    vi.spyOn(console, 'info').mockImplementation(() => {});
    await woken.alarm();
    return woken;
  }

  it('hands a save only the entries it could merge', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { room } = newRoom();
      sendFrame(room, editor(room), answer('a'));
      expect(elementIds(await since(room, 0))).toEqual(['card']);
      // Seen, but changed today: still handed over.
      expect(elementIds(await since(room, 1))).toEqual(['card']);
      vi.setSystemTime(Date.now() + 2 * DAY);
      expect(await since(room, 1)).toEqual({ elements: {} });
      expect(elementIds(await since(room, 0))).toEqual(['card']);
      // No cursor, or a malformed one: the whole tab.
      expect(elementIds(await ledger(room))).toEqual(['card']);
      const odd = await room.fetch(
        new Request(`https://room/ledger?tab=t1&epoch=${room.epoch}&since=-1`),
      );
      expect(elementIds(await odd.json())).toEqual(['card']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cuts in its daily upkeep what nobody has touched for 30 days, after a wake too', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { room, state } = newRoom();
      const ws = editor(room);
      sendFrame(room, ws, answer('a'));
      await room.ledger.settled();
      const woken = await upkeepAfter(state, 40);
      expect(await ledger(woken)).toEqual({ elements: {} });
      expect(state.store.get('ledger-floor')).toBe(1);
      // A save whose cursor is older than the cut is logged.
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await since(woken, 0);
      expect(warn).toHaveBeenCalledWith('[ledger] stale cursor', {
        tabId: 't1',
        since: 0,
        floor: 1,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('logs a failed upkeep and still finishes it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { state } = newRoom();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const list = state.storage.list;
      state.storage.list = (opts) =>
        opts.prefix === 'ledger:' ? Promise.reject(new Error('storage down')) : list(opts);
      await upkeepAfter(state, 1);
      expect(warn).toHaveBeenCalledWith('[ledger] upkeep failed', { error: 'Error: storage down' });
      expect(state.store.get('maintenance-at')).toBeGreaterThan(Date.now());
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not record a view-role sender (the op is refused before it)', async () => {
    const { room } = newRoom();
    const viewer = makeSocket();
    room.acceptSession(asWs(viewer), 'view');
    sendFrame(room, viewer, { kind: 'hello', participant: { id: 'v', name: 'V', color: '#000' } });
    sendFrame(room, viewer, answer('v'));
    expect(await ledger(room)).toEqual({ elements: {} });
  });
});

describe('DocumentRoom worker mutations (docs/specs/012-collaboration/collab-race-hardening.md)', () => {
  it('sequences a worker-made comment into the stream for everybody', async () => {
    const { room } = newRoom();
    const peer = makeSocket();
    room.acceptSession(asWs(peer), 'edit');
    sendFrame(room, peer, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#000' } });
    peer.sent.length = 0;
    const op = {
      kind: 'el-delta',
      tabId: 't1',
      elementId: 'card',
      delta: { kind: 'comment-remove', commentId: 'c1' },
    };
    const res = await room.fetch(
      new Request('https://room/mutation', { method: 'POST', body: JSON.stringify({ op }) }),
    );
    expect(res.status).toBe(204);
    expect(received(peer).at(-1)).toMatchObject({
      kind: 'op',
      from: 'system',
      op,
      seq: 1,
      epoch: room.epoch,
    });
  });

  it('accepts nothing but an element delta', async () => {
    const { room } = newRoom();
    const res = await room.fetch(
      new Request('https://room/mutation', {
        method: 'POST',
        body: JSON.stringify({ op: { kind: 'tab', tabId: 't1', tab: {} } }),
      }),
    );
    expect(res.status).toBe(400);
  });
});

describe('DocumentRoom comment author ids (docs/specs/012-collaboration/collab-race-hardening.md)', () => {
  it('strips them from every op it relays, whatever a client sent', () => {
    const { room } = newRoom();
    const editor = makeSocket();
    const peer = makeSocket();
    room.acceptSession(asWs(editor), 'edit');
    room.acceptSession(asWs(peer), 'edit');
    sendFrame(room, editor, { kind: 'hello', participant: { id: 'e', name: 'Ed', color: '#000' } });
    sendFrame(room, peer, { kind: 'hello', participant: { id: 'p', name: 'P', color: '#111' } });
    const comment = {
      id: 'c',
      text: 'hi',
      createdAt: 1,
      authorName: 'Boss',
      authorColor: '#fff',
      authorId: 'owner-secret',
    };
    sendFrame(room, editor, {
      kind: 'op',
      op: {
        kind: 'el',
        tabId: 't',
        op: {
          kind: 'update',
          element: {
            id: 'a',
            type: 'shape',
            shape: 'signpost',
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            commentThread: { comments: [comment], resolved: false },
          },
        },
      },
    });
    const received = peer.sent.join('\n');
    expect(received).not.toContain('owner-secret');
    // A comment delta is dropped at the op gate (not-in-livehuddle.md "Comments, actions, links and notes").
  });
});

// docs/specs/013-workspace/tab-scoped-share-links.md, Realtime. A session admitted on a link scoped to tab
// t2 receives nothing about t1, can't change t1, and is shut out when its
// link is revoked or rescoped.
describe('DocumentRoom tab-scoped sessions', () => {
  function scopedSession(
    state: FakeState,
    ws: FakeSocket & { closed?: [number, string] },
    p: ParticipantPresence,
    tabScope: string | null,
    shareCode: string | null = null,
  ) {
    ws.attachment = {
      presenceId: p.id,
      verifiedRole: p.role,
      presence: p,
      isOwner: false,
      tabScope,
      shareCode,
    };
    (ws as unknown as { close: (code: number, reason: string) => void }).close = (code, reason) => {
      ws.closed = [code, reason];
    };
    state.sockets.push(asWs(ws));
  }
  const ops = (ws: FakeSocket) => receivedOf(ws, 'op').map((m) => m.op);

  it('keeps another tab out of a scoped session and lets its own through', () => {
    const { room, state } = newRoom();
    const owner = makeSocket();
    const scoped = makeSocket();
    scopedSession(state, owner, presence('p-o', 'edit'), null);
    scopedSession(state, scoped, presence('p-s', 'view'), 't2');
    sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't1', op: { type: 'x' } } });
    sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't2', op: { type: 'y' } } });
    expect(ops(scoped)).toEqual([{ kind: 'el', tabId: 't2', op: { type: 'y' } }]);
  });

  it('hands a scoped session a redacted document-meta', () => {
    const { room, state } = newRoom();
    const owner = makeSocket();
    const scoped = makeSocket();
    scopedSession(state, owner, presence('p-o', 'edit'), null);
    scopedSession(state, scoped, presence('p-s', 'view'), 't2');
    sendFrame(room, owner, {
      kind: 'op',
      op: {
        kind: 'document-meta',
        name: 'Plan',
        tabs: [
          { id: 't1', name: 'Pricing', orderIndex: 0 },
          { id: 't2', name: 'Roadmap', orderIndex: 1 },
        ],
      },
    });
    expect(ops(scoped)[0]).toHaveProperty(['tabs', 0], {
      id: 't1',
      name: '',
      orderIndex: 0,
      outOfScope: true,
    });
  });

  it('refuses a scoped session changing another tab, or the document', () => {
    const { room, state } = newRoom();
    const owner = makeSocket();
    const scoped = makeSocket();
    scopedSession(state, owner, presence('p-o', 'edit'), null);
    scopedSession(state, scoped, presence('p-s', 'edit'), 't2');
    sendFrame(room, scoped, { kind: 'op', op: { kind: 'el', tabId: 't1', op: {} } });
    sendFrame(room, scoped, { kind: 'op', op: { kind: 'document-meta', name: 'x', tabs: [] } });
    expect(ops(owner)).toEqual([]);
    sendFrame(room, scoped, { kind: 'op', op: { kind: 'el', tabId: 't2', op: {} } });
    expect(ops(owner)).toEqual([{ kind: 'el', tabId: 't2', op: {} }]);
  });

  it('filters the catch-up replay the same way', () => {
    const { room, state } = newRoom();
    const owner = makeSocket();
    scopedSession(state, owner, presence('p-o', 'edit'), null);
    sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't1', op: {} } });
    sendFrame(room, owner, { kind: 'op', op: { kind: 'el', tabId: 't2', op: {} } });
    const scoped = makeSocket();
    scopedSession(state, scoped, presence('p-s', 'view'), 't2');
    sendFrame(room, scoped, { kind: 'sync', epoch: null, lastSeq: 0 });
    const catchup = receivedOf(scoped, 'catchup')[0]!;
    expect(catchup.ops.map((o) => ('tabId' in o.op ? o.op.tabId : undefined))).toEqual(['t2']);
  });

  for (const kind of ['share-revoked', 'share-rescoped']) {
    it(`closes the sockets a ${kind} code admitted, after telling them`, async () => {
      const { room, state } = newRoom();
      const holder = makeSocket() as FakeSocket & { closed?: [number, string] };
      const other = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, holder, presence('p-h', 'view'), 't2', 'CODE2345');
      scopedSession(state, other, presence('p-x', 'view'), null, 'OTHER234');
      await room.fetch(
        new Request('https://room/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: { kind, code: 'CODE2345' } }),
        }),
      );
      expect(ops(holder)).toEqual([{ kind, code: 'CODE2345' }]);
      expect(holder.closed?.[0]).toBe(4003);
      expect(other.closed).toBeUndefined();
    });
  }

  it('closes every socket with 4004 when the document is trashed, after telling them', async () => {
    // docs/specs/013-workspace/trash.md: open sessions end the moment the
    // document goes to the Trash, each told why.
    const { room, state } = newRoom();
    const owner = makeSocket() as FakeSocket & { closed?: [number, string] };
    const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
    scopedSession(state, owner, presence('p-o', 'edit'), null);
    scopedSession(state, visitor, presence('p-v', 'view'), 't2', 'CODE2345');
    await room.fetch(
      new Request('https://room/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: { kind: 'document-trashed' } }),
      }),
    );
    for (const ws of [owner, visitor]) {
      expect(ops(ws)).toEqual([{ kind: 'document-trashed' }]);
      expect(ws.closed).toEqual([4004, 'document-trashed']);
    }
  });

  // docs/specs/015-api/api.md "Access changes end the sessions they affect": the api's internal
  // /close-sessions ends only the matched sessions, with 4005, and broadcasts nothing.
  describe('POST /close-sessions', () => {
    const TAG = 'a'.repeat(64);
    const closeSessions = (room: DocumentRoom, body: unknown) =>
      room.fetch(
        new Request('https://room/close-sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );

    it('closes every share-code session when a password is set, keeping the owner and team', async () => {
      const { room, state } = newRoom();
      const owner = makeSocket() as FakeSocket & { closed?: [number, string] };
      const member = makeSocket() as FakeSocket & { closed?: [number, string] };
      const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
      const scopedVisitor = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      scopedSession(state, member, presence('p-m', 'edit'), null);
      scopedSession(state, visitor, presence('p-v', 'edit'), null, 'CODE2345');
      scopedSession(state, scopedVisitor, presence('p-s', 'view'), 't2', 'OTHER234');
      const res = await closeSessions(room, { match: 'share-code' });
      expect(res.status).toBe(204);
      expect(visitor.closed).toEqual([4005, 'access-changed']);
      expect(scopedVisitor.closed).toEqual([4005, 'access-changed']);
      expect(owner.closed).toBeUndefined();
      expect(member.closed).toBeUndefined();
      // Nobody is told: the close is the whole message.
      for (const ws of [owner, member]) expect(ops(ws)).toEqual([]);
    });

    // one-explorer.md "Archived from elsewhere while open" (Work Tracker 1242): the owner's, a teammate's and a link
    // visitor's sockets all close with 4010, and nobody is sent anything first.
    it('closes every session with 4010 when the item is archived, telling nobody', async () => {
      const { room, state } = newRoom();
      const owner = makeSocket() as FakeSocket & { closed?: [number, string] };
      const member = makeSocket() as FakeSocket & { closed?: [number, string] };
      const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, owner, presence('p-o', 'edit'), null);
      scopedSession(state, member, presence('p-m', 'view'), null);
      scopedSession(state, visitor, presence('p-v', 'edit'), 't2', 'CODE2345');
      const res = await closeSessions(room, { match: 'archived' });
      expect(res.status).toBe(204);
      for (const ws of [owner, member, visitor]) {
        expect(ws.closed).toEqual([4010, 'item-archived']);
        expect(ops(ws)).toEqual([]);
      }
    });

    it("closes only the departed member's sessions by their person tag", async () => {
      const { room, state } = newRoom();
      const gone = makeSocket() as FakeSocket & { closed?: [number, string] };
      const stays = makeSocket() as FakeSocket & { closed?: [number, string] };
      const untagged = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, gone, presence('p-g', 'edit'), null);
      scopedSession(state, stays, presence('p-s', 'edit'), null);
      scopedSession(state, untagged, presence('p-u', 'view'), null, 'CODE2345');
      Object.assign(gone.attachment as object, { personTag: TAG });
      Object.assign(stays.attachment as object, { personTag: 'b'.repeat(64) });
      await closeSessions(room, { match: 'person', personTag: TAG });
      expect(gone.closed).toEqual([4005, 'access-changed']);
      expect(stays.closed).toBeUndefined();
      expect(untagged.closed).toBeUndefined();
    });

    // livehuddle has no workbenches (docs/specs/002-project-scope/not-in-livehuddle.md): no session carries a
    // pairing, so the shared `workbench` match closes nobody.
    it('closes nobody for a workbench pairing', async () => {
      const PAIRING = '3f1c9a2e-7b4d-4c8e-9a1f-2b3c4d5e6f70';
      const { room, state } = newRoom();
      const person = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, person, presence('p-p', 'edit'), null);
      Object.assign(person.attachment as object, { personTag: TAG });
      expect((await closeSessions(room, { match: 'workbench', pairingId: PAIRING })).status).toBe(
        204,
      );
      expect(person.closed).toBeUndefined();
    });

    // docs/specs/015-api/public-api-and-tokens.md "Revoking a token": only the sockets the revoked token's room
    // tickets opened close, with 4005; another token's view and a person's session stay open.
    it("closes a revoked token's sockets, and leaves another token's and a person's open", async () => {
      const TOKEN = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
      const OTHER = '00000000-0000-4000-8000-000000000000';
      const { room } = newRoom();
      type Closable = FakeSocket & { closed?: [number, string] };
      const closable = (): Closable => {
        const ws = makeSocket() as Closable;
        (ws as unknown as { close: (code: number, reason: string) => void }).close = (
          code,
          reason,
        ) => {
          ws.closed = [code, reason];
        };
        return ws;
      };
      const [revoked, other, person] = [closable(), closable(), closable()] as [
        Closable,
        Closable,
        Closable,
      ];
      // As the upgrade admits a token's view (X-Verified-Api-Token, room-session.ts `apiToken`).
      const watch = (ws: Closable, token: string) =>
        room.acceptSession(
          asWs(ws),
          'view',
          false,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          false,
          token,
        );
      watch(revoked, TOKEN);
      watch(other, OTHER);
      room.acceptSession(asWs(person), 'edit');
      expect((revoked.attachment as { apiToken?: string }).apiToken).toBe(TOKEN);
      expect((await closeSessions(room, { match: 'token', tokenId: TOKEN })).status).toBe(204);
      expect(revoked.closed).toEqual([4005, 'access-changed']);
      expect(other.closed).toBeUndefined();
      expect(person.closed).toBeUndefined();
    });

    it('400s a match it does not know, closing nobody', async () => {
      const { room, state } = newRoom();
      const visitor = makeSocket() as FakeSocket & { closed?: [number, string] };
      scopedSession(state, visitor, presence('p-v', 'view'), null, 'CODE2345');
      for (const body of [{}, { match: 'everyone' }, { match: 'person', personTag: 'short' }]) {
        expect((await closeSessions(room, body)).status).toBe(400);
      }
      expect(visitor.closed).toBeUndefined();
    });
  });

  it('pins the scope and code on the session at admission', () => {
    const { room } = newRoom();
    const ws = makeSocket();
    (room as unknown as { state: { acceptWebSocket: () => void } }).state.acceptWebSocket =
      () => {};
    room.acceptSession(asWs(ws), 'view', false, 't2', 'CODE2345');
    expect(ws.attachment).toMatchObject({ tabScope: 't2', shareCode: 'CODE2345' });
  });
});

// Agent changesets (docs/specs/024-agents/agent-changesets.md "What the room does").
describe('DocumentRoom and agent changesets', () => {
  const changeset = {
    kind: 'changeset',
    tabId: 't1',
    id: 'cs_0000000001',
    rev: 2,
    prevRev: null,
    author: { name: 'Webber', color: '#0ea5e9' },
    counts: { added: 1, changed: 0, removed: 0 },
    elementOps: [
      {
        kind: 'add',
        at: 0,
        element: { id: 'b', type: 'shape', shape: 'signpost', x: 0, y: 0, width: 1, height: 1 },
      },
    ],
  };
  function join(
    room: DocumentRoom,
    id: string,
    personTag: string | null = null,
    role: 'edit' | 'view' = 'edit',
  ) {
    const ws = makeSocket();
    // The name the api stamped from the person's profile; the hello's is never read.
    const named = `Name ${id}`;
    room.acceptSession(
      asWs(ws),
      role,
      false,
      null,
      null,
      personTag,
      null,
      null,
      null,
      null,
      null,
      named,
    );
    sendFrame(room, ws, { kind: 'hello', participant: { id, name: 'forged', color: '#abc' } });
    ws.sent.length = 0;
    return ws;
  }
  const presenceIdOf = (ws: FakeSocket) => (ws.attachment as { presenceId: string }).presenceId;
  const mutation = (op: unknown) =>
    new Request('https://room/mutation', { method: 'POST', body: JSON.stringify({ op }) });
  const selections = async (room: DocumentRoom, query: string) =>
    await (
      await room.fetch(new Request(`https://room/selections?${query}`))
    ).json<{
      selections: unknown[];
    }>();

  it('sequences a changeset in one slot for everybody, outside the ledger', async () => {
    const { room, state } = newRoom();
    const peer = join(room, 'p');
    expect((await room.fetch(mutation(changeset))).status).toBe(204);
    expect(received(peer).at(-1)).toMatchObject({
      kind: 'op',
      from: 'system',
      op: changeset,
      seq: 1,
    });
    expect(room.opLog).toHaveLength(1);
    expect([...state.store.keys()].some((k) => k.startsWith('ledger:'))).toBe(false);
  });

  it('sequences the tab-meta of a tab rename the api made', async () => {
    const { room } = newRoom();
    const peer = join(room, 'p');
    const meta = { kind: 'tab-meta', tabId: 't1', patch: { name: 'Renamed' } };
    expect((await room.fetch(mutation(meta))).status).toBe(204);
    expect(received(peer).at(-1)).toMatchObject({ from: 'system', op: meta });
  });

  it('sequences the document-meta of a document rename the api made, and refuses other kinds', async () => {
    const { room } = newRoom();
    const peer = join(room, 'p');
    const meta = {
      kind: 'document-meta',
      name: 'Shop v2',
      tabs: [{ id: 't1', name: 'Main', orderIndex: 0 }],
    };
    expect((await room.fetch(mutation(meta))).status).toBe(204);
    expect(received(peer).at(-1)).toMatchObject({ from: 'system', op: meta });
    expect((await room.fetch(mutation({ kind: 'tab', tabId: 't1' }))).status).toBe(400);
  });

  it('never relays a changeset from a client socket', () => {
    const { room } = newRoom();
    const sender = join(room, 's');
    const peer = join(room, 'p');
    sendFrame(room, sender, { kind: 'op', op: changeset });
    expect(peer.sent).toEqual([]);
  });

  it("answers every selection on the tab, any role, marking the agent owner's own", async () => {
    const { room } = newRoom();
    const owner = join(room, 'o', 'tag-owner');
    const viewer = join(room, 'v', null, 'view');
    join(room, 'idle');
    sendFrame(room, owner, {
      kind: 'op',
      op: { kind: 'select', elementId: 'a', tabId: 't1', elementIds: ['a', 'b'] },
    });
    sendFrame(room, viewer, { kind: 'op', op: { kind: 'select', elementId: 'c', tabId: 't1' } });
    await Promise.resolve();
    expect((await selections(room, 'tab=t1&person=tag-owner')).selections).toEqual([
      { elementIds: ['a', 'b'], name: 'Name o', color: '#abc', mine: true },
      { elementIds: ['c'], name: 'Name v', color: '#abc', mine: false },
    ]);
    expect((await selections(room, 'tab=t2&person=tag-owner')).selections).toEqual([]);
  });

  it('forgets a selection when it clears or its socket closes', async () => {
    const { room, state } = newRoom();
    const a = join(room, 'a');
    const b = join(room, 'b');
    sendFrame(room, a, { kind: 'op', op: { kind: 'select', elementId: 'x', tabId: 't1' } });
    sendFrame(room, b, { kind: 'op', op: { kind: 'select', elementId: 'y', tabId: 't1' } });
    await Promise.resolve();
    sendFrame(room, a, { kind: 'op', op: { kind: 'select', elementId: null, tabId: 't1' } });
    room.webSocketClose(asWs(b));
    await Promise.resolve();
    expect(state.store.has(`selection:${presenceIdOf(a)}`)).toBe(false);
    expect(state.store.has(`selection:${presenceIdOf(b)}`)).toBe(false);
  });

  it('refuses a selections query without a tab', async () => {
    const { room } = newRoom();
    expect((await room.fetch(new Request('https://room/selections'))).status).toBe(400);
  });

  it('pins the verified person tag on the session from the upgrade, never from a client', () => {
    const { room } = newRoom();
    const ws = join(room, 'o', 'tag-owner');
    expect((ws.attachment as { personTag?: string }).personTag).toBe('tag-owner');
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: 'o', name: 'O', color: '#000', personTag: 'forged' },
    });
    expect((ws.attachment as { personTag?: string }).personTag).toBe('tag-owner');
  });
});

describe('DocumentRoom agent presence (docs/specs/024-agents/agent-presence.md)', () => {
  const body = (over: Record<string, unknown> = {}) => ({
    tokenId: 'tok_1',
    tabId: 't1',
    personTag: 'p-webber',
    shareCode: null,
    name: 'Webber',
    color: '#3b82f6',
    role: 'edit',
    status: 'adding payment service',
    focus: ['n3'],
    ttlMs: 30_000,
    mode: 'set',
    ...over,
  });
  const put = (room: DocumentRoom, b: unknown) =>
    room.fetch(new Request('https://room/presence', { method: 'PUT', body: JSON.stringify(b) }));
  const del = (room: DocumentRoom, query: string) =>
    room.fetch(new Request(`https://room/presence${query}`, { method: 'DELETE' }));
  const lastAgents = (ws: FakeSocket) => {
    const frames = ws.sent
      .map((s) => JSON.parse(s) as { kind: string; agents?: unknown[] })
      .filter((f) => f.kind === 'presence');
    return frames.at(-1)?.agents;
  };

  it('sends each session the agent with joins and self, apart from participants', async () => {
    const { room, state } = newRoom();
    const owner = makeSocket();
    const ada = makeSocket();
    seedSession(state, owner, presence('p-owner', 'edit'));
    (owner.attachment as { personTag?: string }).personTag = 'p-webber';
    seedSession(state, ada, presence('p-ada', 'edit'));
    const res = await put(room, body());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ created: true });
    expect(lastAgents(ada)).toEqual([
      expect.objectContaining({
        name: 'Webber',
        status: 'adding payment service',
        focus: ['n3'],
        joins: ['p-owner'],
        person: 0,
      }),
    ]);
    expect(lastAgents(owner)).toEqual([expect.objectContaining({ joins: [], self: true })]);
    const frame = JSON.parse(ada.sent.at(-1)!) as { participants: { id: string }[] };
    expect(frame.participants.map((p) => p.id)).toEqual(['p-owner']);
    expect(ada.sent.at(-1)).not.toMatch(/tok_1|p-webber/);
  });

  it('refreshes without a frame, refuses a bad body, and clears with a frame', async () => {
    const { room, state } = newRoom();
    const ada = makeSocket();
    seedSession(state, ada, presence('p-ada', 'edit'));
    await put(room, body());
    const sent = ada.sent.length;
    expect((await put(room, body({ mode: 'refresh' }))).status).toBe(200);
    expect(ada.sent.length).toBe(sent);
    expect((await put(room, { tokenId: 'x' })).status).toBe(400);
    expect((await del(room, '?tab=t1')).status).toBe(400);
    expect(await (await del(room, '?token=tok_1&tab=t1')).json()).toEqual({ cleared: true });
    expect(lastAgents(ada)).toEqual([]);
    expect(await (await del(room, '?token=tok_1&tab=t1')).json()).toEqual({ cleared: false });
  });

  it('refuses a new entry past the room’s cap', async () => {
    const { room } = newRoom();
    for (let i = 0; i < 32; i += 1) await put(room, body({ tokenId: `tok_${i}` }));
    const full = await put(room, body({ tokenId: 'tok_over' }));
    expect(full.status).toBe(409);
    expect(await full.json()).toEqual({ error: 'agent_presence_full' });
  });

  it('arms the alarm at the earliest expiry, sweeps on it, and clears the alarm when nothing is left', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(1_000_000));
    const { room, state } = newRoom();
    const ada = makeSocket();
    seedSession(state, ada, presence('p-ada', 'edit'));
    await put(room, body({ ttlMs: 5_000 }));
    expect(state.alarms.at(-1)).toBe(1_005_000);
    vi.setSystemTime(new Date(1_006_000));
    await room.alarm();
    expect(lastAgents(ada)).toEqual([]);
    expect(state.alarms.at(-1)).toBeNull();
    vi.useRealTimers();
  });

  it('leaves an expired entry out of a frame before the alarm fires', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2_000_000));
    const { room, state } = newRoom();
    const ada = makeSocket();
    seedSession(state, ada, presence('p-ada', 'edit'));
    await put(room, body({ ttlMs: 1_000 }));
    vi.setSystemTime(new Date(2_002_000));
    room.broadcastPresence();
    expect(lastAgents(ada)).toEqual([]);
    vi.useRealTimers();
  });

  it('clears every entry when the document is trashed, and a link’s entries when it is revoked', async () => {
    const { room, state } = newRoom();
    const ada = makeSocket();
    seedSession(state, ada, presence('p-ada', 'edit'), true);
    await put(room, body({ tokenId: 'tok_a', shareCode: 'CODE' }));
    await put(room, body({ tokenId: 'tok_b' }));
    const broadcast = (op: unknown) =>
      room.fetch(
        new Request('https://room/broadcast', { method: 'POST', body: JSON.stringify({ op }) }),
      );
    await broadcast({ kind: 'share-revoked', code: 'CODE' });
    expect(room.agents.live().map((r) => r.tokenId)).toEqual(['tok_b']);
    await broadcast({ kind: 'share-rescoped', code: 'OTHER' });
    expect(room.agents.live()).toHaveLength(1);
    await broadcast({ kind: 'document-trashed' });
    expect(room.agents.live()).toEqual([]);
  });

  it('restores entries after a wake', async () => {
    const state = makeState();
    const room = new DocumentRoom(state as unknown as DurableObjectState);
    await put(room, body());
    const woken = new DocumentRoom(state as unknown as DurableObjectState);
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(woken.agents.live().map((r) => r.tokenId)).toEqual(['tok_1']);
  });
});

// docs/specs/012-collaboration/realtime-conflict-resolution.md "Keepalive": the runtime answers the client's ping
// itself, so a keepalive never wakes the room.
describe('DocumentRoom keepalive', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the runtime to answer ping with pong', () => {
    class Pair {
      request: string;
      response: string;
      constructor(request: string, response: string) {
        this.request = request;
        this.response = response;
      }
    }
    vi.stubGlobal('WebSocketRequestResponsePair', Pair);
    const state = makeState();
    const setWebSocketAutoResponse = vi.fn();
    new DocumentRoom({ ...state, setWebSocketAutoResponse } as unknown as DurableObjectState);
    expect(setWebSocketAutoResponse).toHaveBeenCalledWith(new Pair('ping', 'pong'));
  });
});

// docs/specs/015-api/api.md "A room holds at most 100 connections".
describe('DocumentRoom capacity', () => {
  const upgrade = () => {
    const server = { accept: vi.fn(), close: vi.fn() };
    return { server, ws: server as unknown as WebSocket };
  };

  it('admits up to ROOM_MAX_CONNECTIONS and turns the next one away with ROOM_FULL_CLOSE', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { room, state } = newRoom();
    for (let i = 0; i < ROOM_MAX_CONNECTIONS - 1; i++) seedSession(state, makeSocket(), null);
    const last = upgrade();
    expect(room.turnAwayIfFull(last.ws)).toBe(false);
    expect(last.server.close).not.toHaveBeenCalled();
    seedSession(state, makeSocket(), null);
    const over = upgrade();
    expect(room.turnAwayIfFull(over.ws)).toBe(true);
    expect(over.server.accept).toHaveBeenCalled();
    expect(over.server.close).toHaveBeenCalledWith(ROOM_FULL_CLOSE, 'room-full');
    // Never admitted: the room still holds exactly the cap.
    expect(state.getWebSockets()).toHaveLength(ROOM_MAX_CONNECTIONS);
  });

  it('counts its sockets in well under a millisecond at the cap (it runs on every upgrade)', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { room, state } = newRoom();
    for (let i = 0; i < ROOM_MAX_CONNECTIONS; i++) seedSession(state, makeSocket(), null);
    const n = 1000;
    const start = cpuNowMs();
    for (let i = 0; i < n; i++) room.turnAwayIfFull(upgrade().ws);
    expect((cpuNowMs() - start) / n).toBeLessThan(cpuBudgetMs(1));
  });
});

// docs/specs/015-api/api.md "Purging a room": a document removed for good leaves nothing in its room.
describe('DocumentRoom /purge', () => {
  it('ends every session and drops everything stored, the ledger included', async () => {
    const { room, state } = newRoom();
    const ws = makeSocket() as FakeSocket & { closed?: [number, string] };
    (ws as unknown as { close: (code: number, reason: string) => void }).close = (code, reason) => {
      ws.closed = [code, reason];
    };
    seedSession(state, ws, presence('p-a', 'edit'));
    state.store.set('ledger:t1:el-1', { comments: [{ id: 'c1', text: 'private words' }] });
    expect(state.store.size).toBeGreaterThan(0);

    const res = await room.fetch(new Request('https://room/purge', { method: 'POST' }));

    expect(res.status).toBe(204);
    expect(ws.closed).toEqual([4004, 'document-purged']);
    expect(state.store.size).toBe(0);
    expect(state.alarms.at(-1)).toBeNull();
  });
});

// docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom": the room keeps who follows whom and tells
// each person, on their own socket, who follows them. Nobody else hears it.
describe('DocumentRoom follow', () => {
  const followers = (ws: FakeSocket) => receivedOf(ws, 'followers').map((m) => m.ids);

  it('tells the person followed, and only them, as follows start, move, stop and leave', () => {
    const { room, state } = newRoom();
    const a = makeSocket();
    const b = makeSocket();
    const c = makeSocket();
    seedSession(state, a, presence('p-a', 'edit'));
    seedSession(state, b, presence('p-b', 'view'));
    seedSession(state, c, presence('p-c', 'edit'));

    sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: 'p-a' } });
    sendFrame(room, c, { kind: 'op', op: { kind: 'follow', target: 'p-a' } });
    expect(followers(a)).toEqual([['p-b'], ['p-b', 'p-c']]);
    // Nothing relayed to anyone else.
    expect(b.sent.concat(c.sent).some((s) => s.includes('"follow"'))).toBe(false);

    // c moves to b: a loses one, b gains one.
    sendFrame(room, c, { kind: 'op', op: { kind: 'follow', target: 'p-b' } });
    expect(followers(a).at(-1)).toEqual(['p-b']);
    expect(followers(b)).toEqual([['p-c']]);

    // b stops; then c leaves the room.
    sendFrame(room, b, { kind: 'op', op: { kind: 'follow', target: null } });
    expect(followers(a).at(-1)).toEqual([]);
    state.sockets = state.sockets.filter((s) => s !== asWs(c));
    room.webSocketClose(asWs(c));
    expect(followers(b).at(-1)).toEqual([]);
  });
});

describe('the collab key (docs/specs/013-workspace/share-roles.md "The collab key")', () => {
  const MINE = '1'.repeat(32);
  const THEIRS = '2'.repeat(32);
  const PERSON = '3'.repeat(24);
  // A session the upgrade gave `key` (null: none), whose hello claims THEIRS.
  function join(room: DocumentRoom, key: string | null, name: string): FakeSocket {
    const ws = makeSocket();
    room.acceptSession(
      asWs(ws),
      'edit',
      false,
      null,
      null,
      null,
      null,
      null,
      null,
      key,
      key ? PERSON : null,
    );
    sendFrame(room, ws, {
      kind: 'hello',
      participant: { id: name, name, color: '#000', key: THEIRS },
    });
    return ws;
  }

  it('tells the session alone the key the upgrade pinned, whatever its hello claims', () => {
    const { room } = newRoom();
    const peer = join(room, THEIRS, 'peer');
    peer.sent.length = 0;
    const me = join(room, MINE, 'me');
    expect(receivedOf(me, 'collab-key')).toEqual([{ kind: 'collab-key', key: MINE }]);
    expect(receivedOf(peer, 'collab-key')).toEqual([]);
  });

  it('mints a key for a session the upgrade gave none', () => {
    const { room } = newRoom();
    const [frame] = receivedOf(join(room, null, 'visitor'), 'collab-key');
    expect(frame?.key).toMatch(/^[0-9a-f]{32}$/);
    expect(frame?.key).not.toBe(THEIRS);
  });

  // docs/specs/012-collaboration/realtime-conflict-resolution.md "A patch is the room's alone".
  it("refuses an editor's patch op, which only the room makes", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { room } = newRoom();
      const peer = join(room, THEIRS, 'peer');
      const me = join(room, MINE, 'me');
      peer.sent.length = 0;
      const patch = { kind: 'patch', id: 'e', set: { type: 'nonsense', x: 'far' } };
      sendFrame(room, me, { kind: 'op', op: { kind: 'el', tabId: 't', op: patch }, ref: 3 });
      expect(receivedOf(peer, 'op')).toHaveLength(0);
      expect(receivedOf(me, 'op-refused')).toEqual([
        {
          kind: 'op-refused',
          op: 'el',
          reason: 'room-made-op',
          tabId: 't',
          elementId: 'e',
          field: 'kind',
          ref: 3,
        },
      ]);
    } finally {
      warn.mockRestore();
    }
  });
});
