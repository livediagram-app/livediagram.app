// Who is in a room (liveworkspace/docs/specs/002-architecture/architecture.md "One room, five products"): its roster,
// the agents beside it, who follows whom, a session leaving, and the multiplayer count. The same in every product; a
// product's own leave work (a call, a visit, a baton) comes in as hooks.
import {
  answerAgentPresence,
  clearAgentsForOp,
  type RoomAgentPresence,
} from '@liveworkspace/api-kit/room-agent-presence';
import { followerIdsOf, followTargetOf } from '@liveworkspace/api-kit/room-follows';
import { multiplayerDecision } from '@liveworkspace/api-kit/room-multiplayer';
import {
  rosterFrames,
  type RosterEntry,
  type RosterPresence,
} from '@liveworkspace/api-kit/room-roster';
import type { RoomHost } from './room-host';
import { DOCUMENT_TRASHED } from './sockets';

/** A session's hello'd presence, as the roster and the selection store read it. */
export type SessionPresence = RosterPresence & { name: string; color: string };

/** What the presence code reads of a session. */
export type PresenceSession = {
  presence?: SessionPresence | null;
  personTag?: string | null;
  account?: boolean;
  following?: string;
  multiplayer?: boolean;
  verifiedRole?: string | null;
  tabScope?: string | null;
  presenceId?: string;
};

/** A room with a roster: its agents, and its own fan-out to one presence and of the roster. */
export type PresenceHost<S extends PresenceSession = PresenceSession> = RoomHost<S> & {
  readonly agents: RoomAgentPresence;
  armAlarm(): void;
  broadcastPresence(except?: WebSocket): void;
  sendToPresence(presenceId: string, payload: { kind: string }, except?: WebSocket): void;
};

/** The one connected socket wearing this presence id. */
export function socketByPresence(
  host: RoomHost<PresenceSession>,
  presenceId: string,
): WebSocket | null {
  for (const ws of host.state.getWebSockets()) {
    if (host.readSession(ws)?.presence?.id === presenceId) return ws;
  }
  return null;
}

// Tell `target` who follows them, on their socket alone; `except` is a socket on its way out.
export function sendFollowers(host: PresenceHost, target: string, except?: WebSocket): void {
  const sessions = host.state
    .getWebSockets()
    .filter((s) => s !== except)
    .map((s) => host.readSession(s))
    .map((s) => ({ presenceId: s?.presence?.id, following: s?.following }));
  host.sendToPresence(
    target,
    { kind: 'followers', ids: followerIdsOf(sessions, target) } as { kind: string },
    except,
  );
}

// Who this session follows (docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom"): kept on the
// session, then the person it stopped following and the one it now follows each hear their new list.
export function noteFollow<S extends PresenceSession>(
  host: PresenceHost<S>,
  ws: WebSocket,
  session: S,
  sender: NonNullable<S['presence']>,
  op: unknown,
): void {
  const target = followTargetOf(op, sender.id);
  const before = session.following ?? null;
  if (before === target) return;
  const { following: _drop, ...rest } = session;
  ws.serializeAttachment({ ...rest, presence: sender, ...(target ? { following: target } : {}) });
  if (before) sendFollowers(host, before);
  if (target) sendFollowers(host, target);
}

/**
 * Tell one peer to let go of an element (docs/specs/007-editor/editor-app.md concurrent-selection lock).
 *
 * Sent to the holder's socket ALONE, which is the entire addressing scheme: a client is never told its own presence
 * id (docs/specs/015-api/public-api-and-tokens.md §6), so a broadcast naming a target would arrive at nobody who could
 * recognise it. The holder drops the selection and re-broadcasts its own `select`, which clears the lock everywhere
 * through the path that already exists.
 *
 * Only an Editor may ask; a Viewer cannot select or edit, so it cannot free an editor's hold. Silent on every refusal:
 * a room that answered would be telling a peer which presence ids are live.
 */
export function releaseSelectionLock(
  host: PresenceHost,
  session: PresenceSession,
  target: unknown,
  elementId: unknown,
): void {
  if (session.verifiedRole !== 'edit') return;
  const asker = session.presence?.id ?? session.presenceId;
  if (typeof target !== 'string' || target === asker) return;
  if (typeof elementId !== 'string' || elementId.length === 0) return;
  const holder = socketByPresence(host, target);
  if (!holder) return;
  // A tab-scoped session acts on its own tab only (docs/specs/013-workspace/tab-scoped-share-links.md): it frees a
  // hold only from someone working on that tab, never one on a tab it cannot reach.
  const holderTab = (host.readSession(holder)?.presence as { tabId?: string } | null | undefined)
    ?.tabId;
  if (session.tabScope && holderTab !== session.tabScope) return;
  host.sendToPresence(target, { kind: 'selection-released', elementId, by: asker } as {
    kind: string;
  });
}

// Internal: an agent presence write from the worker (room-agent-presence.ts). Same trust argument as /broadcast.
export async function handleAgentPresence(
  host: PresenceHost,
  request: Request,
  url: URL,
): Promise<Response> {
  const res = await answerAgentPresence(host.agents, request, url, () => host.broadcastPresence());
  host.armAlarm();
  return res;
}

