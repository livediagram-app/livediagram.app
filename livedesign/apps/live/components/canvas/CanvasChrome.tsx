import type { CanvasChromeProps } from './CanvasChrome.types';
import { mirroredLogoPages } from '@/hooks/editor/useLogoTools';
import { useViewportStore } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { ViewZoomControls } from '@/components/canvas/view-readers';
import { tabPageKind } from '@livedesign/design';
import { liveViewport } from '@/lib/model-editor/live-canvas';
import { modelUi } from '@/lib/model-editor/model-ui';
import { computeDrawGuides } from '@/components/canvas/canvas-draw-guides';
import { CanvasGuideOverlay } from '@/components/canvas/CanvasGuideOverlay';
import { CanvasDrawPreview } from '@/components/canvas/CanvasDrawPreview';
import { TopCenterChrome } from '@/components/chrome/TopCenterChrome';
// Lazy-load the visitor name prompt the same way ExportTabDialog + ShareDialog already are. It is gated on
// `showIdentityPrompt`, false on the common path (the owner opening their own design); for a visitor the empty
// canvas underneath has already rendered, so the prompt fades in a frame later rather than blocking the route on its JS.
import dynamic from 'next/dynamic';
import { askNameCard, closeNameCard } from '@liveworkspace/workbench/lib/name-card';
const IdentityPrompt = dynamic(
  () => import('@/components/palette/IdentityPrompt').then((m) => m.IdentityPrompt),
  { ssr: false },
);
// The name tray a guest visitor sees instead of the card (liveworkspace/docs/specs/011-workbench/first-edit.md), loaded
// only when it shows.
const ModelViewStrip = dynamic(loadModelViewStrip, { ssr: false });
const ModelAiButton = dynamic(loadModelAiButton, { ssr: false });
const NameTray = dynamic(
  () => import('@liveworkspace/workbench/components/chrome/NameTray').then((m) => m.NameTray),
  { ssr: false },
);

import { OffscreenContentHint } from '@liveworkspace/workbench/components/canvas/OffscreenContentHint';
import { ToolbarPalette } from '@/components/palette/ToolbarPalette';
import { pickPaletteAddHandlers } from '@/components/palette/palette-add-handlers';
import { ToolbarExplorerButton } from '@/components/chrome/ToolbarExplorerButton';
import { WorkbenchBackButton } from '@/components/chrome/WorkbenchChrome';
import { toolbarTopClearancePx } from '@/lib/canvas-chrome';
import {
  contentsClusterLeft,
  contentsSidebarClearancePx,
} from '@liveworkspace/workbench/lib/contents-sidebar';
import { QuickStyleSidebarSlot } from './QuickStyleSidebarSlot';
import {
  quickStyleLaneLeft,
  quickStyleSidebarWidth,
  quickStyleSidebarLeft,
} from './quick-style-sidebar-place';
import { useQuickStyleLane } from '@/lib/quick-style-bar-slots';
import { useContentsSidebarWidth } from '@liveworkspace/workbench/hooks/ui/useContentsSidebarWidth';
import { ContentsClusterSegment } from '@liveworkspace/workbench/components/canvas/ContentsClusterSegment';
import { PhotoClusterSegment } from './PhotoClusterSegment';
import { PagesClusterStrip } from './PagesClusterStrip';
import { InspectClusterSegment } from './inspect/InspectClusterSegment';
import { FlowClusterSegment } from './FlowClusterSegment';
import { PageNavigatorClusterStrip } from './PageNavigatorClusterStrip';
import { ThemeStrip } from '@liveworkspace/workbench/components/canvas/ThemeStrip';
import { UndoRedoClusterStrip } from '@liveworkspace/workbench/components/canvas/UndoRedoClusterStrip';
import { Fragment, useCallback, useRef } from 'react';
import { useCornerDocking } from '@/hooks/ui/useCornerDocking';
import { PanelSnapSlot } from '@liveworkspace/workbench/components/canvas/PanelSnapSlot';
import { useRenameCurrentRequest } from '@liveworkspace/workbench/hooks/editor/useRenameCurrentRequest';
import { useCanvasChromePanels } from './useCanvasChromePanels';
import { usePaletteDragGuides } from '@/hooks/canvas/usePaletteDragGuides';
import { PANEL_CORNERS, PANEL_IDS, cornerBottomInset, type PanelCorner } from '@/lib/panel-layout';
import { atLeastInset } from '@livedesign/ui';
import {
  STRIP_SELECTOR,
  useStripCrowdsCorners,
} from '@liveworkspace/workbench/hooks/ui/useStripCrowdsCorners';
import { PHONE_TOOLBAR_ITEMS } from '@liveworkspace/workbench/components/chrome/phone-toolbar-items';
import { PHONE_CLUSTER_BUTTON_WIDTH } from '@liveworkspace/workbench/components/chrome/phone-toolbar-items';
import { useSnapHaptic } from '@liveworkspace/workbench/hooks/canvas/useSnapHaptic';
import { CollaborateClusterButton } from '@liveworkspace/workbench/components/canvas/CollaborateClusterButton';
import { kindCounts } from '@liveworkspace/workbench/components/panels/collaborate/collaborate-model';
import { panelEnabled } from '@/lib/user-preferences';
import {
  loadModelAiButton,
  loadModelChrome,
  loadModelViewStrip,
  loadPhotoChrome,
} from '@/lib/editor-deferred-code';
import { usePhotoStripTools } from './usePhotoStripTools';
import { useModelStripTools } from './useModelStripTools';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import { useSnapGuides } from '@liveworkspace/workbench/hooks/canvas/useSnapGuideState';

