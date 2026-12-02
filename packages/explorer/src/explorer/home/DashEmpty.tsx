'use client';

// What a Home panel shows with nothing in it (one-explorer.md "Empty panels"): a small purpose-made drawing, a short
// headline, one line of help and, where one helps, an action. Compact, so the panel keeps the height its place gives
// it and the columns still end level. The drawings are inline SVG in the brand palette, light and dark.

import type { ReactNode } from 'react';
import { Button } from '@liveworkspace/ui';

export type DashEmptyKind =
  'pinned' | 'inbox' | 'live' | 'used' | 'recent' | 'cards' | 'folder' | 'knowledge' | 'gone';

export function DashEmpty({
  kind,
  title,
  children,
  action,
  second,
}: {
  kind: DashEmptyKind;
  title: string;
  /** The one line of help. */
  children: ReactNode;
  action?: { label: string; onSelect: () => void } | null;
  /** A second action beside the first, quieter (a gone widget's Remove). */
  second?: { label: string; onSelect: () => void } | null;
}) {
  return (
    <div
      data-dash-empty={kind}
      className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-4 text-center"
    >
      <DashArt kind={kind} />
      <p className="text-[14px] font-bold leading-5 text-[#17153a] dark:text-slate-100">{title}</p>
      <p className="max-w-[34ch] text-[12.5px] leading-[18px] text-slate-500 dark:text-slate-400">
        {children}
      </p>
      {action || second ? (
        <span className="flex flex-wrap items-center justify-center gap-2">
          {action ? (
            <Button variant="secondary" size="sm" onClick={action.onSelect}>
              {action.label}
            </Button>
          ) : null}
          {second ? (
            <Button variant="ghost" size="sm" onClick={second.onSelect}>
              {second.label}
            </Button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

// --- The drawings ------------------------------------------------------------
// One 112 by 64 box each. Cards are white on slate lines (slate on slate in dark); the brand blue carries the idea.

const CARD = 'fill-white stroke-slate-200 dark:fill-slate-700 dark:stroke-slate-600';
const LINE = 'fill-slate-200 dark:fill-slate-600';
const SOFT = 'fill-brand-100 dark:fill-brand-400/25';
const BRAND = 'fill-brand-500 dark:fill-brand-400';
const GLOW = 'fill-brand-50 dark:fill-brand-400/10';

/** A panel's empty picture alone (Add Widget's cards wear their widget's). */
export function DashArt({
  kind,
  className = 'block h-[72px] w-32',
}: {
  kind: DashEmptyKind;
  className?: string;
}) {
  return (
    <span aria-hidden className={`shrink-0 ${className}`}>
      {ART[kind]}
    </span>
  );
}

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 112 64" width="112" height="64" fill="none" className="h-full w-full">
      <ellipse cx="56" cy="34" rx="50" ry="28" className={GLOW} />
      {children}
    </svg>
  );
}

const ART: Record<DashEmptyKind, ReactNode> = {
  // Pinned: three cards fanned out, a pin pressed into the front one.
  pinned: (
    <Svg>
      <rect
        x="24"
        y="18"
        width="30"
        height="34"
        rx="5"
        transform="rotate(-10 39 35)"
        className={CARD}
        strokeWidth="1.2"
      />
      <rect
        x="58"
        y="18"
        width="30"
        height="34"
        rx="5"
        transform="rotate(10 73 35)"
        className={CARD}
        strokeWidth="1.2"
      />
      <rect x="40" y="14" width="32" height="38" rx="5" className={CARD} strokeWidth="1.2" />
      <rect x="45" y="22" width="22" height="13" rx="3" className={SOFT} />
      <rect x="45" y="39" width="16" height="3" rx="1.5" className={LINE} />
      <rect x="45" y="45" width="11" height="3" rx="1.5" className={LINE} />
      <path
        d="M56 13 L56 4"
        className="stroke-brand-600 dark:stroke-brand-300"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="56" cy="5" r="4.5" className={BRAND} />
      <circle cx="54.6" cy="3.8" r="1.3" className="fill-white/70" />
    </Svg>
  ),
  // Inbox: an open tray, a tick floating over it.
  inbox: (
    <Svg>
      <path
        d="M26 34 L34 20 H78 L86 34 V50 A4 4 0 0 1 82 54 H30 A4 4 0 0 1 26 50 Z"
        className={CARD}
        strokeWidth="1.2"
      />
      <path
        d="M26 34 H44 L48 40 H64 L68 34 H86"
        className="stroke-slate-200 dark:stroke-slate-600"
        strokeWidth="1.2"
      />
      <circle cx="56" cy="20" r="11" className={BRAND} />
      <path
        d="M51 20 L54.5 23.5 L61 16.5"
        className="stroke-white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="84" cy="14" r="2" className={SOFT} />
      <circle cx="28" cy="16" r="1.6" className={SOFT} />
    </Svg>
  ),
  // Live Now: a quiet screen, a calm pulse line across it and a small clock.
  live: (
    <Svg>
      <rect x="22" y="12" width="60" height="40" rx="6" className={CARD} strokeWidth="1.2" />
      <path
        d="M28 34 H42 L46 28 L50 40 L54 32 H76"
        className="stroke-brand-300 dark:stroke-brand-400"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="30" cy="19" r="2.2" className="fill-slate-300 dark:fill-slate-500" />
      <rect x="35" y="17.5" width="16" height="3" rx="1.5" className={LINE} />
      <circle
        cx="84"
        cy="44"
        r="12"
        className="fill-white stroke-brand-500 dark:fill-slate-800 dark:stroke-brand-400"
        strokeWidth="1.6"
      />
      <path
        d="M84 37 V44 L89 47"
        className="stroke-brand-600 dark:stroke-brand-300"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </Svg>
  ),
  // Most Used: a row of day squares growing taller, a star at the top of the tallest.
  used: (
    <Svg>
      {[8, 14, 11, 20, 17, 28, 34].map((h, i) => (
        <rect
          key={i}
          x={24 + i * 9.5}
          y={52 - h}
          width="7"
          height={h}
          rx="2"
          className={i === 6 ? BRAND : i >= 4 ? 'fill-brand-300 dark:fill-brand-400/60' : SOFT}
        />
      ))}
      <path
        d="M20 53 H92"
        className="stroke-slate-200 dark:stroke-slate-600"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M84.5 6 L86.3 9.7 L90.4 10.3 L87.4 13.1 L88.1 17.2 L84.5 15.3 L80.9 17.2 L81.6 13.1 L78.6 10.3 L82.7 9.7 Z"
        className="fill-amber-400 dark:fill-amber-300"
      />
    </Svg>
  ),
  // Recent: a stack of cards and a clock hand sweeping back.
  recent: (
    <Svg>
      <rect x="30" y="22" width="44" height="30" rx="5" className={CARD} strokeWidth="1.2" />
      <rect x="36" y="16" width="44" height="30" rx="5" className={CARD} strokeWidth="1.2" />
      <rect x="42" y="10" width="44" height="30" rx="5" className={CARD} strokeWidth="1.2" />
      <rect x="47" y="15" width="18" height="10" rx="2.5" className={SOFT} />
      <rect x="47" y="29" width="28" height="3" rx="1.5" className={LINE} />
      <circle
        cx="32"
        cy="44"
        r="11"
        className="fill-white stroke-brand-500 dark:fill-slate-800 dark:stroke-brand-400"
        strokeWidth="1.6"
      />
      <path
        d="M32 38 V44 L27.5 46.5"
        className="stroke-brand-600 dark:stroke-brand-300"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </Svg>
  ),
  // My Cards: a small board, its front card ticked.
  cards: (
    <Svg>
      <rect x="22" y="14" width="22" height="38" rx="4" className={CARD} strokeWidth="1.2" />
      <rect x="47" y="14" width="22" height="38" rx="4" className={CARD} strokeWidth="1.2" />
      <rect x="72" y="14" width="22" height="38" rx="4" className={CARD} strokeWidth="1.2" />
      <rect x="25.5" y="19" width="15" height="7" rx="2" className={LINE} />
      <rect x="25.5" y="29" width="15" height="7" rx="2" className={LINE} />
      <rect x="75.5" y="19" width="15" height="7" rx="2" className={LINE} />
      <rect
        x="44"
        y="22"
        width="28"
        height="16"
        rx="3.5"
        className="fill-white stroke-brand-500 dark:fill-slate-800 dark:stroke-brand-400"
        strokeWidth="1.6"
      />
      <rect x="48" y="27" width="12" height="2.6" rx="1.3" className={SOFT} />
      <rect x="48" y="32" width="8" height="2.6" rx="1.3" className={LINE} />
      <circle cx="70" cy="22" r="7" className={BRAND} />
      <path
        d="M67 22 L69.2 24.2 L73.2 19.8"
        className="stroke-white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  ),
  // Folder: an open folder, a sheet rising out of it.
  folder: (
    <Svg>
      <rect
        x="44"
        y="10"
        width="26"
        height="30"
        rx="3.5"
        transform="rotate(8 57 25)"
        className={CARD}
        strokeWidth="1.2"
      />
      <rect
        x="48"
        y="16"
        width="14"
        height="7"
        rx="2"
        transform="rotate(8 55 19.5)"
        className={SOFT}
      />
      <path
        d="M26 22 A4 4 0 0 1 30 18 H44 L49 23 H82 A4 4 0 0 1 86 27 V50 A4 4 0 0 1 82 54 H30 A4 4 0 0 1 26 50 Z"
        className="fill-brand-100 stroke-brand-300 dark:fill-brand-400/20 dark:stroke-brand-400/50"
        strokeWidth="1.2"
      />
      <path
        d="M24 32 A4 4 0 0 1 28 28 H84 A4 4 0 0 1 88 32 L85 50 A4 4 0 0 1 81 54 H31 A4 4 0 0 1 27 50 Z"
        className={BRAND}
      />
      <rect x="49" y="38" width="14" height="3" rx="1.5" className="fill-white/70" />
    </Svg>
  ),
  // Ask Knowledge: an open book, a spark of an answer over it.
  knowledge: (
    <Svg>
      <path
        d="M56 22 C48 17 36 17 26 20 V52 C36 49 48 49 56 54 Z"
        className={CARD}
        strokeWidth="1.2"
      />
      <path
        d="M56 22 C64 17 76 17 86 20 V52 C76 49 64 49 56 54 Z"
        className={CARD}
        strokeWidth="1.2"
      />
      <rect x="32" y="28" width="17" height="2.6" rx="1.3" className={LINE} />
      <rect x="32" y="34" width="13" height="2.6" rx="1.3" className={LINE} />
      <rect x="63" y="28" width="17" height="2.6" rx="1.3" className={SOFT} />
      <rect x="63" y="34" width="12" height="2.6" rx="1.3" className={LINE} />
      <path d="M78 4 L80 10 L86 12 L80 14 L78 20 L76 14 L70 12 L76 10 Z" className={BRAND} />
      <circle cx="88" cy="22" r="1.8" className={SOFT} />
    </Svg>
  ),
  // Gone: a dashed outline where a card was, a soft question over it.
  gone: (
    <Svg>
      <rect
        x="34"
        y="14"
        width="44"
        height="38"
        rx="6"
        className="fill-none stroke-slate-300 dark:stroke-slate-600"
        strokeWidth="1.4"
        strokeDasharray="4 3"
      />
      <circle cx="56" cy="33" r="9" className={SOFT} />
      <path
        d="M53.2 30.6 A2.9 2.9 0 1 1 57.4 33.2 C56.5 33.7 56 34.3 56 35.2"
        className="stroke-brand-600 dark:stroke-brand-300"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="56" cy="38.2" r="1" className="fill-brand-600 dark:fill-brand-300" />
    </Svg>
  ),
};
