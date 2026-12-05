// Pages mode's pages (docs/specs/007-editor/pages-mode.md): the shared hook
// (@liveworkspace/workbench/hooks/editor/usePagesMode: the row, framing a page, the rest snap, the page you were last
// on, a page just added coming into view) bound to this editor's pages through its kit, with what is its own added to
// the view: the theme's backgrounds and accent, and the edits to the pages (page-edits).
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import type { PhotoEditorView } from '@/hooks/editor/usePhotoEditor';
import type { LogoToolsView } from './useLogoTools';
import { useState, type RefObject } from 'react';
import { createStateStore, type StateStore } from '@liveworkspace/workbench/lib/state-store';
import {
  pageFitBox,
  pagesOf,
  layOutPages,
  pageKindOf,
  withContentOnAPage,
  tabWireframeFrameTheme,
  type WireframeFrameTheme,
  type LaidOutPage,
  type Page,
  type Tab,
} from '@livedesign/design';
import { besideSideInsets, computeFitBelow } from '@liveworkspace/workbench/lib/viewport';
import {
  clearOfQuickStyleLane,
  quickStyleLaneEdge,
  sideChromeInsets,
} from '@/lib/side-chrome-insets';
import { bottomClusterInset, topStripInset } from '@/lib/top-strip-inset';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { track } from '@/lib/telemetry';
import { getTheme } from '@/lib/themes';
import { themeAccent, themeBackgroundPresets, type ThemeBackgroundPreset } from '@/lib/page-paint';
import { pageEdits, type PageEdits } from './page-edits';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import {
  usePagesMode as useSharedPagesMode,
  type PagesModeKit,
} from '@liveworkspace/workbench/hooks/editor/usePagesMode';
import { lastPageKey } from '@/lib/last-page';
import { currentPageIdNow, setCurrentPageKind } from '@/lib/current-page-kind';
import { useLastPage } from './useLastPage';
import { textHasCaretIn, usePageSnap } from './usePageSnap';

// How long a landing frame follows the chrome loading in around it, and how often it looks, ms.
export {
  LANDING_CHECK_MS,
  LANDING_SETTLE_MS,
} from '@liveworkspace/workbench/hooks/editor/usePagesMode';

// The most a wireframe page's fit zooms in (a watch's face fills the screen at about this).
const WIREFRAME_FIT_MAX_ZOOM = 2.5;

// What shows of the canvas: below the Toolbar strip, beside the Contents panel wherever it sits
// (docs/specs/007-editor/pages-mode.md "Contents"), above the bottom cluster, and the Quick Style lane's edge.
// `settling`: the snap's measure as the view rests, which keeps the tray's room a page was framed with (the tray
// going never moves the page); an explicit frame measures afresh.
function measure(canvas: HTMLElement, settling: boolean) {
  return {
    width: canvas.offsetWidth,
    height: canvas.offsetHeight,
    inset: topStripInset(canvas, settling),
    sides: { ...sideChromeInsets(canvas), bottom: bottomClusterInset(canvas) },
    lane: quickStyleLaneEdge(canvas),
  };
}

// What this editor hands the shared pages (@liveworkspace/workbench/hooks/editor/usePagesMode): its page model, how it
// measures the canvas and frames a page (a wireframe at its device's size, clear of the Quick Style lane), its snap and
// last-page hooks, and a landing that follows the chrome as it loads in.
const KIT: PagesModeKit<Tab, Page, LaidOutPage, ReturnType<typeof measure>> = {
  pagesOf,
  layOutPages,
  setCurrentPage: (page) => setCurrentPageKind(pageKindOf(page), page.id),
  measure,
  // A page (the first by default) below a top strip, seen whole, whatever its kind: the page itself, so turning or
  // resizing one frames it again (page-edits).
  frameFor: (m, page) => {
    const { inset, sides } = m;
    const size = { width: m.width - sides.left - sides.right, height: m.height - sides.bottom };
    const box = pageFitBox(page);
    // Centred as ever, then moved right only as far as the Quick Style lane needs (quick-style-panel.md "It never
    // moves the canvas").
    return clearOfQuickStyleLane(
      besideSideInsets(
        computeFitBelow(
          size,
          box,
          inset,
          // A wireframe page is a device at its real size (a watch is 198 px wide): its fit may
          // zoom in past 100% to fill the screen; paper stays at most at its own size.
          page?.kind === 'wireframe' ? WIREFRAME_FIT_MAX_ZOOM : undefined,
        ),
        sides,
      ),
      box.x,
      m.width,
      m.lane,
    );
  },
  sideInsets: sideChromeInsets,
  // The chrome a frame keeps clear (the Toolbar strip, Contents, the Quick Style lane) loads after the landing frame.
  landingKey: (m) =>
    [m.width, m.height, m.inset, m.sides.left, m.sides.right, m.sides.bottom, m.lane].join(' '),
  // The caret is in text on the canvas: a label, cell or line being written on, which a phone's keyboard pans into
  // sight (useKeyboardAvoidance).
  writing: (canvas) => textHasCaretIn(canvas, document.activeElement),
  usePageSnap,
  useLastPage,
  lastPageKey,
  withContentOnAPage,
  putOnAPageSaid: (tab) =>
    `Put ${toastName(tab.name) ?? 'the tab'} onto a page that fits it. Undo takes the page away.`,
  trackPutOnAPage: () => track('Tab', 'Changed', 'PageFitToContent'),
};