// A photo page's chrome shows only while one is in focus, so its code loads on demand
// (lib/editor-deferred-code.ts).
const PhotoChrome = dynamic(loadPhotoChrome, { ssr: false });
const ModelChrome = dynamic(loadModelChrome, { ssr: false });

export type { CanvasChromeProps };

// Per-corner stack container classes (docs/specs/007-editor/panel-docking.md). Each is an absolute,
// pointer-inert flex column pinned to one corner of the dock layer
// (inset 16px = the `*-4` resting inset). Top corners stack downward,
// bottom corners upward (flex-col-reverse) so the first panel always
// sits flush to the corner and the rest flow away from it.
// When the Toolbar strip reaches the top corners (always on a phone, docs/specs/007-editor/toolbar-layout.md
// "On a phone"; on a desktop window too narrow for a centred strip to clear a
// docked panel, stripCrowdsTopCorners) the TOP corner stacks start below it
// rather than at the 16px inset, or a panel docked there (the Collaborate
// banner) renders underneath the strip where it can't be reached
// (toolbarTopClearancePx, lib/canvas-chrome.ts).

const DOCK_CORNER_CLASS: Record<PanelCorner, string> = {
  'top-left': 'left-4 top-4 flex-col items-start',
  // Experiment (no header bar): below the Share and account card at the top right.
  'top-right': 'right-4 top-[4.25rem] flex-col items-end',
  'bottom-left': 'left-4 bottom-4 flex-col-reverse items-start',
  // bottom-right omits `bottom-4`; its bottom is set inline to clear the
  // fixed zoom controls (cornerBottomInset), so panels docked there sit
  // above the zoom bar instead of overlapping it.
  'bottom-right': 'right-4 flex-col-reverse items-end',
};

// The chrome layer of the canvas: empty-state prompt, template picker,
// multi-select toolbar, mode banners, the menu button and Explorer, the
// corner panels, the palette strip, and the zoom / undo cluster. Extracted from Canvas.tsx verbatim; consumes
// Canvas's props plus the computed ChromeExtras.

