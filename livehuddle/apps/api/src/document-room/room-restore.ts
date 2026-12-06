// What a room restores on every wake, before any request can observe its `epoch` and `seq`: a wake re-runs the
// constructor, so without this gate a socket could be handed the freshly minted values and defeat the ordering. Then
// the facilitator, the agents, the standing, the content's maintenance state, stale attendance and the call meter.
import { agentPresenceLog } from '@liveworkspace/api-kit/room-agent-presence';
import { ORDER_STATE_KEY } from '@liveworkspace/index-app/room/sessions/order';
import type { DocumentRoom } from './document-room';
import { sweepStaleAttendance } from './room-attendance';
import { MAINTENANCE_KEY, restoreContentState } from './room-content-state';

export async function restoreRoom(room: DocumentRoom): Promise<void> {
  const { storage } = room.state;
  // Read here rather than through api-kit's restoreOrder (room/sessions/order.ts), which does the same: this room's
  // tests time its wake to the storage reads it awaits, and an extra await layer moves the restores behind it.
  const saved = await storage.get<{ epoch: string; seq: number }>(ORDER_STATE_KEY);
  if (saved) {
    room.epoch = saved.epoch;
    room.seq = saved.seq;
  } else {
    // First instantiation for this document: adopt the random epoch the constructor drew.
    await storage.put(ORDER_STATE_KEY, { epoch: room.epoch, seq: room.seq });
  }
  await room.baton.restore();
  for (const r of await room.agents.restore()) agentPresenceLog('expired', r);
  room.standing.restore(await storage.get(room.standing.key));
  restoreContentState(room, await storage.get<number>(MAINTENANCE_KEY));
  // Visits a restart left open (room-attendance.ts): only when the room starts with nobody connected.
  sweepStaleAttendance(room);
  // The call meter's minute (nothing is read with Pro off), and the call sessions still to close, Pro on or off,
  // with any a meter stored before they moved out of it.
  const legacyOrphans = await room.callMeter.restore();
  await room.callOrphans.restore(legacyOrphans);
  room.armAlarm();
}
