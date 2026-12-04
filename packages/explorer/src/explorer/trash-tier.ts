'use client';

// Whose tier a space's Trash keeps to (one-explorer-contracts.md "How long the Trash keeps an item", Work Tracker
// 1582): the space's owner's, read the way every Pro offer reads it (useOwnerView, one read an owner). The owner is
// the listed items' own: a team's Trash holds the team's items, My Work's the account's. With Pro off nothing is asked
// and no tier is known.

import { itemPayerScope, type Tier } from '@liveworkspace/subscription';
import { ownerViewOf, type OwnerViewLoad } from '@liveworkspace/subscription-ui';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { useOwnerView } from '@liveworkspace/subscription-ui/provider';
import type { ShownItem } from '../data/overlay';

export type TrashTier = {
  /** The owner's view as the shared ProNote takes it. */
  owner: OwnerViewLoad;
  /** The owner's tier, or null with Pro off, for a guest's space, and while it loads. */
  tier: Tier | null;
};

export function useTrashTier(items: readonly Pick<ShownItem, 'ownerId' | 'teamId'>[]): TrashTier {
  const first = items[0];
  const scope =
    proOn() && first ? itemPayerScope({ owner: first.ownerId, team: first.teamId }) : null;
  const owner = useOwnerView(scope);
  const tier = scope ? (ownerViewOf(owner)?.tier ?? null) : null;
  return { owner, tier };
}
