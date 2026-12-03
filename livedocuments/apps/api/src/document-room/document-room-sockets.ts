// Fanning frames out to the room's sockets (document-room.ts): one socket, one presence, or all of them (redacted per
// tab scope), the ordered mutation stream, and closing the sessions a change ends. The room's side is
// @liveworkspace/api-kit's (room/sessions/sockets.ts, order.ts); this binds it to the document's room.
import { DOCUMENT_TRASHED_CLOSE } from '@livedocuments/api-schema';
import * as order from '@liveworkspace/index-app/room/sessions/order';
import * as sockets from '@liveworkspace/index-app/room/sessions/sockets';
import type { AccessCloseMatch } from '@liveworkspace/api-kit/room-access';
import type { ServerMessage } from '../types';
import { opForScope } from '../room-scope';
import type { DocumentRoom } from './document-room';

export { closeSockets, scopeOf, viewerOf } from '@liveworkspace/index-app/room/sessions/sockets';

// A tab-scoped session sees its own tab only (docs/specs/013-workspace/tab-scoped-share-links.md).
export const FRAME_RULES: sockets.FrameRules = { opForScope };

// Deliver to the ONE session holding `presenceId`, skipping the sender: what is meant for one person (a released
// selection, who follows them).
export function sendToPresence(
  room: DocumentRoom,
  presenceId: string,
  payload: ServerMessage,
  except?: WebSocket,
): void {
  sockets.sendToPresenceFramed(room, FRAME_RULES, presenceId, payload, except);
}

export function broadcast(room: DocumentRoom, payload: ServerMessage, except?: WebSocket): void {
  sockets.broadcastFramed(room, FRAME_RULES, payload, except);
}

export function closeSessionsOfChangedLink(room: DocumentRoom, op: unknown): void {
  sockets.closeSessionsOfChangedLink(room, op);
}

export function closeSessionsForAccessChange(room: DocumentRoom, close: AccessCloseMatch): void {
  sockets.closeSessionsForAccessChange(room, close);
}

// After a document-trashed op has gone out, close every socket (docs/specs/013-workspace/trash.md).
export function closeAllIfTrashed(room: DocumentRoom, op: unknown): void {
  sockets.closeAllIfTrashed(room, op, { kind: 'document-trashed', code: DOCUMENT_TRASHED_CLOSE });
}

// Put a mutation into the ordered stream (order.ts). Returns the seq.
export function sequenceMutation(
  room: DocumentRoom,
  from: string,
  op: unknown,
  except?: WebSocket,
): number {
  return order.sequenceMutation(room, from, op, except);
}

export function broadcastSystemOp(room: DocumentRoom, op: unknown): void {
  order.broadcastSystemOp(room, op);
}

/** Deliver one frame to one socket. */
export function sendTo(room: DocumentRoom, ws: WebSocket, payload: ServerMessage): void {
  sockets.sendTo(room, ws, payload);
}

// A snapshot's revert replaced the document in place (document-snapshots.ts): the ledger is cleared, and every
// session closed so each editor reloads onto the reverted document.
export function closeAllReverted(room: DocumentRoom): void {
  sockets.closeAllReverted(room, room.ledger);
}
