// A room's own door, its `fetch` (liveworkspace/docs/specs/002-architecture/architecture.md "One room, five products"):
// its internal endpoints first, then the WebSocket upgrade. Takes what a stub's fetch takes, so the worker's relays
// (room-client.ts) call it the same way in the room as through a stub. The product's own steps (its internal doors,
// the verified facts it reads, how it admits a socket and what a join does) come in as RoomDoor.
import { openRoomSockets } from '../../index';
import { turnAwayStaleLinkJoin, type LinkChanges } from '@liveworkspace/api-kit/room-link-changes';

/** The facts the api worker resolved for an upgrade (each product's room-session.ts); the door reads its link. */
export type VerifiedJoin = { shareCode?: string | null };

export type RoomDoor<V extends VerifiedJoin> = {
  /** The room's internal endpoints (room-internal.ts): an answer, or null when the request is none of them. */
  internal(request: Request, url: URL): Promise<Response | null>;
  /** The server-resolved facts the api worker set on the upgrade. */
  verified(request: Request): V;
  /** The links changed since a grant was signed: a join they left behind is turned away. */
  readonly linkChanges: LinkChanges;
  /** Turn the upgrade away when the room is full for it (sockets.ts turnAwayIfFull). True when it was. */
  turnAway?(server: WebSocket, v: V): boolean;
  /** Admit the server side as a session (it may still turn it away). */
  accept(server: WebSocket, v: V): void;
  /** What a join does once admitted: bind the item, take the grant's owner and team. */
  join(v: V): Promise<void>;
  armAlarm(): void;
};

// The upgrade's answer: the client side goes back to the connecting peer. Every refusal answers it too, closed at
// once with its code, since the close code is the only thing a browser can read (an HTTP refusal reads as 1006).
const upgraded = (client: WebSocket): Response =>
  new Response(null, { status: 101, webSocket: client });

export async function openRoomDoor<V extends VerifiedJoin>(
  door: RoomDoor<V>,
  input: Request | string,
  init?: RequestInit,
  answer: (client: WebSocket) => Response = upgraded,
): Promise<Response> {
  const request = typeof input === 'string' || init ? new Request(input, init) : input;
  const url = new URL(request.url);
  const internal = await door.internal(request, url);
  if (internal) return internal;
  if (request.headers.get('Upgrade') !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }
  // WebSocketPair is a 2-property record keyed `0`/`1`: the client side for the peer, the server side for the room.
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  const v = door.verified(request);
  if (door.turnAway?.(server, v)) return answer(client);
  // A grant signed before its link last changed (a rescope or revoke this socket's join raced) joins as nothing:
  // closed at once, access changed, so its editor reloads into what the link opens now.
  if (turnAwayStaleLinkJoin(door.linkChanges, v.shareCode, request, server)) return answer(client);
  door.accept(server, v);
  await door.join(v);
  door.armAlarm();
  return answer(client);
}

/** What a changed link's op reaches in a room: everyone hears it, its sessions close, its agents go. */
export type LinkChangeEnds = {
  broadcastSystemOp(op: unknown): void;
  closeSessionsOfChangedLink(op: unknown): void;
  clearAgentsFor(op: unknown): Promise<void>;
};

// Share links the index revoked or rescoped: each one's sessions hear it and end now (`rescoped`: they reload into
// what the link opens now). Each code is noted first, so a socket whose join is still on its way is turned away as it
// lands. Answers how many sockets closed.
export async function revokeLinkSessions(
  host: { readonly state: { getWebSockets(): WebSocket[] }; readonly linkChanges: LinkChanges },
  codes: string[],
  reason: 'revoked' | 'rescoped',
  ends: LinkChangeEnds,
): Promise<number> {
  let closed = 0;
  for (const code of codes) {
    host.linkChanges.note(code);
    const op = { kind: reason === 'rescoped' ? 'share-rescoped' : 'share-revoked', code };
    const before = openRoomSockets(host.state.getWebSockets()).length;
    ends.broadcastSystemOp(op);
    ends.closeSessionsOfChangedLink(op);
    await ends.clearAgentsFor(op);
    closed += before - openRoomSockets(host.state.getWebSockets()).length;
  }
  return closed;
}
