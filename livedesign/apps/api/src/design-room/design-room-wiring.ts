// What the room's constructor (design-room.ts) wires up: the env's DESIGN_ROOM answering this object's own id,
// the design's owner and team kept from its grants, a Participant's writes, and the surface the internal endpoints act
// on. Each takes the room.
import type { ItemHeadSync } from '@liveworkspace/index-app';
import { sqlItemHeadSync } from '@liveworkspace/index-app/room/sessions/head';
import { RoomParticipantWrites } from '../room-participant';
import { type InternalRoom } from '../room-internal';
import type { DesignRoom } from './design-room';
import { ensureSchema, noteWrite } from './design-room-content';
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
import { DESIGN_TRASHED, liveSessions } from './design-room-presence';

// This env's DESIGN_ROOM, answering this design's own id with this object (api-kit room/sessions/namespace.ts).
export { localNamespace } from '@liveworkspace/index-app/room/sessions/namespace';

// The design's owner and team as its own row keeps them (api-kit room/sessions/head.ts). A new owner or team can
// open or close a Community post: it asks where it stands now.
export function roomHead(room: DesignRoom): ItemHeadSync {
  return sqlItemHeadSync({
    sql: () => room.state.storage.sql,
    table: 'design',
    itemId: () => room.designId,
    ensureSchema: () => ensureSchema(room),
    taken: () => {
      noteWrite(room);
      if (room.communityAt !== null) room.communityAt = Date.now();
    },
  });
}

// A Participant's writes on the room's tab write queue and ordered stream (room-participant.ts).
export function roomParticipantWrites(room: DesignRoom): RoomParticipantWrites {
  return new RoomParticipantWrites({
    env: room.roomEnv,
    enqueue: (step) => room.queueTabWrite(step),
    sequence: (from, op, except) => sequenceMutation(room, from, op, except),
    sendTo: (ws, payload) => sendTo(room, ws, payload),
    position: () => ({ epoch: room.epoch, seq: room.seq }),
  });
}

// The room's surface the api worker's internal endpoints act on (room-internal.ts).
export function roomInternal(room: DesignRoom): InternalRoom {
  return {
    broadcastSystemOp: (op) => room.broadcastSystemOp(op),
    closeSessionsOfChangedLink: (op) => closeSessionsOfChangedLink(room, op),
    closeAllIfTrashed: (op) => closeAllIfTrashed(room, op, DESIGN_TRASHED),
    clearAgentsFor: (op) => clearAgentsFor(room, op, DESIGN_TRASHED.kind),
    closeSessionsForAccessChange: (close) => closeSessionsForAccessChange(room, close),
    purge: () => room.purge(),
    handleAgentPresence: (req, u) => handleAgentPresence(room, req, u),
    sequenceMutation: (from, op) => sequenceMutation(room, from, op),
    readSelections: (tabId, person) => room.selections.read(tabId, liveSessions(room), person),
    readLedger: (tabId, since) => room.ledger.read(tabId, since),
    epoch: () => room.epoch,
  };
}
