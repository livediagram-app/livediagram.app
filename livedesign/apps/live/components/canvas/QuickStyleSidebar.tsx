'use client';

// The Quick Style sidebar (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): on a desktop, every row that
// applies, inline, down a panel card docked on the canvas's left. Its place (QuickStyleSidebarSlot) is in the canvas
// chrome; it lies over the canvas and never moves it. Rows are the ones the phone's sheets hold (QuickSectionRow).
import { useRef, type ReactNode, type SyntheticEvent } from 'react';
import { useToolbarObstacle } from '@liveworkspace/workbench/hooks/canvas/toolbar-obstacle';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import type { QuickBarSectionId } from './quick-style-sections';
import {
  QUICK_STYLE_SIDEBAR_PADDING,
  QUICK_STYLE_SIDEBAR_WIDTH,
} from './quick-style-sidebar-place';

// Pressing in the sidebar must never reach the canvas: no marquee, no pan, no deselect, no tab menu.
const stop = (e: SyntheticEvent) => e.stopPropagation();

export const QUICK_STYLE_SIDEBAR_CLASS =
  'pointer-events-auto flex max-h-full min-h-0 cursor-default flex-col overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-900 shadow-lg shadow-slate-900/5 motion-safe:transition-[opacity,translate] motion-safe:duration-micro motion-safe:ease-out motion-safe:starting:-translate-x-2 motion-safe:starting:opacity-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:shadow-slate-950/40';

export function QuickStyleSidebar({
  sections,
  row,
}: {
  // The sections that apply, in order.
  sections: readonly { id: QuickBarSectionId }[];
  // One section's row, titled.
  row: (id: QuickBarSectionId) => ReactNode;
}) {
  const scale = useUiScale('panels');
  // The selection's toolbar keeps off it (useEdgeAwarePlacement), placing again as it comes, resizes or goes.
  const ref = useRef<HTMLElement>(null);
  useToolbarObstacle(ref, true);
  return (
    <aside
      ref={ref}
      aria-label="Quick Style"
      // The selection's toolbar keeps off it and right of its column (useEdgeAwarePlacement).
      data-toolbar-obstacle=""
      data-toolbar-left-bound=""
      data-quick-style-bar=""
      data-quick-style-sidebar=""
      // The custom colour editor sits beside it (SwatchOverridePopover).
      data-swatch-host=""
      // A panel, so the panel-opacity preference (docs/specs/007-editor/user-preferences.md) applies to it.
      data-panel-translucent=""
      data-testid="quick-style-bar"
      // A guided tour's anchor.
      data-tour-id="quick-style"
      onPointerDown={stop}
      onDoubleClick={stop}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      style={{ ...uiScaleStyle(scale), width: QUICK_STYLE_SIDEBAR_WIDTH }}
      className={QUICK_STYLE_SIDEBAR_CLASS}
    >
      <h2
        className="shrink-0 select-none border-b border-slate-200 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
        style={{ padding: `8px ${QUICK_STYLE_SIDEBAR_PADDING}px` }}
      >
        Quick Style
      </h2>
      <div
        className="flex min-h-0 flex-col divide-y divide-slate-100 overflow-y-auto overscroll-contain dark:divide-slate-700/70"
        style={{ paddingInline: QUICK_STYLE_SIDEBAR_PADDING - 1 }}
      >
        {sections.map((s) => (
          <div key={s.id} data-quick-style-section={s.id} className="py-2.5">
            {row(s.id)}
          </div>
        ))}
      </div>
    </aside>
  );
}
