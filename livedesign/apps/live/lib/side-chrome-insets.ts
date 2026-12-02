// How far the panels docked down the canvas's sides reach in over it (docs/specs/007-editor/pages-mode.md "Contents"):
// Pages mode's Contents, wherever it is docked or dragged, and the Quick Style sidebar's lane while this person's Quick
// Style can show, whether or not it shows now (docs/specs/008-canvas/quick-style-panel.md "It never moves the
// canvas"). A page framed on screen, and Zoom to Fit,
// centre in what shows beside them rather than under them.
import {
  CONTENTS_SIDEBAR_SELECTOR,
  NO_SIDE_INSETS,
  restingRect,
  sideInsetsOf,
  type SideInsets,
} from '@liveworkspace/workbench/lib/contents-sidebar';

// The Quick Style sidebar's lane (QuickStyleSidebarSlot).
export const QUICK_STYLE_LANE_SELECTOR = '[data-quick-style-lane]';

/** The screen px the side panels cover at the canvas's left or right; none when absent, outside the canvas, or too
 *  short to be in the way (a fifth of the canvas's height). The Quick Style lane counts down the canvas's whole height,
 *  and the same for every frame (Zoom to Fit, a page framed, the rest snap), so a selection coming or going never
 *  changes where the view rests. */
export function sideChromeInsets(canvas: HTMLElement): SideInsets {
  const c = canvas.getBoundingClientRect();
  const boxes = [];
  const contents = document.querySelector<HTMLElement>(CONTENTS_SIDEBAR_SELECTOR);
  if (contents) boxes.push(restingRect(contents));
  const lane = document
    .querySelector<HTMLElement>(QUICK_STYLE_LANE_SELECTOR)
    ?.getBoundingClientRect();
  // Fields read one by one: a DOMRect's are prototype getters a spread drops.
  if (lane) boxes.push({ left: lane.left, right: lane.right, top: c.top, bottom: c.bottom });
  return boxes.reduce<SideInsets>((acc, box) => {
    const next = sideInsetsOf(c, box);
    return { left: Math.max(acc.left, next.left), right: Math.max(acc.right, next.right) };
  }, NO_SIDE_INSETS);
}
