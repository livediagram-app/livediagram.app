// Fanning frames out to the room's sockets (document-room.ts): one socket, one presence, or all of them (redacted per
// tab scope), the ordered mutation stream, and closing the sessions a change ends. The room's side is
// @liveworkspace/api-kit's (room/sessions/sockets.ts, order.ts); this binds it to the document's room.
import { DOCUMENT_TRASHED_CLOSE } from '@liveknowledge/api-schema';
import * as order from '@liveworkspace/index-app/room/sessions/order';
import * as sockets from '@liveworkspace/index-app/room/sessions/sockets';
import type { AccessCloseMatch } from '@liveworkspace/api-kit/room-access';
import type { ServerMessage } from '../types';
import { opForScope } from '../room-scope';
import { opForReader, roleReadsDraft } from '../room-draft-filter';
import { opSeen, viewerSeer } from '../knowledge/viewer-people';
import type { DocumentRoom } from './document-room';

export { closeSockets } from '@liveworkspace/index-app/room/sessions/sockets';

// What one socket may see of an op (sockets.ts frameFor): its own tab only for a tab-scoped session
// (docs/specs/013-workspace/tab-scoped-share-links.md), no page's draft for a session that cannot edit
// (room-draft-filter.ts, docs/specs/030-knowledgebase/editing.md), and a page's people (its owner, verifier and
// approval) as stand-ins for a Viewer (knowledge/viewer-people.ts).
export function frameRules(room: DocumentRoom): sockets.FrameRules {
  return {
    opForScope,
    opForSocket: (ws, op) => {
      if (readsDraftOf(room, ws)) return op;
      const read = opForReader(op);
      if (read !== op)
        console.info('[room] draft withheld', { kind: (op as { kind?: unknown }).kind });
      return read;
    },
    opForViewer: (op, viewer) => opSeen(op, viewerSeer(room.documentId ?? '', viewer)),
  };
}

// Whether this socket's session reads a page's draft: an Editor's. Read once per socket, as its scope is.
function readsDraftOf(room: DocumentRoom, ws: WebSocket): boolean {
  const known = room.draftReaders.get(ws);
  if (known !== undefined) return known;
  const reads = roleReadsDraft(room.readSession(ws)?.verifiedRole);
  room.draftReaders.set(ws, reads);
  return reads;
}

// One op as this socket replays it in a catch-up, as the live relay framed it, with other people's ids hidden for a
// Viewer's.
export function replayForSocket(room: DocumentRoom, ws: WebSocket, op: unknown): unknown {
  return sockets.replayFor(room, frameRules(room), ws, op);
}

// Deliver to the ONE session holding `presenceId`, skipping the sender: what is meant for one person (a released
// selection, who follows them).
export function sendToPresence(
  room: DocumentRoom,
  presenceId: string,
  payload: ServerMessage,
  except?: WebSocket,
): void {
  sockets.sendToPresenceFramed(room, frameRules(room), presenceId, payload, except);
}

export function broadcast(room: DocumentRoom, payload: ServerMessage, except?: WebSocket): void {
  sockets.broadcastFramed(room, frameRules(room), payload, except);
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
