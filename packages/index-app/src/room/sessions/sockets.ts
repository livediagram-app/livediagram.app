// A room's sockets (liveworkspace/docs/specs/002-architecture/architecture.md "One room, five products"): who is turned
// away, what each one is sent, and which ones are closed. The same in every product's room; a product's own framing
// (how an op is confined to a tab, and anything more it withholds) comes in as FrameRules.
import {
  ROOM_FULL_CLOSE,
  ROOM_FULL_REASON,
  roomIsFull,
  viewOnlyRoomIsFull,
} from '@liveworkspace/api-schema/room-capacity';
import { SNAPSHOT_REVERTED_CLOSE } from '@liveworkspace/api-schema/room-wire';
import {
  frameForViewer,
  hidePeople,
  viewerOwnIds,
  type IsOwnId,
  type ViewerSession,
} from '@liveworkspace/api-kit/hidden-people';
import {
  accessCloseCode,
  sessionMatchesAccessClose,
  type AccessCloseMatch,
} from '@liveworkspace/api-kit/room-access';
import type { RoomHost } from './room-host';

/** A close code and its reason. */
export type SocketClose = [code: number, reason: string];

// Close code for a socket whose share link was revoked or rescoped. In the 4000-4999 application range; the client
// reloads or leaves on the op itself.
export const SHARE_LINK_CHANGED_CLOSE = 4003;

// Share-link ops that end the sessions their code admitted.
const SHARE_LINK_OPS = new Set(['share-revoked', 'share-rescoped']);

// The hibernation tag a view-only socket is accepted under (an MCP live view's, a view-only ticket's), so the room
// counts its views without reading every attachment.
export const VIEW_ONLY_TAG = 'view-only';

/** Deliver one frame to one socket. A send that throws is a socket that died: it sheds its rate window. */
export function sendTo(host: RoomHost, ws: WebSocket, payload: unknown): void {
  sendFrame(host, ws, JSON.stringify(payload));
}

function sendFrame(host: RoomHost, ws: WebSocket, frame: string): void {
  try {
    ws.send(frame);
  } catch {
    host.opRates.delete(ws);
  }
}

// Close every socket `pick` gives a close code and reason, shedding each one's rate window. Returns how many it
// closed.
export function closeSockets(host: RoomHost, pick: (ws: WebSocket) => SocketClose | null): number {
  let closed = 0;
  for (const ws of host.state.getWebSockets()) {
    const close = pick(ws);
    if (!close) continue;
    closeSocket(host, ws, close);
    closed++;
  }
  return closed;
}

/** Close one socket, shedding its rate window. */
export function closeSocket(host: RoomHost, ws: WebSocket, close: SocketClose): void {
  try {
    ws.close(...close);
  } catch {
    // Already gone.
  }
  host.opRates.delete(ws);
}

// After a share-revoked / share-rescoped op has gone out, close every socket its code admitted: its holders must stop
// receiving ops whether or not their client honours the op (docs/specs/013-workspace/tab-scoped-share-links.md).
export function closeSessionsOfChangedLink(
  host: RoomHost<{ shareCode?: string | null }>,
  op: unknown,
): number {
  const { kind, code } = (op ?? {}) as { kind?: unknown; code?: unknown };
  if (typeof kind !== 'string' || !SHARE_LINK_OPS.has(kind) || typeof code !== 'string') return 0;
  return closeSockets(host, (ws) =>
    host.readSession(ws)?.shareCode === code ? [SHARE_LINK_CHANGED_CLOSE, kind] : null,
  );
}

/** What an access change reads of a session (room-access.ts). */
export type AccessSession = Parameters<typeof sessionMatchesAccessClose>[0];

// Close every session an access change affects (room-access.ts): a workbench pairing's 4006, an archive's 4010 (every
// socket), any other change's 4005. The editor reloads on the close code, so the next join meets the gates again.
export function closeSessionsForAccessChange(
  host: RoomHost<NonNullable<AccessSession>>,
  close: AccessCloseMatch,
): number {
  const code = accessCloseCode(close);
  const closed = closeSockets(host, (ws) =>
    sessionMatchesAccessClose(host.readSession(ws), close) ? code : null,
  );
  console.info('[room-access] closed', { match: close.match, closed });
  return closed;
}

/** The product's own op for its item going to the Trash, and the code its sockets close with. */
export type TrashedClose = { kind: string; code: number };

