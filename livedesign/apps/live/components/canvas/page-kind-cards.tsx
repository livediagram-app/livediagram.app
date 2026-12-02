'use client';

// The kinds of page as cards (docs/specs/007-editor/pages-mode.md "Page kinds"): a
// miniature of the page above its name and a line on what it is for: the first page's own choice,
// which sets the tab's kind ("One kind a tab").
import type { PageKind } from '@livedesign/design';
import type { KeyboardEvent, Ref } from 'react';

type PageKindChoice = { kind: PageKind; name: string; line: string };

// The cards sit two by two, the last across both columns.
const KIND_COLUMNS = 2;

/** Arrow keys between the cards of the first page's choice: Left / Right
 *  step one card, Up / Down a row of the two-by-two grid, wrapping. */
export function moveBetweenKindCards(
  e: KeyboardEvent<HTMLElement>,
  cards: readonly (HTMLButtonElement | null)[],
) {
  const step = (
    { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -KIND_COLUMNS, ArrowDown: KIND_COLUMNS } as Record<
      string,
      number
    >
  )[e.key];
  if (step === undefined) return;
  e.preventDefault();
  const at = cards.findIndex((c) => c === document.activeElement);
  const n = PAGE_KINDS.length;
  let next = at + step;
  // Down from a card above a short last row lands on that row's last card (the wide one), not round to the top.
  if (
    step === KIND_COLUMNS &&
    next >= n &&
    Math.floor(at / KIND_COLUMNS) < Math.floor((n - 1) / KIND_COLUMNS)
  )
    next = n - 1;
  cards[(next + n) % n]?.focus();
}

export const PAGE_KINDS: readonly PageKindChoice[] = [
  {
    kind: 'logo',
    name: 'Logo',
    line: 'A square artboard for a logo, with guides and drawing tools.',
  },
  {
    kind: 'wireframe',
    name: 'Wireframe',
    line: 'A screen to wireframe, framed as a phone, tablet, laptop or browser.',
  },
  {
    kind: 'photo',
    name: 'Photo',
    line: 'A picture to edit: layers, brushes, adjustments and filters.',
  },
  {
    kind: 'model',
    name: '3D Model',
    line: 'A model to 3D print, built from shapes and holes.',
  },
];

export function PageKindCard({
  choice,
  onChoose,
  wide = false,
  ref,
}: {
  choice: PageKindChoice;
  onChoose: () => void;
  // Across both columns, its miniature beside its words (the last card of an odd number).
  wide?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onChoose}
      className={`group relative flex items-stretch gap-2 rounded-lg border p-2 text-left transition ${
        wide ? 'col-span-2 flex-row items-center' : 'flex-col'
      } hover:border-brand-400 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:hover:border-brand-400 dark:hover:bg-brand-500/10 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900`}
    >
      <span
        className={`flex h-24 shrink-0 items-center justify-center rounded-md bg-slate-50 dark:bg-slate-800/70 ${
          wide ? 'w-[calc(50%-0.25rem)]' : ''
        }`}
      >
        {choice.kind === 'wireframe' ? (
          <WireframeMiniature />
        ) : choice.kind === 'photo' ? (
          <PhotoMiniature />
        ) : choice.kind === 'model' ? (
          <ModelMiniature />
        ) : (
          <LogoMiniature />
        )}
      </span>
      <span className="px-0.5">
        <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
          {choice.name}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">
          {choice.line}
        </span>
      </span>
    </button>
  );
}

// A build plate seen from above and to one side, its grid fading back, with a block on it that has a round hole
// cut through it and a small cylinder beside it.
function ModelMiniature() {
  const grid = 'stroke-slate-300 dark:stroke-slate-600';
  return (
    <svg width="104" height="70" viewBox="0 0 104 70" aria-hidden className="drop-shadow-sm">
      <path d="M8 50 52 36l44 14-44 16Z" className="fill-white dark:fill-slate-700" />
      <g fill="none" strokeWidth="0.6" className={grid}>
        <path d="M19 46.5 63 61.3M30 43 74 57.7M41 39.5 85 54.2" />
        <path d="M19 53.6 63 39.5M30 57.6 74 43M41 61.6 85 46.5" />
      </g>
      <path
        d="M52 66 8 50M52 66l44-16"
        fill="none"
        strokeWidth="1.5"
        className="stroke-brand-500"
      />
      {/* A block with a hole through it. */}
      <path d="M30 46V30l18-6 18 6v16l-18 6Z" className="fill-brand-400" />
      <path d="M30 30l18 6 18-6-18-6Z" className="fill-brand-300" />
      <path d="M48 36v16l18-6V30Z" className="fill-brand-600" />
      <ellipse cx="48" cy="30" rx="6" ry="2.6" className="fill-brand-700" />
      {/* A small cylinder beside it. */}
      <path d="M70 52v-9h12v9c0 1.4-2.7 2.6-6 2.6S70 53.4 70 52Z" className="fill-amber-400" />
      <ellipse cx="76" cy="43" rx="6" ry="2.6" className="fill-amber-300" />
    </svg>
  );
}

