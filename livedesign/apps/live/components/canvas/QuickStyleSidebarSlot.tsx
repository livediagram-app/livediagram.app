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

export function QuickStyleSidebarSlot({
  left,
  top,
  width,
}: {
  // Screen px from the canvas's left and top.
  left: number;
  top: number;
  // The sidebar's screen width.
  width: number;
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const lane = useQuickStyleLane();
  useLayoutEffect(() => {
    if (!el) return;
    setQuickStyleSidebarSlot(el);
    return () => clearQuickStyleSidebarSlot(el);
  }, [el]);
  return (
    <div
      ref={setEl}
      data-quick-style-sidebar-slot=""
      data-quick-style-lane={lane ? '' : undefined}
      style={{ left, top, width }}
      // No presses of its own: the sidebar inside takes them (`pointer-events-auto`).
      className="pointer-events-none absolute bottom-0 z-[var(--z-panel)] flex flex-col"
    />
  );
}