export type { PageEdits };

export type PagesModeView = {
  pages: LaidOutPage[];
  // Frames one page in the view (its label's press).
  focusPage: (pageId: string) => void;
  // Fit (the zoom cluster's, Shift+1) in Pages: frames the page nearest the middle of what shows
  // beside the Contents sidebar, not the whole tab (docs/specs/007-editor/pages-mode.md
  // "Contents" "Framing beside it").
  fitPageInView: () => void;
  // Backgrounds drawn from the tab's theme, offered first in the page panel.
  themeBackgrounds: ThemeBackgroundPreset[];
  // The tab theme's accent: a design's accent unless it picked one of its own.
  themeAccent: string;
  // The tab theme's colours a wireframe page's frame is drawn in (docs/specs/007-editor/
  // wireframe-pages.md "Choosing the device").
  frameTheme: WireframeFrameTheme;
  // A logo page's own tools, each person's (docs/specs/007-editor/logo-pages.md): composed in by
  // the editor.
  logo?: LogoToolsView;
  // A photo page's editing (docs/specs/031-photo/photo-pages.md): the page in focus, its session and
  // its tools, composed in by the editor.
  photo?: PhotoEditorView;
  // A model page's viewport and 3D tools (docs/specs/032-model/model-pages.md): the page in focus and its model,
  // composed in by the editor.
  model?: ModelEditorView;
  // Absent where the viewer may not change the pages (a view role, a locked tab).
  edit?: PageEdits;
  // The page last gone to (a Contents row, the page keys, a page just added) or pressed: a photo or model page in
  // focus is this one while it is in view (docs/specs/031-photo/photo-pages.md "Working on a photo page"), so going
  // to a page wins over an earlier press. Kept outside React: a go-to re-renders only what reads the focus.
  chosenPage?: StateStore<string | null>;
};

export function usePagesMode(deps: {
  activeTab: Tab;
  canEdit: boolean;
  tabLoaded: boolean;
  commitTabs: (map: (ts: Tab[]) => Tab[]) => void;
  canvasMainRef: RefObject<HTMLElement | null>;
  setViewportZoom: (zoom: number) => void;
  setViewportOffset: (offset: { x: number; y: number }) => void;
  // The view now, for a page framed with a glide from wherever the view is.
  getViewport: () => ViewPose;
  clearSelection: () => void;
  toastInfo: (message: string) => void;
  // Given the landing framing, so the fit on landing
  // on a tab (useTabEntryEffects) frames the page you were last on (else the first), not the
  // whole row of pages.
  frameFirstPageRef?: RefObject<(() => void) | null>;
  // The design's id and the view's store, so the page you were last on is remembered per tab
  // in this browser (useLastPage); without either, landing frames the first page.
  designId?: string;
  viewport?: { get: () => View; subscribe: (listener: () => void) => () => void };
  // The view is not this person's to snap onto a page: following someone.
  snapSuspended?: () => boolean;
}): PagesModeView {
  const { activeTab, canEdit, commitTabs } = deps;
  const tabId = activeTab.id;
  const core = useSharedPagesMode(KIT, { ...deps, itemId: deps.designId });
  const [chosenPage] = useState(() => createStateStore<string | null>(null));
  const theme = getTheme(activeTab.theme);
  const shared = {
    pages: core.pages,
    focusPage: (pageId: string) => {
      chosenPage.set(pageId);
      core.focusPage(pageId);
    },
    chosenPage,
    fitPageInView: core.fitPageInView,
    themeBackgrounds: themeBackgroundPresets(theme),
    themeAccent: themeAccent(theme),
    frameTheme: tabWireframeFrameTheme(activeTab),
  };
  if (!canEdit || activeTab.locked === true) return shared;
  return {
    ...shared,
    edit: pageEdits({
      tabId,
      tab: activeTab,
      current: core.current,
      elements: activeTab.elements,
      layers: activeTab.layers,
      commitTabs,
      onGoTo: (pageId: string) => {
        chosenPage.set(pageId);
        core.goToPage(pageId);
      },
      onLayoutPlaced: deps.clearSelection,
      mayEdit: core.mayEdit,
      toastInfo: deps.toastInfo,
      // A new page goes right after the page someone is on (pages-mode.md "Adding a page").
      currentPage: currentPageIdNow,
    }),
  };
}
