// The welcome wizard's words (docs/specs/030-knowledgebase/welcome-wizard.md), in one place so the modal, its tests
// and the help say the same. Pure.
import { reviewDays, type ReviewEvery } from '@liveknowledge/knowledge';
import { shortDate } from '@/lib/knowledge/page-trust';

export type WelcomeStep = 'theme' | 'ai' | 'review';

const UNTITLED = 'Untitled Knowledgebase';

/** "Welcome to Team Handbook", or "Welcome to Your Knowledgebase" while it is untitled. */
export function welcomeTitle(name: string | null | undefined): string {
  const named = name?.trim();
  return named && named !== UNTITLED ? `Welcome to ${named}` : 'Welcome to Your Knowledgebase';
}

/** The line under the title: three choices, or two where AI Editing is not offered (kept Offline). */
export function welcomeSubtitle(steps: number): string {
  return `${steps === 2 ? 'Two' : 'Three'} quick choices to make it yours. Change any of them later.`;
}

export const STEP_NAMES: Record<WelcomeStep, string> = {
  theme: 'Theme',
  ai: 'AI Editing',
  review: 'Review Period',
};

export const STEP_WORDS: Record<WelcomeStep, { heading: string; line: string }> = {
  theme: {
    heading: 'Choose a Theme',
    line: 'Every page of this knowledgebase wears it: its headings, links, quotes and the app around them.',
  },
  ai: {
    heading: 'How Far May AI Go?',
    line: 'When an AI app you connect (Claude, ChatGPT, Cursor) wants to change a page, this decides whether it may rewrite pages or only suggest changes for a person to accept.',
  },
  review: {
    heading: 'How Often Should Pages Be Reviewed?',
    line: 'A verified page comes due for review this long after it was last verified, so nobody trusts a page that has gone stale.',
  },
};

export const SKIP = 'Skip';
export const SKIP_HINT = 'Keep the defaults. You can change these any time.';
export const BACK = 'Back';
export const NEXT = 'Next';
export const FINISH = 'Finish';
export const SAVING = 'Saving';
export const VERIFIED = 'Verified';
export const REVIEW_DUE = 'Review Due';
export const TODAY = 'Today';
export const SAVED_TOAST = 'All set. Change these any time from Style, AI Editing and Page Health.';
export const SAVE_FAILED = 'Your choices could not be saved. Check your connection and try again.';
export const SAVE_REFUSED = 'Only an Editor of this knowledgebase can change these settings.';

const DAY_MS = 86_400_000;

/** When a page verified `now` comes due under `every`; undefined under Never. */
export function dueAtFrom(every: ReviewEvery, now: number): number | undefined {
  const days = reviewDays(every);
  return days === undefined ? undefined : now + days * DAY_MS;
}

/** What a period means for a page, in one line: the date a page verified today comes due, or Never's. */
export function reviewMeaning(every: ReviewEvery, now: number): string {
  const due = dueAtFrom(every, now);
  if (due === undefined)
    return 'Pages never come due. Verification is off: no ticks, no reminders, and Page Health leaves it out.';
  return `A page verified today comes due for review on ${shortDate(due, now)}, and its owner is reminded.`;
}

/** How far along a year the period's track is filled: a year is all of it. */
export function reviewTrackShare(every: ReviewEvery): number {
  const days = reviewDays(every);
  if (days === undefined) return 0;
  // Square-rooted, so 30 days still reads as a stretch of the track and a year fills it.
  return Math.min(1, Math.sqrt(days / 365));
}