export function CanvasChrome(props: CanvasChromeProps) {
  const {
    activeDockPanel,
    canRedo,
    canUndo,
    canvasTool,
    designName,
    drawDrag,
    drawHover,
    elements,
    handleDockButtonClick,
    handleSetZoom,
    handleZoomIn,
    handleZoomOut,
    marquee,
    commentRows,
    actionRows,
    onOpenCanvasTheme,
    onConfirmIdentity,
    offscreenContent,
    onFitToScreen,
    onRedo,
    onCancelIdentity,
    onUndo,
    pendingDraw,
    penPoints,
    polygonVertices,
    polygonCursor,
    readOnly,
    selfParticipant,
    settings,
    snapGuideStore,
    showIdentityPrompt,
    showIdentityTray = false,
    tabThemeId,
    identityLockedName,
    wrapperRef,
    zenMode,
    onToggleZen,
  } = props;
  const modelTab = !!props.pagesMode && tabPageKind(props.pagesMode.pages) === 'model';
  // The view is not a prop here: the parts that show it read it from the viewport store, so a pan or
  // zoom renders them and not this chrome or its panels (docs/specs/008-canvas/blueprints/viewport-store.md).
  const viewport = useViewportStore();
  const readZoom = useCallback(() => viewport.get().zoom, [viewport]);
  // Zen / focus mode (docs/specs/007-editor/zen-mode.md): hide all floating chrome. `chromeHidden`
  // A visitor's name card hides none of it: it is a modal over the canvas (Work Tracker 1522).
  const chromeHidden = zenMode === true;
  // Panels turned off in Settings (docs/specs/007-editor/user-preferences.md) take their cluster
  // buttons with them (Undo / Redo stay). Read once here and handed to
  // useCanvasChromePanels, so a button and its panel share one value.
  const panelsOn = {
    collaborate: panelEnabled(settings, 'collaboratePanelEnabled'),
  };

  // --- Corner docking (docs/specs/007-editor/panel-docking.md) — see useCornerDocking. ---
  const { isMobile, dock, dockLayerRef, cornerRefs, dockingActive, panelWiringFor } =
    useCornerDocking({ zenMode: zenMode === true });
  // Alignment guides while a palette tile is being dragged in (docs/specs/010-palette/palette-drag-ghost.md):
  // the same faint lines a move shows, BEFORE the element exists. The hook
  // also publishes the snap the ghost + drop read, so all three agree.
  const paletteDrag = usePaletteDragGuides({
    elements,
    pages: props.pagesMode?.pages,
    readZoom,
    wrapperRef,
  });
  // The drag's snap guides, from the editor's store: a new set renders this chrome only.
  const { snapGuides, distGuides, snapTargets } = useSnapGuides(snapGuideStore);
  // A tick as a move catches an alignment guide (Android; @liveworkspace/workbench/lib/haptics).
  useSnapHaptic(snapGuides.length > 0);
  const { alignGuides, allSnapTargets } = computeDrawGuides({
    drawDrag,
    pendingDraw,
    elements,
    drawHover,
    penPoints,
    snapGuides,
    snapTargets,
  });

  // The palette strip: an editor's (not read-only), or a Participant's
  // (docs/specs/013-workspace/share-roles.md).
  const paletteShown = !readOnly || !!props.participantPalette;
  // The strip only renders with the chrome up.
  const stripShown = paletteShown && !chromeHidden;
  // The Explorer menu button: top-left on desktop; on a phone, its own card at
  // the left of the strip's row, the strip beside it (no room for a corner card
  // above a strip that needs the whole top row). A read-only visitor has no
  // strip, so it keeps the corner there.
  const menuInStrip = isMobile && paletteShown;
  const modelStrip = useModelStripTools({
    model: props.pagesMode?.model,
    isMobile,
    chromeHidden,
  });
  const photoStrip = usePhotoStripTools({
    photo: props.pagesMode?.photo,
    isMobile,
    chromeHidden,
    onSetCanvasTool: props.onSetCanvasTool,
  });
  // Rename <Kind> from the search opens the Explorer panel from its menu button, on the open item's name
  // field (liveworkspace/docs/specs/004-index/one-explorer.md "Rename from the search").
  const explorerButtonRef = useRef<HTMLButtonElement>(null);
  const renameCurrent = useRenameCurrentRequest({
    nonce: props.renameCurrentNonce ?? 0,
    explorerOpen: activeDockPanel === 'explorer',
    available: !zenMode && !props.explorerHidden && !props.workbenchBack,
    openExplorer: () => {
      const button = explorerButtonRef.current;
      if (button) handleDockButtonClick('explorer', button);
    },
  });
  // Panel elements + their wiring live in useCanvasChromePanels.
  const {
    panelEls,
    explorerEl,
    collaborateEl,
    contentsPopoverEl,
    photoPanelOffered,
    photoPopoverEl,
    contentsSidebarEl,
    contentsDocked,
    menuJoined,
    paletteTint,
  } = useCanvasChromePanels({
    props,
    renameCurrent,
    chromeHidden,
    isMobile,
    panelWiringFor,
    panelsOn,
  });

  // Measured against the real top-corner stacks (useStripCrowdsCorners). A
  // stack only renders while it holds a panel, so which top corners are
  // occupied is part of what re-measures. A phone's strip always spans the top.
  const topCornersKey = (['top-left', 'top-right'] as const)
    .map((c) => dock.cornerStacks[c].filter((id) => panelEls[id] != null).join('+'))
    .join('|');
  // UI scale (docs/specs/007-editor/ui-scale.md): the strip, the panels and the
  // bottom-right cluster are drawn at it, so the clearances around them follow.
  const toolbarScale = useUiScale('toolbar');
  const panelScale = useUiScale('panels');
  // Contents' live width: stepped up on wide windows, or dragged (liveworkspace/docs/specs/011-workbench/sidebar-width.md).
  const contentsWidth = useContentsSidebarWidth().width;
  // Heading Pages mode's Contents sidebar while it is docked beneath it (docs/specs/007-editor/pages-mode.md "Joined
  // to the menu box"); never from the strip's row, where a phone (which has no sidebar) puts it.
  const menuJoin = menuJoined && !menuInStrip ? { joinedWidth: contentsWidth * panelScale } : {};
  // A workspace frame puts its Back in the menu button's place (WB59), held sideways too: it is the frame's way out.
  const { workbenchBack } = props;
  const explorerMenuButton = workbenchBack ? (
    <WorkbenchBackButton
      onBack={workbenchBack.back}
      backTitle={workbenchBack.backTitle}
      inline={menuInStrip}
      {...menuJoin}
    />
  ) : props.explorerHidden ? null : (
    <ToolbarExplorerButton
      open={activeDockPanel === 'explorer'}
      onToggle={(button) => handleDockButtonClick('explorer', button)}
      buttonRef={explorerButtonRef}
      inline={menuInStrip}
      {...menuJoin}
    />
  );

  const cornerScale = useUiScale('cornerButtons');
  // The Quick Style sidebar's lane is kept on a desktop: the left corner panels sit beside it.
  const quickStyleLaneKept = useQuickStyleLane() && !isMobile && !chromeHidden;
  // A model page in focus: its Part panel is the sidebar, wider for its colour picker.
  const modelFocused = !!props.pagesMode?.model?.focusId;
  // Beside Pages mode's Contents sidebar, never under it (useContentsChrome): short of it, where the cluster wraps
  // upward instead (contentsClusterLeft).
  const clusterLeft = contentsClusterLeft(!isMobile && contentsDocked, panelScale, contentsWidth);
  // The bar across the top that the top corners give way to: the strip.
  const topBar = !isMobile && stripShown ? STRIP_SELECTOR : null;
  const topBarCrowds = useStripCrowdsCorners(
    cornerRefs,
    topBar,
    topCornersKey,
    `${toolbarScale}/${panelScale}`,
  );
  const stripSpansTop = stripShown && (isMobile || topBarCrowds);
  // Bucketing keys off the persisted placement ONLY (not which panel is
  // mid-drag): a dragged panel must stay in the same DOM parent for the
  // whole gesture — reparenting it would remount the component and drop
  // the in-flight drag. While lifted it just renders `position: absolute`
  // in place (MovablePanel), and its corner siblings reflow into the gap.
  // The persisted corner/free placement only changes on pointer-up.
  const freePanelIds = PANEL_IDS.filter(
    (id) => panelEls[id] != null && dock.placementOf(id).mode === 'free',
  );
  const snapCorner = dock.drag?.candidate ?? null;
  const snapHeight = dock.drag?.height ?? 0;
  const dockedLayer = dockingActive ? (
    <div ref={dockLayerRef} className="pointer-events-none absolute inset-0 z-[var(--z-panel)]">
      {PANEL_CORNERS.map((corner) => {
        const children = dock.cornerStacks[corner].filter((id) => panelEls[id] != null);
        // Show the live landing slot at the end of the candidate corner's
        // stack (flexbox places it where the panel will actually land).
        const showSlot = snapCorner === corner;
        if (children.length === 0 && !showSlot) return null;
        return (
          <div
            key={corner}
            // The Quick Style sidebar keeps clear of the bottom-left stack (QuickStyleSidebarSlot).
            data-dock-corner={corner}
            ref={(el) => {
              cornerRefs.current[corner] = el;
            }}
            style={{
              ...(corner === 'bottom-right'
                ? { bottom: cornerBottomInset(corner, cornerScale) }
                : stripSpansTop && corner.startsWith('top')
                  ? { top: toolbarTopClearancePx(toolbarScale) }
                  : undefined),
              // Beside Pages mode's Contents sidebar and the Quick Style sidebar's lane, never under them.
              ...(corner.endsWith('left') && quickStyleLaneKept
                ? {
                    left: quickStyleLaneLeft(
                      quickStyleSidebarLeft(contentsDocked, panelScale, contentsWidth),
                      panelScale,
                      quickStyleSidebarWidth(modelFocused),
                    ),
                  }
                : contentsDocked && corner.endsWith('left')
                  ? { left: contentsSidebarClearancePx(panelScale, contentsWidth) }
                  : undefined),
            }}
            className={`pointer-events-none absolute flex gap-4 ${DOCK_CORNER_CLASS[corner]}`}
          >
            {children.map((id) => (
              <Fragment key={id}>{panelEls[id]}</Fragment>
            ))}
            {showSlot ? <PanelSnapSlot height={snapHeight} /> : null}
          </div>
        );
      })}
      {freePanelIds.map((id) => (
        <Fragment key={id}>{panelEls[id]}</Fragment>
      ))}
    </div>
  ) : null;

  return (
    <>
      {/* The menu button's card at the top left (or a workspace frame's Back), first of the canvas's controls in the
          keyboard order (docs/specs/007-editor/toolbar-layout.md); on a phone it rides in the strip's row instead.
          Zen hides it with the rest of the chrome. */}
      {zenMode || menuInStrip ? null : explorerMenuButton}

      {/* The empty-canvas hint is now a dismissible bottom banner
          (EmptyCanvasBanner), rendered by EditorView alongside the sign-in /
          theme banners rather than a centre-of-canvas card. */}

      {showIdentityPrompt ? (
        <IdentityPrompt
          participant={selfParticipant}
          designName={designName}
          lockedName={identityLockedName}
          canComment={paletteShown}
          onJoin={(name) => {
            closeNameCard();
            onConfirmIdentity(name);
          }}
          onCancel={() => {
            closeNameCard();
            onCancelIdentity();
          }}
        />
      ) : null}
      {/* A signed-in visitor's name is their account's: nothing to choose, so no tray. */}
      {showIdentityTray && !identityLockedName ? (
        <NameTray name={selfParticipant.name} onChange={askNameCard} onKeep={onCancelIdentity} />
      ) : null}

      <CanvasGuideOverlay
        alignGuides={paletteDrag.guides.length > 0 ? paletteDrag.guides : alignGuides}
        allSnapTargets={allSnapTargets}
        distGuides={paletteDrag.distGuides.length > 0 ? paletteDrag.distGuides : distGuides}
        drawHover={drawHover}
        marquee={marquee}
        tabThemeId={tabThemeId}
        wrapperRef={wrapperRef}
        mainSize={props.mainSize}
      />

      <CanvasDrawPreview
        drawDrag={drawDrag}
        penPoints={penPoints}
        polygonVertices={polygonVertices}
        polygonCursor={polygonCursor}
        pendingDraw={pendingDraw}
        mirrorPages={
          props.pagesMode ? mirroredLogoPages(props.pagesMode.pages, props.pagesMode.logo) : null
        }
        wrapperRef={wrapperRef}
        mainSize={props.mainSize}
      />

      {/* Top-of-canvas floating chrome (docs/specs/008-canvas/canvas-and-palette.md): owner / role badge, the
          active editor-mode banner and multi-selection toolbar — laid out as one non-overlapping stack. */}
      <TopCenterChrome {...props} />

      {/* The menu button (docs/specs/007-editor/toolbar-layout.md) opens the Explorer as a popover
          (zen hides it, the welcome flow doesn't). */}
      {!zenMode ? explorerEl : null}
      {/* The Collaborate popover (docs/specs/012-collaboration/assigned-actions.md §5): it positions
          against the canvas, so it renders outside the corner layer. */}
      {zenMode ? null : collaborateEl}
      {contentsSidebarEl}
      {/* The Quick Style sidebar's place on a desktop (docs/specs/008-canvas/quick-style-panel.md "Where it sits"):
          beside a docked Contents, under the dock layer so a corner panel or the Explorer lies over it. */}
      {isMobile || chromeHidden ? null : (
        <QuickStyleSidebarSlot
          left={quickStyleSidebarLeft(contentsDocked, panelScale, contentsWidth)}
          top={toolbarTopClearancePx(toolbarScale)}
          width={quickStyleSidebarWidth(modelFocused) * panelScale}
        />
      )}
      {contentsPopoverEl}
      {photoPopoverEl}
      {paletteShown ? (
        <ToolbarPalette
          key={readOnly ? 'participant' : 'standard'}
          participant={readOnly}
          // Hidden, not unmounted, while the chrome is away (zen),
          // so the chosen category lasts the page load.
          hidden={chromeHidden}
          canvasTool={canvasTool}
          onSetCanvasTool={photoStrip.onSetCanvasTool}
          photoTools={photoStrip.stripTools ?? modelStrip}
          onToggleZen={onToggleZen}
          canvasEmpty={elements.length === 0}
          {...pickPaletteAddHandlers(props)}
          pendingDraw={pendingDraw}
          themeTint={paletteTint}
          leading={menuInStrip ? explorerMenuButton : undefined}
          {...(menuJoin.joinedWidth === undefined ? {} : { besideWidth: menuJoin.joinedWidth })}
          tabElements={elements}
          tabPages={props.pagesMode?.pages}
        />
      ) : null}

      {/* A photo page's options flyout while it is in focus, and a phone's tools row (PhotoChrome). */}
      {chromeHidden || !props.pagesMode?.photo?.hasPhotoPage ? null : (
        <PhotoChrome
          photo={props.pagesMode?.photo}
          scale={toolbarScale}
          // Beside a Contents sidebar docked on the left, never under it.
          left={contentsDocked ? contentsSidebarClearancePx(panelScale, contentsWidth) : 12}
        />
      )}

      {/* A model page's Part panel and dialogs while it is in focus, and a phone's tools row (ModelChrome). */}
      {chromeHidden || !props.pagesMode?.model?.hasModelPage ? null : (
        <ModelChrome
          model={props.pagesMode.model}
          pages={props.pagesMode.pages}
          designName={designName ?? ''}
        />
      )}

      {/* Corner panels (docs/specs/007-editor/panel-docking.md). Distributed into per-corner stack
          containers (with a free layer + snap guides) by `dockedLayer`; in zen they render inline.
          Each element carries its own visibility gate, so the welcome-flow / read-only / zen
          suppression is unchanged. */}
      {dockingActive ? (
        dockedLayer
      ) : (
        <>
          {panelEls.collaborate}
          {panelEls.minimap}
          {panelEls.laser}
          {panelEls.spotlight}
          {panelEls.eraser}
          {panelEls.format}
          {panelEls.inspect}
        </>
      )}

      {/* Bottom-right cluster. Order, left to right: the Undo / Redo
          strip, the mode's own strip (Contents, Plan), the
          Collaborate button (only while the tab has a thread or an action), the
          Theme & Canvas strip, then the Zoom controls. The buttons open their panels as popovers
          above them (docs/specs/007-editor/live-app.md). */}
      <div
        data-zoom-cluster=""
        data-region="controls"
        // Drawn at the UI scale, still 16px from the corner, or clear of a landscape notch.
        style={
          cornerScale === 1
            ? {
                right: atLeastInset('16px', 'right'),
                ...(clusterLeft === null ? {} : { left: clusterLeft }),
              }
            : {
                ...uiScaleStyle(cornerScale),
                right: atLeastInset(`${toSurfacePx(16, cornerScale)}px`, 'right'),
                ...(clusterLeft === null ? {} : { left: toSurfacePx(clusterLeft, cornerScale) }),
                bottom: toSurfacePx(16, cornerScale),
              }
        }
        // On a phone the cluster stays one row: its buttons share the width there is, PHONE_CLUSTER_BUTTON_WIDTH,
        // from 36px up to their usual 44px (always 44px tall to tap), so Undo, Contents, Theme and Fit fill the
        // row on a 360px screen and up. It may still wrap, from the right, on a narrower one, so Undo is never
        // pushed off the screen.
        className={`pointer-events-none absolute bottom-4 right-4 z-[var(--z-panel)] flex items-center gap-2 phone:left-4 phone:flex-wrap phone:justify-end phone:gap-1.5 ${clusterLeft === null ? '' : 'flex-wrap-reverse justify-end'} ${PHONE_CLUSTER_BUTTON_WIDTH} ${PHONE_TOOLBAR_ITEMS}`}
      >
        {offscreenContent ? <OffscreenContentHint onBringBack={onFitToScreen} /> : null}
        {/* Undo / Redo: see UndoRedoClusterStrip. A Participant undoes its own changes too
                (docs/specs/013-workspace/share-roles.md). */}
        {!zenMode && (!readOnly || !!props.participantPalette) ? (
          <UndoRedoClusterStrip
            onUndo={onUndo}
            onRedo={onRedo}
            canUndo={canUndo}
            canRedo={canRedo}
          />
        ) : null}
        {/* Model AI (docs/specs/032-model/model-ai.md "The button"): right after Undo and Redo on a model tab, for
                everyone who sees the cluster; its Undo presses the editor's. */}
        {!zenMode && modelTab ? (
          <ModelAiButton model={props.pagesMode?.model} onUndo={onUndo} />
        ) : null}
        {/* The page navigator (docs/specs/007-editor/pages-mode.md "Getting around the pages"): right of Undo /
                Redo, for every role, while the tab has two pages or more and Contents is minimised (the docked
                sidebar already shows every page); not on a phone, whose row has no room for it (a swipe moves
                between pages there). */}
        {!zenMode &&
        !isMobile &&
        !contentsDocked &&
        props.pagesMode &&
        props.pagesMode.pages.length > 1 ? (
          <PageNavigatorClusterStrip
            pageIds={props.pagesMode.pages.map((p) => p.id)}
            onGo={props.pagesMode.focusPage}
          />
        ) : null}
        {/* Contents (docs/specs/007-editor/pages-mode.md "Contents"): in Pages mode, one strip,
                for every role and on a phone too. */}
        {!zenMode && props.pagesMode ? (
          <PagesClusterStrip
            contents={
              // Docked as the sidebar, Contents has no button (useContentsChrome); nor has a model tab, its one
              // model filling the editor.
              contentsDocked || modelTab ? null : (
                <ContentsClusterSegment
                  popoverOpen={activeDockPanel === 'contents'}
                  onTogglePopover={(button) => handleDockButtonClick('contents', button, true)}
                />
              )
            }
            photo={
              photoPanelOffered ? (
                <PhotoClusterSegment
                  popoverOpen={activeDockPanel === 'photo-panel'}
                  onTogglePopover={(button) => handleDockButtonClick('photo-panel', button, true)}
                />
              ) : null
            }
            inspect={
              props.pagesMode.pages[0]?.kind === 'wireframe' ? (
                <InspectClusterSegment
                  active={canvasTool === 'inspect'}
                  onToggle={() =>
                    props.onSetCanvasTool(canvasTool === 'inspect' ? 'select' : 'inspect')
                  }
                />
              ) : null
            }
            flow={props.pagesMode.pages[0]?.kind === 'wireframe' ? <FlowClusterSegment /> : null}
          />
        ) : null}
        {/* Collaborate (docs/specs/012-collaboration/assigned-actions.md §5): before the brush, only while
                the tab has a comment thread or an action. A view-role visitor
                gets it too: they read threads and answer them. */}
        {!zenMode && panelsOn.collaborate && (commentRows.length > 0 || actionRows.length > 0) ? (
          <CollaborateClusterButton
            openCount={kindCounts('open', commentRows, actionRows).all}
            popoverOpen={activeDockPanel === 'collaborate'}
            onTogglePopover={(button) => handleDockButtonClick('collaborate', button, true)}
          />
        ) : null}
        {/* The Theme & Canvas brush (docs/specs/011-theme/canvas-and-theme-dialog.md, its one entry point;
                read-only sessions pass no handler): see ThemeStrip. */}
        {/* A model tab's 3D view covers the canvas, so its theme and background have nothing to show on. */}
        {/* A model tab has no theme: its camera views stand there instead (ModelViewStrip). */}
        {zenMode ? null : modelTab ? (
          <ModelViewStrip model={props.pagesMode?.model} />
        ) : (
          <ThemeStrip onOpenTheme={onOpenCanvasTheme} />
        )}
        <ViewZoomControls
          // A model tab's 3D view fills the canvas: the buttons move its camera (ModelStage).
          {...(modelTab
            ? {
                onZoomIn: () => liveViewport.get()?.dolly(0.8),
                onZoomOut: () => liveViewport.get()?.dolly(1.25),
                onSetZoom: () => {},
                onFitToScreen: () => modelUi.view('home'),
                zoomScope: 'model' as const,
              }
            : {
                onZoomIn: handleZoomIn,
                onZoomOut: handleZoomOut,
                onSetZoom: handleSetZoom,
                onFitToScreen,
              })}
          onToggleZen={onToggleZen}
          zenActive={zenMode}
          // View-only visitors have no palette (so no canvas-tool
          // dropdown); the dock keeps the enter button for them.
          zenEnterHere={readOnly}
          pinchOnly={isMobile}
        />
      </div>
    </>
  );
}
