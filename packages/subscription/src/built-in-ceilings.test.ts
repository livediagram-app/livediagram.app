import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_CEILING_PER_ITEM_PER_DAY,
  BUILT_IN_CEILING_PER_PERSON_PER_DAY,
  builtInCeilingWords,
  builtInDailyCap,
  itemTierMeters,
} from './built-in-ceilings';
import { TIER_LIMITS } from './tiers';

describe('built-in AI ceilings (019 "Credits first, ceilings behind")', () => {
  it('lets a whole Pro month be spent in a day before a person meets the ceiling', () => {
    expect(BUILT_IN_CEILING_PER_PERSON_PER_DAY).toBe(1000);
    expect(BUILT_IN_CEILING_PER_PERSON_PER_DAY).toBeGreaterThanOrEqual(
      TIER_LIMITS.pro.aiCreditsPerMonth,
    );
    expect(BUILT_IN_CEILING_PER_ITEM_PER_DAY).toBe(5000);
  });

  it('keeps the cap with Pro off, or where nobody’s credits pay', () => {
    expect(builtInDailyCap(10, false)).toBe(10);
    expect(builtInDailyCap(30, false, BUILT_IN_CEILING_PER_ITEM_PER_DAY)).toBe(30);
  });

  it('lifts the cap to the ceiling where credits pay, never lowering a higher one', () => {
    expect(builtInDailyCap(10, true)).toBe(1000);
    expect(builtInDailyCap(100, true, BUILT_IN_CEILING_PER_ITEM_PER_DAY)).toBe(5000);
    expect(builtInDailyCap(2000, true)).toBe(2000);
  });

  it('says a ceiling with no figure', () => {
    expect(builtInCeilingWords()).toBe(
      'Built-in AI has done all it can for you today. Try again tomorrow, or use your own AI key.',
    );
    expect(builtInCeilingWords('build the rule yourself')).toMatch(/or build the rule yourself\.$/);
    expect(builtInCeilingWords()).not.toMatch(/\d/);
  });

  it('meters an item only with Pro on and a payer', () => {
    expect(itemTierMeters(null)).toBe(false);
    expect(itemTierMeters(undefined)).toBe(false);
    expect(itemTierMeters({ on: false, scope: () => 'p:a' })).toBe(false);
    expect(itemTierMeters({ on: true, scope: () => null })).toBe(false);
    expect(itemTierMeters({ on: true, scope: () => 'p:a' })).toBe(true);
  });
});
