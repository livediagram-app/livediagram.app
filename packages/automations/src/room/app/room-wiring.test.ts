import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { world, type World } from '../item/test-kit';
import type { ItemEngine } from '../item/engine';
import { COLLAB_SEEN_SCHEMA_STEP, type CollabWatch } from './collab-watch';
import {
  crossAppAuthor,
  forgetRoomAutomations,
  newRoomCollabWatch,
  newRoomEngine,
  newRoomStanding,
  standingKey,
  restoreRoomAutomations,
  roomDoors,
  roomKitShared,
  runRoomAutomations,
  type AutomationsRoom,
} from './room-wiring';
import type { StoredStanding } from './standing';

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

// A product room as its Automations read it, over a test world's SQLite and kit.
type TestRoom = {
  -readonly [K in keyof AutomationsRoom]: AutomationsRoom[K];
} & { stored: Map<string, StoredStanding>; armed: number; deferred: Promise<unknown>[] };

function roomOf(w: World, withCollab: boolean): TestRoom {
  w.sql.exec(COLLAB_SEEN_SCHEMA_STEP);
  const room = {
    stored: new Map<string, StoredStanding>(),
    armed: 0,
    deferred: [] as Promise<unknown>[],
    schemaReady: true,
    tier: null,
  } as unknown as TestRoom;
  room.state = {
    storage: {
      sql: w.sql,
      put: async (key, value) => void room.stored.set(key, value),
    },
    waitUntil: (promise) => void room.deferred.push(promise),
  };
  room.armAlarm = () => void (room.armed += 1);
  // As a room's constructor makes them: the standing first, then the engine, then the watch.
  room.standing = newRoomStanding(room, {
    item: 'item',
    itemWord: 'document',
    collab: withCollab,
  });
  room.automations = newRoomEngine(room, { kinds: w.kit.kinds, kit: () => w.kit });
  if (withCollab)
    room.collab = newRoomCollabWatch(room, {
      rows: () => ({ threads: [], actions: [] }),
    });
  return room;
}

