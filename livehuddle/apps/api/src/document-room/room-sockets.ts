import { type AccessLevel } from '@livehuddle/api-schema';
import * as sockets from '@liveworkspace/index-app/room/sessions/sockets';
import type { AvatarRelaySession } from '../room-avatar-track';
import { opForScope } from '../room-scope';
import { newSessionAttachment, type SessionAttachment } from '../room-session';
import type { DocumentRoom } from './document-room';

// The room's sockets (document-room.ts): who is turned away, what each one is sent, and which ones are closed. The
// room's side is @liveworkspace/api-kit's (room/sessions/sockets.ts); this binds it to the Space's room.

// A tab-scoped session sees its own tab only (docs/specs/013-workspace/tab-scoped-share-links.md).
export const FRAME_RULES: sockets.FrameRules = { opForScope };

// Turn an upgrade away when the room already holds ROOM_MAX_CONNECTIONS sockets.
export function turnAwayIfFull(room: DocumentRoom, server: WebSocket): boolean {
  return sockets.turnAwayIfFull(room, server, null, { documentId: room.documentId });
}

// What the presence relay reads of a session: its tab, the other pane of a split, whether it batches, and whether it
// reads lean avatar packets.
export function relaySessionOf(session: SessionAttachment | null): AvatarRelaySession | null {
  const presence = session?.presence;
  if (!presence) return null;
  return {
    ...(presence.tabId ? { tabId: presence.tabId } : {}),
    ...(presence.besideTabId ? { besideTabId: presence.besideTabId } : {}),
    batches: session.batches === true,
    leanAvatars: session.leanAvatars === true,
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
  adderKey: string | null = null,
  documentId: string | null = null,
  grantExp: number | null = null,
  // The session's collab key (X-Verified-Collab-Key, docs/specs/013-workspace/share-roles.md "The collab key"):
  // none mints one for this socket.
  collabKey: string | null = null,
  // The person stamped on its reactions (X-Verified-Reaction-Person,
  // docs/specs/012-collaboration/comment-reactions.md).
  reactionPerson: string | null = null,
  // The person's presence name, their profile's (X-Verified-Name, docs/specs/014-identity/
  // auth-and-guest-access.md "Presence names"): none for a session with no identity.
  name: string | null = null,
  // A verified account holds this session (X-Verified-Account): only such a session keeps a Google picture, and
  // its Attendance visits are not a guest's (liveworkspace/docs/specs/003-accounts/accounts.md "Profile pictures").
  account = false,
  // The API token whose ticket opened it (X-Verified-Api-Token, public-api-and-tokens.md "Revoking a token"):
  // revoking the token closes it.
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
        name,
        account,
        isOwner,
        tabScope,
        shareCode,
        personTag,
        adderKey,
        documentId,
        grantExp,
        apiToken,
      },
      crypto.randomUUID(),
    ),
  );
}

/** acceptSession's arguments after the room. */
export type SessionArgs =
  Parameters<typeof acceptSession> extends [unknown, ...infer R] ? R : never;
