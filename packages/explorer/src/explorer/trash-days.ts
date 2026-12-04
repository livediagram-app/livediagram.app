// The Trash's days and its space (TrashPane.tsx, the editor panel's TrashSection.tsx): plain helpers, kept apart from
// the Trash's view, which loads from its own chunk (lazy-panes.ts).
//
// How long an item waits is its space's owner's tier's (one-explorer-contracts.md "How long the Trash keeps an item",
// Work Tracker 1582): each row counts to the index's own `purgeAt`, and an item without one (an older index, the
// Offline Mode Trash in this browser) to 30 days after it went.

import type { ShownItem } from '../data/overlay';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import {
  TRASH_DAYS_FREE,
  TRASH_DAYS_MAX,
  trashDaysLeft,
  trashPurgeDueAt,
} from '@liveworkspace/api-schema/trash';
import type { Tier } from '@liveworkspace/subscription';
import type { Words } from '../words';
import { SIDEBAR_LABELS } from '../views';
import type { ShelfStat } from './ShelfIntro';

/** What the Offline Mode Trash keeps, on every tier: nothing in this browser knows one. */
export const TRASH_DAYS = TRASH_DAYS_MAX;
const DAY_MS = 24 * 60 * 60 * 1000;
// The last week: a row's meter turns amber, and the band counts it as leaving soon.
export const SOON_DAYS = 7;

type Dated = Pick<ShownItem, 'trashedAt' | 'purgeAt'>;

/** Whose Trash a space's is, for its card's header: My Work's (`team` null) or a team's by name. */
export function trashSpace(
  team: string | null,
  teamName: (id: string | null) => string | null,
): { key: string; title: string } {
  if (team === null) return { key: 'mine', title: SIDEBAR_LABELS.myWork };
  return { key: `team:${team}`, title: teamName(team) ?? 'Team' };
}

/** "Deleted 3 Oct", or why an empty item was tidied away. */
export function trashedOnLabel(item: Pick<ShownItem, 'trashedAt' | 'trashReason'>): string {
  const on = DAY_MONTH.format(item.trashedAt ?? 0);
  return item.trashReason === 'empty' ? `Moved here ${on} because it was empty` : `Deleted ${on}`;
}

/** Whole days left before the daily clean-up removes it, never below 0: to its own date where the index gave one. */
export function daysLeft(trashedAt: number, now: number, purgeAt?: number | null): number {
  return trashDaysLeft(trashedAt, now, purgeAt);
}

export function daysLeftLabel(trashedAt: number, now: number, purgeAt?: number | null): string {
  const days = daysLeft(trashedAt, now, purgeAt);
  if (days === 0) return 'Removed at the next clean-up';
  return days === 1 ? '1 day left' : `${days} days left`;
}

/** The whole stay an item was given, in days (at least 1): what its meter fills against. */
export function staySpan(item: Dated, now: number): number {
  const trashedAt = item.trashedAt ?? now;
  return Math.max(1, Math.round((trashPurgeDueAt(trashedAt, item.purgeAt) - trashedAt) / DAY_MS));
}

/**
 * How long this space's Trash keeps what is deleted now, for the band: the owner's tier where it is known (with Pro
 * on), else the stay the newest item was given, else the longest. Free keeps 7, every other tier 30.
 */
export function trashKeepDays(tier: Tier | null, items: readonly Dated[], now: number): number {
  if (tier !== null) return tier === 'free' ? TRASH_DAYS_FREE : TRASH_DAYS_MAX;
  let newest: Dated | null = null;
  for (const item of items) {
    if (item.trashedAt === null) continue;
    if (newest === null || item.trashedAt > (newest.trashedAt ?? 0)) newest = item;
  }
  return newest ? staySpan(newest, now) : TRASH_DAYS_MAX;
}

/** "Kept for 7 days". */
export function keptForLabel(days: number): string {
  return `Kept for ${days === 1 ? '1 day' : `${days} days`}`;
}

/** The band's line: how long deleted items wait, and what Restore does. */
export function trashLine(many: string, days: number): string {
  return `Deleted ${many} wait here for ${days === 1 ? '1 day' : `${days} days`}, then they are removed for good. Restoring one puts it back where it was.`;
}

/** The quiet Free line's words (the shared ProNote): what Free keeps, and what Pro keeps. */
export function trashProNoteWords(many: string): string {
  return `Free keeps deleted ${many} for ${TRASH_DAYS_FREE} days. Pro keeps Trash for ${TRASH_DAYS_MAX} days.`;
}

/** The band's figures: how many the Trash holds ("12+" while more pages wait) and how many leave within the week. */
export function trashStats(
  items: readonly Dated[],
  now: number,
  more: boolean,
  words: Words,
): ShelfStat[] {
  const n = items.length;
  const stats: ShelfStat[] = [
    {
      label: `${n.toLocaleString()}${more ? '+' : ''} ${n === 1 && !more ? words.lowerOne : words.lowerMany}`,
    },
  ];
  let soon = 0;
  for (const item of items)
    if (daysLeft(item.trashedAt ?? now, now, item.purgeAt) <= SOON_DAYS) soon += 1;
  if (soon > 0) stats.push({ label: `${soon.toLocaleString()} leaving this week`, tone: 'soon' });
  return stats;
}
