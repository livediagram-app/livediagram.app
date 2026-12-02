// How far the panels docked down the canvas's sides reach in over it (docs/specs/007-editor/pages-mode.md "Contents"):
// Pages mode's Contents, wherever it is docked or dragged, and the Quick Style sidebar while it shows
// (docs/specs/008-canvas/quick-style-panel.md "It never moves the canvas"). A page framed on screen, and Zoom to Fit,
// centre in what shows beside them rather than under them.
import {
  CONTENTS_SIDEBAR_SELECTOR,
  NO_SIDE_INSETS,
  restingRect,
  sideInsetsOf,
  type SideInsets,
} from '@liveworkspace/workbench/lib/contents-sidebar';

// The Quick Style sidebar (QuickStyleSidebar).
export const QUICK_STYLE_SIDEBAR_SELECTOR = '[data-quick-style-sidebar]';

/** The screen px the side panels cover at the canvas's left or right; none when absent, outside the canvas, or too
 *  short to be in the way (a fifth of the canvas's height). The Quick Style sidebar counts down the canvas's whole
 *  height, however few its rows, but only for a frame someone asks for (`quickStyle`): the view's rest snap leaves it
 *  out, or the press that selects a shape would glide the page out from under the pointer as the sidebar appears. */
export function sideChromeInsets(canvas: HTMLElement, quickStyle = true): SideInsets {
  const c = canvas.getBoundingClientRect();
  const boxes = [];
  const contents = document.querySelector<HTMLElement>(CONTENTS_SIDEBAR_SELECTOR);
  if (contents) boxes.push(restingRect(contents));
  const sidebar = quickStyle
    ? document.querySelector<HTMLElement>(QUICK_STYLE_SIDEBAR_SELECTOR)
    : null;
  if (sidebar) boxes.push({ ...restingRect(sidebar), top: c.top, bottom: c.bottom });
  return boxes.reduce<SideInsets>((acc, box) => {
    const next = sideInsetsOf(c, box);
    return { left: Math.max(acc.left, next.left), right: Math.max(acc.right, next.right) };
  }, NO_SIDE_INSETS);
}
