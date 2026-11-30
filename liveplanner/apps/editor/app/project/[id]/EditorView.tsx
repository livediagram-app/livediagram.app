'use client';
import { ViewAsDiagramHost } from '@/components/plan-diagram/ViewAsDiagramHost';
import { SendToPlanHost } from '@liveworkspace/workbench/components/send-to-plan/SendToPlanHost';
import { canCall, ItemCallHost } from '@liveworkspace/workbench/components/item-call/ItemCallHost';
import { canSendToPlan } from '@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry';
import { maySuggestTo } from '@liveworkspace/workbench/components/suggest/suggest-gate';
import { WriteUpSuggestion } from '@/components/plan/WriteUpSuggestion';

import { useAiSourceScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { CanvasFocusProvider } from '@/hooks/canvas/useCanvasFocus';
import dynamic from 'next/dynamic';
import { CommentBadgesContext } from '@liveworkspace/workbench/components/canvas/CommentBadgesContext';
import { SuppressElementIndicators } from '@/components/canvas/ElementIndicatorStyleContext';
import { NewVersionPrompt } from '@/components/chrome/NewVersionPrompt';
import { registerUnsavedWork } from '@liveworkspace/workbench/lib/unsaved-work';
import { useRegionCycle } from '@liveworkspace/workbench/hooks/ui/useRegionCycle';
import { useEffect, useMemo } from 'react';
import { canvasSurface } from '@liveplanner/project';
import { resolveViewBackdrop } from '@/lib/view-backdrop';
import { CanvasPatternContext } from '@/components/canvas/canvas-pattern-context';
import { CanvasSurfaceProvider } from '@/components/canvas/CanvasSurfaceContext';
import { CanvasFinishProvider } from '@liveworkspace/workbench/components/canvas/CanvasFinishContext';
import { SketchFilterDefs } from '@liveworkspace/workbench/components/canvas/SketchFilterDefs';
import { ChangesetRevealContext } from '@/components/canvas/ChangesetRevealOverlay';
import { AgentFocusContext } from '@/components/canvas/AgentFocusOverlay';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { EditorCanvasHost } from '@/components/canvas/EditorCanvasHost';
import { ConnectedTabHost } from '@/components/connect/ConnectedTabHost';
import { PlanProvider } from '@/components/plan/PlanContext';
import {
  CardThreadsProvider,
  ThreadCountsProvider,
} from '@/components/plan/threads/CardThreadsContext';
import { useCardThreadsValue } from '@/components/plan/threads/useCardThreadsValue';
import { FormBoardContext } from '@/components/forms/form-board-context';
import { useFormBoardValue } from '@/hooks/forms/useFormBoardValue';
import { SheetsProviders } from '@/hooks/sheets/sheet-comments-context';
import { EmbedChrome } from '@/components/chrome/EmbedChrome';
import { WorkbenchReconnectLine } from '@/components/chrome/WorkbenchChrome';

import { LandscapeBarsHandle } from '@/components/chrome/LandscapeBars';
import { useLandscapeBars } from '@/hooks/ui/useLandscapeBars';
import { SplitViewFrame } from '@/components/split/SplitViewFrame';
import { EditorModals } from '@/components/dialogs/EditorModals';
import { EditorTabDialogs } from '@/components/dialogs/EditorTabDialogs';
import { CollaboratorsHost } from '@/components/dialogs/CollaboratorsHost';
import { EditorElementDialogs } from '@/components/dialogs/EditorElementDialogs';
import { EditorContextMenuHost } from '@/components/palette/EditorContextMenuHost';
import { EditorTours } from '@/components/tour/EditorTours';
import { EditorAnchoredPopovers } from '@/components/panels/EditorAnchoredPopovers';
import { ModifierHint } from '@liveworkspace/workbench/components/chrome/ModifierHintBanner';
import { loadEditorSearchPanel } from '@/lib/editor-deferred-code';
import { useIsOfflineProject } from '@/hooks/persistence/useIsOfflineProject';
import { useOfflineConversions } from '@/hooks/persistence/useOfflineConversion';
import { useVisibilityActions } from '@liveworkspace/workbench/components/chrome/useVisibilityActions';
import { SnapshotsDoorProvider } from '@liveworkspace/snapshots/ui';
import {
  ApprovalBanner,
  ApprovalDoorProvider,
  useEditorApprovalDoor,
} from '@liveworkspace/explorer/approvals';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { apiTeamMembers } from '@/lib/api/team-people';
import { PlanAutomationsHost } from '@/components/automations/PlanAutomationsHost';
import { PendingStarterRules } from '@/components/automations/PendingStarterRules';
import { useEditorAccent } from '@/hooks/ui/useEditorAccent';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useEditorContext } from './EditorContext';
import { CalendarFeedHost } from '@/components/calendar-feed/CalendarFeedHost';
import { boardIdsOnTab } from '@/components/roadmap/roadmap-gate';
import { RoadmapHost } from '@/components/roadmap/RoadmapHost';
import { EmailIntakeHost } from '@/components/email-intake/EmailIntakeHost';
import { renderEditorHeader, renderEditorTabBar } from './EditorViewBars';
import {
  useEditorWalkthroughs,
  WalkthroughsLayer,
  WalkthroughsTools,
} from '@liveworkspace/walkthrough';
import { useWalkthroughHideable } from '@/lib/walkthrough-hideable';
import {
  API_BASE as WALKTHROUGHS_API_BASE,
  apiFetch as walkthroughsFetch,
  apiHeaders as walkthroughsHeaders,
} from '@/lib/api/core';
import {
  useCanvasPattern,
  useEditorAutomations,
  useEditorSnapshots,
  useEditorCalendarFeed,
  useEditorRoadmap,
  useEditorEmailIntake,
  useHeaderCommunity,
  useSignInToast,
} from './editor-view-hooks';
import { useSelectTab } from './useSelectTab';
import { UiScaleProvider } from '@liveworkspace/workbench/components/providers/ui-scale';
import { DockNamesProvider } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { CursorsDrawnContext } from '@liveworkspace/workbench/hooks/collab/useHideCursors';
import { planHidesCursors } from '@/lib/plan-cursors';
import { useEditorUiScales } from '@liveworkspace/workbench/hooks/ui/useEditorUiScales';
// Each major area fails on its own and reports which one it was (docs/specs/017-telemetry/telemetry.md).
import { AreaErrorBoundary } from '@/components/primitives/AreaErrorBoundary';
import { EditorStartPanels } from '@/components/start/EditorStartPanels';
import { PlanSheetsArea } from '@/components/plan/PlanSheetsArea';

