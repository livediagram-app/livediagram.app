// Pages mode's pages (docs/specs/007-editor/pages-mode.md): the active tab's pages
// laid out in their row, the edits to them (page-edits) and framing one in the view. It
// also centres the view on the page you were last on (the first, the first time) whenever the
// tab changes.
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import type { PhotoEditorView } from '@/hooks/editor/usePhotoEditor';
import type { LogoToolsView } from './useLogoTools';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  pageFitBox,
  pagesOf,
  layOutPages,
  pageKindOf,
  withContentOnAPage,
  tabWireframeFrameTheme,
  type WireframeFrameTheme,
  type LaidOutPage,
  type Tab,
} from '@livedesign/design';
import { besideSideInsets, computeFitBelow } from '@liveworkspace/workbench/lib/viewport';

// The most a wireframe page's fit zooms in (a watch's face fills the screen at about this).
const WIREFRAME_FIT_MAX_ZOOM = 2.5;
import {
  clearOfQuickStyleLane,
  quickStyleLaneEdge,
  sideChromeInsets,
} from '@/lib/side-chrome-insets';
import { pageInView } from '@/lib/page-contents';
import { bottomClusterInset, topStripInset } from '@/lib/top-strip-inset';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { track } from '@/lib/telemetry';
import { getTheme } from '@/lib/themes';
import { themeAccent, themeBackgroundPresets, type ThemeBackgroundPreset } from '@/lib/page-paint';
import { pageEdits, type PageEdits } from './page-edits';
import { glideViewport, type ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import { lastPageKey } from '@/lib/last-page';
import { currentPageIdNow, setCurrentPageKind } from '@/lib/current-page-kind';
import { useLastPage } from './useLastPage';
import { textHasCaretIn, usePageSnap } from './usePageSnap';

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
};

