// The calls routes' questions to the room, as DocumentRoom's RPC methods answer them
// (docs/specs/012-collaboration/meeting-rooms-and-stage.md "Trust", call-minutes.md).
import type { CallGrant, CallGrantEntry } from '../calls/call-grants';
import type { DocumentRoom } from './document-room';

type Room = DocumentRoom;
type HearingAsk = Parameters<Room['calls']['hearing']>[1][number];
type HearingAnswer = Awaited<ReturnType<Room['callsHearing']>>[number];
type CallsPayer = Parameters<Room['callMeter']['admit']>[0];

/** The mint route's question (#483): may this call session receive these tracks now? One answer per track. */
export async function hearing(
  room: Room,
  documentId: string,
  subscriber: string,
  asks: HearingAsk[],
): Promise<HearingAnswer[]> {
  room.bindDocument(documentId);
  // The owner's month of call minutes is used: nobody may receive anything (the route answers 429).
  if (room.callMeter.paused) return asks.map(() => 'minutes-used');
  return room.calls.hearing(subscriber, asks);
}

/** The tracks route, once Realtime accepted a subscribe: what this session was granted, on which mids, so the room
 *  can close it again once it may no longer be heard. */
export async function granted(
  room: Room,
  documentId: string,
  subscriber: string,
  grants: CallGrantEntry[],
): Promise<void> {
  room.bindDocument(documentId);
  await room.callGrants.record(subscriber, grants);
  room.callRecheck.noteGranted();
  // A step taken while Realtime answered was checked before this grant existed: check the subscriber's grants again.
  for (const ws of room.state.getWebSockets()) {
    const session = room.readSession(ws);
    if (session?.callSession === subscriber) room.callRecheck.touch(session.presenceId);
  }
}

/** The close route: the subscriber closed these mids itself. */
export async function released(
  room: Room,
  documentId: string,
  subscriber: string,
  mids: string[],
): Promise<void> {
  room.bindDocument(documentId);
  await room.callGrants.release(subscriber, mids);
}

/** The layer route: what this session was granted on each mid, or null where it was granted nothing. */
export async function grantsOf(
  room: Room,
  documentId: string,
  subscriber: string,
  mids: string[],
): Promise<(CallGrant | null)[]> {
  room.bindDocument(documentId);
  return room.callGrants.lookup(subscriber, mids);
}

/** A publish, a renegotiation and a layer switch, asked only with Pro on: is the Space's owner's month of call
 *  minutes used? (A subscribe learns the same from hearing, in its one call.) */
export async function paused(room: Room, documentId: string): Promise<boolean> {
  room.bindDocument(documentId);
  return room.callMeter.paused;
}

/** Before a session (call-minutes.md "A join is admitted first"): has the Space's owner call minutes left? Asked
 *  only with Pro on. */
export async function admit(room: Room, documentId: string, owner: CallsPayer) {
  room.bindDocument(documentId);
  return room.callMeter.admit(owner);
}

/** The owner's month of call minutes as the room knows it (the minutes read). Null with Pro off. */
export async function minutes(room: Room, documentId: string, owner: CallsPayer) {
  room.bindDocument(documentId);
  return room.callMeter.read(owner);
}
