// What the room's constructor (document-room.ts) wires up: the env's DOCUMENT_ROOM answering this object's own id,
// the document's owner and team kept from its grants, a Participant's writes, and the surface the internal endpoints act
// on. Each takes the room.
import type { ItemHeadSync } from '@liveworkspace/index-app';
import { sqlItemHeadSync } from '@liveworkspace/index-app/room/sessions/head';
import { RoomParticipantWrites } from '../room-participant';
import { type InternalRoom } from '../room-internal';
import type { DocumentRoom } from './document-room';
import { ensureSchema, noteWrite } from './document-room-content';
import { sequenceMutation } from '@liveworkspace/index-app/room/sessions/order';
import {
  clearAgentsFor,
  handleAgentPresence,
} from '@liveworkspace/index-app/room/sessions/presence';
import {
  closeAllIfTrashed,
  closeSessionsForAccessChange,
  closeSessionsOfChangedLink,
  sendTo,
} from '@liveworkspace/index-app/room/sessions/sockets';
import { liveSessions } from './document-room-presence';
import { readHolds } from './document-room-holds';
import { moveSiteGauge } from '../publishing/published-gauge';

// This env's DOCUMENT_ROOM, answering this knowledgebase's own id with this object (api-kit room/sessions/namespace.ts).
export { localNamespace } from '@liveworkspace/index-app/room/sessions/namespace';

// The knowledgebase's owner and team as its own row keeps them (api-kit room/sessions/head.ts).
export function roomHead(room: DocumentRoom): ItemHeadSync {
  return sqlItemHeadSync({
    sql: () => room.state.storage.sql,
    table: 'document',
    itemId: () => room.documentId,
    ensureSchema: () => ensureSchema(room),
    // The owner the knowledgebase is leaving, whose count its published site comes off (publishing/
    // published-gauge.ts; Pro on only). Null for a guest's, which the service never counted.
    before: () => (room.tier.on ? { from: room.tier.scope() } : null),
    taken: (_head, moving) => {
      noteWrite(room);
      // A new owner or team can open or close a Community post: it asks where it stands now.
      if (room.communityAt !== null) room.communityAt = Date.now();
      if (moving && room.documentId !== null)
        room.state.waitUntil(
          moveSiteGauge(room.tier, room.state.storage.sql, room.documentId, moving.from),
        );
    },
  });
}

// A Participant's writes on the room's tab write queue and ordered stream (room-participant.ts).
export function roomParticipantWrites(room: DocumentRoom): RoomParticipantWrites {
  return new RoomParticipantWrites({
    env: room.roomEnv,
    enqueue: (step) => room.queueTabWrite(step),
    sequence: (from, op, except) => sequenceMutation(room, from, op, except),
    sendTo: (ws, payload) => sendTo(room, ws, payload),
    position: () => ({ epoch: room.epoch, seq: room.seq }),
  });
}

// The room's surface the api worker's internal endpoints act on (room-internal.ts).
export function roomInternal(room: DocumentRoom): InternalRoom {
  return {
    broadcastSystemOp: (op) => room.broadcastSystemOp(op),
    closeSessionsOfChangedLink: (op) => closeSessionsOfChangedLink(room, op),
    closeAllIfTrashed: (op) => closeAllIfTrashed(room, op),
    clearAgentsFor: (op) => clearAgentsFor(room, op),
    closeSessionsForAccessChange: (close) => closeSessionsForAccessChange(room, close),
    purge: () => room.purge(),
    handleAgentPresence: (req, u) => handleAgentPresence(room, req, u),
    sequenceMutation: (from, op) => sequenceMutation(room, from, op),
    readSelections: (tabId, person) => room.selections.read(tabId, liveSessions(room), person),
    readLedger: (tabId, since) => room.ledger.read(tabId, since),
    readHolds: (tabId) => readHolds(room, tabId),
    epoch: () => room.epoch,
  };
}
