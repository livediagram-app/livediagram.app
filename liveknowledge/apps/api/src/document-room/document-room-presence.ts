// Who is in the room (document-room.ts): the roster frames, agent presence, a session leaving, the live sessions and the
// people a phone notification skips, and the multiplayer count. The room's side is @liveworkspace/api-kit's
// (room/sessions/presence.ts); this binds it to the document's room.
import { levelAtLeast, parseStoredLevel } from '@liveknowledge/api-schema';
import * as presence from '@liveworkspace/index-app/room/sessions/presence';
import { type LiveSession } from '../room-selections';
import { reportServerEvent } from '../server-telemetry';
import type { DocumentRoom } from './document-room';

// Every hello'd session with a live socket, by presence id: what the selection store answers against. Only someone
// who may change the content holds what they select: never a Viewer.
export function liveSessions(room: DocumentRoom): Map<string, LiveSession> {
  return presence.liveSessions(room, (_session, p) => ({
    holds: levelAtLeast(parseStoredLevel(p.role), 'participate'),
  }));
}

// Count the room's multiplayer session once (docs/specs/017-telemetry/telemetry.md).
export function noteMultiplayer(room: DocumentRoom): void {
  const env = room.roomEnv;
  presence.noteMultiplayer(
    room,
    env ? () => reportServerEvent(env, 'Document', 'Used', 'Multiplayer') : null,
  );
}
