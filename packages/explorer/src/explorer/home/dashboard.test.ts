// Home's dashboard pass (one-explorer.md "Each item shows once"): Continue, then Pinned, then the widgets in the
// person's order, each item once; and the layout's moves.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  HOME_LAYOUT_DEFAULT,
  type HomeLayout,
  type LiveNowItem,
} from '@liveworkspace/index-client';
import { makeItem } from '../../test/fakeClient';
import {
  activityOf,
  crossWidget,
  homeDashboard,
  moveId,
  moveWidget,
  placeOf,
  sameLayout,
  stepId,
  stepWidget,
  widgetOrder,
} from './dashboard';

const opened = (i: number, at: number) => makeItem(i, { lastOpenedAt: at });
const liveOf = (i: number): LiveNowItem => ({
  item: makeItem(i),
  editedAt: 1,
  editor: null,
  call: null,
});
const ids = (list: readonly { id: string }[]) => list.map((i) => i.id);
const actIds = (list: readonly { item: { id: string } }[]) => list.map((a) => a.item.id);

describe('activityOf', () => {
  it('orders opened and made by the later of the two, each once', () => {
    const a = opened(1, 500);
    const b = opened(2, 900);
    const c = makeItem(3, { createdAt: 700, lastOpenedAt: null });
    // Made later than it was last opened: it counts from when it was made.
    const d = makeItem(4, { createdAt: 1_000, lastOpenedAt: 100 });
    const list = activityOf([a, b, d], [c, d]);
    expect(actIds(list)).toEqual(['item-4', 'item-2', 'item-3', 'item-1']);
    expect(list.map((x) => x.made)).toEqual([true, false, true, false]);
  });

  it('keeps an opened one as opened when it was opened after it was made', () => {
    const e = makeItem(5, { createdAt: 100, lastOpenedAt: 800 });
    const [only] = activityOf([e], [e]);
    expect(only).toMatchObject({ at: 800, made: false });
  });

  it('breaks a tie by id, so the order is the same on every read', () => {
    expect(actIds(activityOf([opened(2, 5), opened(1, 5)], []))).toEqual(['item-1', 'item-2']);
  });
});