// A square artboard: faint construction guides (centre lines, a keyline circle) behind a mark.
function LogoMiniature() {
  const guide = 'stroke-brand-400/60 dark:stroke-brand-300/50';
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden className="drop-shadow-sm">
      <rect width="64" height="64" rx="3" className="fill-white dark:fill-slate-700" />
      <g fill="none" strokeWidth="0.6" className={guide}>
        <line x1="32" y1="2" x2="32" y2="62" />
        <line x1="2" y1="32" x2="62" y2="32" />
        <circle cx="32" cy="32" r="25.6" />
        <rect x="6.4" y="6.4" width="51.2" height="51.2" strokeDasharray="2 1.5" />
      </g>
      <circle cx="32" cy="27" r="11" className="fill-brand-500" />
      <circle cx="32" cy="27" r="5" className="fill-white dark:fill-slate-700" />
      <rect
        x="18"
        y="43"
        width="28"
        height="4"
        rx="2"
        className="fill-slate-700 dark:fill-slate-200"
      />
    </svg>
  );
}

// A phone and a laptop, each with a screen being wireframed: a header bar, a picture, a button.
function WireframeMiniature() {
  const bar = 'fill-slate-300 dark:fill-slate-500';
  const pic = 'fill-brand-100 dark:fill-brand-500/25';
  return (
    <svg width="104" height="70" viewBox="0 0 104 70" aria-hidden className="drop-shadow-sm">
      <rect
        x="22"
        y="6"
        width="74"
        height="48"
        rx="4"
        className="fill-slate-800 dark:fill-slate-950"
      />
      <rect
        x="25"
        y="9"
        width="68"
        height="42"
        rx="1.5"
        className="fill-white dark:fill-slate-700"
      />
      <rect
        x="12"
        y="54"
        width="94"
        height="5"
        rx="2"
        className="fill-slate-400 dark:fill-slate-600"
      />
      <rect
        x="29"
        y="13"
        width="18"
        height="3"
        rx="1.5"
        className="fill-slate-700 dark:fill-slate-200"
      />
      <rect x="29" y="20" width="26" height="2.5" rx="1.25" className={bar} />
      <rect x="29" y="25" width="22" height="2.5" rx="1.25" className={bar} />
      <rect x="29" y="31" width="14" height="5" rx="1.5" className="fill-brand-500" />
      <rect x="60" y="13" width="29" height="34" rx="2" className={pic} />
      <rect
        x="2"
        y="16"
        width="26"
        height="50"
        rx="5"
        className="fill-slate-800 dark:fill-slate-950"
      />
      <rect
        x="4"
        y="18"
        width="22"
        height="46"
        rx="3.5"
        className="fill-white dark:fill-slate-700"
      />
      <rect
        x="11"
        y="19.5"
        width="8"
        height="2.5"
        rx="1.25"
        className="fill-slate-800 dark:fill-slate-950"
      />
      <rect x="7" y="25" width="16" height="12" rx="1.5" className={pic} />
      <rect x="7" y="40" width="12" height="2.5" rx="1.25" className={bar} />
      <rect x="7" y="45" width="15" height="2.5" rx="1.25" className={bar} />
      <rect x="7" y="55" width="16" height="5" rx="1.5" className="fill-brand-500" />
    </svg>
  );
}

// A photo: a sky, a sun and hills, with the photo's own layer stack in its corner.
function PhotoMiniature() {
  return (
    <svg width="78" height="56" viewBox="0 0 78 56" aria-hidden className="drop-shadow-sm">
      <defs>
        <linearGradient id="photo-mini-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#e0f2fe" />
        </linearGradient>
      </defs>
      <rect width="78" height="56" rx="3" fill="url(#photo-mini-sky)" />
      <circle cx="58" cy="15" r="6" className="fill-amber-300" />
      <path d="M0 44 L20 26 L34 38 L48 24 L78 46 V56 H0 Z" className="fill-emerald-500" />
      <path d="M0 50 L24 38 L44 50 L78 40 V56 H0 Z" className="fill-emerald-700" />
      {/* A layer stack, the photo's own. */}
      <g transform="translate(4 4)">
        <rect width="18" height="5" rx="1" className="fill-white/90" />
        <rect y="7" width="18" height="5" rx="1" className="fill-brand-500" />
      </g>
    </svg>
  );
}
