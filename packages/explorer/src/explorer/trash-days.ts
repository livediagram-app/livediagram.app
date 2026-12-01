// The Trash's days and its space (TrashPane.tsx, the editor panel's TrashSection.tsx): plain helpers, kept apart from
// the Trash's view, which loads from its own chunk (lazy-panes.ts).

import type { ShownItem } from '../data/overlay';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import type { Words } from '../words';
import { SIDEBAR_LABELS } from '../views';
import type { ShelfStat } from './ShelfIntro';

export const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
// The last week: a row's meter turns amber, and the band counts it as leaving soon.
export const SOON_DAYS = 7;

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

/** Whole days left before the daily clean-up removes it, never below 0. */
export function daysLeft(trashedAt: number, now: number): number {
  return Math.max(0, Math.ceil((trashedAt + TRASH_DAYS * DAY_MS - now) / DAY_MS));
}

export function daysLeftLabel(trashedAt: number, now: number): string {
  const days = daysLeft(trashedAt, now);
  if (days === 0) return 'Removed at the next clean-up';
  return days === 1 ? '1 day left' : `${days} days left`;
}

/** The band's figures: how many the Trash holds ("12+" while more pages wait) and how many leave within the week. */
export function trashStats(
  items: readonly Pick<ShownItem, 'trashedAt'>[],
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
  for (const item of items) if (daysLeft(item.trashedAt ?? now, now) <= SOON_DAYS) soon += 1;
  if (soon > 0) stats.push({ label: `${soon.toLocaleString()} leaving this week`, tone: 'soon' });
  return stats;
}
