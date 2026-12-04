import type { SiteId } from '@liveworkspace/sites';
import type { ReactNode } from 'react';

// The drawings on the "Better together" handoff cards (liveworkspace/docs/specs/010-site/site.md "How work moves
// between them"): each handoff drawn as it happens, in the apps' colours, light and dark. Plain markup, no images,
// so a card costs a few hundred bytes. On a product's page a drawing shows that product's own work (a comment in a
// document, a frame in a design), so each app sees itself in the handoff. Decorative: the card's words carry the
// meaning.

// Where the drawing sits: the card's top, tinted for the app the work lands in, on the canvases' faint dot grid.
function Stage({
  tint,
  column = false,
  children,
}: {
  tint: string;
  column?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden
      className={`@container relative flex h-52 items-center justify-center overflow-hidden px-4 select-none ${
        column ? 'flex-col gap-2' : 'gap-3 @lg:gap-5'
      } ${tint}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle,rgb(148_163_184/0.3)_1px,transparent_1px)] [background-size:14px_14px] dark:bg-[radial-gradient(circle,rgb(71_85_105/0.45)_1px,transparent_1px)]" />
      {children}
    </div>
  );
}

// The handoff's arrow, which leans forward when the card is hovered.
function Arrow({ both = false, down = false }: { both?: boolean; down?: boolean }) {
  return (
    <svg
      viewBox="0 0 48 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`relative w-8 shrink-0 text-slate-400 motion-safe:transition-transform motion-safe:duration-150 @lg:w-12 dark:text-slate-500 ${
        down ? 'rotate-90 group-hover:translate-y-0.5' : 'group-hover:translate-x-1'
      }`}
    >
      <path d="M3 12h41M36 5l8 7-8 7" />
      {both ? <path d="M12 5l-8 7 8 7" /> : null}
    </svg>
  );
}

// Lifts the piece of work that arrived, when the card is hovered.
const LANDS =
  'relative motion-safe:transition-transform motion-safe:duration-150 group-hover:-translate-y-1';
const SURFACE = 'bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700';
const SHAPE = 'rounded-md border-2 border-sky-500 bg-white dark:border-sky-400 dark:bg-slate-900';

// Each app's colours, as the drawings use them (literal, so Tailwind finds them).
const TONE: Record<string, { label: string; border: string; wash: string }> = {
  'livediagram.app': {
    label: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-500 dark:border-sky-400',
    wash: 'bg-sky-50 dark:bg-sky-950/40',
  },
  'liveplanner.app': {
    label: 'text-violet-700 dark:text-violet-300',
    border: 'border-violet-500 dark:border-violet-400',
    wash: 'bg-violet-50 dark:bg-violet-950/40',
  },
  'livedocuments.app': {
    label: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-500 dark:border-amber-400',
    wash: 'bg-amber-50 dark:bg-amber-950/40',
  },
  'livedesign.app': {
    label: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-500 dark:border-rose-400',
    wash: 'bg-rose-50 dark:bg-rose-950/40',
  },
  'livehuddle.app': {
    label: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500 dark:border-emerald-400',
    wash: 'bg-emerald-50 dark:bg-emerald-950/40',
  },
  'liveknowledge.app': {
    label: 'text-lime-800 dark:text-lime-300',
    border: 'border-lime-600 dark:border-lime-400',
    wash: 'bg-lime-50 dark:bg-lime-950/40',
  },
};
const toneOf = (app: SiteId) => TONE[app] ?? TONE['livediagram.app']!;

// A glimpse of an app's own work, small enough to sit inside another drawing: shapes and a connector, a board's
// columns, a document's lines, a design's frame, a knowledgebase page beside its tree.
function Glimpse({ app }: { app: SiteId }) {
  const line = 'h-1.5 rounded bg-slate-200 dark:bg-slate-700';
  switch (app) {
    case 'liveplanner.app':
      return (
        <span className="flex gap-1.5">
          {[2, 3, 1].map((n, i) => (
            <span
              key={i}
              className="flex w-9 flex-col gap-1 rounded bg-violet-100/70 p-1 dark:bg-violet-950/60"
            >
              {Array.from({ length: n }, (_, j) => (
                <span key={j} className="h-2.5 rounded-sm bg-white shadow-sm dark:bg-slate-800" />
              ))}
            </span>
          ))}
        </span>
      );
    case 'livedocuments.app':
      return (
        <span className="flex w-24 flex-col gap-1.5">
          <span className="h-2 w-2/3 rounded bg-amber-300 dark:bg-amber-700" />
          <span className={line} />
          <span className={`${line} w-11/12`} />
          <span className={`${line} w-3/4`} />
        </span>
      );
    case 'livedesign.app':
      return (
        <span className="relative h-14 w-20 rounded-sm border-2 border-rose-400 bg-white dark:bg-slate-900">
          <span className="absolute top-2 left-2 size-5 rounded-full bg-rose-200 dark:bg-rose-800" />
          <span className="absolute right-2 bottom-2 h-3 w-8 rounded-sm bg-rose-400 dark:bg-rose-600" />
        </span>
      );
    case 'liveknowledge.app':
      return (
        <span className="flex w-24 gap-2">
          <span className="flex w-6 flex-col gap-1">
            <span className="h-1 rounded bg-lime-400 dark:bg-lime-600" />
            <span className="h-1 rounded bg-lime-200 dark:bg-lime-800" />
            <span className="h-1 rounded bg-lime-200 dark:bg-lime-800" />
          </span>
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-2 w-3/4 rounded bg-slate-300 dark:bg-slate-600" />
            <span className={line} />
            <span className={`${line} w-5/6`} />
          </span>
        </span>
      );
    default:
      return (
        <span className="flex items-center gap-1.5">
          <span className="h-5 w-8 rounded-sm border-2 border-sky-500 dark:border-sky-400" />
          <span className="h-0.5 w-3 bg-sky-500 dark:bg-sky-400" />
          <span className="h-5 w-8 rounded-sm border-2 border-sky-500 dark:border-sky-400" />
        </span>
      );
  }
}

// Where Send to Plan starts in each app: a sticky on a canvas, a comment in a document or design, a meeting's
// action, the words on a page.
const PLAN_SOURCE: Record<string, string> = {
  'livedocuments.app': 'Comment',
  'livedesign.app': 'Comment',
  'livehuddle.app': 'Meeting action',
  'liveknowledge.app': 'Highlighted text',
};

function StatusPill() {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] whitespace-nowrap font-semibold text-violet-700 ring-1 ring-violet-100 dark:bg-slate-800 dark:text-violet-300 dark:ring-violet-900">
      <span className="size-1.5 rounded-full bg-violet-600 motion-safe:animate-pulse dark:bg-violet-400" />
      <span className="text-optical-line">In Progress</span>
    </span>
  );
}

function PlanSource({ app }: { app?: SiteId }) {
  const label = app ? PLAN_SOURCE[app] : undefined;
  if (!label) {
    return (
      <div className="relative flex h-28 w-32 -rotate-3 flex-col justify-between rounded-md bg-amber-200 p-3 shadow-lg shadow-amber-900/15 @lg:h-32 @lg:w-40">
        <span className="text-sm leading-snug font-semibold text-amber-950">
          Fix the sign-up email
        </span>
        <StatusPill />
      </div>
    );
  }
  return (
    <div
      className={`relative flex w-32 flex-col gap-2 rounded-xl p-3 shadow-lg shadow-slate-900/10 @lg:w-40 ${SURFACE}`}
    >
      <span className={`text-[10px] font-semibold tracking-wider uppercase ${toneOf(app!).label}`}>
        {label}
      </span>
      <span className="text-sm leading-snug font-semibold text-slate-900 dark:text-white">
        Fix the sign-up email
      </span>
      <StatusPill />
    </div>
  );
}

function SendToPlanArt({ app }: { app?: SiteId }) {
  return (
    <Stage tint="bg-gradient-to-br from-sky-50 to-violet-50 dark:from-sky-950/30 dark:to-violet-950/30">
      <PlanSource app={app} />
      <Arrow />
      <div
        className={`${LANDS} flex w-40 flex-col gap-2 rounded-xl p-3 shadow-lg shadow-violet-900/10 @lg:w-48 ${SURFACE}`}
      >
        <span className="text-[10px] font-semibold tracking-wider text-violet-700 uppercase dark:text-violet-300">
          Plan card
        </span>
        <span className="text-sm leading-snug font-semibold text-slate-900 dark:text-white">
          Fix the sign-up email
        </span>
        <span className="flex flex-wrap gap-1">
          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
            In Progress
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Links back
          </span>
        </span>
      </div>
    </Stage>
  );
}

function DiagramsAndPlansArt() {
  return (
    <Stage column tint="bg-violet-50 dark:bg-violet-950/25">
      <div className="relative flex items-center gap-1.5">
        <span className={`h-8 w-12 ${SHAPE}`} />
        <span className="h-0.5 w-3 bg-sky-500 dark:bg-sky-400" />
        <span className={`h-8 w-12 ${SHAPE}`} />
        <span className="h-0.5 w-3 bg-sky-500 dark:bg-sky-400" />
        <span className={`h-8 w-12 ${SHAPE}`} />
      </div>
      <Arrow both down />
      <div className={`${LANDS} flex gap-2`}>
        <span className={`h-11 w-16 rounded-lg shadow-md shadow-violet-900/10 ${SURFACE}`} />
        <span className={`relative h-11 w-16 rounded-lg shadow-md shadow-violet-900/10 ${SURFACE}`}>
          <span className="absolute bottom-1.5 left-1.5 rounded bg-red-100 px-1 text-[9px] font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
            Blocked
          </span>
        </span>
        <span className={`h-11 w-16 rounded-lg shadow-md shadow-violet-900/10 ${SURFACE}`} />
      </div>
    </Stage>
  );
}

function SendToDiagramArt() {
  return (
    <Stage tint="bg-lime-50 dark:bg-lime-950/25">
      <div className={`relative flex w-28 flex-col gap-1.5 rounded-lg p-3 ${SURFACE}`}>
        <span className="h-2 w-3/4 rounded bg-slate-300 dark:bg-slate-600" />
        <span className="h-1.5 rounded bg-slate-200 dark:bg-slate-700" />
        <span className="h-1.5 rounded bg-lime-300 dark:bg-lime-700" />
        <span className="h-1.5 w-5/6 rounded bg-lime-300 dark:bg-lime-700" />
        <span className="h-1.5 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
      </div>
      <Arrow />
      <div className={`${LANDS} flex flex-col items-center`}>
        <span className="h-6 w-16 rounded-full border-2 border-sky-500 bg-white dark:border-sky-400 dark:bg-slate-900" />
        <span className="h-3 w-0.5 bg-sky-500 dark:bg-sky-400" />
        <span className={`h-6 w-16 ${SHAPE}`} />
        <span className="h-3 w-0.5 bg-sky-500 dark:bg-sky-400" />
        <span className="mt-1 size-6 rotate-45 rounded-sm border-2 border-sky-500 bg-white dark:border-sky-400 dark:bg-slate-900" />
      </div>
    </Stage>
  );
}

// Where Live Data's chart sits, on the page of the app it lands in.
const CHART_HOST: Record<string, string> = {
  'livediagram.app': 'In a diagram',
  'livedocuments.app': 'In a document',
  'livedesign.app': 'In a design',
};

function LiveDataArt({ app }: { app?: SiteId }) {
  const host = app ? CHART_HOST[app] : undefined;
  const cell = 'h-4 bg-white dark:bg-slate-900';
  return (
    <Stage tint="bg-sky-50 dark:bg-sky-950/25">
      <div className="relative grid w-28 grid-cols-3 gap-px overflow-hidden rounded-md bg-violet-200 ring-1 ring-violet-200 dark:bg-violet-900 dark:ring-violet-900">
        <span className="h-4 bg-violet-100 dark:bg-violet-950" />
        <span className="h-4 bg-violet-100 dark:bg-violet-950" />
        <span className="h-4 bg-violet-100 dark:bg-violet-950" />
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="contents">
            <span className={cell} />
            <span className={cell} />
            <span className="h-4 bg-violet-50 dark:bg-violet-950/60" />
          </span>
        ))}
      </div>
      <Arrow />
      <div
        className={`${LANDS} flex h-24 w-36 flex-col gap-2 rounded-xl p-3 shadow-lg shadow-sky-900/10 ${SURFACE}`}
      >
        <span className="flex items-center justify-between gap-2 text-[10px] font-semibold">
          <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <span className="size-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
            Live
          </span>
          {host ? <span className={toneOf(app!).label}>{host}</span> : null}
        </span>
        <span className="flex flex-1 items-end gap-1.5">
          <span className="h-2/5 flex-1 rounded-sm bg-sky-300 dark:bg-sky-700" />
          <span className="h-3/5 flex-1 rounded-sm bg-sky-400 dark:bg-sky-600" />
          <span className="h-1/2 flex-1 rounded-sm bg-sky-500" />
          <span className="h-full flex-1 rounded-sm bg-sky-600 dark:bg-sky-400" />
        </span>
      </div>
    </Stage>
  );
}

// Embed File: this app's work shown live inside another app's.
function EmbedFileArt({ app = 'livediagram.app' }: { app?: SiteId }) {
  const tone = toneOf(app);
  return (
    <Stage tint="bg-slate-50 dark:bg-slate-950/40">
      <div
        className={`${LANDS} flex h-36 w-48 flex-col gap-1.5 rounded-xl p-3 shadow-lg shadow-slate-900/10 ${SURFACE}`}
      >
        <span className="h-2 w-2/3 rounded bg-slate-300 dark:bg-slate-600" />
        <span className="h-1.5 w-11/12 rounded bg-slate-200 dark:bg-slate-700" />
        <span
          className={`relative flex flex-1 items-center justify-center rounded-md border-2 ${tone.border} ${tone.wash}`}
        >
          <span className="absolute top-1 right-1 flex items-center gap-1 rounded-full bg-white px-1.5 text-[9px] font-semibold text-emerald-700 dark:bg-slate-900 dark:text-emerald-400">
            <span className="size-1 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
            <span className="text-optical-line">Live</span>
          </span>
          <Glimpse app={app} />
        </span>
        <span className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-slate-700" />
      </div>
    </Stage>
  );
}

// Start a Call Here: a call started from this app's own work (a diagram's, on livehuddle's page and the
// platform's).
function StartACallArt({ app }: { app?: SiteId }) {
  const from = app && app !== 'livehuddle.app' ? app : 'livediagram.app';
  return (
    <Stage tint="bg-emerald-50 dark:bg-emerald-950/25">
      <div
        className={`relative h-32 w-52 overflow-hidden rounded-xl shadow-lg shadow-emerald-900/10 ${SURFACE}`}
      >
        <span className="absolute inset-x-0 top-0 bottom-10 flex items-center justify-center">
          <Glimpse app={from} />
        </span>
        <span
          className={`absolute right-2.5 bottom-2.5 motion-safe:transition-transform motion-safe:duration-150 group-hover:-translate-y-1 flex items-center gap-1.5 rounded-full bg-emerald-600 py-1 pr-2.5 pl-1 text-[11px] font-semibold text-white`}
        >
          <span className="flex -space-x-1.5">
            <span className="size-5 rounded-full border-2 border-emerald-600 bg-emerald-200" />
            <span className="size-5 rounded-full border-2 border-emerald-600 bg-amber-200" />
            <span className="size-5 rounded-full border-2 border-emerald-600 bg-violet-200" />
          </span>
          <span className="text-optical-line">On a call</span>
        </span>
      </div>
    </Stage>
  );
}

const ART: Record<string, (props: { app?: SiteId }) => ReactNode> = {
  'send-to-plan': SendToPlanArt,
  'diagrams-and-plans': DiagramsAndPlansArt,
  'send-to-diagram': SendToDiagramArt,
  'live-data': LiveDataArt,
  'embed-file': EmbedFileArt,
  'start-a-call': StartACallArt,
};

// Every handoff card's drawing, by its key; a test holds every handoff card to one.
export const ART_KEYS = Object.keys(ART);

// `app`: the product whose page shows the card; none on liveworkspace.app.
export function TogetherArt({ cardKey, app }: { cardKey: string; app?: SiteId }) {
  const Art = ART[cardKey];
  return Art ? <Art app={app} /> : null;
}
