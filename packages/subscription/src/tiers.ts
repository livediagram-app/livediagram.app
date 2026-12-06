// The three tiers and what each allows (liveworkspace/docs/specs/019-subscription/subscription.md "Tiers and
// limits"). Every Worker and page reads its numbers from here, so a limit is written once.
import { TRASH_DAYS_FREE, TRASH_DAYS_PRO } from '@liveworkspace/api-schema/trash';
import { IMAGE_MAX_BYTES } from './image-sizes';

export const TIERS = ['free', 'pro', 'team'] as const;
export type Tier = (typeof TIERS)[number];

export function isTier(value: unknown): value is Tier {
  return TIERS.some((tier) => tier === value);
}

export const TIER_NAMES: Record<Tier, string> = {
  free: 'Free',
  pro: 'Pro',
  team: 'Pro for Teams',
};

const MB = 1000 * 1000;
const GB = 1000 * MB;
const MINUTE_MS = 60 * 1000;

/** A tier's limits as numbers. `null` is unlimited. */
export type Limits = {
  /** Automation runs that did something (a No Match costs nothing), and each message a run sends through a
   *  connection, per owner, per month, over every item in every app (owner, 2026-11-22). */
  automationRunsPerMonth: number;
  /** The automation rules an owner holds at once, over every item in every app: Free's 25, unlimited on Pro, where
   *  only runs are limited (owner, 2026-12-06). */
  automationRules: number | null;
  /** Emails turned into cards, per owner, per month, over every plan: Free's 100, unlimited on Pro (owner,
   *  2026-12-06). */
  emailToBoardPerMonth: number | null;
  /** Responses an owner's forms take, per month, over every form (owner, 2026-11-22). */
  formResponsesPerMonth: number;
  /** Boards published as public roadmaps at once, per owner. Pro only: Free's 0 (owner, 2026-12-06). */
  publicRoadmaps: number | null;
  /** Knowledgebases published to the web at once, per owner. Pro only: Free's 0 (owner, 2026-12-06). */
  publicKnowledgebases: number | null;
  /** One credit is one AI operation, per owner, per month. */
  aiCreditsPerMonth: number;
  imageStorageBytes: number;
  imageMaxBytes: number;
  /** How long version history and snapshots are kept. */
  historyDays: number | null;
  /** How long the Trash keeps a deleted item, by the tier of the owner of the space it was deleted from (Work Tracker
   *  1582). Read through `trashDaysOf` (trash-retention.ts), never on its own. */
  trashDays: number;
  walkthroughMaxMs: number;
  walkthroughsStored: number | null;
  /** One person in a call for one minute, per owner, per month. */
  callMinutesPerMonth: number;
  aiKnowledgeHistoryDays: number;
  /** Whether the owner (a person, or a team) may bring their own AI (a Claude or OpenAI key), which spends no AI credits. Free on every tier
   *  (owner, 2026-11-22). */
  ownAiKey: boolean;
};

export type LimitKey = keyof Limits;

/** Pro for Teams never bills, or pools for, fewer members than this. */
export const TEAM_SEATS_MIN = 3;
/** Nor more than this: the most people accounts lets a team have (its `MAX_MEMBERS_PER_TEAM`). */
export const TEAM_SEATS_MAX = 200;

const FREE: Limits = {
  automationRunsPerMonth: 250,
  automationRules: 25,
  emailToBoardPerMonth: 100,
  formResponsesPerMonth: 100,
  publicRoadmaps: 0,
  publicKnowledgebases: 0,
  aiCreditsPerMonth: 50,
  imageStorageBytes: 500 * MB,
  imageMaxBytes: IMAGE_MAX_BYTES,
  historyDays: 7,
  trashDays: TRASH_DAYS_FREE,
  walkthroughMaxMs: 5 * MINUTE_MS,
  walkthroughsStored: 5,
  callMinutesPerMonth: 1000,
  aiKnowledgeHistoryDays: 30,
  ownAiKey: true,
};

const PRO: Limits = {
  automationRunsPerMonth: 5000,
  automationRules: null,
  emailToBoardPerMonth: null,
  formResponsesPerMonth: 10_000,
  publicRoadmaps: null,
  publicKnowledgebases: null,
  aiCreditsPerMonth: 500,
  imageStorageBytes: 25 * GB,
  imageMaxBytes: IMAGE_MAX_BYTES,
  historyDays: null,
  trashDays: TRASH_DAYS_PRO,
  walkthroughMaxMs: 30 * MINUTE_MS,
  // 250 a person (owner, 2026-12-06), counted not measured: with Pro on no byte cap applies to walkthroughs.
  walkthroughsStored: 250,
  callMinutesPerMonth: 5000,
  aiKnowledgeHistoryDays: 365,
  ownAiKey: true,
};

/** Pro for Teams before its per-member limits are pooled: those hold the figure for ONE member. */
const TEAM: Limits = {
  ...PRO,
  automationRunsPerMonth: 2500,
  formResponsesPerMonth: 5000,
  aiCreditsPerMonth: 500,
  // 25 GB a seat, pooled (owner, 2026-12-06; 50 GB from 2026-12-01): three seats keep 75 GB, ten 250 GB.
  imageStorageBytes: 25 * GB,
  callMinutesPerMonth: 2500,
};

/** Each tier's limits as the comparison shows them: a team's per-member limits are for one member. */
export const TIER_LIMITS: Record<Tier, Limits> = { free: FREE, pro: PRO, team: TEAM };

/** The limits a team's members share: the figure is per member and the team's seats multiply it. */
export const PER_MEMBER_LIMITS = [
  'automationRunsPerMonth',
  'formResponsesPerMonth',
  'aiCreditsPerMonth',
  'imageStorageBytes',
  'callMinutesPerMonth',
] as const satisfies readonly LimitKey[];

export function isPerMemberLimit(key: LimitKey): boolean {
  return PER_MEMBER_LIMITS.some((pooled) => pooled === key);
}

/** The seats a team is billed and pooled for: its joined members, never fewer than the minimum. */
export function seatsFor(members: number): number {
  return Math.max(TEAM_SEATS_MIN, Math.floor(Number.isFinite(members) ? members : 0));
}

/** A tier's limits as an owner gets them: a team's pooled limits already multiplied by its seats. */
export function limitsFor(tier: Tier, seats = TEAM_SEATS_MIN): Limits {
  const limits = TIER_LIMITS[tier];
  if (tier !== 'team') return limits;
  const pooled = seatsFor(seats);
  const team: Limits = { ...limits };
  for (const key of PER_MEMBER_LIMITS) team[key] = limits[key] * pooled;
  return team;
}

/** Whether `used` has reached a limit. An unlimited limit is never reached. */
export function limitReached(used: number, limit: number | null): boolean {
  return limit !== null && used >= limit;
}

/** The first tier that includes a limit at all: Pro for one that Free leaves out (a 0, or a `false`). */
export function firstTierWith(key: LimitKey): Tier {
  return (
    TIERS.find((tier) => TIER_LIMITS[tier][key] !== 0 && TIER_LIMITS[tier][key] !== false) ?? 'pro'
  );
}
