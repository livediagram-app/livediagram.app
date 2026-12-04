// The Team Garden's growth (docs/specs/009-elements/gathering-pieces.md "Team Garden"): five stages from the team's
// minutes on the tab, and wilting after a week with no visit. Pure: every caller passes `now`.

/** The minutes each stage starts at: Seeds, Sprouts, Seedlings, Buds, Flowers. */
export const GARDEN_STAGES = [0, 60, 240, 720, 1800] as const;
export const GARDEN_STAGE_NAMES = ['Seeds', 'Sprouts', 'Seedlings', 'Buds', 'Flowers'] as const;
export type GardenStage = 0 | 1 | 2 | 3 | 4;

/** The most minutes one visit adds, and how often a screen sends one. */
export const GARDEN_VISIT_MINUTES = 10;
/** A watering's growth, and the least time between two. */
export const WATER_BONUS_MINUTES = 30;
export const WATER_GAP_MS = 10 * 60 * 1000;
/** No visit for this long and the plants wilt. */
export const GARDEN_WILT_MS = 7 * 24 * 60 * 60 * 1000;
/** Where the count stops (a hundred years of minutes is plenty). */
export const GARDEN_MINUTES_MAX = 50_000_000;

export function gardenStage(minutes: number): GardenStage {
  let stage = 0;
  for (let i = 0; i < GARDEN_STAGES.length; i++) if (minutes >= GARDEN_STAGES[i]!) stage = i;
  return stage as GardenStage;
}

/** Whether a garden last visited at `lastVisit` has wilted by `now` (never one nobody has visited yet). */
export function gardenWilted(lastVisit: number, now: number): boolean {
  return lastVisit > 0 && now - lastVisit >= GARDEN_WILT_MS;
}

/** Whether a watering at `at` is too soon after the last. */
export function wateredRecently(lastWater: number, at: number): boolean {
  return lastWater > 0 && at - lastWater < WATER_GAP_MS;
}
