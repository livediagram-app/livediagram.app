import { describe, expect, it } from 'vitest';
import {
  isPerMemberLimit,
  isTier,
  firstTierWith,
  limitReached,
  limitsFor,
  PER_MEMBER_LIMITS,
  seatsFor,
  TEAM_SEATS_MIN,
  TIER_LIMITS,
  TIER_NAMES,
  TIERS,
} from './tiers';

const MB = 1_000_000;
const GB = 1000 * MB;
const MINUTE = 60_000;

describe('the tiers', () => {
  it('are Free, Pro and Pro for Teams', () => {
    expect(TIERS).toEqual(['free', 'pro', 'team']);
    expect(TIER_NAMES).toEqual({ free: 'Free', pro: 'Pro', team: 'Pro for Teams' });
    expect(isTier('team')).toBe(true);
    for (const value of ['Pro', 'legacy', '', null, 1]) expect(isTier(value)).toBe(false);
  });

  it("hold the spec's limits, number for number", () => {
    expect(TIER_LIMITS.free).toEqual({
      automationRunsPerMonth: 250,
      automationRules: 25,
      emailToBoardPerMonth: 100,
      formResponsesPerMonth: 100,
      publicRoadmaps: 0,
      publicKnowledgebases: 0,
      aiCreditsPerMonth: 50,
      imageStorageBytes: 500 * MB,
      imageMaxBytes: 25 * MB,
      historyDays: 7,
      trashDays: 7,
      walkthroughMaxMs: 5 * MINUTE,
      walkthroughsStored: 5,
      callMinutesPerMonth: 1000,
      aiKnowledgeHistoryDays: 30,
      ownAiKey: true,
    });
    expect(TIER_LIMITS.pro).toEqual({
      automationRunsPerMonth: 5000,
      automationRules: null,
      emailToBoardPerMonth: null,
      formResponsesPerMonth: 10_000,
      publicRoadmaps: null,
      publicKnowledgebases: null,
      aiCreditsPerMonth: 500,
      imageStorageBytes: 25 * GB,
      imageMaxBytes: 25 * MB,
      historyDays: null,
      trashDays: 30,
      walkthroughMaxMs: 30 * MINUTE,
      walkthroughsStored: 250,
      callMinutesPerMonth: 5000,
      aiKnowledgeHistoryDays: 365,
      ownAiKey: true,
    });
    expect(TIER_LIMITS.team).toEqual({
      automationRunsPerMonth: 2500,
      automationRules: null,
      emailToBoardPerMonth: null,
      formResponsesPerMonth: 5000,
      publicRoadmaps: null,
      publicKnowledgebases: null,
      aiCreditsPerMonth: 500,
      imageStorageBytes: 25 * GB,
      imageMaxBytes: 25 * MB,
      historyDays: null,
      trashDays: 30,
      walkthroughMaxMs: 30 * MINUTE,
      walkthroughsStored: 250,
      callMinutesPerMonth: 2500,
      aiKnowledgeHistoryDays: 365,
      ownAiKey: true,
    });
  });

  it('pool every account-wide count per member, and nothing else', () => {
    expect(PER_MEMBER_LIMITS).toEqual([
      'automationRunsPerMonth',
      'formResponsesPerMonth',
      'aiCreditsPerMonth',
      'imageStorageBytes',
      'callMinutesPerMonth',
    ]);
    expect(isPerMemberLimit('aiCreditsPerMonth')).toBe(true);
    expect(isPerMemberLimit('automationRules')).toBe(false);
    expect(isPerMemberLimit('emailToBoardPerMonth')).toBe(false);
    expect(isPerMemberLimit('imageStorageBytes')).toBe(true);
    expect(isPerMemberLimit('imageMaxBytes')).toBe(false);
  });

  it("count a team's seats as its members, never fewer than three", () => {
    expect(TEAM_SEATS_MIN).toBe(3);
    expect(seatsFor(0)).toBe(3);
    expect(seatsFor(2)).toBe(3);
    expect(seatsFor(3)).toBe(3);
    expect(seatsFor(12)).toBe(12);
    expect(seatsFor(7.9)).toBe(7);
    expect(seatsFor(-4)).toBe(3);
    expect(seatsFor(Number.NaN)).toBe(3);
    expect(seatsFor(Number.POSITIVE_INFINITY)).toBe(3);
  });

  it("multiply a team's pooled limits by its seats and leave a person's alone", () => {
    expect(limitsFor('free')).toBe(TIER_LIMITS.free);
    expect(limitsFor('pro', 40)).toBe(TIER_LIMITS.pro);
    expect(limitsFor('team')).toMatchObject({ aiCreditsPerMonth: 1500, callMinutesPerMonth: 7500 });
    expect(limitsFor('team', 1)).toMatchObject({
      aiCreditsPerMonth: 1500,
      callMinutesPerMonth: 7500,
    });
    const ten = limitsFor('team', 10);
    expect(ten).toMatchObject({
      imageStorageBytes: 250 * GB,
      automationRunsPerMonth: 25_000,
      formResponsesPerMonth: 50_000,
      aiCreditsPerMonth: 5000,
      callMinutesPerMonth: 25_000,
    });
    // Rules and Email to Board are unlimited on Pro for Teams, so seats never touch them.
    expect(ten.automationRules).toBeNull();
    expect(ten.emailToBoardPerMonth).toBeNull();
    expect({
      ...ten,
      automationRunsPerMonth: 2500,
      formResponsesPerMonth: 5000,
      aiCreditsPerMonth: 500,
      imageStorageBytes: 25 * GB,
      callMinutesPerMonth: 2500,
    }).toEqual(TIER_LIMITS.team);
  });

  it("pool a team's Image Storage at 25 GB a seat, with no floor above the three-seat minimum (owner, 2026-12-06)", () => {
    expect(limitsFor('team', 3).imageStorageBytes).toBe(75 * GB);
    expect(limitsFor('team', 5).imageStorageBytes).toBe(125 * GB);
    expect(limitsFor('team', 10).imageStorageBytes).toBe(250 * GB);
    // Fewer joined members still pool the minimum three seats.
    expect(limitsFor('team', 1).imageStorageBytes).toBe(75 * GB);
    // Largest Image is one upload's size: it never grows with seats.
    expect(limitsFor('team', 10).imageMaxBytes).toBe(TIER_LIMITS.team.imageMaxBytes);
  });

  it('say when a limit is reached, unlimited never running out', () => {
    expect(limitReached(9, 10)).toBe(false);
    expect(limitReached(10, 10)).toBe(true);
    expect(limitReached(0, 0)).toBe(true);
    expect(limitReached(1e9, null)).toBe(false);
  });
});

