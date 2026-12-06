// What the room's constructor (document-room.ts) wires up, apart from its content: the item's tier, the Call Minutes
// meter, the calls' grants, recheck and orphans, a Participant's writes, the surface the api worker's internal
// endpoints act on, and the facilitator's baton. Each takes the room.
import { roomTier } from '@liveworkspace/automations/room';
import { sessionMatchesAccessClose } from '@liveworkspace/api-kit/room-access';
import { subscriptionClientOf, type ItemTier } from '@liveworkspace/subscription';
import { CallGrants } from '../calls/call-grants';
import { CALL_METER_KEY, CallMeter, type CallMeterState } from '../calls/call-meter';
import { CALL_ORPHANS_KEY, CallOrphans, type CallOrphan } from '../calls/call-orphans';
import { CallRecheck } from '../calls/call-recheck';
import { closeTracks, type RealtimeError } from '../calls/realtime-api';
import { RoomFacilitator } from '../room-facilitator';
import type { InternalRoom } from '../room-internal';
import { RoomParticipantWrites } from '../room-participant';
import type { DocumentRoom } from './document-room';
import {
  callSessionHolders,
  endCallSessions,
  endCallsOf,
  realtimeOf,
  severCall,
} from './room-call-sessions';
import { renamePerson } from './room-names';
import {
  handleAgentPresence,
  liveSessions,
  socketByPresence,
} from '@liveworkspace/index-app/room/sessions/presence';
import {
  closeAllIfTrashed,
  closeSessionsForAccessChange,
} from '@liveworkspace/index-app/room/sessions/sockets';

// The item's tier (liveworkspace/docs/specs/019-subscription/subscription.md "Who pays for an item"): read from the
// Space's owner. With Pro off it asks nothing and every limit is the legacy one.
export function newRoomTier(room: DocumentRoom): ItemTier {
  return roomTier({
    app: 'livehuddle.app',
    env: () => room.roomEnv ?? null,
    sql: () => room.state.storage.sql,
    ready: () => room.schemaReady,
    table: 'document',
    id: () => room.documentId,
    defer: (work) => room.state.waitUntil(work),
  });
}

// The Space's Call Minutes meter (docs/specs/012-collaboration/call-minutes.md "The meter"; calls/call-meter.ts):
// with Pro on, one minute spent from the owner's month for each person in a call, at the start of each minute.
// With Pro off it does nothing: no storage, no alarm, no request.
export function newCallMeter(room: DocumentRoom): CallMeter {
  return new CallMeter({
    client: () => (room.roomEnv ? subscriptionClientOf(room.roomEnv, 'livehuddle.app') : null),
    now: () => Date.now(),
    load: () => room.state.storage.get<CallMeterState>(CALL_METER_KEY),
    save: (state) => void room.state.storage.put(CALL_METER_KEY, state),
    sessions: () => callSessionHolders(room),
    end: () => endCallSessions(room),
    tell: (op) => room.broadcast({ kind: 'op', from: 'system', op }),
    sever: (sessionId) => severCall(room, sessionId),
    arm: () => room.armAlarm(),
    defer: (work) => room.state.waitUntil(work),
  });
}

// What the room let each call session receive (calls/call-grants.ts): one storage key per subscriber session.
export function newCallGrants(room: DocumentRoom): CallGrants {
  return new CallGrants({
    list: (prefix) => room.state.storage.list({ prefix }),
    put: (key, value) => void room.state.storage.put(key, value),
    delete: (key) => void room.state.storage.delete(key),
  });
}

// The sessions no connection holds, closed at Realtime once their grace runs out, Pro on or off (calls/call-orphans.ts).
export function newCallOrphans(room: DocumentRoom): CallOrphans {
  return new CallOrphans({
    now: () => Date.now(),
    load: () => room.state.storage.get<CallOrphan[]>(CALL_ORPHANS_KEY),
    save: (orphans) => void room.state.storage.put(CALL_ORPHANS_KEY, orphans),
    held: (sessionId) => callSessionHolders(room).has(sessionId),
    sever: (sessionId) => severCall(room, sessionId),
    arm: () => room.armAlarm(),
    defer: (work) => room.state.waitUntil(work),
  });
}

// The most mids one forced close names (realtime-api.ts severs in the same batches).
const CLOSE_BATCH = 64;

