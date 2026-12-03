// A session's grant on the room (document-room.ts): its door, admitting a socket, asking for a fresh grant before the
// old one lapses, closing the lapsed, and taking a renewal. The room's side is @liveworkspace/api-kit's
// (room/sessions/grants.ts, door.ts); this binds it to the document's room.
import * as grants from '@liveworkspace/index-app/room/sessions/grants';
import { openRoomDoor } from '@liveworkspace/index-app/room/sessions/door';
import { admitSocket } from '@liveworkspace/index-app/room/sessions/sockets';
import { indexService } from '../index-service';
import {
  DOCUMENT_TRASHED_CLOSE,
  ROOM_FULL_CLOSE,
  ROOM_FULL_REASON,
  roomIsFull,
  type AccessLevel,
} from '@livedocuments/api-schema';
import { answerInternal } from '../room-internal';
import { newSessionAttachment, verifiedSessionOf } from '../room-session';
import type { DocumentRoom } from './document-room';

// The room's own doors: its internal endpoints (room-internal.ts) and the WebSocket upgrade.
export function roomFetch(
  room: DocumentRoom,
  input: Request | string,
  init?: RequestInit,
): Promise<Response> {
  return openRoomDoor(
    {
      internal: (request, url) => answerInternal(room.internal, request, url),
      verified: verifiedSessionOf,
      linkChanges: room.linkChanges,
      accept: (server, v) =>
        room.acceptSession(
          server,
          v.verifiedRole,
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
        ),
      join: async (v) => {
        if (!v.documentId) return;
        room.bindDocument(v.documentId);
        if (v.head) await room.takeHead(v.head);
      },
      armAlarm: () => room.armAlarm(),
    },
    input,
    init,
  );
}

export function nextGrantDue(room: DocumentRoom): number | null {
  return grants.nextGrantDue(room);
}

// Ask the sessions whose grant is about to lapse, and close those whose grant has.
export function checkGrants(room: DocumentRoom, now: number): void {
  grants.checkGrants(room, now);
}

// A session's fresh grant (the `grant` frame), checked against the document it joined.
export function renewGrant(room: DocumentRoom, ws: WebSocket, ticket: unknown): Promise<void> {
  return grants.renewGrant(room, ws, ticket, {
    service: indexService,
    env: room.roomEnv,
    itemOf: (session) => session.documentId,
    takeHead: (claims) => room.takeHead(claims),
    armAlarm: () => room.armAlarm(),
    trashed: { kind: 'document-trashed', code: DOCUMENT_TRASHED_CLOSE },
  });
}

// Admit one server-side socket into the room, unless it is full: pin its
// hibernation-proof session (attachment) and hand it to the runtime. Split out of fetch so tests can drive sessions
// without constructing WebSocketPair.
export function acceptSession(
  room: DocumentRoom,
  ws: WebSocket,
  verifiedRole?: AccessLevel,
  tabScope: string | null = null,
  shareCode: string | null = null,
  personTag: string | null = null,
  workbenchPairing: string | null = null,
  documentId: string | null = null,
  grantExp: number | null = null,
  // A signed-in account's session (room-session.ts `account`): it may show a Google picture and see others'.
  account = false,
  // The session's collab key (X-Verified-Collab-Key, docs/specs/013-workspace/share-roles.md "The collab key"):
  // none mints one for this socket.
  collabKey: string | null = null,
  // The person stamped on its reactions (X-Verified-Reaction-Person,
  // docs/specs/012-collaboration/comment-reactions.md).
  reactionPerson: string | null = null,
  // The API token whose ticket opened it (X-Verified-Api-Token, public-api-and-tokens.md "Revoking a token"):
  // revoking the token closes it.
  apiToken: string | null = null,
): void {
  // The room's size (docs/specs/015-api/api.md "Room size"): past ROOM_MAX_CONNECTIONS the socket is accepted
  // only to be closed with ROOM_FULL_CLOSE, which a browser can read where a refused upgrade says nothing. A
  // plain accept, not the hibernation one: the socket never joins, so the room never hears from it again.
  const connections = room.state.getWebSockets().length;
  if (roomIsFull(connections)) {
    console.info('[room] full', { connections });
    ws.accept();
    ws.close(ROOM_FULL_CLOSE, ROOM_FULL_REASON);
    return;
  }
  admitSocket(
    room,
    ws,
    newSessionAttachment(
      {
        verifiedRole,
        collabKey,
        reactionPerson,
        apiToken,
        tabScope,
        shareCode,
        personTag,
        workbenchPairing,
        documentId,
        grantExp,
        account,
      },
      crypto.randomUUID(),
    ),
  );
}
