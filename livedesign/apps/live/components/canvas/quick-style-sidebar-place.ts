// Where the Quick Style sidebar sits on a desktop (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): its
// width, how far in from the canvas's left, and how far up from its foot, clear of what stands there.
import { contentsSidebarClearancePx } from '@liveworkspace/workbench/lib/contents-sidebar';
import { QUICK_ROW_TARGETS, QUICK_TARGET_PX } from './quick-style-metrics';

// Inside padding a side: a row's targets sit 12 px in, as they did in the popovers.
export const QUICK_STYLE_SIDEBAR_PADDING = 12;
// Its width at the panels' UI scale: a colour row's targets, the padding and the 1 px border a side, so a swatch row
// never wraps and every row lines up under the widest.
export const QUICK_STYLE_SIDEBAR_WIDTH =
  QUICK_ROW_TARGETS * QUICK_TARGET_PX + 2 * QUICK_STYLE_SIDEBAR_PADDING + 2;
// Its inset from the canvas's left with no Contents docked, and from the canvas's foot with nothing there: the corner
// panels' own resting inset.
export const QUICK_STYLE_SIDEBAR_EDGE = 12;

/** How far below the Toolbar strip's clearance the sidebar's top sits: level with the title bar of a page framed
 *  below the strip (20 px under the strip, the clearance being 10). */
export const QUICK_STYLE_SIDEBAR_TOP_DROP = 10;
// The room kept above what stands at the canvas's foot.
const FOOT_GAP = 12;

/** Screen px from the canvas's left: beside a docked Contents (its width live), else the edge inset. */
export function quickStyleSidebarLeft(
  contentsDocked: boolean,
  panelScale: number,
  contentsWidth: number,
): number {
  return contentsDocked
    ? contentsSidebarClearancePx(panelScale, contentsWidth)
    : QUICK_STYLE_SIDEBAR_EDGE;
}

type Span = { left: number; right: number; top: number; bottom: number };

/** Screen px from the canvas's foot to keep clear: above each of `feet` that stands under the sidebar's column (from
 *  `left` across `width`), with a gap; the edge inset when none does. */
export function quickStyleSidebarFoot(
  canvas: Span,
  column: { left: number; width: number },
  feet: readonly Span[],
): number {
  let bottom = QUICK_STYLE_SIDEBAR_EDGE;
  const right = column.left + column.width;
  for (const foot of feet) {
    if (foot.bottom <= foot.top || foot.right <= column.left || foot.left >= right) continue;
    if (foot.top >= canvas.bottom || foot.bottom <= canvas.top) continue;
    bottom = Math.max(bottom, Math.ceil(canvas.bottom - foot.top + FOOT_GAP));
  }
  return bottom;
}

// What can stand at the canvas's foot under the sidebar: the bottom-left corner stack and the bottom controls.
export const QUICK_STYLE_SIDEBAR_FEET = '[data-dock-corner="bottom-left"], [data-zoom-cluster]';

/** The foot to keep clear for the slot `el` (QuickStyleSidebarSlot), read from the chrome around it. */
export function quickStyleSidebarBottom(el: HTMLElement, width: number): number {
  const host = el.parentElement;
  const canvas = (el.offsetParent ?? host)?.getBoundingClientRect();
  if (!host || !canvas) return QUICK_STYLE_SIDEBAR_EDGE;
  const slot = el.getBoundingClientRect();
  const feet = Array.from(host.querySelectorAll<HTMLElement>(QUICK_STYLE_SIDEBAR_FEET), (f) =>
    f.getBoundingClientRect(),
  );
  return quickStyleSidebarFoot(canvas, { left: slot.left, width }, feet);
}
