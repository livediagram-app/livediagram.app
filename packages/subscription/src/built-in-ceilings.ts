// Credits first, ceilings behind (liveworkspace/docs/specs/019-subscription/subscription.md "Credits first, ceilings
// behind"; Work Tracker 1588): with Pro on, a built-in AI operation that spends someone's AI credits meets the month's
// credits, never a fixed daily cap. The daily caps that came before Pro become abuse ceilings, high enough that a Pro
// month of credits can be spent, there so a fault (the service out of reach lets a spend through unmetered) or a script
// cannot run built-in AI without end. With Pro off, and where nobody's credits are spent, every cap is as it was.
import { TIER_LIMITS } from './tiers';

/** With Pro on, the most of one built-in AI operation one person may run in a UTC day, when credits pay for it: a
 *  whole Pro month of AI credits (1,000), so nobody meets it before their month is spent. */
export const BUILT_IN_CEILING_PER_PERSON_PER_DAY = TIER_LIMITS.pro.aiCreditsPerMonth;

/** With Pro on, the most built-in AI calls one item (a knowledgebase, a plan, a space) may take in a UTC day, when
 *  credits pay for them: five Pro months, room for a busy team on pooled credits. */
export const BUILT_IN_CEILING_PER_ITEM_PER_DAY = 5 * TIER_LIMITS.pro.aiCreditsPerMonth;

/** The words a ceiling says: no figure, so nobody with credits left is told of "today's 10". `way`: the step on,
 *  after "Try again tomorrow, or ". */
export const builtInCeilingWords = (way = 'use your own AI key'): string =>
  `Built-in AI has done all it can for you today. Try again tomorrow, or ${way}.`;

/**
 * The daily bound a built-in AI operation is counted against: `legacy` (the cap from before Pro) unless `metered`
 * (Pro on, built-in AI, and someone's credits pay), where it is lifted to `ceiling`. A cap already higher stays.
 */
export function builtInDailyCap(
  legacy: number,
  metered: boolean,
  ceiling: number = BUILT_IN_CEILING_PER_PERSON_PER_DAY,
): number {
  return metered ? Math.max(legacy, ceiling) : legacy;
}

/** Whether an item's tier spends credits for a built-in call: Pro on, and the item has a payer (not a guest's, not
 *  nobody's). What `ItemTier.spend` meters, asked before anything is counted. */
export function itemTierMeters(
  tier: { readonly on: boolean; scope(): unknown } | null | undefined,
): boolean {
  return tier?.on === true && tier.scope() !== null;
}
