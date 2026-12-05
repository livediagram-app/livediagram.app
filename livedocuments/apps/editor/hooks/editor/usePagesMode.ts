// Pages mode's pages (docs/specs/007-editor/pages-mode.md): the shared hook
// (@liveworkspace/workbench/hooks/editor/usePagesMode: the row, framing a page, the rest snap, the page you were last
// on, a page just added coming into view) bound to this editor's pages through its kit, with what is its own added to
// the view: the theme's backgrounds and accent, and the edits to the pages (page-edits).
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import {
  articleMarginPx,
  articlesOf,
  pageFitBox,
  pagesOf,
  layOutPages,
  pageKindOf,
  tabArrangesPages,
  tabPageDesignOf,
  withContentOnAPage,
  type Element,
  type LaidOutPage,
  type NoteCard,
  type Page,
  type PageDesign,
  type Tab,
  type ThemeDefinition,
} from '@livedocuments/document';
import { besideSideInsets, computeFitBelow } from '@liveworkspace/workbench/lib/viewport';
import { computeReadingFrame } from '@/lib/reading-frame';
import { sideChromeInsets } from '@/lib/side-chrome-insets';
import { topStripInset } from '@/lib/top-strip-inset';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { track } from '@/lib/telemetry';
import { getTheme } from '@/lib/themes';
import { themeAccent, themeBackgroundPresets, type ThemeBackgroundPreset } from '@/lib/page-paint';
import type { ArticlesView } from './useArticles';
import { pageEdits, type PageEdits } from './page-edits';
import type { ViewPose } from '@liveworkspace/workbench/lib/viewport-glide';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';
import {
  usePagesMode as useSharedPagesMode,
  type PagesModeKit,
  type PagesModeMeasure,
} from '@liveworkspace/workbench/hooks/editor/usePagesMode';
import { lastPageKey } from '@/lib/last-page';
import { currentPageIdNow, setCurrentPageKind } from '@/lib/current-page-kind';
import { useLastPage } from './useLastPage';
import { textHasCaretIn, usePageSnap } from './usePageSnap';
import { getActiveArticle } from '@/lib/article/article-editor-store';
import {
  cardInFrontOf,
  cardStageOf,
  stacksPages,
  type CardStack,
  type CardStage,
} from '@/lib/flashcard-stack';
import { flipCard, pictureCard, type CardPicture } from '@/lib/flashcard-flip';

// What this editor hands the shared pages (@liveworkspace/workbench/hooks/editor/usePagesMode): its page model, how it
// measures the canvas and frames a page (an article page read for writing on a phone), its snap and last-page hooks,
// and its stacks of flashcards and infographic pages.
const KIT: PagesModeKit<Tab, Page, LaidOutPage, PagesModeMeasure, CardStage, CardPicture> = {
  pagesOf,
  layOutPages,
  setCurrentPage: (page) => setCurrentPageKind(pageKindOf(page), page.id),
  // Below the Toolbar strip, beside the Contents panel wherever it sits (docs/specs/007-editor/pages-mode.md
  // "Contents"), so a page centres in what shows beside it. `settling`: the snap's measure as the view rests, which
  // keeps the tray's room a page was framed with (the tray going never moves the page).
  measure: (canvas, settling) => ({
    width: canvas.offsetWidth,
    height: canvas.offsetHeight,
    inset: topStripInset(canvas, settling),
    sides: sideChromeInsets(canvas),
  }),
  // A page (the first by default) below a top strip, seen whole, whatever its kind: the page itself, so turning or
  // resizing one frames it again (page-edits). `read` frames an article page to be written on a phone instead.
  frameFor: (m, page, read, tab) => {
    const { inset, sides } = m;
    const size = { width: m.width - sides.left - sides.right, height: m.height };
    const doc = page?.flow ? articlesOf(tab)[page.flow] : undefined;
    return besideSideInsets(
      read && page && doc
        ? computeReadingFrame(size, page.rect, inset, articleMarginPx(doc.style))
        : computeFitBelow(size, pageFitBox(page), inset),
      sides,
    );
  },
  sideInsets: sideChromeInsets,
  // The caret is in text on the canvas: an article's writing, or a label, cell or line being written on, which a
  // phone's keyboard pans into sight (useKeyboardAvoidance).
  writing: (canvas) =>
    getActiveArticle()?.focused === true || textHasCaretIn(canvas, document.activeElement),
  usePageSnap,
  useLastPage,
  lastPageKey,
  withContentOnAPage,
  putOnAPageSaid: (tab) =>
    `Put ${toastName(tab.name) ?? 'the tab'} onto a page that fits it. Undo takes the page away.`,
  trackPutOnAPage: () => track('Tab', 'Changed', 'PageFitToContent'),
  stack: { stacksPages, cardInFrontOf, cardStageOf, pictureCard, flipCard },
};

