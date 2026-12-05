// The day's AI bounds on an item, by who pays (liveworkspace/docs/specs/019-subscription/subscription.md "Credits
// first, ceilings behind"; Work Tracker 1588): with Pro off, or on an item nobody's credits pay for, the caps from
// before Pro (AUTOMATION_AI_PER_DAY asks; AI_DRAFT_PER_DAY drafts, checked by the routes). With Pro on, where the item's owner's AI credits
// pay (`itemTierMeters`), the credits are the limit and these only abuse ceilings. Room side: the subscription
// package stays out of the editor's bundle.
import { BUILT_IN_CEILING_PER_ITEM_PER_DAY, builtInDailyCap } from '@liveworkspace/subscription';
import { AUTOMATION_AI_PER_DAY } from '../limits';

/** The AI asks an item makes a UTC day (its AI steps and its rule drafts' asks together). With Pro on its ceiling
 *  bounds the drafts too, as they count among the asks. */
export const automationAiPerDay = (metered: boolean): number =>
  builtInDailyCap(AUTOMATION_AI_PER_DAY, metered, BUILT_IN_CEILING_PER_ITEM_PER_DAY);