// A trashed item (the product's `trashedKind` op) or a changed link clears agent entries (room-agent-presence.ts).
export async function clearAgentsFor(
  host: PresenceHost,
  op: unknown,
  trashedKind: string = DOCUMENT_TRASHED.kind,
): Promise<void> {
  await clearAgentsForOp(host.agents, op, () => host.broadcastPresence(), trashedKind);
  host.armAlarm();
}

/** A product's own share of a session leaving. */
export type LeaveHooks<S> = {
  /** Before the selection store and the roster hear it: what the leaving presence held. */
  leaving?(ws: WebSocket, session: S | null, presenceId: string | undefined): void;
  /** After the roster went out: what counts who is left. */
  left?(ws: WebSocket, session: S | null): void;
};

// A session ended (its socket closed or errored): its rate window goes, the person it followed hears one fewer, its
// selections go, and everyone else hears the roster without it.
export function dropSession<S extends PresenceSession>(
  host: PresenceHost<S> & { readonly selections: { drop(presenceId: string): Promise<unknown> } },
  ws: WebSocket,
  hooks: LeaveHooks<S> = {},
): void {
  host.opRates.delete(ws);
  const leaving = host.readSession(ws);
  if (leaving?.following) sendFollowers(host, leaving.following, ws);
  const presenceId = leaving?.presence?.id;
  hooks.leaving?.(ws, leaving, presenceId);
  if (presenceId) void host.selections.drop(presenceId).catch(() => {});
  // Exclude the departing socket explicitly: depending on when the runtime prunes it from getWebSockets(), it could
  // otherwise still appear in the roster of this very broadcast.
  host.broadcastPresence(ws);
  hooks.left?.(ws, leaving);
}

/** A hello'd session as the selection store answers against it. */
export type LiveSession = { name: string; color: string; personTag: string | null };

// Every hello'd session with a live socket, by presence id: what the selection store answers against, so an entry
// whose socket is gone never holds anything. `more` adds a product's own fields.
export function liveSessions<S extends PresenceSession, E extends object = object>(
  host: RoomHost<S>,
  more?: (session: S, presence: NonNullable<S['presence']>) => E,
): Map<string, LiveSession & E> {
  const live = new Map<string, LiveSession & E>();
  for (const ws of host.state.getWebSockets()) {
    const session = host.readSession(ws);
    const p = session?.presence;
    if (!p) continue;
    const base = { name: p.name, color: p.color, personTag: session.personTag ?? null };
    live.set(p.id, { ...base, ...(more?.(session, p) as E) });
  }
  return live;
}

// The person tags of the hello'd sessions: who is looking at the item now, whom a phone notification skips
// (docs/specs/014-identity/phone-notifications.md).
export function roomPeople(host: RoomHost<PresenceSession>): Set<string> {
  const tags = new Set<string>();
  for (const session of liveSessions(host).values())
    if (session.personTag) tags.add(session.personTag);
  return tags;
}

// Count the room's multiplayer session once, from the one place that sees every participant
// (docs/specs/017-telemetry/telemetry.md). Runs after each hello, the only moment the hello'd roster can grow; the
// decision and its session rule live in room-multiplayer.ts. `report` writes the event; the room stays alive until
// the row lands, and the write swallows its own error.
export function noteMultiplayer(
  host: RoomHost<PresenceSession> & { readonly state: { waitUntil(p: Promise<unknown>): void } },
  report: (() => Promise<unknown>) | null,
): void {
  const sockets = host.state.getWebSockets();
  const sessions = sockets.map((ws) => host.readSession(ws));
  const decision = multiplayerDecision(
    sessions.map((s) => ({ present: Boolean(s?.presence), multiplayer: s?.multiplayer })),
  );
  // Only hello'd sessions are marked, so each one read.
  for (const i of decision.mark) {
    try {
      sockets[i]!.serializeAttachment({ ...sessions[i]!, multiplayer: true });
    } catch {
      // A socket that died mid-loop: the runtime reaps it, nothing to mark.
    }
  }
  if (decision.report && report) host.state.waitUntil(report());
}

// Send each client the roster minus its own entry (room-roster.ts): the `{ kind: 'presence', participants, agents }`
// frame, serialised there. Agent entries past their expiry never reach a frame; an early sweep drops them, and the
// alarm sweeps again if it fails.
export function broadcastPresence(host: PresenceHost, except?: WebSocket): void {
  const entries: RosterEntry[] = [];
  for (const ws of host.state.getWebSockets()) {
    if (ws === except) continue;
    const session = host.readSession(ws);
    entries.push({
      ws,
      presence: session?.presence ?? null,
      personTag: session?.personTag ?? null,
      account: session?.account === true,
    });
  }
  const now = Date.now();
  const all = host.agents.live();
  const agentEntries = all.filter((r) => r.expiresAt > now);
  if (agentEntries.length < all.length)
    void host.agents
      .sweep()
      .then(() => host.armAlarm())
      .catch((error: unknown) => console.warn('[presence] sweep failed', { error: String(error) }));
  for (const { ws, frame } of rosterFrames(entries, agentEntries)) {
    try {
      ws.send(frame);
    } catch {
      // Dead socket: the runtime reaps it from getWebSockets(); only the rate window goes, so the map can't leak.
      host.opRates.delete(ws);
    }
  }
}