describe('the first tier that includes a limit', () => {
  it('is Pro for one Free leaves out, and Free for one every tier has', () => {
    expect(firstTierWith('publicRoadmaps')).toBe('pro');
    expect(firstTierWith('publicKnowledgebases')).toBe('pro');
    expect(firstTierWith('automationRules')).toBe('free');
    expect(firstTierWith('ownAiKey')).toBe('free');
  });

  it('falls back to Pro for a limit no tier includes', () => {
    const was = TIERS.map((tier) => TIER_LIMITS[tier].publicRoadmaps);
    for (const tier of TIERS) TIER_LIMITS[tier].publicRoadmaps = 0;
    try {
      expect(firstTierWith('publicRoadmaps')).toBe('pro');
    } finally {
      TIERS.forEach((tier, i) => (TIER_LIMITS[tier].publicRoadmaps = was[i]!));
    }
  });
});

describe('Largest Image apart from the table', () => {
  it('is the same number the table holds, and its ceiling is the most any tier takes', async () => {
    const { IMAGE_MAX_BYTES, IMAGE_MAX_BYTES_ANY_TIER } = await import('./image-sizes');
    for (const limits of Object.values(TIER_LIMITS))
      expect(limits.imageMaxBytes).toBe(IMAGE_MAX_BYTES);
    expect(IMAGE_MAX_BYTES_ANY_TIER).toBe(
      Math.max(...Object.values(TIER_LIMITS).map((limits) => limits.imageMaxBytes)),
    );
  });
});