export type { PageEdits };

export type PagesModeView = {
  pages: LaidOutPage[];
  // The whole row, when `pages` shows only some of it (a page slide presenting): a document's
  // writing is laid out across all of its pages whichever of them are shown.
  rowPages?: LaidOutPage[];
  // Frames one page in the view (its label's press).
  focusPage: (pageId: string) => void;
  // Fit (the zoom cluster's, Shift+1) in Pages: frames the page nearest the middle of what shows
  // beside the Contents sidebar, not the whole tab (docs/specs/007-editor/pages-mode.md
  // "Contents" "Framing beside it").
  fitPageInView: () => void;
  // An article page framed for writing on a phone: its text column across the screen.
  readPage: (pageId: string) => void;
  // A finger's pan over an article page begun from the view now: moves it by a screen-px drag.
  // Absent where nothing pans the view from a page (presenting).
  panFrom?: () => (dx: number, dy: number) => void;
  // Whether the view is on its way to a page just added, duplicated or gone back to (the go-to waiting for its page, or
  // its glide under way): the caret's reveal holds off then, as the frame brings the page's writing into view and a
  // reveal begun from where the view was would pull it back short (pages-mode.md "A new page comes into view").
  framing?: () => boolean;
  // Backgrounds drawn from the tab's theme, offered first in the page panel.
  themeBackgrounds: ThemeBackgroundPreset[];
  // The tab theme's accent: a document's accent unless it picked one of its own.
  themeAccent: string;
  // The articles' writing on the pages (useArticles), composed in by the editor.
  articles?: ArticlesView | null;
  // The tab's default face, for what the pages draw themselves (a layout preview).
  tabFont?: string;
  // The tab's page design and theme (docs/specs/011-theme/page-designs.md): what each page's design layer draws.
  pageDesign?: PageDesign;
  theme?: ThemeDefinition;
  // The tab's elements, for the content a previewed layout carries over from its page.
  elements?: Element[];
  // The page whose layout tiles are hovered (its Use a Layout invite steps aside). Set only when the page changes,
  // never per tile, so a sweep across the tiles re-renders nothing here (Work Tracker 1502).
  layoutPreview: { pageId: string } | null;
  setLayoutPreview: (preview: { pageId: string } | null) => void;
  // Absent where the viewer may not change the pages (a view role, a locked tab).
  edit?: PageEdits;
  // A page's place in the slide deck (Contents' page-row-slides, PageNotesButton), composed in by the editor; absent
  // where the deck cannot be changed.
  deck?: PageDeckControls;
  // A page slide presenting: the surround is blacked out round the sheet, as a projector shows it.
  letterbox?: boolean;
  // A stack (a tab of flashcards or infographic pages): the page in front, for the world layers to draw alone
  // (flashcardStage, docs/specs/007-editor/flashcards.md "The stack", pages-mode.md "Stacked infographics").
  cardStage?: CardStage;
  // Set by flashcardStage on the view the world layers draw: the card in front's place in the stack.
  cardStack?: CardStack;
  // How the tab's pages stand, where they may stand either way (pages-mode.md "Stacked or side by side": every kind
  // but an article): `stacked` as shown; `toggle` (an Editor's, on a tab not locked) switches it for the tab.
  arrangement?: { stacked: boolean; toggle?: () => void };
};

