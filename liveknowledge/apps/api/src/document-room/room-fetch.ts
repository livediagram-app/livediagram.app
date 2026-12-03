// The room's own doors (its `fetch`): its internal endpoints (room-internal.ts) and the WebSocket upgrade, through
// @liveworkspace/api-kit's (room/sessions/door.ts). Takes what a stub's fetch takes, so the worker's relays
// (room-client.ts) call it the same way here as through a stub.
import { openRoomDoor } from '@liveworkspace/index-app/room/sessions/door';
import { tokenRoomRole } from '../knowledge/agent-access';
import { answerInternal, type InternalRoom } from '../room-internal';
import { verifiedSessionOf } from '../room-session';
import type { DocumentRoom } from './document-room';
import { settleItemCounts } from './item-counts';

export function roomFetch(
  room: DocumentRoom,
  doors: InternalRoom,
  input: Request | string,
  init?: RequestInit,
): Promise<Response> {
  return openRoomDoor(
    {
      internal: (request, url) => answerInternal(doors, request, url),
      verified: verifiedSessionOf,
      linkChanges: room.linkChanges,
      accept: (server, v) =>
        room.acceptSession(
          server,
          // A token's socket writes only when it acts for an Editor (knowledge/agent-access.ts tokenRoomRole).
          tokenRoomRole(v.verifiedRole, v.apiToken),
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
        // Its pages and rules told again behind the join, where they changed (item-counts.ts): counts heal on open.
        room.state.waitUntil(settleItemCounts(room));
      },
      armAlarm: () => room.armAlarm(),
    },
    input,
    init,
  );
}