describe('homeDashboard', () => {
  const activity = activityOf(
    Array.from({ length: 10 }, (_, k) => opened(k + 1, 1_000 - k)),
    [],
  );

  it('gives Continue the newest, Before That the next, skipping pinned ones', () => {
    const parts = homeDashboard({
      activity,
      pins: [makeItem(1)],
      live: [],
      used: [],
      layout: HOME_LAYOUT_DEFAULT,
      beforeMax: 3,
    });
    expect(parts.continueWith?.item.id).toBe('item-2');
    expect(actIds(parts.before)).toEqual(['item-3', 'item-4', 'item-5']);
    expect(ids(parts.pins)).toEqual(['item-1']);
    expect(actIds(parts.recent)).toEqual(['item-6', 'item-7', 'item-8', 'item-9', 'item-10']);
  });

  it('has nothing to continue when everything is pinned', () => {
    const parts = homeDashboard({
      activity: activityOf([opened(1, 5)], []),
      pins: [makeItem(1)],
      live: [],
      used: [],
      layout: HOME_LAYOUT_DEFAULT,
      beforeMax: 3,
    });
    expect(parts.continueWith).toBeNull();
  });

  it('lets each widget take only what one above it did not, in the person’s order', () => {
    const used = [makeItem(6), makeItem(7), makeItem(11)];
    const live = [liveOf(7), liveOf(12)];
    const recentFirst = homeDashboard({
      activity,
      pins: [],
      live,
      used,
      layout: HOME_LAYOUT_DEFAULT,
      beforeMax: 0,
      recentMax: 6,
    });
    // Recent takes 2 to 7; Live Now and Most Used then leave 6 and 7 out.
    expect(actIds(recentFirst.recent)).toEqual([
      'item-2',
      'item-3',
      'item-4',
      'item-5',
      'item-6',
      'item-7',
    ]);
    expect(actIds(recentFirst.live)).toEqual(['item-12']);
    expect(ids(recentFirst.used)).toEqual(['item-11']);

    const usedFirst = homeDashboard({
      activity,
      pins: [],
      live,
      used,
      layout: { main: ['used', 'recent'], side: ['live', 'inbox'] },
      beforeMax: 0,
      recentMax: 6,
    });
    expect(ids(usedFirst.used)).toEqual(['item-6', 'item-7', 'item-11']);
    expect(actIds(usedFirst.recent)).toEqual([
      'item-2',
      'item-3',
      'item-4',
      'item-5',
      'item-8',
      'item-9',
    ]);
    expect(actIds(usedFirst.live)).toEqual(['item-12']);
  });

  it('caps each widget at its size', () => {
    const parts = homeDashboard({
      activity,
      pins: [],
      live: Array.from({ length: 20 }, (_, k) => liveOf(100 + k)),
      used: Array.from({ length: 20 }, (_, k) => makeItem(200 + k)),
      layout: HOME_LAYOUT_DEFAULT,
      beforeMax: 0,
      recentMax: 2,
      liveMax: 4,
      usedMax: 5,
    });
    expect(parts.recent).toHaveLength(2);
    expect(parts.live).toHaveLength(4);
    expect(parts.used).toHaveLength(5);
  });

  it('stays linear: a full Home read and a large one well inside a frame', () => {
    const big = Array.from({ length: 2_000 }, (_, k) => opened(k, 1e9 - k));
    const made = Array.from({ length: 200 }, (_, k) => makeItem(5_000 + k, { createdAt: 1e9 + k }));
    const live = Array.from({ length: 500 }, (_, k) => liveOf(k * 3));
    const used = big.filter((_, k) => k % 2 === 0);
    const ms = cpuMsOf(() => {
      for (let n = 0; n < 20; n++)
        homeDashboard({
          activity: activityOf(big, made),
          pins: big.slice(0, 6),
          live,
          used,
          layout: HOME_LAYOUT_DEFAULT,
          beforeMax: 3,
          recentMax: 1_000,
          liveMax: 500,
          usedMax: 1_000,
        });
    });
    if (process.env.MEASURE) console.log(`dashboard pass: ${(ms / 20).toFixed(2)} ms`);
    expect(ms / 20).toBeLessThan(cpuBudgetMs(8));
  });
});

describe('the layout’s moves', () => {
  const layout: HomeLayout = { main: ['recent'], side: ['inbox', 'live', 'used'] };

  it('reads the order main first, and where each widget is', () => {
    expect(widgetOrder(layout)).toEqual(['recent', 'inbox', 'live', 'used']);
    expect(placeOf(layout, 'live')).toEqual({ column: 'side', index: 1, size: 3 });
  });

  it('steps within a column, never past its ends', () => {
    expect(stepWidget(layout, 'live', -1).side).toEqual(['live', 'inbox', 'used']);
    expect(stepWidget(layout, 'inbox', -1)).toBe(layout);
    expect(stepWidget(layout, 'used', 1)).toBe(layout);
    expect(stepWidget(layout, 'recent', 1)).toBe(layout);
  });

  it('crosses to the end of the other column, and may empty one', () => {
    const moved = crossWidget(layout, 'recent');
    expect(moved).toEqual({ main: [], side: ['inbox', 'live', 'used', 'recent'] });
    expect(crossWidget(moved, 'used')).toEqual({
      main: ['used'],
      side: ['inbox', 'live', 'recent'],
    });
  });

  it('moves to a place, clamped, the rest keeping their order', () => {
    expect(moveWidget(layout, 'used', 'main', 0)).toEqual({
      main: ['used', 'recent'],
      side: ['inbox', 'live'],
    });
    expect(moveWidget(layout, 'inbox', 'side', 99).side).toEqual(['live', 'used', 'inbox']);
    expect(sameLayout(moveWidget(layout, 'inbox', 'side', 0), layout)).toBe(true);
  });

  it('moves pins by a step or to a place', () => {
    expect(stepId(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
    expect(stepId(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(stepId(['a'], 'x', 1)).toEqual(['a']);
    expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveId(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a']);
  });
});
