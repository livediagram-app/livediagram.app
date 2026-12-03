// A Space's Automations as its room holds them (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The engine in the room"; liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "Wiring an app"): the
// platform's room wiring (@liveworkspace/automations/room room-wiring.ts: the engine, where the Space stands, the
// public doors, what a wake restores, the alarm's run and a purge), bound here to livehuddle's kinds. livehuddle has
// no comment threads, so there is no collab watch. The kit the engine runs with is space-kit.ts.
import { KINDS } from '@livehuddle/document/automations';
import {
  newRoomEngine,
  newRoomStanding,
  roomDoors,
  type ItemDoorRoom,
  type ItemEngine,
  type ItemStandingKeeper,
} from '@liveworkspace/automations/room';
import type { DocumentRoom } from '../document-room';
import { spaceKit } from './space-kit';

/** The room's engine. */
export const newSpaceAutomations = (room: DocumentRoom): ItemEngine =>
  newRoomEngine(room, { kinds: KINDS, kit: () => spaceKit(room) });

/** Where the Space stands at the index. */
export const newStanding = (room: DocumentRoom): ItemStandingKeeper =>
  newRoomStanding(room, { itemWord: KINDS.itemWord, collab: false });

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). */
export const automationDoors = (room: DocumentRoom): ItemDoorRoom =>
  roomDoors(room, { started: () => room.hasSchema(), ensure: () => room.ensureSchema() });
