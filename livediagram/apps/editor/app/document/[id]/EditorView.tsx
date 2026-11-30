'use client';
import { PlanCardsHost } from '@/components/plan-cards/PlanCardsHost';
import { SendToPlanHost } from '@liveworkspace/workbench/components/send-to-plan/SendToPlanHost';
import { canCall, ItemCallHost } from '@liveworkspace/workbench/components/item-call/ItemCallHost';
import { canSendToPlan } from '@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry';
import { useKnowledgeSend } from '@/hooks/editor/useKnowledgeSend';

import { useAiSourceScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import dynamic from 'next/dynamic';
import { CommentBadgesContext } from '@liveworkspace/workbench/components/canvas/CommentBadgesContext';
import { SuppressElementIndicators } from '@liveworkspace/workbench/components/canvas/ElementIndicatorStyleContext';
import { EditorModeProvider } from '@/components/chrome/editor-mode/editor-mode-context';
import { NewVersionPrompt } from '@/components/chrome/NewVersionPrompt';
import { registerUnsavedWork } from '@liveworkspace/workbench/lib/unsaved-work';
import { useRegionCycle } from '@liveworkspace/workbench/hooks/ui/useRegionCycle';
import { useEffect } from 'react';
import { canvasSurface } from '@livediagram/document';
import { resolveViewBackdrop } from '@/lib/view-backdrop';
import { readDrawPattern } from '@/lib/whiteboard-dock-prefs';
import { CanvasSurfaceProvider } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { CanvasFinishProvider } from '@liveworkspace/workbench/components/canvas/CanvasFinishContext';
import { SketchFilterDefs } from '@liveworkspace/workbench/components/canvas/SketchFilterDefs';
import { ChangesetRevealContext } from '@/components/canvas/ChangesetRevealOverlay';
import { AgentFocusContext } from '@liveworkspace/workbench/components/canvas/AgentFocusOverlay';
import { ServiceStatusContext } from '@/lib/service-status-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { SheetLinksHost } from '@liveworkspace/workbench/components/sheet-links/SheetLinkedCharts';
import { track } from '@/lib/telemetry';
import { documentGrant } from '@/lib/api/document-grants';
import type { SheetLinkEvent } from '@liveworkspace/workbench/components/sheet-links/SheetLinkedCharts';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { EditorCanvasHost } from '@/components/canvas/EditorCanvasHost';
import { ConnectedTabHost } from '@/components/connect/ConnectedTabHost';
import { PresentationHost } from '@/components/canvas/PresentationHost';
import { CommunityBar } from '@/components/chrome/CommunityBar';
import { useAutoCopyParam } from '@liveworkspace/workbench/hooks/canvas/useAutoCopyParam';
import { documentIsPublic } from '@/lib/community-public';
import { useCommunityState } from '@/lib/community-state-store';
import { useCommunityEnabled } from '@livediagram/ui';
import { API_BASE } from '@/lib/api-client';
import { EmbedChrome } from '@/components/chrome/EmbedChrome';
import { WorkbenchReconnectLine } from '@/components/chrome/WorkbenchChrome';
import { editorViewFooter, editorViewHeader } from './editor-view-bars';
import {
  useEditorWalkthroughs,
  WalkthroughsLayer,
  WalkthroughsTools,
} from '@liveworkspace/walkthrough';

import { LandscapeBarsHandle } from '@/components/chrome/LandscapeBars';
import { useLandscapeBars } from '@/hooks/ui/useLandscapeBars';
import { SplitViewFrame } from '@/components/split/SplitViewFrame';
import { MakePlanSuggestion } from '@/components/canvas/MakePlanSuggestion';
import { maySuggestTo } from '@liveworkspace/workbench/components/suggest/suggest-gate';
import { BoardSceneNotice } from '@/components/canvas/BoardSceneNotice';
import { EditorModals } from '@/components/dialogs/EditorModals';
import { PollPromptSheet } from '@/components/panels/PollPromptSheet';
import { FocusInviteDialog } from '@liveworkspace/workbench/components/dialogs/FocusInviteDialog';
import { EditorTabDialogs } from '@/components/dialogs/EditorTabDialogs';
import { CollaboratorsHost } from '@/components/dialogs/CollaboratorsHost';
import { EditorElementDialogs } from '@/components/dialogs/EditorElementDialogs';
import { EditorContextMenuHost } from '@/components/palette/EditorContextMenuHost';
import { ReplayScope } from './ReplayScope';
import { EditorTours } from '@/components/tour/EditorTours';
import { EditorAnchoredPopovers } from '@/components/panels/EditorAnchoredPopovers';
import { ModifierHint } from '@/components/chrome/ModifierHintBanner';
import { loadEditorSearchPanel } from '@/lib/editor-deferred-code';
import { EditorPhotoImport } from '@/components/chrome/EditorPhotoImport';
import { useSignInToast } from '@liveworkspace/workbench/hooks/ui/useSignInToast';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { useEditorAccent } from '@/hooks/ui/useEditorAccent';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useEditorContext } from './EditorContext';
import { useSelectTab } from './useSelectTab';
import { UiScaleProvider } from '@liveworkspace/workbench/components/providers/ui-scale';
import { DockNamesProvider } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { useEditorUiScales } from '@liveworkspace/workbench/hooks/ui/useEditorUiScales';
// Each major area fails on its own and reports which one it was (docs/specs/017-telemetry/telemetry.md).
import { AreaErrorBoundary } from '@/components/primitives/AreaErrorBoundary';
import { QuickStyleHost } from '@/components/canvas/QuickStyleHost';
import { panelEnabled } from '@/lib/user-preferences';
import { EditorStartPanels } from '@/components/start/EditorStartPanels';
import { SnapshotsDoorProvider, useEditorSnapshotsDoor } from '@liveworkspace/snapshots/ui';
import {
  ApprovalBanner,
  ApprovalDoorProvider,
  useEditorApprovalDoor,
} from '@liveworkspace/explorer/approvals';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { apiTeamMembers } from '@/lib/api/team-people';
import {
  API_BASE as ITEM_API_BASE,
  apiFetch as itemApiFetch,
  apiHeaders as itemApiHeaders,
} from '@/lib/api/core';
import { useOfflineConversions } from '@/hooks/persistence/useOfflineConversion';
import { useVisibilityActions } from '@liveworkspace/workbench/components/chrome/useVisibilityActions';
import { DocumentAutomationsHost } from '@/components/automations/DocumentAutomationsHost';
import { useDocumentAutomations } from '@/components/automations/use-document-automations';

