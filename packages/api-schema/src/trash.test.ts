import { describe, expect, it } from 'vitest';
import {
  daysUntilPurge,
  isTrashExpired,
  purgeAtFromHeader,
  purgeAtHeaders,
  restorableDaysOf,
  TRASH_DAYS_FREE,
  TRASH_DAYS_PHRASE,
  TRASH_DAYS_MAX,
  TRASH_DAYS_PRO,
  TRASH_PURGE_AT_HEADER,
  TRASH_RETENTION_MS,
  trashDaysLeft,
  trashDaysWords,
  trashPurgeDueAt,
} from './trash';

// The Trash's clock (docs/specs/013-workspace/trash.md): 30 days from
// deletion, "days left" rounded up, shared by the api cron, the Trash view
// and the Offline Mode local Trash so the three can never disagree.

const DAY = 24 * 60 * 60 * 1000;
const T0 = 1_700_000_000_000;

describe('trash clock', () => {
  it('keeps a document for 30 days', () => {
    expect(TRASH_RETENTION_MS).toBe(30 * DAY);
    expect(trashPurgeDueAt(T0)).toBe(T0 + 30 * DAY);
  });

  it('shows 30 days left the moment a document is deleted', () => {
    expect(trashDaysLeft(T0, T0)).toBe(30);
    expect(trashDaysLeft(T0, T0 + 1)).toBe(30);
  });

  it('rounds a part day up', () => {
    expect(trashDaysLeft(T0, T0 + DAY)).toBe(29);
    expect(trashDaysLeft(T0, T0 + 29 * DAY + 1)).toBe(1);
  });

  it('never shows fewer than zero days', () => {
    expect(trashDaysLeft(T0, T0 + 30 * DAY)).toBe(0);
    expect(trashDaysLeft(T0, T0 + 45 * DAY)).toBe(0);
  });

  it('is expired from the moment the 30 days are up', () => {
    expect(isTrashExpired(T0, T0 + 30 * DAY - 1)).toBe(false);
    expect(isTrashExpired(T0, T0 + 30 * DAY)).toBe(true);
  });
});

// Work Tracker 1582: the index's own date wins, by its space's tier; with none (an item from before, the Offline
// Mode Trash) the 30 days stand.
describe('trash clock with the index’s date', () => {
  it('keeps 7 days on Free and 30 on Pro, the longest any tier keeps', () => {
    expect(TRASH_DAYS_FREE).toBe(7);
    expect(TRASH_DAYS_PRO).toBe(30);
    expect(TRASH_DAYS_MAX).toBe(30);
  });

  it('reads the purge date the index gave, and 30 days without one', () => {
    expect(trashPurgeDueAt(T0, T0 + 7 * DAY)).toBe(T0 + 7 * DAY);
    expect(trashPurgeDueAt(T0, null)).toBe(T0 + 30 * DAY);
    expect(trashPurgeDueAt(T0, Number.NaN)).toBe(T0 + 30 * DAY);
    expect(trashDaysLeft(T0, T0, T0 + 7 * DAY)).toBe(7);
    expect(isTrashExpired(T0, T0 + 7 * DAY, T0 + 7 * DAY)).toBe(true);
    expect(isTrashExpired(T0, T0 + 7 * DAY, null)).toBe(false);
  });

  it('words days', () => {
    expect(trashDaysWords(1)).toBe('1 day');
    expect(trashDaysWords(7)).toBe('7 days');
  });

  it('reads the delete door’s header, and nothing from a missing or bad one', () => {
    expect(TRASH_PURGE_AT_HEADER).toBe('X-Trash-Purge-At');
    expect(purgeAtFromHeader(String(T0))).toBe(T0);
    expect(purgeAtFromHeader(null)).toBeNull();
    expect(purgeAtFromHeader(undefined)).toBeNull();
    expect(purgeAtFromHeader(' ')).toBeNull();
    expect(purgeAtFromHeader('soon')).toBeNull();
    expect(purgeAtFromHeader('-5')).toBeNull();
    expect(purgeAtFromHeader('1.5')).toBeNull();
  });

  it('puts a move’s date on the delete door’s 204, and nothing for a purge', () => {
    expect(purgeAtHeaders({ purgeAt: T0 })).toEqual({ 'X-Trash-Purge-At': String(T0) });
    expect(purgeAtHeaders(undefined)).toBeUndefined();
  });

  it('tells an agent the days a delete door’s answer gives, or 30 from an older api', () => {
    const at = (value: string | null) => ({ get: () => value });
    expect(restorableDaysOf(at(String(T0 + 7 * DAY)), T0)).toBe(7);
    expect(restorableDaysOf(at(null), T0)).toBe(30);
    expect(TRASH_DAYS_PHRASE).toBe('7 days on Free, 30 on Pro');
  });

  it('counts whole days to a purge date, never below zero', () => {
    expect(daysUntilPurge(T0 + 7 * DAY, T0)).toBe(7);
    expect(daysUntilPurge(T0 + 7 * DAY, T0 + 1)).toBe(7);
    expect(daysUntilPurge(T0, T0 + DAY)).toBe(0);
  });
});
