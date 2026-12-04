'use client';

// Show Me in the Share dialog: a short tour of issuing and managing passes, run on the dialog itself. Never offered;
// only the button runs it. Each step rings its control (a `data-tour-id` in the dialog) and says what it does in a
// card beside it; the control stays usable, so the person can pick a level or make a pass with the step up.
// Escape or Skip ends it; the steps are fixed when it starts, so a tab added meanwhile can't shift them.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Button,
  HoverCard,
  OVERLAY_MAX_WIDTH,
  onScreenTranslate,
  useKeepOnScreen,
} from '@liveworkspace/ui';
import { FootprintsGlyph } from './glyphs';
import { scopeWords, type ScopeWords } from '../../words';
import type { ShareTelemetry } from './types';

type TourStep = { id: string; title: string; body: string; target?: string };

function shareTourSteps(
  multiTab: boolean,
  word: string,
  scope: ScopeWords = scopeWords(),
): TourStep[] {
  return [
    {
      id: 'role',
      title: 'Choose What They Can Do',
      body: 'Editors change anything, Participants comment, vote and work items, Viewers only look.',
      target: 'share-role',
    },
    ...(multiTab
      ? [
          {
            id: 'scope',
            title: `Choose Which ${scope.many} It Opens`,
            body: `Share every ${scope.lowerOne}, or just one.`,
            target: 'share-scope',
          },
        ]
      : []),
    {
      id: 'valid',
      title: 'Set How Long It Lasts',
      body: 'The link stops working after this. You can extend it later.',
      target: 'share-valid',
    },
    {
      id: 'create',
      title: 'Create the Pass',
      body: 'The link is copied as soon as it is made, ready to paste.',
      target: 'share-create',
    },
    {
      id: 'passes',
      title: 'Your Passes',
      body: 'Your links. Copy, embed, change or revoke any of them.',
      target: 'share-passes',
    },
    {
      id: 'password',
      title: 'Add a Password',
      body: 'Anyone opening a link must enter it first. Note it down: it can’t be shown again.',
      target: 'share-password',
    },
    {
      id: 'outro',
      title: 'That Is Sharing',
      body: `Open Share any time to make, change or revoke a link to this ${word}.`,
    },
  ];
}

type ShareTour = {
  active: boolean;
  step: TourStep | null;
  index: number;
  count: number;
  start: () => void;
  next: () => void;
  back: () => void;
  end: (completed: boolean) => void;
};

export function useShareTour(
  multiTab: boolean,
  word: string,
  onTelemetry?: ShareTelemetry,
  scope?: ScopeWords,
): ShareTour {
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const end = useCallback(
    (completed: boolean) => {
      setSteps(null);
      setIndex(0);
      onTelemetry?.('Ended', completed ? 'ShareTourCompleted' : 'ShareTourSkipped');
    },
    [onTelemetry],
  );
  const count = steps?.length ?? 0;
  return {
    active: steps !== null,
    step: steps?.[index] ?? null,
    index,
    count,
    start: () => {
      onTelemetry?.('Started', 'ShareTour');
      setSteps(shareTourSteps(multiTab, word, scope));
      setIndex(0);
    },
    next: () => (index + 1 >= count ? end(true) : setIndex(index + 1)),
    back: () => setIndex(Math.max(0, index - 1)),
    end,
  };
}

/** What Show Me's hover card says under its name (every product's show-me.md "The button"). */
export const SHOW_ME_HINT = 'A short tour of this, step by step.';

export function ShowMeButton({ tour }: { tour: ShareTour }) {
  // Named on hover and focus like the Help link beside it, so the glyph alone (a narrow window) still says what it
  // does; shut while the tour runs.
  return (
    <HoverCard title="Show Me" description={SHOW_ME_HINT} disabled={tour.active}>
      <button
        type="button"
        onClick={() => {
          if (!tour.active) tour.start();
        }}
        aria-pressed={tour.active}
        // livediagram's ghost Show Me from before the Explorer split: the footprints, then the words.
        className="relative touch-target inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-[12px] font-medium text-slate-500 transition duration-micro hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <FootprintsGlyph />
        {/* The glyph alone on a phone, where the header has no room for the words beside its close button. */}
        <span className="max-sm:sr-only">Show Me</span>
      </button>
    </HoverCard>
  );
}

type Box = { left: number; top: number; width: number; height: number };

/** The ring round the step's control and the card that explains it, over the dialog. */
export function ShareTourStage({ tour, helpHref }: { tour: ShareTour; helpHref?: string }) {
  const [box, setBox] = useState<Box | null>(null);
  const target = tour.step?.target;
  // The card hangs from the control's left edge, so near the right of a phone it slides left (and flips above or
  // below the control) to stay on screen: measured once per step and each time the control moves, never per frame.
  const card = useRef<HTMLDivElement>(null);
  const slide = onScreenTranslate(
    useKeepOnScreen(card, box && `${tour.step?.id}:${box.left}:${box.top}:${box.width}`, {
      anchor: () => (target ? document.querySelector(`[data-tour-id="${target}"]`) : null),
    }),
  );
  useLayoutEffect(() => {
    if (!target) {
      // oxlint-disable-next-line react/set-state-in-effect -- the ring is measured off the DOM after layout; no step, no ring
      setBox(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(`[data-tour-id="${target}"]`);
    if (!el) {
      setBox(null);
      return;
    }
    el.scrollIntoView?.({ block: 'nearest' });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ left: r.left, top: r.top, width: r.width, height: r.height });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [target]);
  useEffect(() => {
    if (!tour.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      tour.end(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [tour]);
  if (!tour.step) return null;
  const last = tour.index + 1 >= tour.count;
  // The card sits under the control, or above it near the bottom of the screen; centred with no control.
  const viewH = typeof window === 'undefined' ? 800 : window.innerHeight;
  const cardStyle = box
    ? box.top + box.height + 180 < viewH
      ? { left: Math.max(12, box.left), top: box.top + box.height + 10 }
      : { left: Math.max(12, box.left), top: Math.max(12, box.top - 170) }
    : { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' };
  const placed = box && slide ? { ...cardStyle, transform: slide } : cardStyle;
  return (
    <>
      {box ? (
        <div
          aria-hidden
          data-share-tour-ring=""
          className="pointer-events-none fixed z-[60] rounded-xl ring-2 ring-brand-500 ring-offset-2 transition-all duration-200 dark:ring-brand-400 dark:ring-offset-slate-900"
          style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
        />
      ) : null}
      <div
        role="dialog"
        aria-label={tour.step.title}
        data-share-tour-step={tour.step.id}
        ref={card}
        className="fixed z-[61] w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-800"
        style={{ ...placed, maxWidth: OVERLAY_MAX_WIDTH }}
      >
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {tour.index + 1} of {tour.count}
        </p>
        <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
          {tour.step.title}
        </p>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{tour.step.body}</p>
        {last && helpHref ? (
          <a
            href={helpHref}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-xs font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Read about sharing
          </a>
        ) : null}
        <div className="mt-3 flex items-center gap-2">
          {last ? null : (
            <button
              type="button"
              onClick={() => tour.end(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
            >
              Skip
            </button>
          )}
          <span className="flex-1" />
          {tour.index > 0 ? (
            <Button variant="secondary" size="xs" onClick={tour.back}>
              Back
            </Button>
          ) : null}
          <Button size="xs" onClick={tour.next}>
            {last ? 'Done' : 'Next'}
          </Button>
        </div>
      </div>
    </>
  );
}
