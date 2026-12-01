import { describe, expect, it } from 'vitest';
import { kindWords } from '../words';
import { trashSpace, trashStats } from './trash-days';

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
    expect(stats.map((s) => s.label)).toEqual(['2 plans', '1 leaving this week']);
  });

  it('marks a count with more pages waiting', () => {
    const stats = trashStats([{ trashedAt: 0 }], 0, true, words);
    expect(stats[0]!.label).toBe('1+ plans');
  });
});