// Close a subscriber's subscriptions at Realtime without its browser's say: true once they no longer stand (closed,
// or the session gone), false when Realtime could not be reached and they may still.
async function forceClose(
  room: DocumentRoom,
  subscriber: string,
  mids: string[],
): Promise<boolean> {
  const env = realtimeOf(room);
  if (!env) return true;
  try {
    for (let i = 0; i < mids.length; i += CLOSE_BATCH) {
      await closeTracks(env, subscriber, mids.slice(i, i + CLOSE_BATCH), undefined);
    }
    return true;
  } catch (error) {
    const status = (error as RealtimeError).status;
    // A 4xx is Realtime's word that nothing stands to close (the session or the track is gone).
    if (status >= 400 && status < 500) return true;
    console.warn('[calls] recheck close failed', status);
    return false;
  }
}

// The hearing check again while subscriptions stand (calls/call-recheck.ts): closes what the room would now refuse,
// and tells the subscriber's own connection.
export function newCallRecheck(room: DocumentRoom): CallRecheck {
  return new CallRecheck({
    grants: room.callGrants,
    refused: (grants, touched) => room.calls.recheck(grants, touched),
    close: (subscriber, mids) => forceClose(room, subscriber, mids),
    tell: (subscriber, mids) => {
      for (const ws of room.state.getWebSockets()) {
        if (room.readSession(ws)?.callSession !== subscriber) continue;
        room.sendTo(ws, { kind: 'op', from: 'system', op: { kind: 'call-closed', mids } });
      }
    },
    schedule: (work, ms) => void setTimeout(work, ms),
    defer: (work) => room.state.waitUntil(work),
  });
}

// A Participant's content and answers (docs/specs/013-workspace/share-roles.md), see room-participant.ts.
export function newParticipantWrites(room: DocumentRoom): RoomParticipantWrites {
  return new RoomParticipantWrites({
    env: room.roomEnv,
    enqueue: (step) => room.queueTabWrite(step),
    sequence: (from, op, except) => room.sequenceMutation(from, op, except),
    sendTo: (ws, payload) => room.sendTo(ws, payload),
    position: () => ({ epoch: room.epoch, seq: room.seq }),
    readLedger: (tabId) => room.ledger.read(tabId),
  });
}

// The surface the api worker's internal endpoints act on (room-internal.ts).
export function newInternalRoom(room: DocumentRoom): InternalRoom {
  return {
    broadcastSystemOp: (op) => room.broadcastSystemOp(op),
    closeSessionsOfChangedLink: (op) => room.closeSessionsOfChangedLink(op),
    closeAllIfTrashed: (op) => {
      // Trashed: every call in the Space ends at Realtime with its sockets (meeting-rooms-and-stage.md "Trust").
      if ((op as { kind?: unknown } | null)?.kind === 'document-trashed')
        endCallsOf(room, () => true);
      closeAllIfTrashed(room, op);
    },
    clearAgentsFor: (op) => room.clearAgentsFor(op),
    closeSessionsForAccessChange: (close) => {
      // Whoever lost access loses their call at Realtime too, at once, Pro on or off.
      endCallsOf(room, (session) => sessionMatchesAccessClose(session, close));
      closeSessionsForAccessChange(room, close);
    },
    purge: () => room.purge(),
    handleAgentPresence: (req, u) => handleAgentPresence(room, req, u),
    sequenceMutation: (from, op) => room.sequenceMutation(from, op),
    readSelections: (tabId, person) => room.selections.read(tabId, liveSessions(room), person),
    readLedger: (tabId, since) => room.ledger.read(tabId, since),
    epoch: () => room.epoch,
    renamePerson: (personTag, name) => renamePerson(room, personTag, name),
  };
}

// Who is running the session (docs/specs/012-collaboration/facilitator.md): the baton, restored by room-restore.ts.
export function newFacilitator(room: DocumentRoom): RoomFacilitator {
  return new RoomFacilitator({
    storage: room.state.storage,
    broadcast: (payload, except) => room.broadcast(payload, except),
    sendTo: (ws, payload) => room.sendTo(ws, payload),
    sendToPresence: (presenceId, payload) => room.sendToPresence(presenceId, payload),
    socketByPresence: (presenceId) => socketByPresence(room, presenceId),
    readSession: (ws) => room.readSession(ws),
    armAlarm: () => room.armAlarm(),
  });
}