export type PageDeckControls = {
  // The deck's slide of this page (on this tab), if it has one.
  slideOf: (
    pageId: string,
  ) => { id: string; hidden: boolean; noteCards: readonly NoteCard[] } | undefined;
  add: (pageId: string) => void;
  toggleHidden: (slideId: string) => void;
  // The slide's speaker notes as note cards, as the title bar's Notes writes them (none removes them).
  setNoteCards: (slideId: string, cards: readonly NoteCard[]) => void;
  // Saves the cards' waiting deck now, as the writing leaves the screen (speaker-note-cards.md "Saving").
  flushNotes: () => void;
  // Presents from this slide (Present From Here, docs/specs/007-editor/pages-mode.md "Slides").
  present: (slideId: string) => void;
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
  // The document's id and the view's store, so the page you were last on is remembered per tab
  // in this browser (useLastPage); without either, landing frames the first page.
  documentId?: string;
  viewport?: { get: () => View; subscribe: (listener: () => void) => () => void };
  // A new document by its flow id, so its writing can take the caret.
  onArticleCreated?: (flow: string) => void;
  // The view is not this person's to snap onto a page: following someone, or presenting.
  snapSuspended?: () => boolean;
}): PagesModeView {
  const { activeTab, canEdit, commitTabs } = deps;
  const tabId = activeTab.id;
  const core = useSharedPagesMode(KIT, { ...deps, itemId: deps.documentId });
  const { pages, cardStage, cardId } = core;
  // The page whose layout tiles are hovered: set only when the page changes, read through a ref, not an updater (even
  // an updater that keeps the state can render the editor once more).
  const [layoutPreview, setLayoutPreviewNow] = useState<PagesModeView['layoutPreview']>(null);
  const layoutPreviewPage = useRef<string | null>(null);
  const setLayoutPreview = useCallback((next: PagesModeView['layoutPreview']) => {
    const pageId = next?.pageId ?? null;
    if (layoutPreviewPage.current === pageId) return;
    layoutPreviewPage.current = pageId;
    setLayoutPreviewNow(next);
  }, []);
  const theme = getTheme(activeTab.theme);
  // Worked out once per theme, so the pages' sheets (CanvasPageSheet) keep their props while it holds.
  const themeBackgrounds = useMemo(() => themeBackgroundPresets(theme), [theme]);
  // Read once per stored design, so the pages keep their design while it holds.
  const pageDesignStored = activeTab.pageDesign;
  const pageDesign = useMemo(
    () => tabPageDesignOf({ pageDesign: pageDesignStored }),
    [pageDesignStored],
  );
  // Stacked or side by side, for the whole tab (pages-mode.md "Stacked or side by side"): one edit, so one undo puts it
  // back, and it syncs as any tab setting does. The page in view stays the page in view: the page in front stays where
  // the row has it, and a stack that appears brings the page in view to the front (the shared pages).
  const toggleArrangement = () => {
    const stack = !cardStage;
    commitTabs((ts) =>
      ts.map((t) => (t.id === tabId ? { ...t, pageArrangement: stack ? 'stack' : 'row' } : t)),
    );
    track('Tab', 'Changed', stack ? 'PagesStacked' : 'PagesSideBySide');
    debugLog('[page] arrangement', { tabId, stack });
  };
  const shared = {
    pages,
    focusPage: core.focusPage,
    fitPageInView: core.fitPageInView,
    readPage: core.readPage,
    panFrom: core.panFrom,
    framing: core.framing,
    themeBackgrounds,
    themeAccent: themeAccent(theme),
    tabFont: activeTab.font,
    pageDesign,
    theme,
    elements: activeTab.elements,
    layoutPreview,
    setLayoutPreview,
    ...(cardStage ? { cardStage } : {}),
    ...(tabArrangesPages(pages)
      ? {
          arrangement: {
            stacked: !!cardStage,
            ...(canEdit && activeTab.locked !== true ? { toggle: toggleArrangement } : {}),
          },
        }
      : {}),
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
      onGoTo: core.goToPage,
      onArticleCreated: deps.onArticleCreated,
      onLayoutPlaced: deps.clearSelection,
      mayEdit: core.mayEdit,
      toastInfo: deps.toastInfo,
      theme,
      // A new page goes right after the page someone is on (pages-mode.md "Adding a page").
      currentPage: () => cardId ?? currentPageIdNow(),
    }),
  };
}
