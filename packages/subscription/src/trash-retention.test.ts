import { describe, expect, it, vi } from 'vitest';
import { freeEntitlement } from './client';
import type { OwnerScope } from './owner';
import { limitsFor } from './tiers';
import {
  TIER_READS_AT_ONCE,
  trashDaysForHeads,
  trashDaysOf,
  trashKeyOf,
  type TrashDays,
} from './trash-retention';
import type { Entitlement } from './wire';

// Work Tracker 1582: Free 7 days, Pro and Pro for Teams 30, the longest with Pro off and while a tier is not known.

const pro = (owner: OwnerScope): Entitlement => ({
  owner,
  tier: 'pro',
  seats: 1,
  limits: limitsFor('pro'),
});
const team = (owner: OwnerScope): Entitlement => ({
  owner,
  tier: 'team',
  seats: 3,
  limits: limitsFor('team', 3),
});

function clientOf(answers: Record<string, Entitlement | 'unknown' | Error>, enabled = true) {
  return {
    enabled,
    confirmedEntitlement: vi.fn(async (owner: OwnerScope): Promise<Entitlement | 'unknown'> => {
      const answer = answers[owner];
      if (answer instanceof Error) throw answer;
      return answer ?? 'unknown';
    }),
  };
}

describe('trashDaysOf', () => {
  it('keeps 7 days on Free and 30 on Pro and Pro for Teams', () => {
    expect(trashDaysOf(freeEntitlement('p:user_a'))).toBe(7);
    expect(trashDaysOf(pro('p:user_a'))).toBe(30);
    expect(trashDaysOf(team('t:team1'))).toBe(30);
  });

  it('keeps 30 days with Pro off and while the tier is not known', () => {
    expect(trashDaysOf(null)).toBe(30);
    expect(trashDaysOf('unknown')).toBe(30);
  });

  it('keeps 30 days when the service sends no Trash limit (one deployed before it had one)', () => {
    const old = freeEntitlement('p:user_a');
    expect(
      trashDaysOf({ ...old, limits: { ...old.limits, trashDays: undefined as unknown as number } }),
    ).toBe(30);
  });
});

describe('trashKeyOf', () => {
  it('keys a space by its owner: the team for a team item, else the account', () => {
    expect(trashKeyOf({ owner: 'user_a', team: 't1' })).toBe('t:t1');
    expect(trashKeyOf({ owner: 'user_a', team: null })).toBe('p:user_a');
    expect(trashKeyOf({ owner: 'guest_x' })).toBe('guest');
    expect(trashKeyOf({})).toBe('nobody');
  });
});

describe('trashDaysForHeads', () => {
  it('reads each space’s tier once, however many items it holds', async () => {
    const client = clientOf({
      'p:user_free': freeEntitlement('p:user_free'),
      'p:user_pro': pro('p:user_pro'),
      't:team1': team('t:team1'),
    });
    const days = await trashDaysForHeads(client, [
      { owner: 'user_free' },
      { owner: 'user_free' },
      { owner: 'user_pro' },
      // A team's item follows the team's tier, never the person who deleted it.
      { owner: 'user_free', team: 'team1' },
      { owner: 'user_pro', team: 'team1' },
    ]);
    expect(Object.fromEntries(days)).toEqual({
      'p:user_free': 7,
      'p:user_pro': 30,
      't:team1': 30,
    });
    expect(client.confirmedEntitlement).toHaveBeenCalledTimes(3);
  });

  it('gives a guest’s item Free’s days and asks nothing of it; an item with no owner keeps 30', async () => {
    const client = clientOf({});
    const days = await trashDaysForHeads(client, [{ owner: 'guest_1' }, { owner: null }]);
    expect(Object.fromEntries(days)).toEqual({ guest: 7, nobody: 30 });
    expect(client.confirmedEntitlement).not.toHaveBeenCalled();
  });

  it('keeps 30 days for everyone with Pro off, and asks nothing', async () => {
    const client = clientOf({ 'p:user_a': freeEntitlement('p:user_a') }, false);
    const days = await trashDaysForHeads(client, [{ owner: 'user_a' }, { owner: 'guest_1' }]);
    expect(Object.fromEntries(days)).toEqual({ 'p:user_a': 30, guest: 30 });
    expect(client.confirmedEntitlement).not.toHaveBeenCalled();
  });

  it('says unknown where the service could not confirm the tier, or failed', async () => {
    const client = clientOf({ 'p:user_b': new Error('down') });
    const days = await trashDaysForHeads(client, [{ owner: 'user_a' }, { owner: 'user_b' }]);
    expect(Object.fromEntries(days)).toEqual<Record<string, TrashDays>>({
      'p:user_a': 'unknown',
      'p:user_b': 'unknown',
    });
  });

  it('reads at most a few tiers at a time', async () => {
    let inFlight = 0;
    let most = 0;
    const client = {
      enabled: true,
      confirmedEntitlement: vi.fn(async (owner: OwnerScope) => {
        inFlight += 1;
        most = Math.max(most, inFlight);
        await Promise.resolve();
        inFlight -= 1;
        return freeEntitlement(owner);
      }),
    };
    const heads = Array.from({ length: 20 }, (_, i) => ({ owner: `user_${i}` }));
    const days = await trashDaysForHeads(client, heads);
    expect(days.size).toBe(20);
    expect(most).toBeLessThanOrEqual(TIER_READS_AT_ONCE);
  });
});
