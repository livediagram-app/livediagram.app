'use client';

// A piece's facing as a dial (docs/specs/009-elements/furniture-facing.md "Turning a placed piece"): the piece seen from
// above in the middle, its front marked and pointing the way it faces on the screen, a button for each way round it.
// The owner, 2026-11-30, of the row of four arrow tiles it replaces: "I hate the way we show the rotation". One
// control for the settings dialog (FacingPanel, with Turn Left and Turn Right beside it) and the selection toolbar's
// Facing popover, so the two read the same.
import type { ChairFacing } from '@livehuddle/document';
import { lucideRotateCcw, lucideRotateCw } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { screenFacings, type ScreenWay } from '@/lib/screen-facings';

const TurnLeftIcon = lucideGlyph(lucideRotateCcw, 14);
const TurnRightIcon = lucideGlyph(lucideRotateCw, 14);

// Where each way's button sits in the 3x3 grid, and how far the piece's front turns to point that way (its drawing
// faces Down unturned).
const PLACE: Record<ScreenWay, { area: string; angle: number }> = {
  Up: { area: '1 / 2', angle: 180 },
  Left: { area: '2 / 1', angle: 90 },
  Right: { area: '2 / 3', angle: 270 },
  Down: { area: '3 / 2', angle: 0 },
};

/** The way a facing points on the screen under the camera's turn `quarter`. */
export function facingWay(facing: ChairFacing, quarter: number): ScreenWay {
  return screenFacings(quarter).find((t) => t.facing === facing)?.way ?? 'Down';
}

/** The clockwise quarter turns (-1, 0, 1 or 2) from one facing to another: the screen's ways are clockwise in order. */
export function quartersBetween(from: ChairFacing, to: ChairFacing, quarter: number): number {
  const order = screenFacings(quarter).map((t) => t.facing);
  const diff = (order.indexOf(to) - order.indexOf(from) + 4) % 4;
  return diff === 3 ? -1 : diff;
}

function Chevron({ way }: { way: ScreenWay }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="h-4 w-4"
      style={{ transform: `rotate(${PLACE[way].angle}deg)` }}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 6.5 8 10.5 12 6.5" />
    </svg>
  );
}

export function FacingDial({
  facing,
  quarter,
  onSetFacing,
  size = 'md',
}: {
  facing: ChairFacing;
  quarter: number;
  onSetFacing: (facing: ChairFacing) => void;
  size?: 'sm' | 'md';
}) {
  const way = facingWay(facing, quarter);
  const cell =
    size === 'md'
      ? 'grid-cols-[2.25rem_2.25rem_2.25rem] grid-rows-[2.25rem_2.25rem_2.25rem]'
      : 'grid-cols-[2rem_2rem_2rem] grid-rows-[2rem_2rem_2rem]';
  return (
    <div
      role="radiogroup"
      aria-label="Facing"
      data-facing-dial={way}
      className={`grid shrink-0 ${cell}`}
    >
      {screenFacings(quarter).map((t) => {
        const on = t.facing === facing;
        return (
          <button
            key={t.way}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`Face ${t.way}`}
            data-facing-way={t.way}
            onClick={() => onSetFacing(t.facing)}
            style={{ gridArea: PLACE[t.way].area }}
            className={`m-0.5 flex cursor-pointer items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              on
                ? 'bg-brand-600 text-white shadow-sm dark:bg-brand-500'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Chevron way={t.way} />
          </button>
        );
      })}
      {/* The piece from above: its body, and its front a bold bar with a notch, turned to the way it faces. */}
      <span
        aria-hidden
        style={{ gridArea: '2 / 2' }}
        className="flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6 transition-transform duration-short ease-out motion-reduce:transition-none"
          style={{ transform: `rotate(${PLACE[way].angle}deg)` }}
        >
          <rect
            x="5"
            y="4"
            width="14"
            height="13"
            rx="3"
            className="fill-slate-300 dark:fill-slate-600"
          />
          <rect
            x="4"
            y="16"
            width="16"
            height="3.5"
            rx="1.75"
            className="fill-brand-600 dark:fill-brand-400"
          />
          <path d="M10 21 12 23.5 14 21Z" className="fill-brand-600 dark:fill-brand-400" />
        </svg>
      </span>
    </div>
  );
}

/** The dial with the way it faces named beside it, a line, and Turn Left and Turn Right: the settings dialog's. */
export function FacingPanel({
  facing,
  quarter,
  onSetFacing,
  hint,
}: {
  facing: ChairFacing;
  quarter: number;
  onSetFacing: (facing: ChairFacing) => void;
  hint: string;
}) {
  const order = screenFacings(quarter).map((t) => t.facing);
  const turn = (by: 1 | -1) => onSetFacing(order[(order.indexOf(facing) + by + 4) % 4]!);
  const turnButton =
    'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
  return (
    <div className="flex items-center gap-4 px-3 py-2">
      <FacingDial facing={facing} quarter={quarter} onSetFacing={onSetFacing} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Faces {facingWay(facing, quarter)}
        </p>
        <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">{hint}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" className={turnButton} onClick={() => turn(-1)}>
            <TurnLeftIcon />
            Turn Left
          </button>
          <button type="button" className={turnButton} onClick={() => turn(1)}>
            <TurnRightIcon />
            Turn Right
          </button>
        </div>
      </div>
    </div>
  );
}
