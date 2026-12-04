// How long the Trash keeps an item (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "How long the Trash
// keeps an item", Work Tracker 1582): the tier of the owner of the space it was deleted from, 7 days on Free and 30 on
// Pro and Pro for Teams. The one place a tier becomes Trash days, for the index that stores each item's purge date.
//
// Deleting is not undoable, so not knowing never deletes sooner: with Pro off, and wherever the owner's tier cannot
// be confirmed, the Trash keeps the longest any tier keeps.

import { TRASH_DAYS_MAX } from '@liveworkspace/api-schema/trash';
import type { SubscriptionClient } from './client';
import { GUEST_LIMITS, itemPayer, type ItemHead } from './item-payer';
import type { OwnerScope } from './owner';
import type { Entitlement } from './wire';

/** How many owners' tiers one call reads from the service at a time: a sweep of many spaces never floods it. */
export const TIER_READS_AT_ONCE = 6;

/** A space's Trash days, or `unknown` where its owner's tier could not be confirmed. */
export type TrashDays = number | 'unknown';

/** The Trash days an owner's entitlement gives: the tier's, or the longest with Pro off (null) and while the tier is
 *  not known. */
export function trashDaysOf(entitlement: Entitlement | null | 'unknown'): number {
  if (entitlement === null || entitlement === 'unknown') return TRASH_DAYS_MAX;
  // A subscription service from before the Trash had a limit sends none: nothing is shortened on its word.
  const days: unknown = entitlement.limits.trashDays;
  return typeof days === 'number' && days > 0 && days <= TRASH_DAYS_MAX ? days : TRASH_DAYS_MAX;
}

/** The key the items of one space share a tier by: the owner's scope, or `guest` and `nobody` for the two kinds of
 *  item no owner pays for (item-payer.ts). */
export function trashKeyOf(head: ItemHead): string {
  const payer = itemPayer(head);
  return payer.kind === 'owner' ? payer.scope : payer.kind;
}

/**
 * The Trash days of every space the given items are in, keyed by `trashKeyOf`: one confirmed entitlement read per
 * owner (on the client's minute cache), never one per item, at most TIER_READS_AT_ONCE at a time. With Pro off every
 * space keeps the longest and nothing is asked. A guest's item keeps Free's days (019 "A guest's item"), and an item
 * that names no owner the longest. `unknown` where the service could not confirm the owner's tier.
 */
export async function trashDaysForHeads(
  client: Pick<SubscriptionClient, 'enabled' | 'confirmedEntitlement'>,
  heads: readonly ItemHead[],
): Promise<Map<string, TrashDays>> {
  const days = new Map<string, TrashDays>();
  const owners: OwnerScope[] = [];
  for (const head of heads) {
    const payer = itemPayer(head);
    const key = payer.kind === 'owner' ? payer.scope : payer.kind;
    if (days.has(key)) continue;
    if (!client.enabled || payer.kind === 'nobody') days.set(key, TRASH_DAYS_MAX);
    else if (payer.kind === 'guest') days.set(key, GUEST_LIMITS.trashDays);
    else {
      days.set(key, 'unknown');
      owners.push(payer.scope);
    }
  }
  for (let i = 0; i < owners.length; i += TIER_READS_AT_ONCE) {
    const batch = owners.slice(i, i + TIER_READS_AT_ONCE);
    const read = await Promise.all(
      batch.map((owner) => client.confirmedEntitlement(owner).catch(() => 'unknown' as const)),
    );
    batch.forEach((owner, n) => {
      const entitlement = read[n]!;
      days.set(owner, entitlement === 'unknown' ? 'unknown' : trashDaysOf(entitlement));
    });
  }
  return days;
}
