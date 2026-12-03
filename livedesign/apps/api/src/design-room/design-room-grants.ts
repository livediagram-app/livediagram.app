// A session's grant on the room (design-room.ts): its door, admitting a socket, asking for a fresh grant before the
// old one lapses, closing the lapsed, and taking a renewal. The room's side is @liveworkspace/api-kit's
// (room/sessions/grants.ts, door.ts); this binds it to the design's room.
import * as grants from '@liveworkspace/index-app/room/sessions/grants';
import { openRoomDoor } from '@liveworkspace/index-app/room/sessions/door';
import { admitSocket } from '@liveworkspace/index-app/room/sessions/sockets';
import { indexService } from '../index-service';
import {
  DESIGN_TRASHED_CLOSE,
  ROOM_FULL_CLOSE,
  ROOM_FULL_REASON,
  roomIsFull,
  type AccessLevel,
} from '@livedesign/api-schema';
import { answerInternal } from '../room-internal';
import { newSessionAttachment, verifiedSessionOf } from '../room-session';
import type { DesignRoom } from './design-room';

// The room's own doors: its internal endpoints (room-internal.ts) and the WebSocket upgrade.
export function roomFetch(
  room: DesignRoom,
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
          v.adderKey,
          v.designId,
          v.grantExp ?? null,
          v.collabKey ?? null,
          v.reactionPerson ?? null,
          v.apiToken ?? null,
        ),
      join: async (v) => {
        if (!v.designId) return;
        room.bindDesign(v.designId);
        if (v.head) await room.takeHead(v.head);
      },
      armAlarm: () => room.armAlarm(),
    },
    input,
    init,
  );
}

export function nextGrantDue(room: DesignRoom): number | null {
  return grants.nextGrantDue(room);
}

// Ask the sessions whose grant is about to lapse, and close those whose grant has.
export function checkGrants(room: DesignRoom, now: number): void {
  grants.checkGrants(room, now);
}

// A session's fresh grant (the `grant` frame), checked against the design it joined.
export function renewGrant(room: DesignRoom, ws: WebSocket, ticket: unknown): Promise<void> {
  return grants.renewGrant(room, ws, ticket, {
    service: indexService,
    env: room.roomEnv,
    itemOf: (session) => session.designId,
    takeHead: (claims) => room.takeHead(claims),
    armAlarm: () => room.armAlarm(),
    trashed: { kind: 'design-trashed', code: DESIGN_TRASHED_CLOSE },
  });
}

// Admit one server-side socket into the room, unless it is full: pin its
// hibernation-proof session (attachment) and hand it to the runtime. Split out of fetch so tests can drive sessions
// without constructing WebSocketPair.
export function acceptSession(
  room: DesignRoom,
  ws: WebSocket,
  verifiedRole?: AccessLevel,
  tabScope: string | null = null,
  shareCode: string | null = null,
  personTag: string | null = null,
  workbenchPairing: string | null = null,
  adderKey: string | null = null,
  designId: string | null = null,
  grantExp: number | null = null,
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
        adderKey,
        designId,
        grantExp,
      },
      crypto.randomUUID(),
    ),
  );
}
