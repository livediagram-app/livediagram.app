'use client';

// The View popover's choices (docs/specs/032-model/model-pages.md "The viewport"): Home, Top, Front and Right as tiles,
// each a cube drawn from above at an angle with the side that view faces lit in the brand colour and an arrow showing
// where the camera looks from, so the choice is seen, not read. Under them, Frame Selection (the camera's Fit) as a wide row with its key.
import { FitViewIcon } from '@liveworkspace/ui';
import { modelUi, type CameraView } from '@/lib/model-editor/model-ui';

type Face = 'top' | 'front' | 'right';

const TILES: { id: CameraView; name: string; line: string; lit: Face[] }[] = [
  { id: 'home', name: 'Home', line: 'The whole plate', lit: ['top', 'front', 'right'] },
  { id: 'top', name: 'Top', line: 'From above', lit: ['top'] },
  { id: 'front', name: 'Front', line: 'Face on', lit: ['front'] },
  { id: 'right', name: 'Right', line: 'From the side', lit: ['right'] },
];

// The cube's three seen faces, on a 64 x 52 drawing.
const FACES: Record<Face, string> = {
  top: 'M32 8 50 17 32 26 14 17Z',
  front: 'M14 17 32 26v20L14 37Z',
  right: 'M32 26 50 17v20L32 46Z',
};
// Where the camera looks from: an arrow at the face it faces (none for Home, which sees all three).
const ARROWS: Partial<Record<CameraView, string>> = {
  top: 'M32 1v4.5m-2.5-2.5L32 5.5 34.5 3',
  front: 'M4 33l5 2.5m-3.2.4L9 35.5l-.7-3.1',
  right: 'M60 33l-5 2.5m3.2.4L55 35.5l.7-3.1',
};

function ViewCube({ id, lit }: { id: CameraView; lit: Face[] }) {
  const all = lit.length === 3;
  return (
    <svg aria-hidden viewBox="0 0 64 52" className="h-12 w-16">
      {/* Its shadow on the plate. */}
      <ellipse
        cx="32"
        cy="47"
        rx="19"
        ry="3.5"
        className="fill-slate-900/[0.06] dark:fill-black/30"
      />
      {(Object.keys(FACES) as Face[]).map((f) => (
        <path
          key={f}
          d={FACES[f]}
          strokeLinejoin="round"
          strokeWidth="1.25"
          className={`transition-colors duration-150 ${
            lit.includes(f)
              ? all
                ? f === 'top'
                  ? 'fill-brand-200 stroke-brand-600 group-hover:fill-brand-300 dark:fill-brand-400/40 dark:stroke-brand-300'
                  : f === 'front'
                    ? 'fill-brand-100 stroke-brand-600 group-hover:fill-brand-200 dark:fill-brand-400/25 dark:stroke-brand-300'
                    : 'fill-brand-50 stroke-brand-600 group-hover:fill-brand-100 dark:fill-brand-400/15 dark:stroke-brand-300'
                : 'fill-brand-500 stroke-brand-700 group-hover:fill-brand-600 dark:fill-brand-400 dark:stroke-brand-200'
              : 'fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600'
          }`}
        />
      ))}
      {ARROWS[id] ? (
        <path
          d={ARROWS[id]}
          fill="none"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-slate-500 transition-colors group-hover:stroke-brand-600 dark:stroke-slate-400 dark:group-hover:stroke-brand-300"
        />
      ) : null}
    </svg>
  );
}

export function ModelViewPicker({ onDone }: { onDone: () => void }) {
  const pick = (id: CameraView) => {
    modelUi.view(id);
    onDone();
  };
  return (
    <div role="menu" aria-label="Camera" className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        {TILES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="menuitem"
            aria-label={t.name}
            onClick={() => pick(t.id)}
            className="group flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/60 px-2 pb-2.5 pt-2 outline-none transition-[border-color,background-color,box-shadow,translate] duration-150 hover:-translate-y-px hover:border-brand-300 hover:bg-white hover:shadow-md hover:shadow-brand-900/5 focus-visible:ring-2 focus-visible:ring-brand-500 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-brand-400/60 dark:hover:bg-slate-800"
          >
            <ViewCube id={t.id} lit={t.lit} />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {t.name}
            </span>
            <span className="-mt-1 text-[11px] text-slate-500 dark:text-slate-400">{t.line}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        role="menuitem"
        aria-label="Review"
        onClick={() => pick('review')}
        className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left outline-none transition-colors hover:border-brand-300 hover:bg-brand-50/60 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/10"
      >
        <span className="shrink-0 text-slate-500 transition-colors group-hover:text-brand-700 dark:text-slate-400 dark:group-hover:text-brand-300">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 8.5 17 11v5l-5 2.5L7 16v-5z" />
            <path d="M12 13.5V18.5M12 13.5 17 11M12 13.5 7 11" />
            <path d="M20.5 9.5A9 4 0 0 0 3.5 9.5" />
            <path d="m18.6 7.2 1.9 2.3 1.6-2.5" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-5 text-slate-800 dark:text-slate-100">
            Review
          </span>
          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
            Fly round it, then back
          </span>
        </span>
      </button>
      <button
        type="button"
        role="menuitem"
        aria-label="Frame Selection"
        aria-keyshortcuts="F"
        onClick={() => pick('fit')}
        className="group flex h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 text-left outline-none transition-colors hover:border-brand-300 hover:bg-brand-50/60 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/10"
      >
        <span className="shrink-0 text-slate-500 transition-colors group-hover:text-brand-700 dark:text-slate-400 dark:group-hover:text-brand-300 [&_svg]:size-5">
          <FitViewIcon />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold leading-5 text-slate-800 dark:text-slate-100">
          Frame Selection
        </span>
        <kbd className="shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[11px] font-semibold text-slate-500 shadow-[0_1px_0_rgb(0_0_0/0.04)] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
          F
        </kbd>
      </button>
    </div>
  );
}
