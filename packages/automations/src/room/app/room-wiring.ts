// A product room's Automations, wired the same in every room (liveworkspace/docs/specs/002-architecture/
// architecture.md "One room, five products"; blueprint item-engine.md "Wiring an app"): the one ItemEngine over the
// app's kinds, the comment triggers' watch where the app has comment threads, where the item stands, the room as
// the public doors need it, what a wake restores, what the alarm runs and what a purge leaves. The room is read
// through one structural shape (`AutomationsRoom`), so a product's room class stays its own; the app hands in only
// its kinds, its kit, its tab link table and its storage key.
import type { ItemTier } from '@liveworkspace/subscription';
import type { App } from '@liveworkspace/index-client';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import type { ItemKinds, ItemWord } from '../../item';
import type { AutomationPerson } from '../../types';
import { aiClient, type AutomationsAi } from '../automation-ai';
import { kitCrossApp } from '../cross-app';
import type { Sql } from '../sql';
import { ItemEngine } from '../item/engine';
import type { ItemRoomKit } from '../item/kit';
import { runItemAutomations } from '../item/wake';
import { CollabWatch, watchRules, type CollabRows } from './collab-watch';
import type { ItemDoorRoom } from './doors';
import { SOMEONE } from './host';
import { itemHookUrl } from './kit-mail';
import { kitSends, type ItemSendsDoor } from './kit-sends';
import { ItemStandingKeeper, type StoredStanding } from './standing';

// The room as its Automations read it: every product room's Durable Object has these.
export interface AutomationsRoom {
  readonly state: {
    storage: { sql: Sql; put(key: string, value: StoredStanding): Promise<unknown> };
    waitUntil(promise: Promise<unknown>): void;
  };
  // Whether the item's schema stands for this wake.
  readonly schemaReady: boolean;
  armAlarm(): void;
  readonly tier: ItemTier | null;
  readonly standing: ItemStandingKeeper;
  readonly automations: ItemEngine;
  // The comment triggers' watch, in a room whose app has comment threads.
  readonly collab?: CollabWatch;
}

/** The room's engine. Its schedule reads as empty, and its rules hear nothing, until the schema stands and while
 *  the item is put away. */
export function newRoomEngine(
  room: AutomationsRoom,
  input: { kinds: ItemKinds; kit: () => ItemRoomKit | null },
): ItemEngine {
  return new ItemEngine({
    sql: () => room.state.storage.sql,
    ready: () => room.schemaReady,
    arm: () => room.armAlarm(),
    kinds: input.kinds,
    kit: input.kit,
    putAway: () => room.standing.putAway,
    tier: () => room.tier,
  });
}

/** The storage key an item's standing is kept under: `documentStanding` unless the item is named otherwise. */
export const standingKey = (item = 'document'): string => `${item}Standing`;

/** The comment and action triggers' watch over each tab's threads, following every rule write. `item`: the item's
 *  name, whose `<item>_tabs` table links its tabs (`document` by default); `rows`: a stored tab body's threads and
 *  actions. Made after the engine. */
export function newRoomCollabWatch(
  room: AutomationsRoom,
  input: { item?: string; rows: (data: string) => CollabRows },
): CollabWatch {
  const watch = new CollabWatch({
    engine: () => room.automations,
    sql: () => room.state.storage.sql,
    ready: () => room.schemaReady,
    arm: () => room.armAlarm(),
    links: `${input.item ?? 'document'}_tabs`,
    rows: input.rows,
  });
  watchRules(room.automations, watch);
  return watch;
}

/** Where the item stands at the index: while it is archived or in the Trash its rules hear nothing and nothing of
 *  theirs wakes it. Kept under standingKey(item). `collab`: whether the room has a comment watch (made later, so read
 *  when needed); every room but one has, so it defaults to true. */
