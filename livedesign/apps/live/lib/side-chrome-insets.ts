// How far the panels docked down the canvas's sides reach in over it (docs/specs/007-editor/pages-mode.md "Contents"):
// Pages mode's Contents, wherever it is docked or dragged; a page framed on screen, and Zoom to Fit, centre in what
// shows beside it rather than under it. And the Quick Style sidebar's lane while this person's Quick Style can show,
// whether or not it shows now (docs/specs/008-canvas/quick-style-panel.md "It never moves the canvas"), which a frame
// clears by the least it must rather than centring beside it.
import {
  CONTENTS_SIDEBAR_SELECTOR,
  NO_SIDE_INSETS,
  restingRect,
  sideInsetsOf,
  type SideInsets,
} from '@liveworkspace/workbench/lib/contents-sidebar';

// The Quick Style sidebar's lane (QuickStyleSidebarSlot).
export const QUICK_STYLE_LANE_SELECTOR = '[data-quick-style-lane]';
// The room kept between the lane's edge and what a frame moves clear of it, px.
export const QUICK_STYLE_LANE_GAP = 12;

/** The screen px the side panels cover at the canvas's left or right; none when absent, outside the canvas, or too
 *  short to be in the way (a fifth of the canvas's height). */
export function sideChromeInsets(canvas: HTMLElement): SideInsets {
  const c = canvas.getBoundingClientRect();
  const boxes = [];
  const contents = document.querySelector<HTMLElement>(CONTENTS_SIDEBAR_SELECTOR);
  if (contents) boxes.push(restingRect(contents));
  return boxes.reduce<SideInsets>((acc, box) => {
    const next = sideInsetsOf(c, box);
    return { left: Math.max(acc.left, next.left), right: Math.max(acc.right, next.right) };
  }, NO_SIDE_INSETS);
}

/** How far in from the canvas's left the Quick Style lane reaches, in screen px; 0 with no lane. */
export function quickStyleLaneEdge(canvas: HTMLElement): number {
  const lane = document.querySelector<HTMLElement>(QUICK_STYLE_LANE_SELECTOR);
  if (!lane) return 0;
  return Math.max(0, lane.getBoundingClientRect().right - canvas.getBoundingClientRect().left);
}

/** A frame (the centred `scale(z) translate(offset)` transform over a canvas `width` px wide) moved right just far
 *  enough that the box it frames starts `QUICK_STYLE_LANE_GAP` px clear of the lane's edge; unchanged when it already
 *  does. The same lane for every frame, whether or not the sidebar shows, so a selection coming or going never
 *  changes where the view rests. */
export function clearOfQuickStyleLane<F extends { zoom: number; offset: { x: number; y: number } }>(
  frame: F,
  boxLeft: number,
  width: number,
  laneEdge: number,
): F {
  if (laneEdge <= 0) return frame;
  const left = width / 2 + frame.zoom * (boxLeft + frame.offset.x - width / 2);
  const shift = laneEdge + QUICK_STYLE_LANE_GAP - left;
  if (shift <= 0) return frame;
  return { ...frame, offset: { ...frame.offset, x: frame.offset.x + shift / frame.zoom } };
}