// Loaded when first drawn (docs/specs/016-platform/web-performance.md): search while it is open. Its code is
// fetched once the editor is idle (EDITOR_SURFACE_CODE), so opening it does not wait.
const EditorSearchPanel = dynamic(loadEditorSearchPanel, { ssr: false });
// Only a Community link's view draws it, so it stays off every other open's first load.
const CommunityBar = dynamic(
  () => import('@liveworkspace/community-ui/community-bar').then((m) => m.CommunityBar),
  { ssr: false },
);

// The editor's full view (header + canvas + tab bar + all dialogs),
// lifted out of editor-page.tsx. Every value/handler it needs is read
// from EditorContext (provided by the page), so the page no longer
// threads ~150 props through this JSX. The JSX is verbatim; only its
// scope changed from the page's locals to the destructured context.

// Before the plan's statuses are read (Write It Up's check then finds nothing done).
const NO_STATUS_PHASES: ReadonlyMap<string, string> = new Map();
export function EditorView() {
  const ctx = useEditorContext();
  // Offline Mode (docs/specs/006-project/offline-mode.md): a project saved only in this browser. Drives the
  // "Offline" header badge and hides server-only actions (Share).
  const isOffline = useIsOfflineProject(ctx.projectId);
  // A card's comment threads (docs/specs/026-plan/items.md "Comments"): their own context, so a thread write
  // re-renders the open card panel alone, and the faces' counts through the thread store.
  const cardThreadsValue = useCardThreadsValue({
    threads: ctx.cardThreads,
    projectId: ctx.projectId,
    projectName: ctx.projectName,
    ownerId: ctx.selfParticipant.id,
    self: ctx.plan.context.self,
    selfKey: ctx.voteSelfId,
    canComment: ctx.cardThreadsAccess.canComment,
    isEditor: ctx.cardThreadsAccess.isEditor,
    openCard: ctx.plan.context.openItem,
    announce: ctx.plan.context.announce,
  });
  // A full page load the app starts itself (a stale build, a chunk recovery) waits for these edits
  // to be saved (docs/specs/016-platform/stale-builds.md).
  const { hasUnsavedChanges } = ctx;
  useEffect(() => registerUnsavedWork(hasUnsavedChanges), [hasUnsavedChanges]);
  // F6 moves between the header, palette, canvas, controls and tab bar (canvas-accessibility.md).
  useRegionCycle();
  // Which team the item is in, for every AI feature's source line (ai-keys.md "The source line").
  useAiSourceScope(ctx.projectTeamId ?? null, !!ctx.accountUserId);
  const {
    activeId,
    activeTab,
    embedMode,
    // The app's surroundings, and the workbench session (docs/specs/013-workspace/blueprints/
    // workbench-embeds.md, Surface table).
    appChrome,
    workbench,
    drag,
    accountUserId,
    copying,
    projectName,
    hydrated,
    isReadOnly,
    makeCopy,
    sessionShareCode,
    renameTabNonce,
    tabs,
    userPreferences,
    sessionCommunity,
  } = ctx;
  // A Community link's `?copy=1` (editor-view-hooks), and whether the plan is public, for the Share button's colour.
  const headerCommunity = useHeaderCommunity(ctx);
  // UI scale (docs/specs/007-editor/ui-scale.md): desktop only, and a dragged Settings slider's patch wins.
  const { uiScales, isMobileViewport } = useEditorUiScales(userPreferences);

  const selectTab = useSelectTab();
  // A board's Form strip (docs/specs/030-forms/forms.md "On the board"): the forms feeding the open tab.
  const formBoard = useFormBoardValue({
    tabs,
    activeTabId: activeTab.id,
    projectId: ctx.projectId,
    ownerId: ctx.selfParticipant.id,
    share: ctx.sessionShareCode,
    online: !isOffline,
    canShare: ctx.can.level === 'edit',
    openTab: selectTab,
  });
  // Contextual command palette for the SearchPanel "Actions" group (docs/specs/008-canvas/canvas-and-palette.md):
  // selection-aware command list + dispatcher, built off the same editor
  // actions the menus use. Empty (undefined items) for view-only sessions.
  // Retarget the brand-* accent (buttons, rings, focus) to the active tab's
  // theme so the editor chrome matches the project (docs/specs/011-theme/canvas-and-theme-dialog.md).
  // One look in both editor modes (docs/specs/007-editor/editor-modes.md "One look"), so the accent
  // follows the tab's theme in Draw mode too.
  useEditorAccent(activeTab.theme);
  // The viewer's own light / dark chrome (docs/specs/007-editor/editor-app.md). Read here because the
  // Default theme resolves through it — see the canvas surface below.
  const { appearance } = useAppearance();
  // The guest sign-in toast, delayed into the session (editor-view-hooks).
  useSignInToast(ctx);
  const backdrop = resolveViewBackdrop(activeTab, appearance);
  const cursorsDrawn = !planHidesCursors(activeTab);
  // One value while the style holds, so the covers reading it stay quiet as the editor re-renders.
  const canvasPattern = useCanvasPattern(activeTab, backdrop);

  // A phone held sideways folds the header and the tab bar (docs/specs/007-editor/editor-app.md "A phone
  // held sideways"); a rename asked for elsewhere shows them first, so its field can take the focus.
  const landscapeBars = useLandscapeBars([renameTabNonce]);

  // The site header and the tab bar, its footer (EditorViewBars), or null where they are hidden.
  // Walkthroughs (docs/specs/012-collaboration/walkthroughs.md): their row in the footer's Tools and the layer over the canvas.
  // What Hide From Recording can pick on the tab showing: its cards and widgets as well as canvas elements.
  const walkthroughHideable = useWalkthroughHideable(activeTab, ctx.plan.context.items?.size ?? 0);
  const walkthroughs = useEditorWalkthroughs({
    itemId: ctx.projectId,
    hydrated: ctx.hydrated,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    offline: isOffline,
    phone: isMobileViewport,
    tabScope: ctx.sessionTabScope,
    apiBase: WALKTHROUGHS_API_BASE,
    apiFetch: walkthroughsFetch,
    apiHeaders: walkthroughsHeaders,
    self: ctx.selfParticipant,
    shareCode: ctx.sessionShareCode,
    viewport: ctx.viewport,
    tabs: ctx.tabs,
    activeTab: ctx.activeId,
    selectTab,
    selectionStore: ctx.selectionStore,
    hideable: walkthroughHideable,
  });
  // The Share legend's Offline stop takes the plan offline, after Take Offline's confirm, for the person whose
  // Explorer menu would offer it: one who may share it (owner or joined team member), not through a link or the
  // Community, and not already offline (hooks/persistence/useOfflineItemMenu.tsx).
  const offlineOwnerId = ctx.selfParticipant.id === 'self' ? null : ctx.selfParticipant.id;
  const { takeOffline, syncToCloud } = useOfflineConversions(offlineOwnerId);
  const projectId = ctx.projectId;
  const onTakeOffline =
    ctx.canShareProject &&
    !isOffline &&
    !sessionShareCode &&
    !sessionCommunity &&
    offlineOwnerId &&
    projectId
      ? () => void takeOffline({ id: projectId, name: projectName?.trim() || 'Untitled plan' })
      : undefined;
  // Its other stops (useVisibilityActions), for the same person: Private syncs an offline plan, Team opens the
  // Explorer panel's Change Folder on it, Everyone opens Share on the Community tab (Passes where the Community is off).
  const visibilityActions = useVisibilityActions({
    manage: Boolean(
      ctx.canShareProject && !sessionShareCode && !sessionCommunity && offlineOwnerId && projectId,
    ),
    offline: isOffline,
    team: !!ctx.projectTeamId,
    community: !!headerCommunity,
    sync: projectId
      ? () => void syncToCloud({ id: projectId, name: projectName?.trim() || 'Untitled plan' })
      : undefined,
    openShare: () => ctx.setShareDialogOpen(true),
    openCommunity: () => ctx.openShareOn('app'),
  });
  const header = renderEditorHeader(ctx, {
    isOffline,
    headerCommunity,
    onTakeOffline,
    visibilityActions,
  });
  const footer = renderEditorTabBar(ctx, { selectTab, barsShown: landscapeBars.shown });
  // The bars handle, at the canvas's top-right corner: only on a phone held sideways (CSS), and only
  // where there are bars to fold (not in zen, an embed or the workbench frame).
  const landscapeBarsHandle =
    header && footer ? (
      <LandscapeBarsHandle shown={landscapeBars.shown} onToggle={landscapeBars.toggle} />
    ) : null;

  // Automations' scope and gate (editor-view-hooks).
  const { automationsScope, automationsGate } = useEditorAutomations(ctx, isOffline);
  const snapshotsDoor = useEditorSnapshots(ctx, isOffline);
  // Approvals (docs/specs/013-workspace/approvals.md): the corner card's badge, the approver's banner and the Share
  // dialog's Approval tab, for a signed-in account; asking and cancelling for an Editor of the whole plan.
  const approvalDoor = useEditorApprovalDoor({
    hydrated: ctx.hydrated,
    isOffline,
    embedMode: ctx.embedMode,
    workbench: ctx.workbench,
    accountId: accountUserId ?? null,
    itemId: ctx.projectId,
    teamId: ctx.projectTeamId ?? null,
    level: ctx.can.level,
    isStructureReadOnly: ctx.isStructureReadOnly,
    shareCode: ctx.sessionShareCode,
    client: indexClient,
    noun: 'plan',
    teamMembers: apiTeamMembers,
    snapshots: snapshotsDoor?.api ?? null,
    setShareOpen: ctx.setShareDialogOpen,
  });
  // Subscribe to Calendar's scope: the tab menu's row (editor-view-hooks).
  const { calendarFeedScope, calendarFeedGate } = useEditorCalendarFeed(ctx, isOffline);
  // Publish Roadmap's scope (its Tools row; the dialog picks the tab), and the active tab's boards (Email to Board's).
  const roadmapScope = useEditorRoadmap(ctx, isOffline);
  const roadmapHasBoards = useMemo(
    () => tabs.some((t) => boardIdsOnTab(t.elements).length > 0),
    [tabs],
  );
  const roadmapBoards = useMemo(() => boardIdsOnTab(activeTab.elements), [activeTab.elements]);
  // Email to Board's scope: the tab menu's row, on the same boards (editor-view-hooks).
  const { emailIntakeScope, emailIntakeGate } = useEditorEmailIntake(ctx, isOffline);

  const view = (
    // Which paper the canvas is, for every element that carries no colour of
    // its own (docs/specs/007-editor/editor-app.md). Read HERE, above both the canvas and the element
    // menus, so a swatch in a menu can't disagree with the shape it describes.
    // Subscribing to the appearance is what re-renders this on a mode switch:
    // a Default tab's paper is the viewer's, not the tab's.
    // Only a Dashboard draws participant cursors (plan-cursors.ts), so only there do Settings, the Collaborators
    // modal and search offer Hide Participant Cursors (docs/specs/012-collaboration/collaborator-enhancements.md).
    // The snapshots door stands outside Automations: a Revert to Snapshot step lists the plan's snapshots through it.
    <SnapshotsDoorProvider door={snapshotsDoor}>
      <PlanAutomationsHost
        scope={automationsScope}
        plan={ctx.plan.context}
        gate={automationsGate}
        signedIn={!!accountUserId}
      >
        {/* A template's starter rules, once the plan it made can hold them (plan-templates.md "Starter rules"). */}
        <PendingStarterRules tabId={tabs[0]?.id} projectId={ctx.projectId} offline={isOffline} />
        <CalendarFeedHost scope={calendarFeedScope} gate={calendarFeedGate}>
          <RoadmapHost
            scope={roadmapScope}
            hasBoards={roadmapHasBoards}
            activeTabId={activeTab.id}
            itemTypes={ctx.plan.context?.itemTypes}
          >
            <EmailIntakeHost
              scope={emailIntakeScope}
              gate={emailIntakeGate}
              boardIds={roadmapBoards}
            >
              <CursorsDrawnContext.Provider value={cursorsDrawn}>
                <SelectionStoreProvider store={ctx.selectionStore}>
                  {/* Send to Plan (liveworkspace/docs/specs/004-index/send-to-plan.md): the chips' sends and the picker. */}
                  <SendToPlanHost
                    app="liveplanner"
                    itemId={ctx.authLoaded && hydrated ? ctx.projectId : null}
                    tabId={activeId}
                    title={projectName?.trim() || 'Untitled plan'}
                    share={sessionShareCode ? { code: sessionShareCode } : null}
                    enabled={canSendToPlan({
                      signedIn: !!accountUserId,
                      offline: isOffline,
                      embed: !appChrome,
                      community: sessionCommunity !== null,
                    })}
                  />
                  {/* Write It Up (liveworkspace/docs/specs/016-notifications/suggestions.md): a done card's decision
                      offered to the team's knowledgebase, in the notice slot. */}
                  <WriteUpSuggestion
                    itemId={ctx.authLoaded && hydrated ? ctx.projectId : null}
                    allowed={maySuggestTo({
                      level: ctx.can.level,
                      readOnly: isReadOnly,
                      signedIn: !!accountUserId,
                      offline: isOffline,
                      embed: !appChrome,
                      community: sessionCommunity !== null,
                    })}
                    planTitle={projectName?.trim() || 'Untitled plan'}
                    items={ctx.plan.context?.items}
                    statusPhases={ctx.plan.context?.statusPhases ?? NO_STATUS_PHASES}
                    practiceIds={ctx.plan.context?.practiceIds}
                    tabId={activeId}
                  />
                  {/* Start a Call Here (liveworkspace/docs/specs/004-index/item-calls.md): the Call button's item, and
                      Meetings in Tools. */}
                  <ItemCallHost
                    app="liveplanner"
                    itemId={ctx.authLoaded && hydrated ? ctx.projectId : null}
                    title={projectName?.trim() || 'Untitled plan'}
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
                      {/* The canvas style, for the pages that cover the canvas and must draw its motion themselves. */}
                      <CanvasPatternContext.Provider value={canvasPattern}>
                        {/* The active tab's finish (docs/specs/008-canvas/finish.md), for the menus and panels; each
              canvas provides its own tab's again. */}
                        <CanvasFinishProvider finish={activeTab.finish}>
                          {/* The wobble Sketch palette tiles are drawn through (palette-tile-finish.ts). */}
                          <SketchFilterDefs />
                          {/* Plan boards and cards, and the dialogs that draw them (exports), read the items and
              their actions here (docs/specs/026-plan/plan-board.md). */}
                          <PlanProvider value={ctx.plan.context}>
                            <ThreadCountsProvider value={ctx.cardThreads.store}>
                              <CardThreadsProvider value={cardThreadsValue}>
                                <FormBoardContext.Provider value={formBoard}>
                                  {/* The sheets bridge, and cell comments (docs/specs/029-sheets/sheet.md "Cell comments"): every Sheet
                opens its cells' threads through the editor's one comment popover. */}
                                  <SheetsProviders
                                    bridge={ctx.sheetsBridge}
                                    openComments={ctx.openComments}
                                    openId={ctx.commentThreadOpenId}
                                    openCell={ctx.commentThreadOpenCell}
                                    canComment={ctx.can.takePart}
                                  >
                                    <CanvasFocusProvider value={ctx.focusBounds}>
                                      <UiScaleProvider value={uiScales}>
                                        <DockNamesProvider
                                          value={userPreferences?.dockButtonNames !== false}
                                        >
                                          {/* Side by side tabs (docs/specs/007-editor/split-view.md): the editor, and another
                      tab of the project live beside it when one has been dragged to the right. */}
                                          <SplitViewFrame
                                            // The Community bar leads the header, so the whole header layer starts below it and it spans both panes
                                            // side by side (liveworkspace/docs/specs/022-interface-design/blueprints/action-parity.md "Where it sits").
                                            header={
                                              sessionCommunity && appChrome && hydrated ? (
                                                <>
                                                  <CommunityBar
                                                    community={sessionCommunity}
                                                    own={
                                                      sessionCommunity.ownProjectId
                                                        ? {
                                                            href: `/project/${encodeURIComponent(sessionCommunity.ownProjectId)}`,
                                                            label: 'Edit Your Plan',
                                                          }
                                                        : null
                                                    }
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
                                            {(headerInColumn, footerInColumn) => (
                                              <div className="flex h-dvh flex-col">
                                                {/* The approver's banner, a strip across the top, above the corner
                                                card's zero-height layer so the card floats below it, never over its
                                                buttons (approvals.md "Where it sits"). */}
                                                <ApprovalBanner />
                                                {headerInColumn}
                                                <AreaErrorBoundary area="TabDialogs">
                                                  <EditorTabDialogs />
                                                </AreaErrorBoundary>
                                                {/* View As Diagram (docs/specs/026-plan/view-as-diagram.md): a Board tab drawn in livediagram. */}
                                                <AreaErrorBoundary area="TabDialogs">
                                                  <ViewAsDiagramHost
                                                    enabled={
                                                      ctx.authLoaded &&
                                                      hydrated &&
                                                      canSendToPlan({
                                                        signedIn: !!accountUserId,
                                                        offline: isOffline,
                                                        embed: !appChrome,
                                                        community: sessionCommunity !== null,
                                                      })
                                                    }
                                                  />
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
                                                  {/* The outlines relayed changesets draw (docs/specs/024-agents/agent-changesets.md). */}
                                                  <ChangesetRevealContext.Provider
                                                    value={ctx.changesetReveals}
                                                  >
                                                    {/* The focus rings of the agents present (docs/specs/024-agents/agent-presence.md). */}
                                                    <AgentFocusContext.Provider
                                                      value={ctx.agentFocusByElement}
                                                    >
                                                      {/* No comment badges for a viewer in an embed (docs/specs/013-workspace/embeds.md),
                                                nor for a Community visitor (docs/specs/025-community/community.md). */}
                                                      <CommentBadgesContext.Provider
                                                        value={
                                                          !(embedMode && isReadOnly) &&
                                                          !sessionCommunity
                                                        }
                                                      >
                                                        {/* Indicators are editor chrome: an embed never draws them (docs/specs/008-canvas/element-indicators.md). */}
                                                        {/* A connected tab's page stands in the board's place (connected-tabs.md). */}
                                                        {ctx.activeTabConnected &&
                                                        !ctx.identityOnlyScreenOpen ? (
                                                          <ConnectedTabHost />
                                                        ) : (
                                                          <SuppressElementIndicators
                                                            when={embedMode}
                                                          >
                                                            <EditorCanvasHost />
                                                          </SuppressElementIndicators>
                                                        )}
                                                      </CommentBadgesContext.Provider>
                                                    </AgentFocusContext.Provider>
                                                  </ChangesetRevealContext.Provider>
                                                  {ctx.plan.openItemId ||
                                                  ctx.plan.editingType ||
                                                  ctx.plan.requiredFields ? (
                                                    // Its own boundary: a card that fails to draw must not take the board
                                                    // with it (load-recovery.md "Offline"), and closes (PlanSheetsArea).
                                                    <PlanSheetsArea plan={ctx.plan} />
                                                  ) : null}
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
                                                  // The workbench's Reconnect line; its Open in liveplanner sits in the tab bar.
                                                  <WorkbenchReconnectLine
                                                    workbenchName={workbench.workbenchName}
                                                    ended={workbench.ended}
                                                  />
                                                ) : null}
                                                {footerInColumn}
                                                {ctx.searchOpen ? (
                                                  <AreaErrorBoundary area="Search">
                                                    <EditorSearchPanel />
                                                  </AreaErrorBoundary>
                                                ) : null}
                                                <AreaErrorBoundary area="Modals">
                                                  <EditorModals />
                                                </AreaErrorBoundary>
                                                <AreaErrorBoundary area="Popovers">
                                                  <EditorAnchoredPopovers />
                                                </AreaErrorBoundary>
                                                <AreaErrorBoundary area="ContextMenu">
                                                  <EditorContextMenuHost />
                                                </AreaErrorBoundary>
                                                <AreaErrorBoundary area="ElementDialogs">
                                                  <EditorElementDialogs />
                                                </AreaErrorBoundary>
                                                {/* Interactive editor tour (docs/specs/007-editor/editor-tour.md): renders nothing unless the /new
          wizard's "Show me around" handoff flag is pending. */}
                                                <AreaErrorBoundary area="Tour">
                                                  <EditorTours />
                                                </AreaErrorBoundary>

                                                <EditorStartPanels />

                                                {/* Modifier hint (docs/specs/008-canvas/canvas-and-palette.md): names what holding Shift does
          right now. Suppressed while a mode banner owns the top slot. */}
                                                <ModifierHint
                                                  readOnly={isReadOnly}
                                                  drag={drag}
                                                  elements={activeTab.elements}
                                                  hasElements={activeTab.elements.length > 0}
                                                />

                                                {/* An editor older than the server's project format offers a reload, once its edits
            are saved (docs/specs/016-platform/new-version-prompt.md). */}
                                                <NewVersionPrompt
                                                  hasUnsavedChanges={ctx.hasUnsavedChanges}
                                                />
                                              </div>
                                            )}
                                          </SplitViewFrame>
                                        </DockNamesProvider>
                                      </UiScaleProvider>
                                    </CanvasFocusProvider>
                                  </SheetsProviders>
                                </FormBoardContext.Provider>
                              </CardThreadsProvider>
                            </ThreadCountsProvider>
                          </PlanProvider>
                        </CanvasFinishProvider>
                      </CanvasPatternContext.Provider>
                    </CanvasSurfaceProvider>
                    <WalkthroughsLayer walkthroughs={walkthroughs} />
                    <WalkthroughsTools walkthroughs={walkthroughs} />
                  </ViewportStoreProvider>
                </SelectionStoreProvider>
              </CursorsDrawnContext.Provider>
            </EmailIntakeHost>
          </RoadmapHost>
        </CalendarFeedHost>
      </PlanAutomationsHost>
    </SnapshotsDoorProvider>
  );
  // The approvals door around the whole view: the corner card's badge, the banner and the Share dialog read it.
  return <ApprovalDoorProvider door={approvalDoor}>{view}</ApprovalDoorProvider>;
}