/** Every room's but livedesign's (`design-trashed`): each product's api-schema `*_TRASHED_CLOSE` is 4004. */
export const DOCUMENT_TRASHED: TrashedClose = { kind: 'document-trashed', code: 4004 };

// After the item's trashed op has gone out, close every socket (docs/specs/013-workspace/trash.md): the item is in
// the Trash, and its admission refuses every new join until it is restored. Returns how many it closed.
export function closeAllIfTrashed(
  host: RoomHost,
  op: unknown,
  trashed: TrashedClose = DOCUMENT_TRASHED,
): number {
  if ((op as { kind?: unknown } | null)?.kind !== trashed.kind) return 0;
  return closeSockets(host, () => [trashed.code, trashed.kind]);
}

// A snapshot's revert replaced the item in place: the ledger's entries describe content that is gone, so it is
// cleared, and every session is closed so each editor reloads onto the reverted item.
export function closeAllReverted(host: RoomHost, ledger: { clear(): unknown }): void {
  void ledger.clear();
  closeSockets(host, () => [SNAPSHOT_REVERTED_CLOSE, 'snapshot-reverted']);
}

// Turn an upgrade away when the room is full for it: accepted only to be closed with ROOM_FULL_CLOSE, never handed to
// the hibernation runtime, so it holds no session and receives nothing (a browser can read the close code, where a
// refused upgrade says nothing). People and view-only sockets count apart (docs/specs/015-api/api.md "A room holds at
// most 100 connections"): a person is turned away at ROOM_MAX_CONNECTIONS people, whatever views are watching, and a
// view at ROOM_MAX_VIEW_ONLY views, so views alone can never fill it. `viewOnly` null is a room that admits no
// view-only sockets: every socket counts as a person, and the views are not asked for.
export function turnAwayIfFull(
  host: RoomHost,
  server: WebSocket,
  viewOnly: boolean | null = null,
  log: Record<string, unknown> = {},
): boolean {
  const all = host.state.getWebSockets().length;
  const views = viewOnly === null ? 0 : host.state.getWebSockets(VIEW_ONLY_TAG).length;
  const full = viewOnly ? viewOnlyRoomIsFull(views) : roomIsFull(all - views);
  if (!full) return false;
  console.warn('[room] full', { ...log, connections: all, views, viewOnly });
  server.accept();
  server.close(ROOM_FULL_CLOSE, ROOM_FULL_REASON);
  return true;
}

// Admit one server-side socket into the room: pin its hibernation-proof session (its attachment) and hand it to the
// runtime. The hibernation-aware accept: the runtime owns the socket's events and may evict the object between them,
// where `ws.accept()` would pin it in memory for the socket's whole life. A view-only socket carries VIEW_ONLY_TAG.
export function admitSocket(
  host: RoomHost,
  ws: WebSocket,
  attachment: unknown,
  viewOnly = false,
): void {
  ws.serializeAttachment(attachment);
  host.state.acceptWebSocket(ws, viewOnly ? [VIEW_ONLY_TAG] : []);
}

// ---------- Framing: what one socket is sent of a frame ----------------------------------------------------------

/** What the framing reads of a session: its tab scope, its presence, and whether it reads as a Viewer. */
export type FramedSession = ViewerSession & {
  tabScope?: string | null;
  presence?: { id: string } | null;
};

/** A room that frames per socket keeps each socket's scope and Viewer ids, read once per socket. */
export type FramingHost<S extends FramedSession = FramedSession> = RoomHost<S> & {
  readonly scopes: WeakMap<WebSocket, string | null>;
  readonly viewers: WeakMap<WebSocket, IsOwnId | null>;
};

/** A product's framing: how an op is confined to a tab, and anything more it does per socket or per Viewer. */
export type FrameRules = {
  /** The op as a session scoped to `scope` may see it, or null to withhold it. */
  opForScope(op: unknown, scope: string): unknown;
  /** Anything more this socket may not see (a page's draft for one that cannot edit), or null to withhold it. */
  opForSocket?(ws: WebSocket, op: unknown): unknown;
  /** The op as a Viewer reads it, before other people's ids are hidden (a page's people as stand-ins). */
  opForViewer?(op: unknown, viewer: IsOwnId): unknown;
};

/** A frame the room sends: only an `op` frame carries tab content. */
export type RoomFrame = { kind: string; op?: unknown };

