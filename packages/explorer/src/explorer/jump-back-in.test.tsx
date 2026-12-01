// Home's read of Most Used and Recent (one request; liveworkspace/docs/specs/004-index/one-explorer.md "The read"):
// which most used and recent items it keeps, and the line each says.
import { describe, expect, it } from 'vitest';
import { isMostUsed, jumpBackInLine, jumpBackInSet } from '../data/viewLists';
import { makeItem } from '../test/fakeClient';

const opened = (i: number, extra = {}) => makeItem(i, { lastOpenedAt: 5_000_000 - i, ...extra });

describe('jumpBackInSet', () => {
  it('takes eight most used, then eight recent not among them, padding nothing', () => {
    const used = Array.from({ length: 10 }, (_, k) => ({ id: `u${k}`, useOpens: 20 - k }));
    const recent = Array.from({ length: 12 }, (_, k) => ({ id: k === 0 ? 'u1' : `r${k}` }));
    const ids = jumpBackInSet(used, recent).map((i) => i.id);
    expect(ids.slice(0, 8)).toEqual(['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7']);
    expect(ids.slice(8)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8']);
    expect(jumpBackInSet([], recent.slice(0, 2)).map((i) => i.id)).toEqual(['u1', 'r1']);
    // A most used item needs an open in the window; an older index's days count the same.
    expect(jumpBackInSet([{ id: 'x', useOpens: 0 }], [])).toEqual([]);
    expect(jumpBackInSet([{ id: 'y', useDays: 2 }], []).map((i) => i.id)).toEqual(['y']);
  });

  it('says why each card is there', () => {
    const now = 10 * 3_600_000;
    expect(jumpBackInLine({ useOpens: 1, useDays: 1, lastOpenedAt: 1, updatedAt: 1 }, now)).toBe(
      'Opened once',
    );
    expect(jumpBackInLine({ useOpens: 12, useDays: 2, lastOpenedAt: 1, updatedAt: 1 }, now)).toBe(
      'Opened 12 times',
    );
    // An index that sends only days.
    expect(jumpBackInLine({ useDays: 1, lastOpenedAt: 1, updatedAt: 1 }, now)).toBe(
      'Used on 1 day',
    );
    expect(jumpBackInLine({ useDays: 6, lastOpenedAt: 1, updatedAt: 1 }, now)).toBe(
      'Used on 6 days',
    );
    expect(jumpBackInLine({ lastOpenedAt: now - 2 * 3_600_000, updatedAt: 1 }, now)).toMatch(
      /^Opened 2 hours ago$/,
    );
  });

  it('tells a most used item by its opens or its days', () => {
    const items = [{ ...opened(1), useDays: 3 }, { ...opened(2), useDays: 2 }, opened(3)];
    expect(items.filter(isMostUsed)).toHaveLength(2);
    expect([{ useOpens: 3 }, {}].filter(isMostUsed)).toHaveLength(1);
  });
});
