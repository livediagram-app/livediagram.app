import { ViewZoomControls } from '@/components/canvas/view-readers';
import type { MarqueeState } from '@liveworkspace/workbench/components/canvas/MarqueeRect';
import type { ReadableStore } from '@liveworkspace/workbench/lib/state-store';
import { votesSpentBy } from '@liveplanner/project';
import { participantKey } from '@/lib/identity';
import { useVoteReviewOpener } from '@liveworkspace/workbench/hooks/canvas/useVoteReviewOpener';
import { CanvasGuideOverlay } from '@/components/canvas/CanvasGuideOverlay';
import { TopCenterChrome } from '@/components/chrome/TopCenterChrome';
// Lazy-load the visitor name prompt the same way ExportTabDialog + ShareDialog already are. It is gated on
// `showIdentityPrompt`, false on the common path (the owner opening their own project); for a visitor the empty
// canvas underneath has already rendered, so the prompt fades in a frame later rather than blocking the route on its JS.
import dynamic from 'next/dynamic';
import { askNameCard, closeNameCard } from '@liveworkspace/workbench/lib/name-card';
const IdentityPrompt = dynamic(
  () => import('@/components/palette/IdentityPrompt').then((m) => m.IdentityPrompt),
  { ssr: false },
);
// The name tray a guest visitor sees instead of the card (liveworkspace/docs/specs/011-workbench/first-edit.md), loaded
// only when it shows.
const NameTray = dynamic(
  () => import('@liveworkspace/workbench/components/chrome/NameTray').then((m) => m.NameTray),
  { ssr: false },
);
// Board configure opens on demand (a board's Configure), so its panels, presets and preset art stay off first load.
const BoardConfigureDialog = dynamic(
  () =>
    import('@/components/plan/configure/BoardConfigureDialog').then((m) => m.BoardConfigureDialog),
  { ssr: false },
);

import { OffscreenContentHint } from '@liveworkspace/workbench/components/canvas/OffscreenContentHint';
import { ToolbarExplorerButton } from '@/components/chrome/ToolbarExplorerButton';
import { PlanCardsClusterStrip } from '@/components/canvas/PlanCardsClusterStrip';
import { PlanAiButton } from '@/components/plan-ai/PlanAiButton';
import { useTabShowsCards } from '@/hooks/sheets/card-table-sheets';
import {
  SessionClusterStrip,
  sessionStripTools,
  stripCanStart,
} from '@/components/canvas/SessionClusterStrip';
import { usePublishCardTypesTaken } from '@/hooks/plan/card-types-taken';
import { usePlanVoting } from '@/hooks/plan/usePlanVoting';
import { useCanvasCovered, usePlanTabKind } from '@/hooks/plan/plan-cover-store';
import { useSessionBarToolsWiring } from '@/components/session/useSessionBarToolsWiring';

