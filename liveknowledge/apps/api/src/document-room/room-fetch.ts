// The room's own doors (its `fetch`): its internal endpoints (room-internal.ts) and the WebSocket upgrade. Takes
// what a stub's fetch takes, so the worker's relays (room-client.ts) call it the same way here as through a stub.
import { tokenRoomRole } from '../knowledge/agent-access';
import { answerInternal, type InternalRoom } from '../room-internal';
import { verifiedSessionOf } from '../room-session';
import type { DocumentRoom } from './document-room';
import { settleItemCounts } from './item-counts';
import { turnAwayStaleLinkJoin } from '@liveworkspace/api-kit/room-link-changes';

export async function roomFetch(
  room: DocumentRoom,
  doors: InternalRoom,
  input: Request | string,
  init?: RequestInit,
): Promise<Response> {
  const request = typeof input === 'string' || init ? new Request(input, init) : input;
  const url = new URL(request.url);
  const internal = await answerInternal(doors, request, url);
  if (internal) return internal;
  if (request.headers.get('Upgrade') !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }
  const pair = new WebSocketPair();
  // WebSocketPair is a 2-property record keyed `0`/`1`. The "client"
  // side is returned to the connecting peer; the "server" side is
  // owned by this Durable Object.
  const client = pair[0];
  const server = pair[1];
  // Server-resolved facts (set by the api worker before forwarding the upgrade): room-session.ts.
  const v = verifiedSessionOf(request);
  // A token's socket writes only when it acts for an Editor (knowledge/agent-access.ts tokenRoomRole).
  const role = tokenRoomRole(v.verifiedRole, v.apiToken);
  // A grant signed before its link last changed (a rescope or revoke this socket's join raced) joins as nothing:
  // closed at once, access changed, so its editor reloads into what the link opens now.
  if (turnAwayStaleLinkJoin(room.linkChanges, v.shareCode, request, server))
    return new Response(null, { status: 101, webSocket: client });
  room.acceptSession(
    server,
    role,
    v.tabScope,
    v.shareCode,
    v.personTag,
    v.workbenchPairing,
    v.documentId,
    v.grantExp ?? null,
    v.account === true,
    v.collabKey ?? null,
    v.reactionPerson ?? null,
    v.apiToken ?? null,
  );
  if (v.documentId) {
    room.bindDocument(v.documentId);
    if (v.head) await room.takeHead(v.head);
    // Its pages and rules told again behind the join, where they changed (item-counts.ts): counts heal on open.
    room.state.waitUntil(settleItemCounts(room));
  }
  room.armAlarm();
  return new Response(null, { status: 101, webSocket: client });
}
