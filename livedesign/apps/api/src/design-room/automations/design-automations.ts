// A design's Automations as its room holds them (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The engine in the room"; liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "Wiring an app"): the
// platform's room wiring (@liveworkspace/automations/room room-wiring.ts: the engine, the comment triggers' watch,
// where the design stands, the public doors, what a wake restores, the alarm's run and a purge), bound here to
// livedesign's kinds, its tab links and its stored tab bodies. The kit the engine runs with is design-kit.ts.
import { collabIndexRowsFromElements, type Element } from '@livedesign/design';
import { KINDS } from '@livedesign/design/automations';
import {
  newRoomCollabWatch,
  newRoomEngine,
  newRoomStanding,
  roomDoors,
  tabElements,
  type CollabWatch,
  type ItemDoorRoom,
  type ItemEngine,
  type ItemStandingKeeper,
} from '@liveworkspace/automations/room';
import type { DesignRoom } from '../design-room';
import { ensureSchema } from '../design-room-content';
import { designKit } from './design-kit';

/** The room's engine. */
export const newDesignAutomations = (room: DesignRoom): ItemEngine =>
  newRoomEngine(room, { kinds: KINDS, kit: () => designKit(room) });

/** The comment and action triggers' watch over each tab's threads. */
export const newCollabWatch = (room: DesignRoom): CollabWatch =>
  newRoomCollabWatch(room, {
    item: 'design',
    rows: (data) => collabIndexRowsFromElements(tabElements(data) as Element[]),
  });

/** Where the design stands at the index. */
export const newStanding = (room: DesignRoom): ItemStandingKeeper =>
  newRoomStanding(room, { item: 'design', itemWord: KINDS.itemWord });

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). */
export const automationDoors = (room: DesignRoom): ItemDoorRoom =>
  roomDoors(room, { started: () => room.storedSchema(), ensure: () => ensureSchema(room) });
