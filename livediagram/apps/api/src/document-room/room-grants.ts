import { DOCUMENT_TRASHED_CLOSE } from '@livediagram/api-schema';
import { openRoomDoor } from '@liveworkspace/index-app/room/sessions/door';
import * as grants from '@liveworkspace/index-app/room/sessions/grants';
import { indexService } from '../index-service';
import { answerInternal } from '../room-internal';
import { verifiedSessionOf } from '../room-session';
import type { DocumentRoom } from './document-room';

// The room's doors and its sessions' grants (document-room.ts): the WebSocket upgrade, and each session's grant
// asked for, renewed or lapsed. The room's side is @liveworkspace/api-kit's (room/sessions/door.ts, grants.ts); this
// binds it to the canvas's room.

// The room's own doors: its internal endpoints (room-internal.ts) and the WebSocket upgrade. Takes what a
// stub's fetch takes, so the worker's relays (room-client.ts) call it the same way here as through a stub.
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
      // A full room answers the upgrade and closes it at once (docs/specs/015-api/api.md "A room holds at most
      // 100 connections").
      turnAway: (server, v) => room.turnAwayIfFull(server, v.viewOnly),
      accept: (server, v) =>
        room.acceptSession(
          server,
          v.verifiedRole,
          v.isOwner,
          v.tabScope,
          v.shareCode,
          v.personTag,
          v.networkTag,
          v.workbenchPairing,
          v.adderKey,
          v.documentId,
          v.grantExp ?? null,
          v.collabKey ?? null,
          v.reactionPerson ?? null,
          v.viewOnly,
          v.apiToken,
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

// ---------- Grants (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants") ---------------------------

export function nextGrantDue(room: DocumentRoom): number | null {
  return grants.nextGrantDue(room);
}

// Ask the sessions whose grant is about to lapse, and close those whose grant has.
export function checkGrants(room: DocumentRoom, now: number): void {
  grants.checkGrants(room, now);
}

// A session's fresh grant (the `grant` frame), checked against the canvas it joined. A fresh grant on a canvas since
// moved to the Trash ends the session, as the trashing itself does.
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
