// A document's Automations as its room holds them (docs/specs/013-workspace/automations.md; blueprint automations.md
// "The engine in the room"; liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "Wiring an app"): the
// platform's room wiring (@liveworkspace/automations/room room-wiring.ts: the engine, the comment triggers' watch,
// where the document stands, the public doors, what a wake restores, the alarm's run and a purge), bound here to
// liveknowledge' kinds, its tab links and its stored tab bodies. The kit the engine runs with is document-kit.ts.
import { collabIndexRowsFromElements, type Element } from '@liveknowledge/document';
import { KINDS, REVIEW_DUE_EVENT } from '@liveknowledge/document/automations';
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

/** Call `owe` (the review check, knowledge-work.ts) when a rule that is on comes to hear Review Due, so its first
 *  look marks the pages already due (review-events.ts) a minute after the rule is saved, not when the next review
 *  comes due. Once per change from heard nothing to heard: a sync that changes nothing owes nothing. */
export function watchReviewRules(engine: ItemEngine, owe: () => void): void {
  let heard = false;
  const synced = engine.store.onSchedule;
  engine.store.onSchedule = () => {
    synced();
    const hears = engine.kinds.has(REVIEW_DUE_EVENT);
    if (hears && !heard) owe();
    heard = hears;
  };
}

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). */
export const automationDoors = (room: DocumentRoom): ItemDoorRoom =>
  roomDoors(room, { started: () => room.storedSchema(), ensure: () => ensureSchema(room) });

export const restoreAutomations = restoreRoomAutomations;
export const runDocumentAutomations = runRoomAutomations;
export const forgetAutomations = forgetRoomAutomations;
