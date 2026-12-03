import * as presence from '@liveworkspace/index-app/room/sessions/presence';
import { reportServerEvent } from '../server-telemetry';
import type { DocumentRoom } from './document-room';

// Who is in the room (document-room.ts): its roster, the agents beside it, a session leaving, and the multiplayer
// count. The room's side is @liveworkspace/api-kit's (room/sessions/presence.ts); this binds it to the canvas's room.

// A session ended: the presence relay forgets it, the facilitator's grace starts if it held the baton, and its live
// service status watch goes.
export function dropSession(room: DocumentRoom, ws: WebSocket): void {
  presence.dropSession(room, ws, {
    leaving: (_ws, _session, presenceId) => {
      room.presenceRelay.forget(ws, presenceId);
      if (presenceId) room.baton.startGrace(presenceId);
    },
    left: () => room.serviceStatus.left(ws),
  });
}

// Count the room's multiplayer session once (docs/specs/017-telemetry/telemetry.md).
export function noteMultiplayer(room: DocumentRoom): void {
  const env = room.roomEnv;
  presence.noteMultiplayer(
    room,
    env ? () => reportServerEvent(env, 'Document', 'Used', 'Multiplayer') : null,
  );
}
