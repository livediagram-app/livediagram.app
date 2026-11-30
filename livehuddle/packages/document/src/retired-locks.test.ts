import { describe, expect, it } from 'vitest';
import type { Element } from './index';
import { dropRetiredElementLocks, dropRetiredLocks } from './retired-locks';
import { migrateIncomingElements, migrateStoredTab } from './stored-tab';

// docs/specs/002-project-scope/not-in-livehuddle.md "Element and Tab Locking" and "Element locking, again": a tab
// saved locked, or holding locked elements, opens with nothing locked, and is saved without the field.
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
  it('hands back the same tab when it carries no lock', () => {
    const tab = { id: 't', name: 'T', elements: [square('a')] };
    expect(dropRetiredLocks(tab)).toBe(tab);
  });

  it("drops the tab's own lock and keeps the rest", () => {
    expect(dropRetiredLocks({ id: 't', name: 'T', locked: true, elements: [] })).toEqual({
      id: 't',
      name: 'T',
      elements: [],
    });
  });
});

describe('dropRetiredElementLocks', () => {
  it('hands back the same array when no element carries a lock', () => {
    const elements = [square('a'), square('b')] as unknown as Element[];
    expect(dropRetiredElementLocks(elements)).toBe(elements);
  });

  it("drops each element's lock, true or false, and keeps the unlocked ones as they were", () => {
    const free = square('c');
    const elements = [
      square('a', { locked: true }),
      square('b', { locked: false }),
      free,
    ] as unknown as Element[];
    const out = dropRetiredElementLocks(elements);
    expect(out.every((el) => !('locked' in el))).toBe(true);
    expect(out[0]).toEqual(square('a'));
    expect(out[2]).toBe(free);
  });

  it('runs in the stored-tab migration: a locked tab with locked grass loads with nothing locked', () => {
    const tab = {
      id: 't',
      name: 'T',
      locked: true,
      elements: [square('a', { locked: true, shape: 'grass' }), square('b', { locked: true })],
    };
    const out = migrateStoredTab(tab as never) as unknown as Record<string, unknown>;
    expect('locked' in out).toBe(false);
    const els = out.elements as Record<string, unknown>[];
    expect(els.map((el) => el.id)).toEqual(['a', 'b']);
    expect(els.some((el) => 'locked' in el)).toBe(false);
  });

  it("runs on what arrives element by element: a peer's element or a paste loses its lock", () => {
    const [el] = migrateIncomingElements([square('a', { locked: true })]);
    expect(el).toBeDefined();
    expect('locked' in el!).toBe(false);
  });
});
