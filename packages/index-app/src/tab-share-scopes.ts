// A shared tab stays in one scope (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A shared tab stays in
// one scope"): its holders are all items of one team, or all personal items of one owner, as the index has them.
// The link route compares the two grants' scopes (tab-link.ts); a drain asks the index for its holders' scopes and
// detaches one in another scope (tab-shares.ts). This holds the rule and the drain's short-lived cache of the index's
// answers, so a drain asks the index at most once, and not at all while its answers are fresh.

import { ITEM_SCOPES_MAX, type ItemScopeAnswer } from '@liveworkspace/index-client';

// An item's scope: its team, else its owner. A null owner is one not known (a grant signed before grants named it).
export type ItemScope = { team: string | null; owner: string | null };

// The index's answer for some items (`POST /app/item-scopes`); throws when the index cannot be asked.
export type ItemScopeLookup = (ids: string[]) => Promise<ItemScopeAnswer[]>;

// How long a drain trusts an answer: an item moved into another team detaches its holders this long after, at most.
export const SCOPE_CACHE_MS = 60_000;
// Items kept at once, per app instance; the oldest answer goes first.
export const SCOPE_CACHE_MAX = 1000;

// Two items in the same scope: the same team, or both personal and the same known owner. Unknown is never the same.
export function sameItemScope(
  a: ItemScope | null | undefined,
  b: ItemScope | null | undefined,
): boolean {
  if (!a || !b) return false;
  if (a.team !== null || b.team !== null) return a.team === b.team;
  return a.owner !== null && a.owner === b.owner;
}

export function createScopeCache() {
  const cache = new Map<string, { scope: ItemScope | null; at: number }>();

  function remember(id: string, scope: ItemScope | null, at: number) {
    cache.delete(id);
    cache.set(id, { scope, at });
    if (cache.size > SCOPE_CACHE_MAX) cache.delete(cache.keys().next().value!);
  }

  // Each id's scope, null for one the index does not know as this app's. Asks the index only for the ids not
  // answered in the last SCOPE_CACHE_MS, ITEM_SCOPES_MAX at a time (one call for any drain). Throws what `lookup`
  // throws, remembering nothing.
  async function scopesOf(
    ids: readonly string[],
    lookup: ItemScopeLookup,
    now: number,
  ): Promise<Map<string, ItemScope | null>> {
    const out = new Map<string, ItemScope | null>();
    const missing: string[] = [];
    for (const id of new Set(ids)) {
      const hit = cache.get(id);
      if (hit && now - hit.at >= 0 && now - hit.at < SCOPE_CACHE_MS) out.set(id, hit.scope);
      else missing.push(id);
    }
    for (let i = 0; i < missing.length; i += ITEM_SCOPES_MAX) {
      const chunk = missing.slice(i, i + ITEM_SCOPES_MAX);
      const found = new Map((await lookup(chunk)).map((a) => [a.id, a]));
      for (const id of chunk) {
        const a = found.get(id);
        const scope = a ? { team: a.team, owner: a.owner } : null;
        remember(id, scope, now);
        out.set(id, scope);
      }
    }
    return out;
  }

  return { scopesOf, size: () => cache.size };
}

// An app's index client as the drain's lookup (TabSharesConfig `scopes`): null without one.
export function indexScopeLookup(
  client: { itemScopes: ItemScopeLookup } | null,
): ItemScopeLookup | null {
  return client ? (ids) => client.itemScopes(ids) : null;
}