export function newRoomStanding(
  room: AutomationsRoom,
  input: { item?: string; itemWord: ItemWord; collab?: boolean },
): ItemStandingKeeper {
  return new ItemStandingKeeper({
    key: standingKey(input.item),
    itemWord: input.itemWord,
    put: (key, value) => room.state.storage.put(key, value),
    sql: () => room.state.storage.sql,
    ready: () => room.schemaReady,
    engine: () => room.automations,
    ...(input.collab !== false ? { collab: () => room.collab as CollabWatch } : {}),
    arm: () => room.armAlarm(),
  });
}

/** The room as the public doors need it (an Incoming Webhook call, a rule email's unsubscribe). `started`: whether
 *  the item's schema is stored; `ensure`: the schema made ready for this wake. */
export const roomDoors = (
  room: AutomationsRoom,
  schema: { started(): boolean; ensure(): void },
): ItemDoorRoom => ({
  started: () => schema.started(),
  ensure: () => schema.ensure(),
  engine: room.automations,
  arm: () => room.armAlarm(),
});

/** After a wake, once the schema stands: the rules heard, the queue's, the times' and the settles' next wake, and
 *  the comment watch's. */
export function restoreRoomAutomations(room: AutomationsRoom, now: number): void {
  room.automations.restore(now);
  room.collab?.restore();
}

/** The alarm's share: what waits is run when it is due. Never throws (runItemAutomations). */
export async function runRoomAutomations(room: AutomationsRoom, now: number): Promise<void> {
  if (room.automations.schedule.due(now)) await runItemAutomations(room.automations, now);
}

/** The item is gone for good: nothing is heard and nothing wakes it. */
export function forgetRoomAutomations(room: AutomationsRoom): void {
  room.standing.forget();
  room.automations.clear();
  // The settlers and the straight kinds follow the rules, which are gone with the schema.
  room.automations.sync();
  room.collab?.forget();
}

// The kit's parts every room binds the same way: the index's doors, the AI binding, the hook links, the standing
// and the room's own waitUntil.
export type RoomKitShared = Pick<
  ItemRoomKit,
  'sends' | 'crossApp' | 'ai' | 'telemetry' | 'hookUrl' | 'putAway' | 'defer'
>;

export interface RoomKitSharedInput {
  itemId: string;
  // The app's name, for steps in other apps.
  app: App;
  // The app's own address, for an Incoming Webhook's link.
  baseUrl: string;
  // The index's client, or null where it isn't bound.
  index: (ItemSendsDoor & NonNullable<Parameters<typeof kitCrossApp>[0]>) | null;
  // The Worker's AI binding and its gateway.
  env: { AI?: AutomationsAi; AI_GATEWAY?: string };
  telemetry(events: TelemetryWireEvent[]): Promise<void>;
}

/** The shared half of the room's kit: sends and steps in other apps through the index (liveworkspace
 *  automations.md "Steps in other apps": as the author), AI, telemetry, the hook link, the standing and the defer. */
export function roomKitShared(room: AutomationsRoom, input: RoomKitSharedInput): RoomKitShared {
  return {
    sends: kitSends(input.index),
    crossApp: { client: kitCrossApp(input.index), app: input.app },
    ai: {
      client: aiClient(input.env),
      ...(input.env.AI_GATEWAY ? { gateway: input.env.AI_GATEWAY } : {}),
    },
    telemetry: (events) => input.telemetry(events),
    hookUrl: (ruleId) => itemHookUrl(input.baseUrl, input.itemId, ruleId),
    putAway: () => room.standing.putAway,
    defer: (promise) => room.state.waitUntil(promise),
  };
}

/** A step from another app's author, as their profile names them: Someone where it can't be read. */
export async function crossAppAuthor(
  id: string,
  profile: (id: string) => Promise<{ name?: string | null; color?: string | null } | null>,
): Promise<AutomationPerson> {
  const person = await profile(id).catch(() => null);
  return { id, name: person?.name || SOMEONE.name, color: person?.color || SOMEONE.color };
}