// How far the bottom-right cluster moves in and up over a covering board or Sheet: the cover's padding (12 px) and a
// little more in, and past the element's bottom scrollbar up.
const COVERED_CLUSTER_INSET = { x: 16, y: 20 };
const NO_CLUSTER_INSET = { x: 0, y: 0 };
// Over a Form tab on a desktop (docs/specs/030-forms/forms.md "Building a form"): in past the page's own scrollbar,
// which runs down its right edge, and up off the bottom edge, so Style never sits on the scrollbar. A phone's
// scrollbars float over the page and take no room.
const FORM_CLUSTER_INSET = { x: 20, y: 12 };
import { LayersThemeStrip } from '@/components/canvas/LayersThemeStrip';
import { FormProblemsButton } from '@/components/forms/FormProblemsButton';
import { UndoRedoClusterStrip } from '@liveworkspace/workbench/components/canvas/UndoRedoClusterStrip';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import {
  Fragment,
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { ShapeElement } from '@liveplanner/project';
import type { DockAnchor, DockPanel } from '@/hooks/canvas/useDockPopovers';
import { useCornerDocking } from '@/hooks/ui/useCornerDocking';
import { PanelSnapSlot } from '@liveworkspace/workbench/components/canvas/PanelSnapSlot';
import { useRenameCurrentRequest } from '@liveworkspace/workbench/hooks/editor/useRenameCurrentRequest';
import { useCanvasChromePanels } from './useCanvasChromePanels';
import { PANEL_CORNERS, PANEL_IDS, cornerBottomInset, type PanelCorner } from '@/lib/panel-layout';
import { atLeastInset } from '@liveplanner/ui';
import { PHONE_TOOLBAR_ITEMS } from '@/components/chrome/phone-toolbar-items';
import { PHONE_CLUSTER_BUTTON_WIDTH } from '@/components/chrome/phone-toolbar-items';
import { useSnapHaptic } from '@liveworkspace/workbench/hooks/canvas/useSnapHaptic';
import { CollaborateClusterButton } from '@liveworkspace/workbench/components/canvas/CollaborateClusterButton';
import { kindCounts } from '@liveworkspace/workbench/components/panels/collaborate/collaborate-model';
import { panelEnabled } from '@/lib/user-preferences';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import { useSnapGuides } from '@liveworkspace/workbench/hooks/canvas/useSnapGuideState';
import {
  setBoardConfiguring,
  useBoardConfiguring,
  useConfigurableBoard,
} from '@/hooks/plan/board-configure-store';
import { track } from '@/lib/telemetry';

// Values the Canvas computes (selection projection + layout/dock/zoom
// state) and threads into the chrome alongside its own props.
type ChromeExtras = {
  // The canvas <main>'s measured size.
  mainSize: { width: number; height: number };
  // True when every element has scrolled out of view: show the nudge above
  // the Fit button (useOffscreenContent in Canvas).
  offscreenContent: boolean;
  // The sweep's rect, read only by the marquee rectangle (docs/specs/008-canvas/canvas-performance.md).
  marquee: ReadableStore<MarqueeState | null>;
  wrapperRef: RefObject<HTMLDivElement | null>;
  activeDockPanel: DockPanel | null;
  setActiveDockPanel: Dispatch<SetStateAction<DockPanel | null>>;
  activeDockAnchor: DockAnchor | null;
  setActiveDockAnchor: Dispatch<SetStateAction<DockAnchor | null>>;
  handleDockButtonClick: (id: DockPanel, button: HTMLElement, above?: boolean) => void;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
  handleSetZoom: (zoom: number) => void;
};

export type CanvasChromeProps = CanvasProps & ChromeExtras;

// Per-corner stack container classes (docs/specs/007-editor/panel-docking.md). Each is an absolute,
// pointer-inert flex column pinned to one corner of the dock layer
// (inset 16px = the `*-4` resting inset). Top corners stack downward,
// bottom corners upward (flex-col-reverse) so the first panel always
// sits flush to the corner and the rest flow away from it.

const DOCK_CORNER_CLASS: Record<PanelCorner, string> = {
  'top-left': 'left-4 top-4 flex-col items-start',
  'top-right': 'right-4 top-4 flex-col items-end',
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
    projectName,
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
    readOnly,
    selfParticipant,
    settings,
    snapGuideStore,
    showIdentityPrompt,
    showIdentityTray = false,
    tabThemeId,
    identityLockedName,
    welcomeOpen,
    wrapperRef,
    zenMode,
    onToggleZen,
  } = props;
  // The view is not a prop here: the parts that show it read it from the viewport store, so a pan or
  // zoom renders them and not this chrome or its panels (docs/specs/008-canvas/blueprints/viewport-store.md).
  // Zen / focus mode (docs/specs/007-editor/zen-mode.md): hide all floating chrome. `chromeHidden`
  // folds it in next to the welcome-flow gate that already suppresses
  // the same panels, so each panel stays hidden in either state.
  const chromeHidden = welcomeOpen || zenMode === true;
  // Panels turned off in Settings (docs/specs/007-editor/user-preferences.md) take their cluster
  // buttons with them (Undo / Redo stay). Read once here and handed to
  // useCanvasChromePanels, so a button and its panel share one value.
  const panelsOn = {
    collaborate: panelEnabled(settings, 'collaboratePanelEnabled'),
  };

  // --- Corner docking (docs/specs/007-editor/panel-docking.md) — see useCornerDocking. ---
  const { isMobile, dock, dockLayerRef, cornerRefs, dockingActive, panelWiringFor } =
    useCornerDocking({ zenMode: zenMode === true });
  // The drag's snap guides, from the editor's store: a new set renders this chrome only.
  const { snapGuides, distGuides, snapTargets } = useSnapGuides(snapGuideStore);
  // A tick as a move catches an alignment guide (Android; @liveworkspace/workbench/lib/haptics).
  useSnapHaptic(snapGuides.length > 0);

  // The Vote button, which a starting results walkthrough opens for whoever drives it.
  const voteButtonRef = useVoteReviewOpener(!!props.voteReview?.canControl, {
    activeDockPanel,
    handleDockButtonClick,
  });
  // No palette (docs/specs/026-plan/plan-mode.md "No palette"): a board, sheet or dashboard carries its own tools.
  // The Explorer menu button keeps its corner, top-left.
  // Rename <Kind> from the search opens the Explorer panel from its menu button, on the open item's name
  // field (liveworkspace/docs/specs/004-index/one-explorer.md "Rename from the search").
  const explorerButtonRef = useRef<HTMLButtonElement>(null);
  const renameCurrent = useRenameCurrentRequest({
    nonce: props.renameCurrentNonce ?? 0,
    explorerOpen: activeDockPanel === 'explorer',
    available: !zenMode && !props.explorerHidden,
    openExplorer: () => {
      const button = explorerButtonRef.current;
      if (button) handleDockButtonClick('explorer', button);
    },
  });
  const explorerMenuButton = props.explorerHidden ? null : (
    <ToolbarExplorerButton
      open={activeDockPanel === 'explorer'}
      onToggle={(button) => handleDockButtonClick('explorer', button)}
      buttonRef={explorerButtonRef}
    />
  );

  // A board or Sheet covering the canvas (maximised or filling its tab, not a Dashboard's page): the bottom-right
  // cluster moves inside its frame.
  const canvasCovered = useCanvasCovered();
  const tabPlanKind = usePlanTabKind();
  // A Session tab's action bar takes AI and Style while it is on screen, and Undo Last there stands for Undo and
  // Redo (docs/specs/026-plan/session-tabs.md "The action bar").
  const onSessionTab = tabPlanKind === 'session';
  const toolsInBar = useSessionBarToolsWiring({
    on: onSessionTab && !zenMode,
    aiOpen: activeDockPanel === 'plan-ai',
    onAi: (button) => handleDockButtonClick('plan-ai', button, true),
    onStyle: onOpenCanvasTheme,
  });
  // A Board tab's board, for the cluster's Configure (plan-board.md "Configure").
  const configurableBoard = useConfigurableBoard();
  // Configure's screen (docs/specs/026-plan/plan-board.md "Configure"), over the board it sets up.
  const configuring = useBoardConfiguring();
  // Leaving the editor closes it, so it never reopens on the next visit.
  useEffect(() => () => setBoardConfiguring(false), []);
  const configuredElement =
    configuring && configurableBoard
      ? elements.find((e): e is ShapeElement => e.id === configurableBoard && e.type === 'shape')
      : undefined;
  // A Dashboard's, a Form tab's or a Session tab's page covers the canvas as a page, not an element.
  const elementCovers =
    canvasCovered &&
    tabPlanKind !== 'dashboard' &&
    tabPlanKind !== 'form' &&
    tabPlanKind !== 'session';
  const clusterInset = elementCovers
    ? COVERED_CLUSTER_INSET
    : canvasCovered && tabPlanKind === 'form' && !isMobile
      ? FORM_CLUSTER_INSET
      : NO_CLUSTER_INSET;
  // Plan's Timer and Vote, only for a board made for voting (or a session running), never on a Dashboard.
  const planVoting = usePlanVoting(elements, !!props.tabVote || !!props.sessionTools?.timer);
  const stripTools = sessionStripTools(planVoting);
  // On a phone beside the Session strip the Plan strip is one More Card Tools button (session-tools.md "The Session strip").
  const planStripFolded = isMobile && !!(props.sessionTools && stripTools);
  // Plan's card strip shows only while the tab has something that shows cards (items.md "The Plan strip").
  const tabShowsCards = useTabShowsCards(elements);
  // Beside the Session strip on a phone the AI button joins the folded Plan strip's menu, so a voting board's cluster
  // stays one row (docs/specs/026-plan/plan-ai.md "The button"). Only an editor has that menu (Card Types).
  const aiFolds = planStripFolded && tabShowsCards && !readOnly && !!tabPlanKind && !toolsInBar;
  // The card types the tab's boards take, so the palette greys out a card tile none would take (plan-mode.md).
  usePublishCardTypesTaken(elements);
  // Panel elements + their wiring live in useCanvasChromePanels.
  const {
    panelEls,
    explorerEl,
    collaborateEl,
    cardTypesPopoverEl,
    trashPopoverEl,
    planAiPopoverEl,
    sessionPopoverEl,
  } = useCanvasChromePanels({
    props,
    renameCurrent,
    stripTools,
    chromeHidden,
    isMobile,
    panelWiringFor,
    panelsOn,
  });

  // UI scale (docs/specs/007-editor/ui-scale.md): the bottom-right cluster is drawn at it, so the clearances around
  // it follow.
  const cornerScale = useUiScale('cornerButtons');
  const clusterX = clusterInset.x;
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
            ref={(el) => {
              cornerRefs.current[corner] = el;
            }}
            style={{
              ...(corner === 'bottom-right'
                ? { bottom: cornerBottomInset(corner, cornerScale) }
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
      {/* The empty-canvas hint is now a dismissible bottom banner
        (EmptyCanvasBanner), rendered by EditorView alongside the sign-in /
        theme banners rather than a centre-of-canvas card. */}

      {showIdentityPrompt ? (
        <IdentityPrompt
          participant={selfParticipant}
          projectName={projectName}
          lockedName={identityLockedName}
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
        alignGuides={snapGuides}
        allSnapTargets={snapTargets}
        distGuides={distGuides}
        marquee={marquee}
        tabThemeId={tabThemeId}
        wrapperRef={wrapperRef}
        mainSize={props.mainSize}
      />

      {/* Top-of-canvas floating chrome (docs/specs/008-canvas/canvas-and-palette.md): owner / role badge, the
        active editor-mode banner, multi-selection toolbar, session timer
        and vote banner — laid out as one non-overlapping stack. */}
      <TopCenterChrome {...props} />

      {/* The menu button (docs/specs/007-editor/toolbar-layout.md) opens the Explorer as a popover
        (zen hides it, the welcome flow doesn't). */}
      {!zenMode ? (
        <>
          {explorerMenuButton}
          {explorerEl}
        </>
      ) : null}
      {/* The Collaborate popover (docs/specs/012-collaboration/assigned-actions.md §5): it positions
        against the canvas, so it renders outside the corner layer. */}
      {zenMode ? null : collaborateEl}
      {zenMode ? null : cardTypesPopoverEl}
      {zenMode ? null : trashPopoverEl}
      {zenMode ? null : planAiPopoverEl}
      {/* The Session strip's popover, in Zen too, as its strip is (docs/specs/012-collaboration/session-tools.md). */}
      {sessionPopoverEl}

      {/* Corner panels (docs/specs/007-editor/panel-docking.md). Distributed into per-corner stack
        containers (with a free layer + snap guides) by `dockedLayer`; in zen they render inline.
        Each element carries its own visibility gate, so the welcome-flow / read-only / zen
        suppression is unchanged. */}
      {dockingActive ? dockedLayer : <>{panelEls.collaborate}</>}

      {/* Bottom-right cluster. Order, left to right: the Undo / Redo
        strip, the Session strip (Timer, Vote), the mode's own strip (Contents, Plan), the
        Collaborate button (only while the tab has a thread or an action), the Layers and
        Theme & Canvas strip, then the Zoom controls. The buttons open their panels as popovers
        above them (docs/specs/007-editor/editor-app.md). */}
      <div
        // Zen keeps the zoom controls as its one way back out.
        data-zoom-cluster=""
        data-region="controls"
        // Drawn at the UI scale, still 16px from the corner, or clear of a landscape notch.
        // Over a maximised or tab-filling board or Sheet it sits inside the element's frame, clear of its edge and its
        // scrollbar: in by the cover's padding and up past the scrollbar (docs/specs/026-plan/plan-board.md "Maximised
        // board").
        style={
          cornerScale === 1
            ? {
                right: atLeastInset(`${16 + clusterX}px`, 'right'),
                ...(clusterInset.y ? { bottom: 16 + clusterInset.y } : {}),
              }
            : {
                ...uiScaleStyle(cornerScale),
                right: atLeastInset(`${toSurfacePx(16 + clusterX, cornerScale)}px`, 'right'),
                bottom: toSurfacePx(16 + clusterInset.y, cornerScale),
              }
        }
        // On a phone the cluster stays one row (docs/specs/012-collaboration/session-tools.md "The Session
        // strip"): its buttons share the width there is, PHONE_CLUSTER_BUTTON_WIDTH, from 36px up to their
        // usual 44px (always 44px tall to tap), so Undo, the Session strip, Layers and Theme and Fit fill the
        // row on a 360px screen and up. It may still wrap, from the right, on a narrower one, so Undo is never
        // pushed off the screen.
        className={`pointer-events-none absolute bottom-4 right-4 z-[var(--z-panel)] flex items-center gap-2 phone:left-4 phone:flex-wrap phone:justify-end phone:gap-1.5 ${PHONE_CLUSTER_BUTTON_WIDTH} ${PHONE_TOOLBAR_ITEMS}`}
      >
        {welcomeOpen ? null : (
          <>
            {offscreenContent ? <OffscreenContentHint onBringBack={onFitToScreen} /> : null}
            {/* Undo / Redo: see UndoRedoClusterStrip. A Participant undoes its own changes too
              (docs/specs/013-workspace/share-roles.md). */}
            {!zenMode && !onSessionTab && (!readOnly || !!props.participantPalette) ? (
              <UndoRedoClusterStrip
                onUndo={onUndo}
                onRedo={onRedo}
                canUndo={canUndo}
                canRedo={canRedo}
              />
            ) : null}
            {/* The Session strip (docs/specs/012-collaboration/session-tools.md "The Session strip"): left of
              Layers, or of the mode's own strip. Kept in Zen: a running session is the one piece of
              chrome a facilitator still needs there: its Timer and Vote. */}
            {props.sessionTools && stripTools ? (
              <div className="contents">
                <SessionClusterStrip
                  timer={props.sessionTools.timer}
                  voteRunning={!!props.tabVote}
                  voteDotsLeft={
                    // A Participant votes too (docs/specs/013-workspace/share-roles.md), so it sees its dots left.
                    props.tabVote?.active && (!readOnly || props.takePart)
                      ? Math.max(
                          0,
                          props.tabVote.votesPerPerson -
                            votesSpentBy(props.tabVote, participantKey(selfParticipant)),
                        )
                      : null
                  }
                  voteReviewing={!!props.voteReview}
                  voteButtonRef={voteButtonRef}
                  canStart={stripCanStart(!!readOnly)}
                  offersTimer={stripTools.timer}
                  open={
                    activeDockPanel === 'session-timer' || activeDockPanel === 'session-vote'
                      ? activeDockPanel
                      : null
                  }
                  onToggle={(segment, button) => handleDockButtonClick(segment, button, true)}
                />
              </div>
            ) : null}
            {/* The AI button (docs/specs/026-plan/plan-ai.md "The button"): left of the Plan strip, on a Board,
              Sheet, Form or Dashboard tab. */}
            {!zenMode && tabPlanKind && !aiFolds && !toolsInBar ? (
              <PlanAiButton
                open={activeDockPanel === 'plan-ai'}
                onToggle={(button) => handleDockButtonClick('plan-ai', button, true)}
              />
            ) : null}
            {/* Card Types and the Trash (docs/specs/026-plan/item-types.md): one strip,
              while the tab has something that shows cards ("The Plan strip"). */}
            {!zenMode && tabShowsCards ? (
              <PlanCardsClusterStrip
                // Card Types is an editor's, as the Trash is (docs/specs/026-plan/item-types.md "The Card Types panel").
                types={
                  readOnly
                    ? undefined
                    : {
                        open: activeDockPanel === 'card-types',
                        onToggle: (button) => handleDockButtonClick('card-types', button, true),
                      }
                }
                folded={planStripFolded}
                ai={
                  aiFolds
                    ? {
                        open: activeDockPanel === 'plan-ai',
                        onToggle: (button) => handleDockButtonClick('plan-ai', button, true),
                      }
                    : undefined
                }
                // The Trash leads the strip for an editor, off a phone or in its folded menu (docs/specs/026-plan/items.md "Trash").
                trash={
                  !readOnly && (!isMobile || planStripFolded)
                    ? {
                        open: activeDockPanel === 'plan-trash',
                        onToggle: (button) => handleDockButtonClick('plan-trash', button, true),
                      }
                    : undefined
                }
              />
            ) : null}
            {/* Collaborate (docs/specs/012-collaboration/assigned-actions.md §5): before Layers, only while
              the tab has a comment thread or an action. A view-role visitor
              gets it too: they read threads and answer them. */}
            {!zenMode &&
            panelsOn.collaborate &&
            (commentRows.length > 0 || actionRows.length > 0) ? (
              <CollaborateClusterButton
                openCount={kindCounts('open', commentRows, actionRows).all}
                popoverOpen={activeDockPanel === 'collaborate'}
                onTogglePopover={(button) => handleDockButtonClick('collaborate', button, true)}
              />
            ) : null}
            {/* An open Form tab's Problems, left of Style, while it has any (FormProblemsButton). */}
            {!zenMode ? <FormProblemsButton /> : null}
            {/* Layers (docs/specs/006-project/layers.md) and the Theme & Canvas brush
              (docs/specs/011-theme/canvas-and-theme-dialog.md, its one entry point; read-only sessions
              pass no handler), one strip in every mode: see LayersThemeStrip. */}
            {!zenMode ? (
              <LayersThemeStrip
                onOpenTheme={toolsInBar ? undefined : onOpenCanvasTheme}
                onConfigure={
                  configurableBoard
                    ? () => {
                        setBoardConfiguring(!configuring);
                        track('Plan', 'Opened', 'BoardSettings');
                      }
                    : undefined
                }
              />
            ) : null}
            <ViewZoomControls
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onSetZoom={handleSetZoom}
              onFitToScreen={onFitToScreen}
              onToggleZen={onToggleZen}
              zenActive={zenMode}
              // View-only visitors have no palette (so no canvas-tool
              // dropdown); the zoom controls keep the enter button for them.
              zenEnterHere={readOnly}
              pinchOnly={isMobile}
            />
          </>
        )}
      </div>
      {configuredElement ? (
        <BoardConfigureDialog
          element={configuredElement}
          onClose={() => setBoardConfiguring(false)}
        />
      ) : null}
    </>
  );
}
