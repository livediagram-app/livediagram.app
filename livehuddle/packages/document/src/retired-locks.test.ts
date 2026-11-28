import { describe, expect, it } from 'vitest';
import { dropRetiredLocks } from './retired-locks';
import { migrateStoredTab } from './stored-tab';

// docs/specs/002-project-scope/not-in-livehuddle.md "Element and Tab Locking": a tab saved locked still opens,
// unlocked. An element's lock is kept (docs/specs/008-canvas/element-locking.md "Stored locks from before").
const square = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'shape',
  shape: 'focus-button',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...extra,
});

describe('dropRetiredLocks', () => {
  it('hands back the same tab when nothing on it is locked', () => {
    const tab = { id: 't', name: 'T', elements: [square('a')] };
    expect(dropRetiredLocks(tab)).toBe(tab);
  });

  it('hands back the same tab when it has no elements array', () => {
    const tab = { id: 't', name: 'T' };
    expect(dropRetiredLocks(tab)).toBe(tab);
  });

  it("drops the tab's own lock and keeps the rest", () => {
    expect(dropRetiredLocks({ id: 't', name: 'T', locked: true, elements: [] })).toEqual({
      id: 't',
      name: 'T',
      elements: [],
    });
  });

  it("keeps every element's lock", () => {
    const tab = { id: 't', name: 'T', elements: [square('a', { locked: true }), square('c')] };
    expect(dropRetiredLocks(tab)).toBe(tab);
  });

  it('runs in the stored-tab migration: a locked tab loads unlocked, its locked elements stay locked', () => {
    const tab = {
      id: 't',
      name: 'T',
      locked: true,
      elements: [square('a', { locked: true }), square('b', { locked: true })],
    };
    const out = migrateStoredTab(tab as never) as unknown as Record<string, unknown>;
    expect('locked' in out).toBe(false);
    const els = out.elements as Record<string, unknown>[];
    expect(els.map((el) => el.id)).toEqual(['a', 'b']);
    expect(els.every((el) => el.locked === true)).toBe(true);
  });
});