describe('the room wiring', () => {
  it("keeps a document's standing under documentStanding unless the item is named, and watches its comments", async () => {
    expect(standingKey()).toBe('documentStanding');
    expect(standingKey('design')).toBe('designStanding');
    const w = world();
    const room = roomOf(w, true);
    room.standing = newRoomStanding(room, { itemWord: 'document' });
    const changed = vi.spyOn(room.collab as CollabWatch, 'rulesChanged');
    await room.standing.take({ archived: true, trashed: false, at: 1 });
    expect(room.stored.get('documentStanding')).toMatchObject({ putAway: true });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("builds the engine over the room's storage, kinds, kit, standing and alarm", async () => {
    const w = world();
    const room = roomOf(w, false);
    const engine: ItemEngine = room.automations;
    expect(engine.sql()).toBe(w.sql);
    expect(engine.defs).toBe(w.kit.kinds);
    w.rule({ trigger: { kind: 'tab_added' } });
    engine.restore(Date.now());
    expect(engine.kinds.has('tab_added')).toBe(true);
    // Put away, the rules hear nothing.
    await room.standing.take({ archived: true, trashed: false, at: 1 });
    expect(room.stored.get('itemStanding')).toMatchObject({ putAway: true });
    expect(room.standing.putAway).toBe(true);
    expect(room.armed).toBeGreaterThan(0);
  });

  it('keeps no comment watch where the app has none, and tells the watch where it has one', async () => {
    const plain = roomOf(world(), false);
    expect(plain.collab).toBeUndefined();
    await plain.standing.take({ archived: true, trashed: false, at: 1 });

    const room = roomOf(world(), true);
    const watch = room.collab as CollabWatch;
    const changed = vi.spyOn(watch, 'rulesChanged');
    await room.standing.take({ archived: true, trashed: false, at: 1 });
    expect(changed).toHaveBeenCalledTimes(1);
    // Every rule write reaches the watch.
    room.automations.store.onSchedule();
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("hands the watch and the standing the room's own SQLite and alarm, and brings a put-away item back", async () => {
    const w = world();
    const room = roomOf(w, true);
    // The watch reads the room's SQLite and arms its alarm.
    const watchInput = (room.collab as unknown as { input: { sql(): unknown; arm(): void } }).input;
    expect(watchInput.sql()).toBe(w.sql);
    const armed = room.armed;
    watchInput.arm();
    expect(room.armed).toBe(armed + 1);
    // Back from Archived: the standing reads the schema and the SQLite to skip what waited too long, then restores.
    const restore = vi.spyOn(room.automations, 'restore');
    await room.standing.take({ archived: true, trashed: false, at: 1 });
    await room.standing.take({ archived: false, trashed: false, at: 2 });
    expect(restore).toHaveBeenCalledTimes(1);
    expect(room.stored.get('itemStanding')).toMatchObject({ putAway: false, at: 2 });
  });

  it('restores, runs and forgets the engine, and the watch where there is one', async () => {
    for (const withCollab of [false, true]) {
      const room = roomOf(world(), withCollab);
      const engine = room.automations;
      const restore = vi.spyOn(engine, 'restore');
      const clear = vi.spyOn(engine, 'clear');
      const sync = vi.spyOn(engine, 'sync');
      const forget = vi.spyOn(room.standing, 'forget');
      const watch = room.collab;
      const watched = watch
        ? { restore: vi.spyOn(watch, 'restore'), forget: vi.spyOn(watch, 'forget') }
        : null;
      restoreRoomAutomations(room, 5);
      expect(restore).toHaveBeenCalledWith(5);
      forgetRoomAutomations(room);
      expect(forget).toHaveBeenCalled();
      expect(clear).toHaveBeenCalled();
      expect(sync).toHaveBeenCalled();
      if (watched) {
        expect(watched.restore).toHaveBeenCalledTimes(1);
        expect(watched.forget).toHaveBeenCalledTimes(1);
      }
    }
  });

  it('runs the queue only when the schedule is due', async () => {
    const room = roomOf(world(), false);
    const due = vi.spyOn(room.automations.schedule, 'due').mockReturnValue(false);
    const deps = vi.spyOn(room.automations, 'deps');
    await runRoomAutomations(room, 10);
    expect(due).toHaveBeenCalledWith(10);
    expect(deps).not.toHaveBeenCalled();
    due.mockReturnValue(true);
    await expect(runRoomAutomations(room, 10)).resolves.toBeUndefined();
  });

  it('hands the doors the schema checks, the engine and the alarm', () => {
    const room = roomOf(world(), false);
    const schema = { started: vi.fn(() => true), ensure: vi.fn() };
    const doors = roomDoors(room, schema);
    expect(doors.started()).toBe(true);
    doors.ensure();
    expect(schema.ensure).toHaveBeenCalledTimes(1);
    expect(doors.engine).toBe(room.automations);
    const armed = room.armed;
    doors.arm();
    expect(room.armed).toBe(armed + 1);
  });
});

describe('roomKitShared', () => {
  const telemetry = vi.fn(async () => {});

  it('binds the index, AI and its gateway, the hook link, the standing and the defer', async () => {
    const room = roomOf(world(), false);
    const index = {
      pushAutomationSends: vi.fn(async () => ({ results: [] })),
      pushAutomationStep: vi.fn(async () => ({ ok: true as const, text: 'done' })),
    };
    const ai = { run: vi.fn() } as never;
    const kit = roomKitShared(room, {
      itemId: 'd1',
      app: 'livediagram',
      baseUrl: 'https://app.example',
      index,
      env: { AI: ai, AI_GATEWAY: 'gw' },
      telemetry,
    });
    expect(kit.sends).not.toBeNull();
    expect(kit.crossApp).toMatchObject({ app: 'livediagram' });
    expect(kit.crossApp?.client).not.toBeNull();
    expect(kit.ai).toEqual({ client: ai, gateway: 'gw' });
    await kit.telemetry([]);
    expect(telemetry).toHaveBeenCalledWith([]);
    expect(kit.hookUrl('r1')).toContain('https://app.example');
    expect(kit.hookUrl('r1')).toContain('r1');
    expect(kit.putAway()).toBe(false);
    const promise = Promise.resolve();
    kit.defer(promise);
    expect(room.deferred).toEqual([promise]);
  });

  it('has no sends, no cross-app client and no AI where none is bound', () => {
    const room = roomOf(world(), false);
    const kit = roomKitShared(room, {
      itemId: 'd1',
      app: 'livedesign',
      baseUrl: 'https://app.example',
      index: null,
      env: {},
      telemetry,
    });
    expect(kit.sends).toBeNull();
    expect(kit.crossApp).toEqual({ client: null, app: 'livedesign' });
    expect(kit.ai).toEqual({ client: null });
  });
});

describe('crossAppAuthor', () => {
  it("names the author by their profile, and Someone's name and colour where it has none", async () => {
    expect(await crossAppAuthor('u1', async () => ({ name: 'Ana', color: '#123456' }))).toEqual({
      id: 'u1',
      name: 'Ana',
      color: '#123456',
    });
    const someone = await crossAppAuthor('u2', async () => ({ name: '', color: null }));
    expect(someone).toEqual({ id: 'u2', name: 'Someone', color: '#94a3b8' });
    expect(await crossAppAuthor('u3', async () => null)).toMatchObject({ name: 'Someone' });
    expect(
      await crossAppAuthor('u4', () => Promise.reject(new Error('accounts are down'))),
    ).toMatchObject({ id: 'u4', name: 'Someone' });
  });
});