// Loaded when first drawn (docs/specs/016-platform/web-performance.md): search while it is open. Its code is
// fetched once the editor is idle (EDITOR_SURFACE_CODE), so opening it does not wait.
const EditorSearchPanel = dynamic(loadEditorSearchPanel, { ssr: false });

// Charts linked to a liveplanner sheet (docs/specs/009-elements/pie-chart.md): what this editor hands the shared host,
// stable so its context is too. The document's grant asks the plan to say when a Sheet changes; each event is its own
// literal telemetry call.
const sheetLinkGrantOf = async (itemId: string): Promise<string | null> =>
  (await documentGrant(itemId))?.grant ?? null;
const trackSheetLink = (event: SheetLinkEvent): void =>
  event === 'ChartSheetLink'
    ? track('Element', 'Changed', 'ChartSheetLink')
    : event === 'ChartBoardLink'
      ? track('Element', 'Changed', 'ChartBoardLink')
      : event === 'ChartMetricLink'
        ? track('Element', 'Changed', 'ChartMetricLink')
        : event === 'TableLiveLink'
          ? track('Element', 'Changed', 'TableLiveLink')
          : event === 'LiveDataFreeze'
            ? track('Element', 'Changed', 'LiveDataFreeze')
            : event === 'LiveDataUnfreeze'
              ? track('Element', 'Changed', 'LiveDataUnfreeze')
              : track('Element', 'Changed', 'ChartSheetUnlink');

