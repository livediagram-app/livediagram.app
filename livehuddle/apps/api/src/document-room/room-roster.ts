import * as presence from '@liveworkspace/index-app/room/sessions/presence';
import type { LiveSession } from '../room-selections';
import { reportServerEvent } from '../server-telemetry';
import type { DocumentRoom } from './document-room';
import { noteAttendance } from './room-attendance';
import { noteItemCall } from './room-item-call';

// Who is in the room (document-room.ts): its roster, the agents beside it, a session leaving, and the multiplayer
// count. The room's side is @liveworkspace/api-kit's (room/sessions/presence.ts); this binds it to the Space's room.

/** The one connected socket wearing this presence id. */
export function socketByPresence(room: DocumentRoom, presenceId: string): WebSocket | null {
  return presence.socketByPresence(room, presenceId);
}

// Internal: an agent presence write from the worker (room-agent-presence.ts). Same trust argument as /broadcast.
export function handleAgentPresence(
  room: DocumentRoom,
  request: Request,
  url: URL,
): Promise<Response> {
  return presence.handleAgentPresence(room, request, url);
}

// A trashed document or a changed link clears agent entries (room-agent-presence.ts, PR15).
export function clearAgentsFor(room: DocumentRoom, op: unknown): Promise<void> {
  return presence.clearAgentsFor(room, op, 'document-trashed');
}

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
      // A call session the connection held is closed at Realtime unless a new connection proves it (call-meter.ts).
      if (leaving?.callSession) room.callMeter.dropped(leaving.callSession);
      // Their last connection on a tab gone ends their visit there (docs/specs/012-collaboration/tab-attendance.md).
      noteAttendance(room, ws, leaving, null);
      // A call's Space tells the index who is left in it (room-item-call.ts).
      noteItemCall(room);
    },
  });
}

// The person tags of the hello'd sessions: who is looking at the Space now, whom a phone notification skips
// (docs/specs/014-identity/phone-notifications.md).
export function roomPeople(room: DocumentRoom): Set<string> {
  return presence.roomPeople(room);
}

// Every hello'd session with a live socket, by presence id: what the selection store answers against.
export function liveSessions(room: DocumentRoom): Map<string, LiveSession> {
  return presence.liveSessions(room);
}

// Count the room's multiplayer session once (docs/specs/017-telemetry/telemetry.md).
export function noteMultiplayer(room: DocumentRoom): void {
  const env = room.roomEnv;
  presence.noteMultiplayer(
    room,
    env ? () => reportServerEvent(env, 'Document', 'Used', 'Multiplayer') : null,
  );
}

// Send each client the roster minus its own entry (@liveworkspace/api-kit/room-roster).
export function broadcastPresence(room: DocumentRoom, except?: WebSocket): void {
  presence.broadcastPresence(room, except);
}
