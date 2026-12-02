// @vitest-environment jsdom
// An Embed File's redrawn snapshot (liveworkspace/docs/specs/004-index/live-embeds.md "Kept fresh"): ticked outside undo
// history, only onto a slot that holds an embed, only when the picture differs, and never on a locked tab.
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newDashboard, readDashboard, type Tab } from '@liveplanner/project';
import { usePlanTabActions, withSlotContent } from './usePlanTabActions';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const OLD = 'data:image/webp;base64,AA==';
const NEW = 'data:image/webp;base64,BB==';
const ITEM = { app: 'livediagram', itemId: 'd1' } as const;

function setup(locked = false) {
  let n = 0;
  const base: Tab = {
    id: 'd',
    name: 'Overview',
    kind: 'dashboard',
    elements: [],
    dashboard: newDashboard(() => `id${++n}`),
  };
  const slot = base.dashboard!.rows[0]!.slots[0]!.id;
  const other = base.dashboard!.rows[0]!.slots[1]?.id ?? base.dashboard!.rows[1]!.slots[0]!.id;
  const filled = withSlotContent(base, slot, {
    type: 'embed',
    liveItem: ITEM,
    liveName: 'Flow',
    livePoster: OLD,
  });
  let tabs: Tab[] = [{ ...filled, ...(locked ? { locked: true } : {}) }];
  const commit = vi.fn();
  const tick = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  });
  const { result } = renderHook(() =>
    usePlanTabActions({ activeId: 'd', commitTabs: commit, tickTabs: tick }),
  );
  const posterOf = (id: string) => {
    const c = readDashboard(tabs[0]!.dashboard)!
      .rows.flatMap((r) => r.slots)
      .find((s) => s.id === id)?.content;
    return c?.type === 'embed' ? c.livePoster : undefined;
  };
  return { result, slot, other, tick, commit, posterOf, tabs: () => tabs };
}

describe('an Embed File slot’s snapshot, kept fresh', () => {
  it('takes a new picture through the tick, never a history step', () => {
    const { result, slot, commit, posterOf } = setup();
    result.current.refreshEmbedPoster(slot, NEW);
    expect(posterOf(slot)).toBe(NEW);
    expect(commit).not.toHaveBeenCalled();
  });

  it('hands the same tabs back for the same picture, a slot without an embed, a locked tab or a bad picture', () => {
    for (const locked of [false, true]) {
      const { result, slot, other, tabs } = setup(locked);
      const before = tabs();
      if (!locked) result.current.refreshEmbedPoster(slot, OLD);
      result.current.refreshEmbedPoster(other, NEW);
      result.current.refreshEmbedPoster(slot, 'javascript:alert(1)');
      if (locked) result.current.refreshEmbedPoster(slot, NEW);
      expect(tabs()).toBe(before);
    }
  });
});
