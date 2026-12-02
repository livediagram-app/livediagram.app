'use client';

// The Part panel's sections (docs/specs/032-model/model-pages.md "The Part panel"): a heading over its fields, and for
// one that folds, the heading a button with a chevron and, folded, a summary of what it holds. What is folded is kept
// in this browser, the same for every part.
import { useState, useSyncExternalStore, type ReactNode } from 'react';

const KEY = 'livedesign:model-part-folds';
// Folded until opened: the sections a person reaches for less.
const FOLDED_FIRST = new Set(['shape']);

let folds: Record<string, boolean> | null = null;
const listeners = new Set<() => void>();
function read(): Record<string, boolean> {
  if (folds) return folds;
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    folds = v && typeof v === 'object' ? (v as Record<string, boolean>) : {};
  } catch {
    folds = {};
  }
  return folds;
}
const isFolded = (id: string) => read()[id] ?? FOLDED_FIRST.has(id);
function toggle(id: string): void {
  folds = { ...read(), [id]: !isFolded(id) };
  try {
    localStorage.setItem(KEY, JSON.stringify(folds));
  } catch {
    // Kept for the visit alone.
  }
  for (const fn of listeners) fn();
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** For tests. */
export function resetFolds(): void {
  folds = null;
}

export function Section({
  title,
  fold,
  summary,
  aside,
  fresh,
  children,
}: {
  // Absent: fields with no heading (the Solid or Hole switch).
  title?: string;
  // Its id, when it folds.
  fold?: string;
  // Shown beside a folded heading.
  summary?: ReactNode;
  aside?: ReactNode;
  // Starts folded every time it shows, not kept (Finish): give it a key that changes with the selection.
  fresh?: boolean;
  children: ReactNode;
}) {
  const [freshFolded, setFreshFolded] = useState(true);
  const kept = useSyncExternalStore(
    subscribe,
    () => (fold ? isFolded(fold) : false),
    () => (fold ? FOLDED_FIRST.has(fold) : false),
  );
  const folded = fresh ? freshFolded : kept;
  const flip = (id: string) => (fresh ? setFreshFolded((f) => !f) : toggle(id));
  const heading = title ? (
    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {title}
    </h3>
  ) : null;
  return (
    <section
      className={`flex flex-col border-t ${fold && folded ? 'gap-0' : 'gap-2'} border-slate-100 px-4 py-2.5 first:border-t-0 dark:border-slate-800`}
    >
      {heading ? (
        <div className="flex min-h-7 items-center justify-between gap-2">
          {fold ? (
            <button
              type="button"
              aria-expanded={!folded}
              onClick={() => flip(fold)}
              className="-mx-1 flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-1 py-0.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className={`h-3.5 w-3.5 shrink-0 text-slate-400 motion-safe:transition-transform ${folded ? '-rotate-90' : ''}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
              {heading}
              {folded && summary ? (
                <span className="ml-auto min-w-0 truncate text-xs text-slate-500 dark:text-slate-400">
                  {summary}
                </span>
              ) : null}
            </button>
          ) : (
            heading
          )}
          {folded ? null : aside}
        </div>
      ) : null}
      {fold ? (
        // Folding slides: the body's row eases between none of its height and all of it.
        <div
          inert={folded}
          className={`grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200 motion-safe:ease-out ${
            folded ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
          }`}
        >
          <div className="-m-1 flex min-h-0 flex-col gap-2 overflow-hidden p-1">{children}</div>
        </div>
      ) : (
        children
      )}
    </section>
  );
}

/** A small label over a row of fields inside a section. */
export const SubLabel = ({ children }: { children: ReactNode }) => (
  <span className="-mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
    {children}
  </span>
);
