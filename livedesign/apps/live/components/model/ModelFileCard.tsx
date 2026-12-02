'use client';

// Import and Export on a model tab (docs/specs/032-model/model-pages.md "The 3D tools"): a card of their own in the top
// right corner's row, left of Share and the account (EditorCornerActions' `data-corner-beside`), drawn there by portal
// while the 3D tools are in the palette strip. Nothing when the corner has no row (a phone, where they sit in the
// tools row instead).
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function ModelFileCard({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    let held: HTMLElement | null = null;
    let queued = 0;
    const find = () => {
      queued = 0;
      // Looked for only while there is none, or the one held has gone: the observer is otherwise a cheap no-op.
      if (held?.isConnected) return;
      held = document.querySelector<HTMLElement>('[data-corner-beside]');
      setSlot(held);
    };
    find();
    // The corner card mounts after hydration and goes on a phone: watch for it, once a frame at most.
    const watch = new MutationObserver(() => {
      if (!queued && !held?.isConnected) queued = requestAnimationFrame(find);
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      cancelAnimationFrame(queued);
    };
  }, []);
  if (!slot) return null;
  return createPortal(
    <div
      role="toolbar"
      aria-label="Model Files"
      data-model-file-card=""
      data-floating-panel=""
      data-panel-translucent=""
      onPointerDown={(e) => e.stopPropagation()}
      className="flex h-[46px] items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-md shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-slate-950/40"
    >
      {children}
    </div>,
    slot,
  );
}
