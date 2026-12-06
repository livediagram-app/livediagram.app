import * as presence from '@liveworkspace/index-app/room/sessions/presence';
import { reportServerEvent } from '../server-telemetry';
import type { DocumentRoom } from './document-room';
import { noteAttendance } from './room-attendance';
import { noteItemCall } from './room-item-call';

// Who is in the room (document-room.ts): its roster, the agents beside it, a session leaving, and the multiplayer
// count. The room's side is @liveworkspace/api-kit's (room/sessions/presence.ts); this binds it to the Space's room.

// A session ended: the presence relay forgets it, the facilitator's grace starts if it held the baton, and what it
// held of calls, knocks, bells and games goes; then its call session, its visit and the Space's call count.
export function dropSession(room: DocumentRoom, ws: WebSocket): void {
  presence.dropSession(room, ws, {
    leaving: (_ws, leaving, presenceId) => {
      room.presenceRelay.forget(ws, presenceId);
      if (presenceId) {
        room.baton.startGrace(presenceId);
        room.calls.forget(presenceId);
        room.knocks.forget(presenceId);
        room.bells.forget(presenceId);
        room.gameEvents.forget(presenceId);
      }
      // A call session the connection held is closed at Realtime unless a new connection proves it, Pro on or off
      // (call-orphans.ts).
      if (leaving?.callSession) room.callOrphans.dropped(leaving.callSession);
      // Their last connection on a tab gone ends their visit there (docs/specs/012-collaboration/tab-attendance.md).
      noteAttendance(room, ws, leaving, null);
      // A call's Space tells the index who is left in it (room-item-call.ts).
      noteItemCall(room);
    },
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
