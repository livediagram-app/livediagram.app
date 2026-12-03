import { DOCUMENT_TRASHED_CLOSE, type AccessLevel } from '@livediagram/api-schema';
import * as sockets from '@liveworkspace/index-app/room/sessions/sockets';
import type { AccessCloseMatch } from '@liveworkspace/api-kit/room-access';
import type { RelaySession } from '@liveworkspace/api-kit/room-presence-relay';
import { opForScope } from '../room-scope';
import { newSessionAttachment, type SessionAttachment } from '../room-session';
import type { ServerMessage } from '../types';
import type { DocumentRoom } from './document-room';

// The room's sockets (document-room.ts): who is turned away, what each one is sent, and which ones are closed. The
// room's side is @liveworkspace/api-kit's (room/sessions/sockets.ts); this binds it to the canvas's room.

export {
  closeSockets,
  scopeOf,
  viewerOf,
  VIEW_ONLY_TAG,
} from '@liveworkspace/index-app/room/sessions/sockets';

// A tab-scoped session sees its own tab only (docs/specs/013-workspace/tab-scoped-share-links.md).
export const FRAME_RULES: sockets.FrameRules = { opForScope };

// Turn an upgrade away when the room is full for it (people and view-only sockets count apart).
export function turnAwayIfFull(room: DocumentRoom, server: WebSocket, viewOnly = false): boolean {
  return sockets.turnAwayIfFull(room, server, viewOnly, { documentId: room.documentId });
}

// Deliver to the ONE session holding `presenceId`, skipping the sender: the addressed messages (the facilitator's,
// docs/specs/012-collaboration/facilitator.md).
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

// The frame one socket should receive for `payload` (sockets.ts frameFor): the presence relay's too.
export function frameFor(
  room: DocumentRoom,
  ws: WebSocket,
  payload: ServerMessage,
  serialized: string,
): string | null {
  return sockets.frameFor(room, FRAME_RULES, ws, payload, serialized);
}

export function closeSessionsOfChangedLink(room: DocumentRoom, op: unknown): void {
  sockets.closeSessionsOfChangedLink(room, op);
}

export function closeSessionsForAccessChange(room: DocumentRoom, close: AccessCloseMatch): void {
  sockets.closeSessionsForAccessChange(room, close);
}

// After a document-trashed op has gone out, close every socket (docs/specs/013-workspace/trash.md).
export function closeAllIfTrashed(room: DocumentRoom, op: unknown): number {
  return sockets.closeAllIfTrashed(room, op, {
    kind: 'document-trashed',
    code: DOCUMENT_TRASHED_CLOSE,
  });
}

// A snapshot's revert replaced the canvas in place (document-snapshots.ts): the ledger is cleared, and every session
// closed so each editor reloads onto the reverted canvas.
export function closeAllReverted(room: DocumentRoom): void {
  sockets.closeAllReverted(room, room.ledger);
}

// What the presence relay reads of a session: its tab, the other pane of a split, and whether it batches.
export function relaySessionOf(session: SessionAttachment | null): RelaySession | null {
  const presence = session?.presence;
  if (!presence) return null;
  return {
    ...(presence.tabId ? { tabId: presence.tabId } : {}),
    ...(presence.besideTabId ? { besideTabId: presence.besideTabId } : {}),
    batches: session.batches === true,
  };
}

// Admit one server-side socket into the room: pin its hibernation-proof session state (attachment) and hand it to
// the runtime.
export function acceptSession(
  room: DocumentRoom,
  ws: WebSocket,
  verifiedRole?: AccessLevel,
  isOwner = false,
  tabScope: string | null = null,
  shareCode: string | null = null,
  personTag: string | null = null,
  networkTag: string | null = null,
  workbenchPairing: string | null = null,
  adderKey: string | null = null,
  documentId: string | null = null,
  grantExp: number | null = null,
  // The session's collab key (X-Verified-Collab-Key, docs/specs/013-workspace/share-roles.md "The collab key"):
  // none mints one for this socket.
  collabKey: string | null = null,
  // The person stamped on its reactions (X-Verified-Reaction-Person,
  // docs/specs/012-collaboration/comment-reactions.md).
  reactionPerson: string | null = null,
  // A view-only ticket's socket (X-Verified-View-Only): it watches, counted apart from the people (room-sockets.ts).
  viewOnly = false,
  // The API token whose ticket opened it (X-Verified-Api-Token), so revoking the token closes it.
  apiToken: string | null = null,
): void {
  sockets.admitSocket(
    room,
    ws,
    newSessionAttachment(
      {
        verifiedRole,
        collabKey,
        reactionPerson,
        isOwner,
        tabScope,
        shareCode,
        personTag,
        networkTag,
        workbenchPairing,
        adderKey,
        documentId,
        grantExp,
        viewOnly,
        apiToken,
      },
      crypto.randomUUID(),
    ),
    viewOnly,
  );
}

/** acceptSession's arguments after the room. */
export type SessionArgs =
  Parameters<typeof acceptSession> extends [unknown, ...infer R] ? R : never;