// How long a landing frame follows the chrome loading in around it, and how often it looks, ms.
export const LANDING_SETTLE_MS = 5000;
export const LANDING_CHECK_MS = 100;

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
  const { activeTab, canEdit, tabLoaded, commitTabs } = deps;
  const tabId = activeTab.id;

  // Frames a page (the first by default) below a top strip, seen whole, whatever its kind: the page
  // itself, so turning or resizing one frames it again (page-edits).
  // A page framed on request (its navigator, its label, a page just added) glides there; the frame on entering the mode lands at once. A glide under
  // way gives way to the next, or to a finger's pan.
  const glide = useRef<(() => void) | null>(null);
  useEffect(() => () => glide.current?.(), []);
  // What shows of the canvas: below the Toolbar strip, beside the Contents panel wherever it sits
  // (docs/specs/007-editor/pages-mode.md "Contents"), so a page centres in what shows beside it.
  // `settling`: the snap's measure as the view rests, which keeps the tray's room a page was framed with (the tray
  // going never moves the page); an explicit frame measures afresh.
  const measure = (settling = false) => {
    const canvas = deps.canvasMainRef.current;
    if (!canvas) return null;
    const inset = topStripInset(canvas, settling);
    const sides = { ...sideChromeInsets(canvas), bottom: bottomClusterInset(canvas) };
    return {
      width: canvas.offsetWidth,
      height: canvas.offsetHeight,
      inset,
      sides,
      lane: quickStyleLaneEdge(canvas),
    };
  };
  const frameFor = (m: NonNullable<ReturnType<typeof measure>>, page?: LaidOutPage) => {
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
  };
  // A glide under way, until it lands or gives way: a rest snap timed from before it began gives way to it.
  const gliding = useRef(false);
  const glideTo = (to: ViewPose) => {
    glide.current?.();
    gliding.current = true;
    glide.current = glideViewport(deps.getViewport(), to, {
      zoom: deps.setViewportZoom,
      offset: deps.setViewportOffset,
      landed: () => {
        gliding.current = false;
      },
    });
  };
  // A landing still following the chrome as it loads (settleLanding). A press, wheel or key ends it (every frame a person
  // asks for starts with one); a frame made without one meanwhile (Contents docking frames the page in view) carries
  // it on, onto that page, so the strip and the lane loading after it still move the page clear.
  const landing = useRef<{
    stop: () => void;
    follow: (page: LaidOutPage | undefined) => void;
  } | null>(null);
  useEffect(() => () => landing.current?.stop(), []);
  const frame = (page?: LaidOutPage, glides = false) => {
    landing.current?.follow(page);
    const m = measure();
    if (!m) return;
    const { zoom, offset } = frameFor(m, page);
    glide.current?.();
    glide.current = null;
    gliding.current = false;
    if (glides) {
      glideTo({ zoom, offset });
    } else {
      deps.setViewportZoom(zoom);
      deps.setViewportOffset(offset);
    }
    debugLog('[page] framed', {
      tabId,
      page: page?.id ?? 'first',
      inset: m.inset,
      sides: m.sides,
      zoom,
      glides,
    });
  };
  // The pages laid out once per change to the stored pages, so everything drawn from them (the
  // Map's picture, the export preview) keeps its memo while the view pans and zooms.
  const storedPages = activeTab.pages;
  const legacyOrientation = activeTab.pageOrientation;
  const current = useMemo(
    () => pagesOf({ pages: storedPages, pageOrientation: legacyOrientation }),
    [storedPages, legacyOrientation],
  );
  const pages = useMemo(() => layOutPages(current), [current]);
  // The view rests on a page once a pan or a zoom lets go (docs/specs/007-editor/pages-mode.md
  // "Getting around the pages").
  usePageSnap({
    on: true,
    pages,
    viewport: deps.viewport,
    measure: () => {
      const m = measure(true);
      if (!m) return null;
      return {
        screen: { width: m.width, height: m.height },
        band: {
          left: m.sides.left,
          right: m.width - m.sides.right,
          top: m.inset,
          bottom: m.height,
        },
      };
    },
    fitOf: (page) => {
      const m = measure(true);
      return m ? frameFor(m, page) : deps.getViewport();
    },
    // A frame's glide under way (a page asked for, Contents framing the page beside it as it docks) is already
    // heading to a page: the rest snap gives way, or it would stop that glide short and leave the page under the
    // sidebar (pages-mode.md "Getting around the pages"). It runs again once the glide lands and the view rests.
    glideTo: (to) => {
      if (!gliding.current) glideTo(to);
    },
    cancelGlide: () => {
      glide.current?.();
      glide.current = null;
      gliding.current = false;
    },
    suspended: deps.snapSuspended ?? (() => false),
    // The caret is in text on the canvas: a label, cell or line being written on, which a phone's keyboard pans into
    // sight (useKeyboardAvoidance).
    writing: () => textHasCaretIn(deps.canvasMainRef.current, document.activeElement),
  });
  // The page you were last on, remembered as the view rests (docs/specs/007-editor/
  // pages-mode.md "Back to the page you were on").
  const last = useLastPage({
    on: true,
    storeKey: deps.designId ? lastPageKey(deps.designId, tabId) : undefined,
    pages,
    canvasMainRef: deps.canvasMainRef,
    viewport: deps.viewport,
  });
  // The landing frame: the page you were last on, else the first.
  const frameLanding = () => {
    const row = layOutPages(pagesOf(activeTab));
    const page = last.remembered(row) ?? row[0];
    frame(page);
    last.arm();
    // The chrome a frame keeps clear (the Toolbar strip, Contents, the Quick Style lane) loads after the landing frame,
    // so the page is framed again as each arrives, until a hand or key moves the view or the chrome has had its time.
    landing.current?.stop();
    landing.current = settleLanding(page);
  };
  // Watches what the frame measures for LANDING_SETTLE_MS, every LANDING_CHECK_MS, framing the page again when it
  // changes; stops at the first press, wheel or key (the view is the person's now) and gives way to a frame's glide.
  const settleLanding = (landed: LaidOutPage | undefined) => {
    let page = landed;
    const keyOf = (m: ReturnType<typeof measure>) =>
      m
        ? [m.width, m.height, m.inset, m.sides.left, m.sides.right, m.sides.bottom, m.lane].join(
            ' ',
          )
        : '';
    let seen = keyOf(measure());
    const started = performance.now();
    const check = () => {
      if (performance.now() - started > LANDING_SETTLE_MS) return stop();
      if (gliding.current) return;
      const m = measure();
      const key = keyOf(m);
      if (!m || key === seen) return;
      seen = key;
      const { zoom, offset } = frameFor(m, page);
      deps.setViewportZoom(zoom);
      deps.setViewportOffset(offset);
      debugLog('[page] landing framed again', {
        tabId,
        inset: m.inset,
        sides: m.sides,
        lane: m.lane,
      });
    };
    const timer = setInterval(check, LANDING_CHECK_MS);
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    function stop() {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, stop, true);
      if (landing.current === handle) landing.current = null;
    }
    // A frame made meanwhile: follow its page, from what it measured.
    const follow = (next: LaidOutPage | undefined) => {
      page = next;
      seen = keyOf(measure());
    };
    const handle = { stop, follow };
    for (const e of events) window.addEventListener(e, stop, true);
    return handle;
  };
  // Centred on the page after the tab's own first fit (a frame later), so the page wins.
  const centre = useEffectEvent(frameLanding);
  // Entering the mode with a board that does not fit its first page puts it onto a page made
  // around it, where it is (withContentOnAPage, docs/specs/007-editor/pages-mode.md "Into
  // pages"): no element moves, resizes or scales. One edit, so one undo takes the page away, said
  // in a toast. Then the view frames the first page.
  const putOnAPage = useEffectEvent(() => {
    if (!canEdit || activeTab.locked === true) return;
    const placed = withContentOnAPage(activeTab);
    if (!placed) return;
    commitTabs((ts) => ts.map((t) => (t.id === tabId ? (withContentOnAPage(t) ?? t) : t)));
    deps.toastInfo(
      `Put ${toastName(activeTab.name) ?? 'the tab'} onto a page that fits it. Undo takes the page away.`,
    );
    track('Tab', 'Changed', 'PageFitToContent');
    debugLog('[page] content put onto a page', {
      tabId,
      size: placed.pages[0]?.size ?? 'a4',
    });
  });
  // The tab's own fit on landing (and a fit asked for with new content) frames that page too,
  // so whichever lands last, the view ends on the page rather than the whole row.
  const { frameFirstPageRef } = deps;
  useInsertionEffect(() => {
    if (frameFirstPageRef) frameFirstPageRef.current = frameLanding;
  });
  useEffect(() => {
    if (!tabLoaded) return;
    const raf = requestAnimationFrame(() => centre());
    return () => cancelAnimationFrame(raf);
  }, [tabLoaded, tabId]);
  // Its own effect so an editor role that resolves after the tab has loaded still gets the page.
  useEffect(() => {
    if (tabLoaded && canEdit) putOnAPage();
  }, [tabLoaded, tabId, canEdit]);

  // Edit rights now, for a commit made as the panel closes (layout phase: current before any
  // passive cleanup of that render runs).
  const canEditNow = useRef(canEdit && activeTab.locked !== true);
  useLayoutEffect(() => {
    canEditNow.current = canEdit && activeTab.locked !== true;
  });
  const mayEdit = useCallback(() => canEditNow.current, []);
  // A page just added or duplicated, or the one before a deleted page: framed once it is in the
  // row (a frame later, as its sheet mounts or the row closes up).
  const [goTo, setGoTo] = useState<string | null>(null);
  const goToLanded = useEffectEvent(() => {
    const page = layOutPages(pagesOf(activeTab)).find((p) => p.id === goTo);
    if (!page) return;
    setGoTo(null);
    frame(page, true);
  });
  const landed = goTo !== null && pagesOf(activeTab).some((p) => p.id === goTo);
  useEffect(() => {
    if (!landed) return;
    const raf = requestAnimationFrame(() => goToLanded());
    return () => cancelAnimationFrame(raf);
  }, [landed]);

  const focusPage = (pageId: string) => {
    const page = pages.find((p) => p.id === pageId);
    // Gone to: the page someone is on now (Select All's reach, the palette's page).
    if (page) setCurrentPageKind(pageKindOf(page), page.id);
    frame(page, true);
  };
  const theme = getTheme(activeTab.theme);
  const themeBackgrounds = themeBackgroundPresets(theme);
  const frameTheme = tabWireframeFrameTheme(activeTab);
  const fitPageInView = () => {
    const canvas = deps.canvasMainRef.current;
    if (!canvas) return;
    const id = pageInView(
      pages,
      deps.getViewport(),
      { width: canvas.offsetWidth, height: canvas.offsetHeight },
      sideChromeInsets(canvas),
    );
    frame(
      pages.find((p) => p.id === id),
      true,
    );
  };
  const shared = {
    pages,
    focusPage,
    fitPageInView,
    themeBackgrounds,
    themeAccent: themeAccent(theme),
    frameTheme,
  };
  if (!canEdit || activeTab.locked === true) return shared;
  return {
    ...shared,
    // oxlint-disable-next-line react/refs -- mayEdit reads a ref, but only when an edit commits (in a handler), never during render
    edit: pageEdits({
      tabId,
      tab: activeTab,
      current,
      elements: activeTab.elements,
      layers: activeTab.layers,
      commitTabs,
      onGoTo: setGoTo,
      onLayoutPlaced: deps.clearSelection,
      mayEdit,
      toastInfo: deps.toastInfo,
      // A new page goes right after the page someone is on (pages-mode.md "Adding a page").
      currentPage: currentPageIdNow,
    }),
  };
}
