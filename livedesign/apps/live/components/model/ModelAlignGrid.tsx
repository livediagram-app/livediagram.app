'use client';

// Align as a grid (docs/specs/032-model/model-pages.md "The selection bar"), as text alignment's 3x3 grid reads: the
// plate seen from above, back at the top and front at the foot, so a cell lines the selection up on X and Y at once
// (Back Left, Centre, Front Right...). Under it, for two or more, Bottom, Middle and Top line them up on Z. One part or
// group alone lines up with the plate, and has no Z row (its Bottom would be Drop).
import { HoverCard } from '@livedesign/ui';
import type { AlignAt } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import * as act from '@/lib/model-editor/model-actions';

const COLUMNS: readonly [AlignAt, string][] = [
  ['min', 'Left'],
  ['mid', 'Centre'],
  ['max', 'Right'],
];
// Top to bottom as seen from above: the back of the plate first.
const ROWS: readonly [AlignAt, string][] = [
  ['max', 'Back'],
  ['mid', 'Centre'],
  ['min', 'Front'],
];
const HEIGHTS: readonly [AlignAt, string][] = [
  ['min', 'Bottom'],
  ['mid', 'Middle'],
  ['max', 'Top'],
];

/** A cell's name: "Back Left", "Centre", "Front Centre". */
export function cellName(row: string, column: string): string {
  if (row === 'Centre' && column === 'Centre') return 'Centre';
  return `${row} ${column}`;
}

const CELL =
  'group flex h-10 cursor-pointer items-center justify-center rounded-lg outline-none transition-colors hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-500/15';

export function ModelAlignGrid({
  model: view,
  alone,
  onDone,
}: {
  model: ModelEditorView;
  // One part or group selected: it lines up with the plate.
  alone: boolean;
  onDone: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 p-1">
      <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
        {alone ? 'Lines it up with the plate.' : 'Lines them up with each other.'}
      </p>
      {/* The plate from above: each cell a spot on it, its dot where the selection goes. */}
      <div
        role="group"
        aria-label="Align on the plate"
        className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/60"
      >
        {ROWS.map(([y, row], r) =>
          COLUMNS.map(([x, column], c) => {
            const name = cellName(row, column);
            return (
              <HoverCard key={`${y}-${x}`} title={name}>
                <button
                  type="button"
                  role="menuitem"
                  aria-label={`Align ${name}`}
                  onClick={() => {
                    act.alignPlan(view, x, y);
                    onDone();
                  }}
                  className={CELL}
                >
                  <span
                    aria-hidden
                    className="relative h-6 w-6 rounded-md border border-dashed border-slate-300 dark:border-slate-600"
                  >
                    <span
                      className="absolute h-2.5 w-2.5 rounded-[3px] bg-slate-400 transition-colors group-hover:bg-brand-600 group-focus-visible:bg-brand-600 dark:bg-slate-500 dark:group-hover:bg-brand-400"
                      style={{
                        left: `calc(${c * 50}% - ${c * 5}px)`,
                        top: `calc(${r * 50}% - ${r * 5}px)`,
                      }}
                    />
                  </span>
                </button>
              </HoverCard>
            );
          }),
        )}
      </div>
      {/* Alone, Bottom is Drop and the others have nothing to meet: Z is for two or more. */}
      {alone ? null : (
        <div role="group" aria-label="Align on Z" className="grid grid-cols-3 gap-1">
          {HEIGHTS.map(([z, name]) => (
            <button
              key={z}
              type="button"
              role="menuitem"
              aria-label={`Align ${name}`}
              onClick={() => {
                act.align(view, 2, z);
                onDone();
              }}
              className="h-8 cursor-pointer rounded-lg text-sm text-slate-700 outline-none hover:bg-slate-50 focus-visible:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
