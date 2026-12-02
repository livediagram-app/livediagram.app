'use client';

// The Part panel's Finish (docs/specs/032-model/model-pages.md "The Part panel"): a tile for each texture the selected
// parts can take, each drawing its texture on a little upright wall, the one they share pressed. A pick sets it on
// every selected part that takes it.
import { Tooltip } from '@livedesign/ui';
import { FINISHES, takesFinish, type FinishId, type Part } from '@livedesign/model-engine';

const IDS = Object.keys(FINISHES) as FinishId[];

/** The finishes any of `parts` can take, in order; none when no part takes more than Smooth. */
export function finishesFor(parts: readonly Pick<Part, 'shape'>[]): FinishId[] {
  const ids = IDS.filter((f) => parts.some((p) => takesFinish(p, f)));
  return ids.length > 1 ? ids : [];
}

// Each texture drawn on a 40 x 28 wall: lines or a path in the tile's ink.
function Swatch({ finish }: { finish: FinishId }) {
  const lines: string[] = [];
  if (finish === 'ribbed') for (let x = 7; x < 40; x += 6) lines.push(`M${x} 4V24`);
  if (finish === 'ridged') for (let y = 7; y < 26; y += 4) lines.push(`M4 ${y}H36`);
  if (finish === 'twisted') for (let x = -10; x < 40; x += 6) lines.push(`M${x} 24L${x + 14} 4`);
  if (finish === 'knurled')
    for (let x = -12; x < 44; x += 7) lines.push(`M${x} 24L${x + 14} 4`, `M${x} 4L${x + 14} 24`);
  if (finish === 'fluted')
    lines.push(
      Array.from({ length: 6 }, (_, i) => `M${4 + i * 5.33} 4V24`).join('') +
        Array.from({ length: 6 }, (_, i) => `M${4 + i * 5.33} 14a2.67 6 0 0 0 5.33 0`).join(''),
    );
  if (finish === 'waffle')
    for (let x = 4; x < 36; x += 6)
      for (let y = 4; y < 24; y += 6) lines.push(`M${x + 1.5} ${y + 1.5}h3v3h-3z`);
  if (finish === 'stepped') for (let y = 6; y < 26; y += 5) lines.push(`M4 ${y}H36M4 ${y}l4 4`);
  if (finish === 'dimpled')
    for (let y = 7, r = 0; y < 26; y += 5, r++)
      for (let x = r % 2 ? 9 : 6; x < 38; x += 6)
        lines.push(`M${x - 1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0`);
  if (finish === 'wavy') for (let y = 8; y < 24; y += 6) lines.push(`M4 ${y}q4-4 8 0t8 0t8 0t8 0`);
  return (
    <svg aria-hidden viewBox="0 0 40 28" className="h-7 w-10">
      <defs>
        <clipPath id={`finish-${finish}`}>
          <rect x="4" y="4" width="32" height="20" rx="3" />
        </clipPath>
      </defs>
      <rect
        x="4"
        y="4"
        width="32"
        height="20"
        rx="3"
        className="fill-slate-100 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
      />
      <g
        clipPath={`url(#finish-${finish})`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
        opacity={0.75}
      >
        {lines.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

export function ModelFinishPicker({
  parts,
  disabled,
  onPick,
}: {
  parts: readonly Part[];
  disabled: boolean;
  onPick: (finish: FinishId) => void;
}) {
  const ids = finishesFor(parts);
  const finishes = new Set(
    parts.filter((p) => takesFinish(p, 'ribbed')).map((p) => p.finish ?? 'smooth'),
  );
  const current = finishes.size === 1 ? [...finishes][0]! : null;
  return (
    <div role="radiogroup" aria-label="Finish" className="grid grid-cols-4 gap-1.5">
      {ids.map((id) => {
        const on = current === id;
        return (
          <Tooltip key={id} label={FINISHES[id].line}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={FINISHES[id].label}
              disabled={disabled}
              onClick={() => onPick(id)}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-1 pb-1.5 pt-1 text-[11px] font-medium transition disabled:cursor-default disabled:opacity-50 ${
                on
                  ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-100'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Swatch finish={id} />
              {FINISHES[id].label}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
