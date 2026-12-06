import { ITEM_SCOPES_MAX } from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import {
  createScopeCache,
  sameItemScope,
  SCOPE_CACHE_MAX,
  SCOPE_CACHE_MS,
  type ItemScopeLookup,
} from './tab-share-scopes';

describe('sameItemScope', () => {
  it('is the same team, or the same known owner of two personal items', () => {
    expect(sameItemScope({ team: 'T', owner: 'a' }, { team: 'T', owner: 'b' })).toBe(true);
    expect(sameItemScope({ team: 'T', owner: 'a' }, { team: 'U', owner: 'a' })).toBe(false);
    expect(sameItemScope({ team: 'T', owner: 'a' }, { team: null, owner: 'a' })).toBe(false);
    expect(sameItemScope({ team: null, owner: 'a' }, { team: 'T', owner: 'a' })).toBe(false);
    expect(sameItemScope({ team: null, owner: 'a' }, { team: null, owner: 'a' })).toBe(true);
    expect(sameItemScope({ team: null, owner: 'a' }, { team: null, owner: 'b' })).toBe(false);
    expect(sameItemScope({ team: null, owner: null }, { team: null, owner: null })).toBe(false);
    expect(sameItemScope(null, { team: null, owner: 'a' })).toBe(false);
  });
});

describe('createScopeCache', () => {
  const index = () => {
    const asks: string[][] = [];
    const lookup: ItemScopeLookup = async (ids) => {
      asks.push(ids);
      return ids.filter((id) => id !== 'unknown').map((id) => ({ id, team: null, owner: id }));
    };
    return { asks, lookup };
  };

  it('asks once for what it has not heard in the last minute, unknown ids included', async () => {
    const cache = createScopeCache();
    const { asks, lookup } = index();
    const first = await cache.scopesOf(['a', 'b', 'a', 'unknown'], lookup, 1_000);
    expect(first.get('a')).toEqual({ team: null, owner: 'a' });
    expect(first.get('unknown')).toBeNull();
    await cache.scopesOf(['a', 'b', 'unknown'], lookup, 1_000 + SCOPE_CACHE_MS - 1);
    expect(asks).toEqual([['a', 'b', 'unknown']]);
    await cache.scopesOf(['a', 'c'], lookup, 1_000 + SCOPE_CACHE_MS);
    expect(asks[1]).toEqual(['a', 'c']);
  });

  it(`asks ${ITEM_SCOPES_MAX} ids a call, keeps at most ${SCOPE_CACHE_MAX}, and remembers nothing from a failure`, async () => {
    const cache = createScopeCache();
    const { asks, lookup } = index();
    const ids = Array.from({ length: SCOPE_CACHE_MAX + 1 }, (_, i) => `i${i}`);
    await cache.scopesOf(ids, lookup, 0);
    expect(asks.every((a) => a.length <= ITEM_SCOPES_MAX)).toBe(true);
    expect(cache.size()).toBe(SCOPE_CACHE_MAX);
    const failing: ItemScopeLookup = async () => {
      throw new Error('down');
    };
    await expect(cache.scopesOf(['fresh'], failing, 0)).rejects.toThrow('down');
    await cache.scopesOf(['fresh'], lookup, 0);
    expect(asks.at(-1)).toEqual(['fresh']);
  });
});
