// Who is in the room (design-room.ts): the roster frames, agent presence, a session leaving, the live sessions and the
// people a phone notification skips, and the multiplayer count. The room's side is @liveworkspace/api-kit's
// (room/sessions/presence.ts); this binds it to the design's room.
import { levelAtLeast, parseStoredLevel } from '@livedesign/api-schema';
import * as presence from '@liveworkspace/index-app/room/sessions/presence';
import { type LiveSession } from '../room-selections';
import { reportServerEvent } from '../server-telemetry';
import type { DesignRoom } from './design-room';

// Tell `target` who follows them, on their socket alone; `except` is a socket on its way out.
export function sendFollowers(room: DesignRoom, target: string, except?: WebSocket): void {
  presence.sendFollowers(room, target, except);
}

// Internal: an agent presence write from the worker (room-agent-presence.ts). Same trust argument as /broadcast.
export function handleAgentPresence(
  room: DesignRoom,
  request: Request,
  url: URL,
): Promise<Response> {
  return presence.handleAgentPresence(room, request, url);
}

// A trashed design or a changed link clears agent entries (room-agent-presence.ts, PR15).
export function clearAgentsFor(room: DesignRoom, op: unknown): Promise<void> {
  return presence.clearAgentsFor(room, op, 'design-trashed');
}

export function dropSession(room: DesignRoom, ws: WebSocket): void {
  presence.dropSession(room, ws);
}

// The person tags of the hello'd sessions: who is looking at the design now, whom a phone notification skips
// (docs/specs/014-identity/phone-notifications.md).
export function roomPeople(room: DesignRoom): Set<string> {
  return presence.roomPeople(room);
}

// Every hello'd session with a live socket, by presence id: what the selection store answers against. Only someone
// who may change the content holds what they select: never a Viewer.
export function liveSessions(room: DesignRoom): Map<string, LiveSession> {
  return presence.liveSessions(room, (_session, p) => ({
    holds: levelAtLeast(parseStoredLevel(p.role), 'participate'),
  }));
}

// Count the room's multiplayer session once (docs/specs/017-telemetry/telemetry.md).
export function noteMultiplayer(room: DesignRoom): void {
  const env = room.roomEnv;
  presence.noteMultiplayer(
    room,
    env ? () => reportServerEvent(env, 'Document', 'Used', 'Multiplayer') : null,
  );
}

// Send each client the roster minus its own entry (@liveworkspace/api-kit/room-roster).
export function broadcastPresence(room: DesignRoom, except?: WebSocket): void {
  presence.broadcastPresence(room, except);
}
