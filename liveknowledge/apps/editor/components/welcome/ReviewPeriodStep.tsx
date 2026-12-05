'use client';

// Step 3, Review Period (docs/specs/030-knowledgebase/welcome-wizard.md): the period's five choices as Page Health's
// panel draws them, and beside them what the chosen one means for a page: verified today, a track along to the day it
// comes due, and one line saying the date. Never shows the page with no tick or pill. The line is read out politely as
// the choice changes.
import { useState } from 'react';
import type { ReviewEvery } from '@liveknowledge/knowledge';
import { ReviewPeriodRows } from '@/components/knowledge-settings/ReviewPeriodRows';
import { shortDate } from '@/lib/knowledge/page-trust';
import {
  REVIEW_DUE,
  TODAY,
  VERIFIED,
  dueAtFrom,
  reviewMeaning,
  reviewTrackShare,
} from '@/lib/knowledge-welcome/welcome-words';

function Tick() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      aria-hidden
    >
      <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const CHIP =
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset';
const VERIFIED_CHIP = `${CHIP} bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/30`;
const DUE_CHIP = `${CHIP} bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30`;

/** What the period means for a page, drawn: the page, the track and the line. */
function ReviewMeaning({ every, now }: { every: ReviewEvery; now: number }) {
  const due = dueAtFrom(every, now);
  const never = due === undefined;
  // The track's share as a percentage, the due chip held inside the card at either end.
  const share = Math.round(reviewTrackShare(every) * 100);
  return (
    <div
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:gap-4 sm:p-4 dark:border-slate-700 dark:bg-slate-800/50"
      data-welcome-meaning={String(every)}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
        What It Means for a Page
      </p>
      {/* A page, its title and lines of writing, and its mark under the title. Left out on a phone, where the track
          and the line say it beside the choice without scrolling. */}
      <div
        aria-hidden
        className="hidden rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:block dark:border-slate-700 dark:bg-slate-900"
      >
        <span className="block h-2.5 w-2/3 rounded-full bg-slate-300 dark:bg-slate-600" />
        <span className="mt-2.5 flex h-6 items-center">
          {never ? (
            <span className="h-1.5 w-20 rounded-full bg-slate-200 dark:bg-slate-700" />
          ) : (
            <span className={VERIFIED_CHIP}>
              <Tick />
              {VERIFIED}
            </span>
          )}
        </span>
        <span className="mt-2.5 block h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="mt-1.5 block h-1.5 w-5/6 rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="mt-1.5 block h-1.5 w-3/5 rounded-full bg-slate-200 dark:bg-slate-700" />
      </div>
      {/* The track from today to the day it comes due, a year its whole length. */}
      <div aria-hidden className={never ? 'opacity-40' : undefined}>
        <div className="relative h-7">
          {never ? null : (
            <span
              className={`${DUE_CHIP} absolute top-0 -translate-x-full whitespace-nowrap transition-[left] duration-short ease-out motion-reduce:transition-none`}
              style={{ left: `max(7.5rem, ${share}%)` }}
            >
              {REVIEW_DUE}
            </span>
          )}
        </div>
        <div className="relative mt-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-[width] duration-short ease-out motion-reduce:transition-none dark:from-emerald-500 dark:to-amber-400"
            style={{ width: `${share}%` }}
          />
          <span className="absolute -top-[3px] left-0 size-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900" />
          {never ? null : (
            <span
              className="absolute -top-[3px] size-3 -translate-x-full rounded-full border-2 border-white bg-amber-500 transition-[left] duration-short ease-out motion-reduce:transition-none dark:border-slate-900"
              style={{ left: `${share}%` }}
            />
          )}
        </div>
        {/* Today at the start, and the due date under its own mark (held clear of Today), not at the track's end. */}
        <div className="relative mt-1.5 flex h-4 justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
          <span>{TODAY}</span>
          {never ? (
            <span>Never Due</span>
          ) : (
            <span
              className="absolute top-0 -translate-x-full whitespace-nowrap transition-[left] duration-short ease-out motion-reduce:transition-none"
              style={{ left: `max(7.5rem, ${share}%)` }}
              data-welcome-due-date=""
            >
              {shortDate(due, now)}
            </span>
          )}
        </div>
      </div>
      <p
        aria-live="polite"
        className="text-[13px] leading-5 text-slate-700 dark:text-slate-300"
        data-welcome-meaning-line=""
      >
        {reviewMeaning(every, now)}
      </p>
    </div>
  );
}

export function ReviewPeriodStep({
  every,
  labelledBy,
  describedBy,
  disabled,
  onPick,
}: {
  every: ReviewEvery;
  labelledBy: string;
  describedBy: string;
  disabled: boolean;
  onPick: (every: ReviewEvery) => void;
}) {
  // Today, read once a step: the dates do not move under the person while they choose.
  const [now] = useState(() => Date.now());
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-start">
      <ReviewPeriodRows
        value={every}
        asked={null}
        labelledBy={labelledBy}
        describedBy={describedBy}
        disabled={disabled}
        // Two to a row under sm, so the meaning sits right under the choice inside the sheet's steady height.
        className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-col"
        onPick={onPick}
      />
      <ReviewMeaning every={every} now={now} />
    </div>
  );
}
