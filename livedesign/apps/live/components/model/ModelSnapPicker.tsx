'use client';

// The Snap popover's choices (docs/specs/032-model/model-pages.md "The viewport"): each step a tile with a ruler whose
// ticks stand as far apart as the step is coarse, so fine and coarse are seen at a glance; Off a part gliding free.
// The step in use is filled in the brand colour with a tick. The ruler on top, the step and its word under it.
import { CheckIcon } from '@liveworkspace/ui';
import { modelUi, SNAP_STEPS } from '@/lib/model-editor/model-ui';

export const stepName = (s: number) => (s ? `${s} mm` : 'Off');

// Ticks across the ruler: a fine step many, a coarse one few.
const TICKS: Record<number, number> = { 0.1: 13, 0.5: 10, 1: 8, 2: 6, 5: 4, 10: 3 };
const WORDS: Record<number, string> = {
  0: 'Move freely',
  0.1: 'Finest',
  0.5: 'Fine',
  1: 'Standard',
  2: 'Coarse',
  5: 'Coarser',
  10: 'Coarsest',
};

function Ruler({ step }: { step: number }) {
  if (!step)
    return (
      <svg aria-hidden viewBox="0 0 56 18" className="h-[18px] w-14">
        <path
          d="M4 13c8-9 16 4 24-2s14-8 20-4"
          fill="none"
          strokeWidth="1.5"
          strokeDasharray="2 2.5"
          strokeLinecap="round"
          className="stroke-current opacity-50"
        />
        <circle cx="48" cy="7" r="3" className="fill-current" />
      </svg>
    );
  const n = TICKS[step] ?? 6;
  const gap = 48 / (n - 1);
  return (
    <svg aria-hidden viewBox="0 0 56 18" className="h-[18px] w-14">
      <path d="M4 15h48" strokeWidth="1.25" strokeLinecap="round" className="stroke-current" />
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i}
          d={`M${4 + i * gap} 15V${i === 0 || i === n - 1 ? 5 : 9}`}
          strokeWidth="1.25"
          strokeLinecap="round"
          className="stroke-current"
        />
      ))}
    </svg>
  );
}

export function ModelSnapPicker({ value, onDone }: { value: number; onDone: () => void }) {
  return (
    <div role="menu" aria-label="Snap" className="grid grid-cols-2 gap-2">
      {SNAP_STEPS.map((s) => {
        const on = value === s;
        return (
          <button
            key={s}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            aria-label={stepName(s)}
            onClick={() => {
              modelUi.setSnap(s);
              onDone();
            }}
            className={`group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 pb-2 pt-3 text-center outline-none transition-[border-color,background-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-brand-500 ${
              s === 0 ? 'col-span-2' : ''
            } ${
              on
                ? 'border-brand-500 bg-brand-50 text-brand-700 shadow-sm shadow-brand-900/5 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-200'
                : 'border-slate-200 bg-slate-50/60 text-slate-400 hover:border-brand-300 hover:bg-white hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-500 dark:hover:border-brand-400/60 dark:hover:bg-slate-800 dark:hover:text-brand-300'
            }`}
          >
            <Ruler step={s} />
            <span className="w-full min-w-0">
              <span
                className={`block text-sm font-semibold tabular-nums ${on ? '' : 'text-slate-800 dark:text-slate-100'}`}
              >
                {stepName(s)}
              </span>
              <span
                className={`block truncate text-[11px] ${on ? 'text-brand-700/80 dark:text-brand-200/80' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {WORDS[s]}
              </span>
            </span>
            {on ? (
              <span className="absolute right-2 top-2 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-900 [&_svg]:size-2.5">
                <CheckIcon />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