// A socket's tab scope, read once per socket and kept on the room: fixed for the session, and every op reads it.
export function scopeOf(host: FramingHost, ws: WebSocket): string | null {
  if (host.scopes.has(ws)) return host.scopes.get(ws) ?? null;
  const scope = host.readSession(ws)?.tabScope ?? null;
  host.scopes.set(ws, scope);
  return scope;
}

// A socket's own ids when it is a Viewer's (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"), read once
// per socket and kept on the room. A socket with no session yet is not remembered.
export function viewerOf(host: FramingHost, ws: WebSocket): IsOwnId | null {
  if (host.viewers.has(ws)) return host.viewers.get(ws) ?? null;
  const session = host.readSession(ws);
  const own = viewerOwnIds(session);
  if (session) host.viewers.set(ws, own);
  return own;
}

// One op as this socket may see it, before a Viewer's people are hidden: confined to its tab scope, then the
// product's own per-socket rule, then as a Viewer reads it. Null to withhold it.
function opSeenBy(
  host: FramingHost,
  rules: FrameRules,
  ws: WebSocket,
  op: unknown,
  viewer: IsOwnId | null,
): unknown {
  const scope = scopeOf(host, ws);
  let seen = scope === null ? op : rules.opForScope(op, scope);
  if (seen === null) return null;
  if (rules.opForSocket) seen = rules.opForSocket(ws, seen);
  if (seen === null) return null;
  return viewer !== null && rules.opForViewer ? rules.opForViewer(seen, viewer) : seen;
}

// The frame one socket should receive for `payload`: as serialised for an unscoped session, redacted or withheld
// (null) for a tab-scoped one (docs/specs/013-workspace/tab-scoped-share-links.md), and with other people's ids
// hidden for a Viewer's. Only op frames carry tab content.
export function frameFor(
  host: FramingHost,
  rules: FrameRules,
  ws: WebSocket,
  payload: RoomFrame,
  serialized: string,
): string | null {
  if (payload.kind !== 'op') return serialized;
  const viewer = viewerOf(host, ws);
  if (scopeOf(host, ws) === null && viewer === null && !rules.opForSocket) return serialized;
  const op = opSeenBy(host, rules, ws, payload.op, viewer);
  if (op === null) return null;
  const frame = op === payload.op ? serialized : JSON.stringify({ ...payload, op });
  return viewer === null ? frame : frameForViewer({ ...payload, op }, frame, viewer);
}

// One logged op as this socket replays it in a catch-up, as the live relay framed it. Null to leave it out.
export function replayFor(
  host: FramingHost,
  rules: FrameRules,
  ws: WebSocket,
  op: unknown,
): unknown {
  const viewer = viewerOf(host, ws);
  if (scopeOf(host, ws) === null && viewer === null && !rules.opForSocket) return op;
  const seen = opSeenBy(host, rules, ws, op, viewer);
  if (seen === null) return null;
  return viewer === null ? seen : hidePeople(seen, viewer);
}

// Serialise once and send to every connected session but `except` (an op's originator), each framed for its socket.
// The connected set is the runtime's hibernation-managed list, which drops closed sockets on its own; a send that
// still throws means a socket that died without the runtime noticing yet, so it sheds its rate window.
export function broadcastFramed(
  host: FramingHost,
  rules: FrameRules,
  payload: RoomFrame,
  except?: WebSocket,
): void {
  const serialized = JSON.stringify(payload);
  for (const ws of host.state.getWebSockets()) {
    if (ws === except) continue;
    const out = frameFor(host, rules, ws, payload, serialized);
    if (out !== null) sendFrame(host, ws, out);
  }
}

// Deliver to the ONE session holding `presenceId`, skipping `except`: what is meant for one person (a facilitator's
// message, a released selection, who follows them). Fanning it out would tell the whole room who it is for.
export function sendToPresenceFramed(
  host: FramingHost,
  rules: FrameRules,
  presenceId: string,
  payload: RoomFrame,
  except?: WebSocket,
): void {
  for (const ws of host.state.getWebSockets()) {
    if (ws === except || host.readSession(ws)?.presence?.id !== presenceId) continue;
    const out = frameFor(host, rules, ws, payload, JSON.stringify(payload));
    if (out !== null) sendFrame(host, ws, out);
    return;
  }
}