// The editor's full view (header + canvas + tab bar + all dialogs),
// lifted out of editor-page.tsx. Every value/handler it needs is read
// from EditorContext (provided by the page), so the page no longer
// threads ~150 props through this JSX. The JSX is verbatim; only its
// scope changed from the page's locals to the destructured context.
export function EditorView() {
  const ctx = useEditorContext();
  // Offline Mode (docs/specs/006-document/offline-mode.md): a document saved only in this browser. Drives the
  // "Offline" header badge and hides server-only actions (Share).
  const isOffline = useIsOfflineDocument(ctx.documentId);
  // Snapshots (docs/specs/013-workspace/snapshots.md): the footer's button and dialog, for an Editor of the whole item.
  const snapshotsDoor = useEditorSnapshotsDoor({
    hydrated: ctx.hydrated,
    isOffline,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    isStructureReadOnly: ctx.isStructureReadOnly,
    level: ctx.can.level,
    itemId: ctx.documentId,
    selfId: ctx.selfParticipant?.id ?? null,
    shareCode: ctx.sessionShareCode,
    apiBase: ITEM_API_BASE,
    collection: 'documents',
    noun: 'canvas',
    apiFetch: itemApiFetch,
    apiHeaders: itemApiHeaders,
  });
  // Approvals (docs/specs/013-workspace/approvals.md): the header's badge, the approver's banner and the Share dialog's
  // Approval tab, for a signed-in account; asking and cancelling for an Editor of the whole canvas.
  const approvalDoor = useEditorApprovalDoor({
    hydrated: ctx.hydrated,
    isOffline,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    accountId: ctx.accountUserId ?? null,
    itemId: ctx.documentId,
    teamId: ctx.documentTeamId ?? null,
    level: ctx.can.level,
    isStructureReadOnly: ctx.isStructureReadOnly,
    shareCode: ctx.sessionShareCode,
    client: indexClient,
    noun: 'canvas',
    teamMembers: apiTeamMembers,
    snapshots: snapshotsDoor?.api ?? null,
    setShareOpen: ctx.setShareDialogOpen,
  });
  // A full page load the app starts itself (a stale build, a chunk recovery) waits for these edits
  // to be saved (docs/specs/016-platform/stale-builds.md).
  const { hasUnsavedChanges } = ctx;
  useEffect(() => registerUnsavedWork(hasUnsavedChanges), [hasUnsavedChanges]);
  // F6 moves between the header, palette, canvas, controls and tab bar (canvas-accessibility.md).
  useRegionCycle();
  // Which team the item is in, for every AI feature's source line (ai-keys.md "The source line").
  useAiSourceScope(ctx.documentTeamId ?? null, !!ctx.accountUserId);
  const {
    slideDeck,
    boardSceneInsert,
    activeId,
    activeTab,
    embedMode,
    // The app's surroundings, and the workbench session (docs/specs/013-workspace/blueprints/
    // workbench-embeds.md, Surface table).
    appChrome,
    workbench,
    quickStyleDeps,
    livePoll,
    focusInvite,
    livePresence,
    canvasTool,
    drag,
    esBoard,
    accountUserId,
    contextMenu,
    copying,
    documentId,
    formatSourceId,
    hydrated,
    isReadOnly,
    makeCopy,
    pendingDraw,
    connectSourceId,
    cancelConnect,
    sessionShareCode,
    renameTabNonce,
    tabs,
    zenMode,
    userPreferences,
    sessionCommunity,
  } = ctx;
  // The header badge follows the document's Community post (docs/specs/025-community/community.md).
  const communityState = useCommunityState(documentId);
  // The badge goes too while the Community is switched off (docs/specs/025-community/community.md).
  // Asked only while there is a listed post to badge, and never in an embed, so other opens make no request.
  const communityOn = useCommunityEnabled(API_BASE, communityState === 'listed' && appChrome);
  // `?copy=1` from the Community's Make a Copy (docs/specs/025-community/community.md).
  useAutoCopyParam({
    hydrated,
    sessionShareCode,
    // The author's own post copies nothing: their bar offers Edit Your Document instead.
    community: sessionCommunity !== null && !sessionCommunity.ownDocumentId,
    makeCopy,
  });
  // UI scale (docs/specs/007-editor/ui-scale.md): desktop only, and a dragged Settings slider's patch wins.
  const { uiScales, isMobileViewport } = useEditorUiScales(userPreferences);

  const selectTab = useSelectTab();
  // Send to Knowledge Base (docs/specs/013-workspace/send-to-knowledge.md): who may send is Send to Plan's rule.
  const knowledgeSummariser = useKnowledgeSend({
    documentId: documentId ?? '',
    teamId: ctx.documentTeamId ?? null,
    activeTab,
    imageContext: ctx.imageContext,
    enabled:
      ctx.authLoaded &&
      hydrated &&
      !!documentId &&
      canSendToPlan({
        signedIn: !!accountUserId,
        offline: isOffline,
        embed: !appChrome,
        community: sessionCommunity !== null,
      }),
  });
  // Automations (docs/specs/013-workspace/automations.md): the footer's Tools row and the screen, for an Editor of the
  // whole canvas; the gate for one who must sign in or sync first.
  const automations = useDocumentAutomations(ctx, isOffline, selectTab);
  // Contextual command palette for the SearchPanel "Actions" group (docs/specs/008-canvas/canvas-and-palette.md):
  // selection-aware command list + dispatcher, built off the same editor
  // actions the menus use. Empty (undefined items) for view-only sessions.
  // Retarget the brand-* accent (buttons, rings, focus) to the active tab's
  // theme so the editor chrome matches the document (docs/specs/011-theme/canvas-and-theme-dialog.md).
  // One look in both editor modes (docs/specs/007-editor/editor-modes.md "One look"), so the accent
  // follows the tab's theme in Draw mode too.
  useEditorAccent(activeTab.theme);
  // The viewer's own light / dark chrome (docs/specs/007-editor/editor-app.md). Read here because the
  // Default theme resolves through it — see the canvas surface below.
  const { appearance } = useAppearance();
  // The guest sign-in toast (docs/specs/014-identity/sign-in-encouragement.md), delayed into the session. Its dismiss
  // key is the banner's it replaced, so whoever closed that stays rid of it.
  useSignInToast({
    dismissKey: 'livediagram:signin-banner-dismissed:v1',
    accountUserId,
    appChrome,
    hidden: zenMode,
  });
  const backdrop = resolveViewBackdrop(
    activeTab,
    { mode: ctx.editorMode.mode, drawPattern: readDrawPattern(userPreferences) },
    appearance,
  );

  // Whether the document shows as public on Community, for the header's share state.
  const headerCommunity = documentIsPublic({
    communityOn,
    ownPostState: communityState,
    communitySession: sessionCommunity !== null,
  });

  // A phone held sideways folds the header and the tab bar (docs/specs/007-editor/editor-app.md "A phone
  // held sideways"); a rename asked for elsewhere shows them first, so its field can take the focus.
  const landscapeBars = useLandscapeBars([renameTabNonce]);

  // The site header and the tab bar (editor-view-bars.tsx). Side by side (docs/specs/007-editor/split-view.md)
  // lays them across both panes.
  // Walkthroughs (docs/specs/012-collaboration/walkthroughs.md): their row in the footer's Tools and the layer over the canvas.
  const walkthroughs = useEditorWalkthroughs({
    itemId: ctx.documentId,
    hydrated: ctx.hydrated,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    offline: isOffline,
    phone: isMobileViewport,
    tabScope: ctx.sessionTabScope,
    apiBase: ITEM_API_BASE,
    apiFetch: itemApiFetch,
    apiHeaders: itemApiHeaders,
    self: ctx.selfParticipant,
    shareCode: ctx.sessionShareCode,
    viewport: ctx.viewport,
    tabs: ctx.tabs,
    activeTab: ctx.activeId,
    selectTab,
    selectionStore: ctx.selectionStore,
    deck: ctx.slideDeck,
  });
  // The Share legend's Offline stop takes the canvas offline, after Take Offline's confirm, for the person whose
  // Explorer menu would offer it: one who may share it (owner or joined team member), not through a link or the
  // Community, and not already offline (hooks/persistence/useOfflineItemMenu.tsx).
  const offlineOwnerId =
    ctx.selfParticipant?.id === 'self' ? null : (ctx.selfParticipant?.id ?? null);
  const { takeOffline, syncToCloud } = useOfflineConversions(offlineOwnerId);
  const onTakeOffline =
    ctx.canShareDocument &&
    !isOffline &&
    !sessionShareCode &&
    !sessionCommunity &&
    offlineOwnerId &&
    documentId
      ? () =>
          void takeOffline({ id: documentId, name: ctx.documentName?.trim() || 'Untitled canvas' })
      : undefined;
  // Its other stops (useVisibilityActions), for the same person: Private syncs an offline canvas, Team opens the
  // Explorer panel's Change Folder on it, Everyone opens Share on the Community tab.
  const canvasName = ctx.documentName?.trim() || 'Untitled canvas';
  const visibilityActions = useVisibilityActions({
    manage: Boolean(
      ctx.canShareDocument &&
      !sessionShareCode &&
      !sessionCommunity &&
      offlineOwnerId &&
      documentId,
    ),
    offline: isOffline,
    team: !!ctx.documentTeamId,
    community: !!headerCommunity,
    sync: documentId ? () => void syncToCloud({ id: documentId, name: canvasName }) : undefined,
    openShare: () => ctx.setShareDialogOpen(true),
    // Where the Community is off the dialog has no such tab and opens on Passes.
    openCommunity: () => ctx.openShareOn('app'),
  });
  const header = editorViewHeader(ctx, {
    isOffline,
    onTakeOffline,
    visibilityActions,
    headerCommunity,
    isMobileViewport,
    landscapeShown: landscapeBars.shown,
  });
  const footer = editorViewFooter(ctx, {
    isOffline,
    selectTab,
    landscapeShown: landscapeBars.shown,
  });

  // The bars handle, at the canvas's top-right corner: only on a phone held sideways (CSS), and only
  // where there are bars to fold (not in zen, an embed, the workbench frame or a
  // running presentation).
  const landscapeBarsHandle =
    header && footer && slideDeck.presentingAt === null ? (
      <LandscapeBarsHandle shown={landscapeBars.shown} onToggle={landscapeBars.toggle} />
    ) : null;

  return (
    // Which paper the canvas is, for every element that carries no colour of
    // its own (docs/specs/007-editor/editor-app.md). Read HERE, above both the canvas and the element
    // menus, so a swatch in a menu can't disagree with the shape it describes.
    // Subscribing to the appearance is what re-renders this on a mode switch:
    // a Default tab's paper is the viewer's, not the tab's.
    <DocumentAutomationsHost {...automations}>
      <SnapshotsDoorProvider door={snapshotsDoor}>
        <ApprovalDoorProvider door={approvalDoor}>
          <SelectionStoreProvider store={ctx.selectionStore}>
            {/* Charts linked to a liveplanner sheet (docs/specs/009-elements/pie-chart.md): read for the canvas and the
            element menu, which both sit inside. */}
            <SheetLinksHost
              elements={activeTab.elements}
              itemId={documentId}
              canEdit={ctx.can.level === 'edit' && !isReadOnly}
              commit={ctx.commitElements}
              tick={ctx.tickElements}
              grantOf={sheetLinkGrantOf}
              ready={ctx.authLoaded && ctx.hydrated}
              onTrack={trackSheetLink}
              noun="canvas"
            >
              {/* Send to Plan (liveworkspace/docs/specs/004-index/send-to-plan.md): the chips' sends and the picker. */}
              <SendToPlanHost
                app="livediagram"
                itemId={ctx.authLoaded && hydrated ? documentId : null}
                tabId={activeId}
                title={canvasName}
                share={sessionShareCode ? { code: sessionShareCode } : null}
                knowledge={knowledgeSummariser}
                enabled={canSendToPlan({
                  signedIn: !!accountUserId,
                  offline: isOffline,
                  embed: !appChrome,
                  community: sessionCommunity !== null,
                })}
              />
              {/* Diagrams and Plans (docs/specs/013-workspace/make-plan-cards.md): Make Plan Cards and the plan's offers. */}
              <PlanCardsHost
                itemId={ctx.authLoaded && hydrated ? documentId : null}
                tabId={activeId}
                tabName={activeTab.name}
                title={canvasName}
                elements={activeTab.elements}
                enabled={canSendToPlan({
                  signedIn: !!accountUserId,
                  offline: isOffline,
                  embed: !appChrome,
                  community: sessionCommunity !== null,
                })}
                canEdit={ctx.can.level === 'edit' && !isReadOnly}
              />
              {/* Start a Call Here (liveworkspace/docs/specs/004-index/item-calls.md): the Call button's item, and
                  Meetings in Tools. */}
              <ItemCallHost
                app="livediagram"
                itemId={ctx.authLoaded && hydrated ? documentId : null}
                title={canvasName}
                share={sessionShareCode ? { code: sessionShareCode } : null}
                signedIn={!!accountUserId}
                enabled={canCall({
                  offline: isOffline,
                  embed: !appChrome,
                  community: sessionCommunity !== null,
                })}
              />
              <ViewportStoreProvider store={ctx.viewport}>
                <CanvasSurfaceProvider surface={canvasSurface(backdrop.backgroundColor)}>
                  {/* The active tab's finish (docs/specs/008-canvas/finish.md), for the menus and panels; each
                canvas provides its own tab's again. */}
                  <CanvasFinishProvider finish={activeTab.finish}>
                    {/* The wobble Sketch palette tiles are drawn through (palette-tile-finish.ts). */}
                    <SketchFilterDefs />
                    <UiScaleProvider value={uiScales}>
                      <DockNamesProvider value={userPreferences?.dockButtonNames !== false}>
                        <EditorModeProvider value={ctx.editorMode}>
                          {/* Side by side tabs (docs/specs/007-editor/split-view.md): the editor, and another
                        tab of the document live beside it when one has been dragged to the right. */}
                          <SplitViewFrame
                            // The Community bar leads the header, so the whole header layer starts below it and it spans both panes
                            // side by side (liveworkspace/docs/specs/022-interface-design/blueprints/action-parity.md "Where it sits").
                            header={
                              sessionCommunity && appChrome && hydrated ? (
                                <>
                                  <CommunityBar
                                    community={sessionCommunity}
                                    onMakeCopy={() => void makeCopy()}
                                    copying={copying}
                                  />
                                  {header}
                                </>
                              ) : (
                                header
                              )
                            }
                            footer={footer}
                          >
                            {(headerInColumn, footerInColumn, splitShowing) => (
                              <div
                                // The open tab's editor mode, for the e2e helpers (e2e/fixtures.ts).
                                data-editor-mode={ctx.editorMode.mode}
                                className="flex h-dvh flex-col"
                              >
                                {/* Arrow click-to-connect hint (docs/specs/008-canvas/canvas-and-palette.md): shown while the gesture
            is armed so the user knows the next shape click connects, and
            gives a click target to cancel (clicking empty canvas also
            cancels). */}
                                {connectSourceId !== null ? (
                                  <div className="pointer-events-none fixed inset-x-0 top-16 z-[var(--z-modal)] flex justify-center">
                                    <button
                                      type="button"
                                      onClick={cancelConnect}
                                      className="pointer-events-auto flex items-center gap-2 rounded-full border border-brand-300 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 shadow-sm transition hover:bg-brand-100 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-200"
                                    >
                                      <span className="text-optical-line">
                                        Click a shape to connect the arrow
                                      </span>
                                      <span
                                        className="text-optical-line text-brand-300"
                                        aria-hidden
                                      >
                                        |
                                      </span>
                                      <span className="text-optical-line text-brand-700 dark:text-brand-300">
                                        Cancel
                                      </span>
                                    </button>
                                  </div>
                                ) : null}
                                {/* The approver's banner above the corner card's zero-height layer, so the card floats below it and
                                  never over its buttons (approvals.md "Where it sits"). */}
                                <ApprovalBanner />
                                {headerInColumn}
                                <AreaErrorBoundary area="TabDialogs">
                                  <EditorTabDialogs />
                                </AreaErrorBoundary>
                                <AreaErrorBoundary area="Collaborators">
                                  <CollaboratorsHost />
                                </AreaErrorBoundary>
                                {/* At the canvas's top edge, under the header and any Community bar. */}
                                {landscapeBarsHandle}
                                <AreaErrorBoundary
                                  area="Canvas"
                                  fallback="panel"
                                  fallbackClassName="flex-1"
                                >
                                  {/* The room's live service states, for bound shapes' badges (docs/specs/009-elements/live-status.md). */}
                                  <ServiceStatusContext.Provider value={ctx.serviceStatuses}>
                                    {/* The outlines relayed changesets draw (docs/specs/024-agents/agent-changesets.md). */}
                                    <ChangesetRevealContext.Provider value={ctx.changesetReveals}>
                                      {/* The focus rings of the agents present (docs/specs/024-agents/agent-presence.md). */}
                                      <AgentFocusContext.Provider value={ctx.agentFocusByElement}>
                                        {/* No comment badges for a viewer in an embed (docs/specs/013-workspace/embeds.md). */}
                                        <CommentBadgesContext.Provider
                                          value={!(embedMode && isReadOnly) && !sessionCommunity}
                                        >
                                          {/* Indicators are editor chrome: an embed never draws them (docs/specs/008-canvas/element-indicators.md). */}
                                          {/* A connected tab's page stands in the canvas's place (connected-tabs.md), once a visitor's name prompt (drawn by the canvas host) is answered. */}
                                          {ctx.activeTabConnected && !ctx.identityOnlyScreenOpen ? (
                                            <ConnectedTabHost />
                                          ) : (
                                            <SuppressElementIndicators when={embedMode}>
                                              {/* Watch It Built's demo, drawn in for the canvas only (watch-it-built.md). */}
                                              <ReplayScope>
                                                <EditorCanvasHost />
                                              </ReplayScope>
                                            </SuppressElementIndicators>
                                          )}
                                        </CommentBadgesContext.Provider>
                                      </AgentFocusContext.Provider>
                                    </ChangesetRevealContext.Provider>
                                  </ServiceStatusContext.Provider>
                                </AreaErrorBoundary>
                                {/* Presenting (docs/specs/012-collaboration/presentation-mode.md) renders over everything and takes the keyboard.
            Nothing at all when no deck is running. */}
                                <AreaErrorBoundary area="Presentation">
                                  <PresentationHost />
                                </AreaErrorBoundary>
                                {embedMode ? (
                                  // Embed chrome (docs/specs/013-workspace/embeds.md): the link-out badge + a minimal tab
                                  // switcher replace the full TabBar. Same selection clears as
                                  // the TabBar's onSelect so element state never leaks across a
                                  // tab switch.
                                  <EmbedChrome
                                    tabs={tabs}
                                    activeId={activeId}
                                    shareCode={sessionShareCode}
                                    onSelectTab={selectTab}
                                  />
                                ) : null}
                                {workbench ? (
                                  // The workbench's Reconnect line; its Open in livediagram sits in the tab bar.
                                  <WorkbenchReconnectLine
                                    workbenchName={workbench.workbenchName}
                                    ended={workbench.ended}
                                  />
                                ) : null}
                                {footerInColumn}
                                {/* Quick style panel (docs/specs/008-canvas/quick-style-panel.md): the most-used style choices beside
                a selection. Stands down in zen / embeds / presenting and while an
                element menu is open, which is the complete home of every setting. */}
                                <AreaErrorBoundary area="QuickStyle">
                                  <QuickStyleHost
                                    deps={quickStyleDeps}
                                    hidden={
                                      // Not beside another tab (docs/specs/007-editor/split-view.md): half a window has
                                      // no room for it next to the selection.
                                      splitShowing ||
                                      zenMode ||
                                      embedMode ||
                                      // Off in Settings (docs/specs/007-editor/user-preferences.md); style memory stays.
                                      !panelEnabled(userPreferences, 'quickStylePanelEnabled') ||
                                      (contextMenu !== null && contextMenu.mode !== 'canvas')
                                    }
                                  />
                                </AreaErrorBoundary>
                                {ctx.searchOpen ? (
                                  <AreaErrorBoundary area="Search">
                                    <EditorSearchPanel />
                                  </AreaErrorBoundary>
                                ) : null}
                                {/* Live poll (docs/specs/012-collaboration/live-poll.md). The prompt is shown to EVERY participant
            including view-role; the results panel unlocks once you've
            responded (or if you're the host). Both vanish with the poll —
            nothing here is persisted. */}
                                <PollPromptSheet
                                  // Keyed on the poll so a second poll starts with a clean free-text
                                  // box rather than inheriting the first one's half-typed answer.
                                  key={livePoll.poll?.id ?? 'no-poll'}
                                  // Asked of whoever may answer (docs/specs/013-workspace/share-roles.md): a Viewer only looks.
                                  poll={
                                    ctx.can.takePart && livePoll.poll && !livePoll.myAnswer
                                      ? livePoll.poll
                                      : null
                                  }
                                  onAnswer={livePoll.answerPoll}
                                />
                                {/* Bring Focus (docs/specs/012-collaboration/bring-focus.md). A dialog like the poll prompt above, and for
            the same reason: it is a question addressed to you, not a status
            line. Shown to view-role visitors too. */}
                                <FocusInviteDialog
                                  from={
                                    focusInvite.invite
                                      ? (livePresence.find((p) => p.id === focusInvite.invite!.from)
                                          ?.name ?? 'Someone')
                                      : null
                                  }
                                  onAccept={focusInvite.acceptFocus}
                                  onDismiss={focusInvite.dismissFocus}
                                />
                                <AreaErrorBoundary area="Modals">
                                  {/* In the replay's scope, so the Tab Style dialog shows the look Watch It Built is showing. */}
                                  <ReplayScope>
                                    <EditorModals />
                                  </ReplayScope>
                                </AreaErrorBoundary>
                                <AreaErrorBoundary area="Popovers">
                                  <EditorAnchoredPopovers />
                                </AreaErrorBoundary>
                                <AreaErrorBoundary area="ContextMenu">
                                  <ReplayScope>
                                    <EditorContextMenuHost />
                                  </ReplayScope>
                                </AreaErrorBoundary>
                                <AreaErrorBoundary area="ElementDialogs">
                                  <EditorElementDialogs />
                                </AreaErrorBoundary>
                                {/* Interactive editor tour (docs/specs/007-editor/editor-tour.md): renders nothing unless the /new
            wizard's "Show me around" handoff flag is pending. */}
                                <AreaErrorBoundary area="Tour">
                                  <EditorTours />
                                </AreaErrorBoundary>

                                {/* What a pasted board brought across (docs/specs/020-import-export/board-scene.md). */}
                                <BoardSceneNotice
                                  notice={boardSceneInsert.notice}
                                  onClose={boardSceneInsert.dismissNotice}
                                />
                                {/* Make These a Plan (liveworkspace/docs/specs/016-notifications/suggestions.md): in the
                                    notice slot, after the paste notice. */}
                                <MakePlanSuggestion
                                  itemId={ctx.authLoaded && hydrated ? documentId : null}
                                  allowed={maySuggestTo({
                                    level: ctx.can.level,
                                    readOnly: isReadOnly,
                                    signedIn: !!accountUserId,
                                    offline: isOffline,
                                    embed: !appChrome,
                                    community: sessionCommunity !== null,
                                  })}
                                  elements={activeTab.elements}
                                />
                                <EditorStartPanels />

                                {/* Modifier hint (docs/specs/008-canvas/canvas-and-palette.md, docs/specs/021-event-storming/event-storming.md): names what holding Shift does
            right now, and offers the Alt insert-between gesture while a note is
            on the move. Suppressed while a mode banner owns the top slot. */}
                                <ModifierHint
                                  readOnly={isReadOnly}
                                  drag={drag}
                                  esBoard={esBoard}
                                  elements={activeTab.elements}
                                  hasElements={activeTab.elements.length > 0}
                                  suppressed={
                                    canvasTool === 'format' ||
                                    formatSourceId !== null ||
                                    pendingDraw !== null
                                  }
                                />

                                <EditorPhotoImport />

                                {/* An editor older than the server's document format offers a reload, once its edits
              are saved (docs/specs/016-platform/new-version-prompt.md). */}
                                <NewVersionPrompt hasUnsavedChanges={ctx.hasUnsavedChanges} />
                              </div>
                            )}
                          </SplitViewFrame>
                        </EditorModeProvider>
                      </DockNamesProvider>
                    </UiScaleProvider>
                  </CanvasFinishProvider>
                </CanvasSurfaceProvider>
                <WalkthroughsLayer walkthroughs={walkthroughs} />
                <WalkthroughsTools walkthroughs={walkthroughs} />
              </ViewportStoreProvider>
            </SheetLinksHost>
          </SelectionStoreProvider>
        </ApprovalDoorProvider>
      </SnapshotsDoorProvider>
    </DocumentAutomationsHost>
  );
}
