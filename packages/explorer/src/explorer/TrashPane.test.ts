import { describe, expect, it } from 'vitest';
import { kindWords } from '../words';
import {
  daysLeftLabel,
  keptForLabel,
  leavingSoon,
  soonWindow,
  staySpan,
  trashKeepDays,
  trashLine,
  trashProNoteWords,
  trashSpace,
  trashStats,
} from './trash-days';

const names: Record<string, string> = { t2: 'Team 2' };
const teamName = (id: string | null) => (id ? (names[id] ?? null) : null);
const words = kindWords('liveplanner');
const DAY = 24 * 60 * 60 * 1000;

describe('trashSpace', () => {
  it('names My Work’s Trash, and a team’s by its name', () => {
    expect(trashSpace(null, teamName)).toEqual({ key: 'mine', title: 'My Work' });
    expect(trashSpace('t2', teamName)).toEqual({ key: 'team:t2', title: 'Team 2' });
  });

  it('says Team for a team whose name is not known yet', () => {
    expect(trashSpace('t9', teamName)).toEqual({ key: 'team:t9', title: 'Team' });
  });
});

describe('trashStats', () => {
  it('counts what the Trash holds and what leaves this week', () => {
    const now = 100 * DAY;
    const stats = trashStats(
      [{ trashedAt: now - 25 * DAY }, { trashedAt: now - DAY }],
      now,
      false,
      words,
    );
    expect(stats.map((s) => s.label)).toEqual(['2 plans', '1 leaving soon']);
  });

  it('marks a count with more pages waiting', () => {
    const stats = trashStats([{ trashedAt: 0 }], 0, true, words);
    expect(stats[0]!.label).toBe('1+ plans');
  });
});

// Work Tracker 1582: how long is the space's owner's tier's.
describe('the Trash by plan', () => {
  const now = 100 * DAY;

  it('counts each row to its own purge date, and to 30 days without one', () => {
    expect(daysLeftLabel(now, now, now + 7 * DAY)).toBe('7 days left');
    expect(daysLeftLabel(now - DAY, now, null)).toBe('29 days left');
    expect(daysLeftLabel(now - 8 * DAY, now, now - DAY)).toBe('Removed at the next clean-up');
  });

  it('fills a meter against the stay the item was given', () => {
    expect(staySpan({ trashedAt: now, purgeAt: now + 7 * DAY }, now)).toBe(7);
    expect(staySpan({ trashedAt: now, purgeAt: null }, now)).toBe(30);
  });

  it('keeps 7 days on Free and 30 on every other tier, the newest item’s stay while it is not known', () => {
    expect(trashKeepDays('free', [], now)).toBe(7);
    expect(trashKeepDays('pro', [], now)).toBe(30);
    expect(trashKeepDays('team', [], now)).toBe(30);
    expect(trashKeepDays(null, [], now)).toBe(30);
    const items = [
      { trashedAt: now - 9 * DAY, purgeAt: null },
      { trashedAt: now - DAY, purgeAt: now + 6 * DAY },
    ];
    expect(trashKeepDays(null, items, now)).toBe(7);
  });

  it('says the days in the band, and the quiet Free line', () => {
    expect(keptForLabel(7)).toBe('Kept for 7 days');
    expect(trashLine('plans', 7)).toBe(
      'Deleted plans wait here for 7 days, then they are removed for good. Restoring one puts it back where it was.',
    );
    expect(trashProNoteWords('plans')).toBe(
      'Free keeps deleted plans for 7 days. Pro keeps Trash for 30 days.',
    );
  });

  it('does not count a Free item with days to spare as leaving soon', () => {
    const stats = trashStats([{ trashedAt: now, purgeAt: now + 7 * DAY }], now, false, words);
    expect(stats.map((s) => s.label)).toEqual(['1 plan']);
  });

  it('counts the last quarter of a stay as leaving soon: 2 of Free’s 7 days, 7 of Pro’s 30', () => {
    expect(soonWindow(7)).toBe(2);
    expect(soonWindow(30)).toBe(7);
    expect(soonWindow(1)).toBe(1);
    const free = (left: number) => ({
      trashedAt: now - (7 - left) * DAY,
      purgeAt: now + left * DAY,
    });
    expect(leavingSoon(free(3), now)).toBe(false);
    expect(leavingSoon(free(2), now)).toBe(true);
    const pro = (left: number) => ({ trashedAt: now - (30 - left) * DAY, purgeAt: null });
    expect(leavingSoon(pro(8), now)).toBe(false);
    expect(leavingSoon(pro(7), now)).toBe(true);
  });
});
