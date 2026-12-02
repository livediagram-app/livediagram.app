'use client';

// The Quick Style sidebar's place on a desktop (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): a band down
// the canvas's left, below the Toolbar strip, beside a docked Contents (or 12 px in from the edge), and clear of the
// bottom controls and a bottom-left panel. It holds nothing and takes no presses until the sidebar portals in, so it
// costs nothing while nothing is styled. While the person's Quick Style can show (useQuickStyleLane) it is the lane
// every frame of the view leaves clear (lib/side-chrome-insets.ts), sidebar or not, so the sidebar never covers the
// page at rest and never moves it.
import { useLayoutEffect, useState } from 'react';
import {
  clearQuickStyleSidebarSlot,
  setQuickStyleSidebarSlot,
  useQuickStyleLane,
} from '@/lib/quick-style-bar-slots';
import {
  QUICK_STYLE_SIDEBAR_EDGE,
  QUICK_STYLE_SIDEBAR_FEET,
  quickStyleSidebarBottom,
} from './quick-style-sidebar-place';

export function QuickStyleSidebarSlot({
  left,
  top,
  width,
  bottomLeftKey,
}: {
  // Screen px from the canvas's left and top.
  left: number;
  top: number;
  // The sidebar's screen width, for what stands under its column.
  width: number;
  // Which panels the bottom-left corner holds, so the foot is measured again as they come and go.
  bottomLeftKey: string;
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [bottom, setBottom] = useState(QUICK_STYLE_SIDEBAR_EDGE);
  const lane = useQuickStyleLane();
  useLayoutEffect(() => {
    if (!el) return;
    setQuickStyleSidebarSlot(el);
    return () => clearQuickStyleSidebarSlot(el);
  }, [el]);
  // What stands at the canvas's foot under the sidebar's column (the bottom-left corner stack, the bottom controls when
  // a narrow window brings them that far left), measured again as they resize, the window resizes or the corner changes.
  useLayoutEffect(() => {
    if (!el) return;
    const measure = () => setBottom(quickStyleSidebarBottom(el, width));
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    for (const foot of el.parentElement?.querySelectorAll<HTMLElement>(QUICK_STYLE_SIDEBAR_FEET) ??
      [])
      observer?.observe(foot);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [el, bottomLeftKey, left, width]);
  return (
    <div
      ref={setEl}
      data-quick-style-sidebar-slot=""
      data-quick-style-lane={lane ? '' : undefined}
      style={{ left, top, bottom, width }}
      // No presses of its own: the sidebar inside takes them (`pointer-events-auto`).
      className="pointer-events-none absolute z-[var(--z-panel)] flex flex-col items-start"
    />
  );
}
