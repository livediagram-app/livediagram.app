// My Cards' list (liveworkspace/docs/specs/004-index/one-explorer.md "Widgets you add"): the open cards assigned to the
// person in every plan, from the Explorer's one Inbox read. One pass over its actions, then one sort: linear in what
// the Inbox holds (at most its 100 actions) and run once per Inbox answer.

import type { InboxAction } from '@liveworkspace/index-client';
import { dueDayOf } from '@liveworkspace/index-client/action-due';

export type MyCard = InboxAction & { card: NonNullable<InboxAction['card']> };

/** The person's open cards, soonest due first, then the undated by when they last changed. A card in a done column
 *  is left out, as is an element's action (the Inbox's). */
export function myCards(
  actions: readonly InboxAction[] | null | undefined,
  viewerId: string | null,
): MyCard[] {
  if (!actions || !viewerId) return [];
  const mine: { card: MyCard; due: number | null }[] = [];
  for (const a of actions) {
    if (!a.card || a.status !== 'open' || a.assigneeId !== viewerId) continue;
    if (a.card.column?.done) continue;
    mine.push({ card: a as MyCard, due: dueDayOf(a.card.due)?.getTime() ?? null });
  }
  mine.sort((x, y) => {
    if (x.due !== null && y.due !== null)
      return x.due - y.due || y.card.updatedAt - x.card.updatedAt;
    if (x.due !== null) return -1;
    if (y.due !== null) return 1;
    return y.card.updatedAt - x.card.updatedAt;
  });
  return mine.map((m) => m.card);
}

/** How many of the cards are past due, as of `now` (the day before today's start, in the reader's zone). */
export function overdueCount(cards: readonly MyCard[], now: number): number {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  // Dated cards lead, soonest first: the count stops at the first that is not past.
  let n = 0;
  for (const c of cards) {
    const day = dueDayOf(c.card.due);
    if (!day || day.getTime() >= today.getTime()) break;
    n += 1;
  }
  return n;
}

/** The heading's count: "12", or "12 · 3 overdue". */
export function cardsCount(total: number, overdue: number): string | null {
  if (total === 0) return null;
  return overdue > 0 ? `${total} · ${overdue} overdue` : String(total);
}
