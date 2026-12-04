// Where the Quick Style sidebar sits on a desktop (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): its
// width and how far in from the canvas's left, docked as Contents docks.
import { QUICK_ROW_TARGETS, QUICK_TARGET_PX } from './quick-style-metrics';

// Inside padding a side: a row's targets sit 12 px in, as they did in the popovers.
export const QUICK_STYLE_SIDEBAR_PADDING = 12;
// Its width at the panels' UI scale: a colour row's targets, the padding and the 1 px border a side, so a swatch row
// never wraps and every row lines up under the widest.
export const QUICK_STYLE_SIDEBAR_WIDTH =
  QUICK_ROW_TARGETS * QUICK_TARGET_PX + 2 * QUICK_STYLE_SIDEBAR_PADDING + 2;
// On a model page in focus, where the Part panel is the sidebar: room for its colour picker (276 px) inside its padding.
export const MODEL_PART_SIDEBAR_WIDTH = 328;

/** The sidebar's design width: the Part panel's on a model page in focus, else a colour row's. */
export function quickStyleSidebarWidth(modelFocused: boolean): number {
  return modelFocused ? MODEL_PART_SIDEBAR_WIDTH : QUICK_STYLE_SIDEBAR_WIDTH;
}
/** Screen px from the canvas's left: flush against a docked Contents (its width live), else against the edge. */
export function quickStyleSidebarLeft(
  contentsDocked: boolean,
  panelScale: number,
  contentsWidth: number,
): number {
  return contentsDocked ? contentsWidth * panelScale : 0;
}

/** The bottom-left corner stack's left while the sidebar's lane is kept: beside the sidebar, never under it. */
export function quickStyleLaneLeft(
  sidebarLeft: number,
  panelScale: number,
  width: number = QUICK_STYLE_SIDEBAR_WIDTH,
): number {
  return sidebarLeft + width * panelScale + QUICK_STYLE_CORNER_GAP;
}

// The corner panels' resting inset, kept past the sidebar.
const QUICK_STYLE_CORNER_GAP = 12;

/** What a sidebar drawn at the panels' scale (`zoom`) spreads on to fill its place: its design width, and the place's
 *  height undone by the zoom (zooms multiply). The Quick Style rows and a model page's Part panel both wear it. */
export function quickStyleSidebarFill(
  panelScale: number,
  width: number = QUICK_STYLE_SIDEBAR_WIDTH,
): { width: number; height: string } {
  return { width, height: `${100 / panelScale}%` };
}
