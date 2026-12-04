// The view Fit to Screen lands on (docs/specs/008-canvas/canvas-and-palette.md "Zoom & pan"): every boxed element on
// the tab in view, clear of the Palette strip over the canvas's top, beside Pages mode's Contents panel and clear of
// the Map (docs/specs/008-canvas/minimap.md "Fit leaves the Map clear"). Shared by
// the Fit button (hooks/canvas/useEditorViewport) and a double-tap's fit back out to the whole tab
// (hooks/canvas/useDoubleTapZoom), so both land on the same view.

import { isBoxed, unionBoxedBounds, type Element } from '@livedesign/design';
import {
  fitClearOfPanel,
  MAP_PANEL_SELECTOR,
  type FitInsets,
} from '@liveworkspace/workbench/lib/fit-clear-of-panel';
import { clearOfQuickStyleLane, quickStyleLaneEdge, sideChromeInsets } from './side-chrome-insets';
import { topStripInset } from './top-strip-inset';
import {
  besideSideInsets,
  computeFitToScreen,
  FIT_TO_SCREEN_PADDING,
  topChromeInset,
} from '@liveworkspace/workbench/lib/viewport';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';

// A tab with nothing on it: back to the origin at 100%.
const EMPTY_TAB_VIEW: ViewPose = { zoom: 1, offset: { x: 0, y: 0 } };

/** Null when the canvas cannot be measured or the boxed elements have no bounds. */
export function tabFitView(canvas: HTMLElement | null, elements: Element[]): ViewPose | null {
  const box = canvas?.getBoundingClientRect();
  if (!canvas || !box) return null;
  // Plain numbers: a DOMRect's fields are prototype getters, so spreading one (computeFitBelow does) loses them
  // and the zoom comes out NaN.
  const rect = { width: box.width, height: box.height, top: box.top, bottom: box.bottom };
  const boxedIds = new Set(elements.filter(isBoxed).map((el) => el.id));
  if (boxedIds.size === 0) return EMPTY_TAB_VIEW;
  const bbox = unionBoxedBounds(elements, boxedIds);
  if (!bbox) return null;
  // Fit clear of the Palette strip laid over the canvas's top, and a standing palette tray under it (the same reach
  // a framed page keeps clear of, lib/top-strip-inset), so nothing lands under either.
  const reach = topStripInset(canvas);
  const inset = topChromeInset(
    rect,
    reach > 0 ? { top: rect.top, bottom: rect.top + reach } : null,
  );
  // Padded by the strip's depth on every side, not centred below it: the content stays centred (as before the
  // strip was considered) and clears both the strip and the bottom chrome of the same depth.
  // Beside Pages mode's Contents sidebar, never under it (docs/specs/007-editor/pages-mode.md
  // "Contents"): the fit fills what shows beside it.
  const sides = sideChromeInsets(canvas);
  const padding = Math.max(FIT_TO_SCREEN_PADDING, inset);
  const fitIn = (ins: FitInsets) =>
    besideSideInsets(
      computeFitToScreen(
        {
          width: rect.width - ins.left - ins.right,
          height: rect.height - ins.top - ins.bottom,
        },
        bbox,
        undefined,
        padding,
      ),
      ins,
    );
  // Then clear of the Quick Style lane by the least it takes, as a framed page is (quick-style-panel.md).
  return clearOfQuickStyleLane(
    fitClearOfPanel(
      { width: rect.width, height: rect.height },
      bbox,
      mapPanelBox(box),
      { ...sides, top: 0, bottom: 0 },
      padding,
      fitIn,
    ),
    bbox.x,
    rect.width,
    quickStyleLaneEdge(canvas),
  );
}

// The Map panel's box relative to the canvas, or null while it is not showing.
function mapPanelBox(canvas: { left: number; top: number }) {
  const panel = document.querySelector<HTMLElement>(MAP_PANEL_SELECTOR)?.getBoundingClientRect();
  if (!panel || panel.width === 0) return null;
  return {
    left: panel.left - canvas.left,
    right: panel.right - canvas.left,
    top: panel.top - canvas.top,
    bottom: panel.bottom - canvas.top,
  };
}
