'use client';

// Review's pill (docs/specs/032-model/model-pages.md "The viewport"): while the flyover runs, a pill at the top of the
// viewport says so, with Stop (or Esc), which swings the camera back to where it was.
import { useEffect } from 'react';
import { Tooltip } from '@livedesign/ui';

export function ModelReviewPill({ onStop }: { onStop: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Esc stops the flyover alone: the selection stays.
      e.preventDefault();
      e.stopPropagation();
      onStop();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onStop]);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center">
      <div
        role="status"
        className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-slate-200 bg-white/95 py-1 pl-3 pr-1 text-sm shadow-lg shadow-slate-900/10 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
      >
        <span aria-hidden className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
        </span>
        <span className="font-medium text-slate-800 dark:text-slate-100">Reviewing</span>
        <Tooltip label="Stop and go back to your view (Esc)">
          <button
            type="button"
            onClick={onStop}
            aria-keyshortcuts="Escape"
            className="cursor-pointer rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span className="text-optical-line">Stop</span>
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
