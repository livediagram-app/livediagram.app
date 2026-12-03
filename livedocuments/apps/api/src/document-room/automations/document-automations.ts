// A document's Automations as its room holds them (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The engine in the room"; liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "Wiring an app"): the
// platform's room wiring (@liveworkspace/automations/room room-wiring.ts: the engine, the comment triggers' watch,
// where the document stands, the public doors, what a wake restores, the alarm's run and a purge), bound here to
// livedocuments' kinds, its tab links and its stored tab bodies. The kit the engine runs with is document-kit.ts.
import { collabIndexRowsFromElements, type Element } from '@livedocuments/document';
import { KINDS } from '@livedocuments/document/automations';
import {
  forgetRoomAutomations,
  newRoomCollabWatch,
  newRoomEngine,
  newRoomStanding,
  restoreRoomAutomations,
  roomDoors,
  runRoomAutomations,
  tabElements,
  type CollabWatch,
  type ItemDoorRoom,
  type ItemEngine,
  type ItemStandingKeeper,
} from '@liveworkspace/automations/room';
import type { DocumentRoom } from '../document-room';
import { ensureSchema } from '../document-room-content';
import { documentKit } from './document-kit';

// The storage key the document's standing is kept under.
export const STANDING_KEY = 'documentStanding';

/** The room's engine. */
export const newDocumentAutomations = (room: DocumentRoom): ItemEngine =>
  newRoomEngine(room, { kinds: KINDS, kit: () => documentKit(room) });

/** The comment and action triggers' watch over each tab's threads. */
export const newCollabWatch = (room: DocumentRoom): CollabWatch =>
  newRoomCollabWatch(room, {
    links: 'document_tabs',
    rows: (data) => collabIndexRowsFromElements(tabElements(data) as Element[]),
  });

/** Where the document stands at the index. */
export const newStanding = (room: DocumentRoom): ItemStandingKeeper =>
  newRoomStanding(room, { key: STANDING_KEY, itemWord: KINDS.itemWord, collab: true });

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). */
export const automationDoors = (room: DocumentRoom): ItemDoorRoom =>
  roomDoors(room, { started: () => room.storedSchema(), ensure: () => ensureSchema(room) });

export const restoreAutomations = restoreRoomAutomations;
export const runDocumentAutomations = runRoomAutomations;
export const forgetAutomations = forgetRoomAutomations;
