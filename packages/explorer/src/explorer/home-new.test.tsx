// Home's New read (one-explorer.md "Continue", "The movable widgets"): the items made most recently, this browser's
// merged in by when each was made, feed Continue's and Recent's candidates; and their line.
import { describe, expect, it } from 'vitest';
import { newLine } from '../data/viewLists';
import type { ThisBrowserItem } from '../this-browser';
import { mergeMade } from './HomeNew';

const HOUR = 3_600_000;

describe('mergeMade', () => {
  const local = (id: string, createdAt: number): ThisBrowserItem => ({
    id,
    title: id,
    createdAt,
    updatedAt: createdAt,
    lastOpenedAt: null,
    trashedAt: null,
  });

  it('merges this browser’s by when each was made, at most the cap', () => {
    const index = [
      { id: 'a', createdAt: 50 },
      { id: 'b', createdAt: 10 },
    ];
    expect(mergeMade(index, [], 4).map((i) => i.id)).toEqual(['a', 'b']);
    expect(
      mergeMade(index, [local('l1', 30), local('l2', 60), local('l3', 5)], 3).map((i) => i.id),
    ).toEqual(['l2', 'a', 'l1']);
  });

  it('says when it was made and where it lives', () => {
    expect(newLine({ createdAt: 0 }, 2 * HOUR, 'Marketing')).toBe('Made 2 hours ago · Marketing');
    expect(newLine({ createdAt: 0 }, 2 * HOUR, null)).toBe('Made 2 hours ago');
  });
});
