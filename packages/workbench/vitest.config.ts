import { defineProject } from '@liveworkspace/vitest-config';

// Node stays the DEFAULT environment, as in the editors: a test that renders a hook or component
// opts in per file with a `// @vitest-environment jsdom` docblock
// (docs/specs/003-system-architecture/testing.md in each product).
// Held at 100% file by file (per-glob thresholds, so neither is averaged away by the rest of the package, which has
// no gate yet): the shared Contents both livedocuments and livedesign mount, its sidebar and the hook behind it
// (docs/specs/007-editor/pages-mode.md "Contents" in each). The editors' door tests drive them with real pages; these
// gates keep the package's own tests covering every branch. A new file joins the list on the commit that adds it.
const HELD_AT_100 = [
  // From new to first edit (liveworkspace/docs/specs/011-workbench/first-edit.md, Work Tracker 1436): the name tray,
  // the name card's store and the empty-canvas card every editor shows.
  'src/lib/name-card.ts',
  'src/components/chrome/NameTray.tsx',
  'src/components/canvas/EmptyCanvasCard.tsx',
  // Action parity (liveworkspace/docs/specs/022-interface-design/action-parity.md; Work Tracker 1434): the Keyboard
  // list's In Every App section, the item verbs' command names and the deleted card every editor binds.
  'src/lib/shortcut-sections.ts',
  'src/lib/item-command-names.ts',
  'src/components/chrome/TrashedCard.tsx',
  // The chosen rail row's label in a start panel, read at AA on its tint (each product's start spec, "Rail").
  'src/components/start/start-chosen-ink.ts',
  // Organise in Tab Folder, the list and the folder colour (each product's 006 tab-folders.md, Work Tracker 1328).
  'src/components/chrome/TabFolderDialog.tsx',
  'src/components/chrome/TabFolderList.tsx',
  'src/components/chrome/FolderColourButton.tsx',
  // The one tab menu every editor binds (action-parity.md "The tab menu", Work Tracker 1442).
  'src/components/chrome/TabMenu.tsx',
  'src/components/chrome/tab-menu-rows.tsx',
  'src/components/chrome/folder-colour.ts',
  'src/components/dialogs/OrganiseDialogFrame.tsx',
  // Request Access, the requester's side (liveworkspace/docs/specs/004-index/request-access.md "On screen"; Work
  // Tracker 1137 and 1308).
  'src/components/request-access/**',
  // Charts linked to a liveplanner sheet, the editors' one copy (each reader app's 009-elements pie-chart.md, Work
  // Tracker 940 and 1133).
  'src/components/sheet-links/sheet-links.ts',
  'src/components/sheet-links/sheet-link-signal.ts',
  'src/components/sheet-links/useSheetLinkedCharts.ts',
  'src/components/sheet-links/SheetLinkedCharts.tsx',
  'src/components/sheet-links/SheetLinkSection.tsx',
  'src/components/sheet-links/LinkSheetDialog.tsx',
  // Live data from a plan's boards and metrics, and the series picked (liveworkspace/docs/specs/004-index/live-data.md,
  // Work Tracker 1368).
  'src/components/sheet-links/PlanDataFields.tsx',
  'src/components/sheet-links/SeriesChips.tsx',
  'src/lib/relative-now.ts',
  // The editors' one preferences store: load, merge, write and save (liveworkspace/docs/specs/011-workbench/
  // editor-preferences.md, Work Tracker 1414).
  'src/lib/preferences/**',
  // Deleting an unused picture (each canvas product's 009-elements images.md).
  'src/lib/unused-image-choice.ts',
  'src/lib/unused-image-prompt.ts',
  'src/hooks/editor/useUnusedImagePrompt.ts',
  // Which side a menu flyout opens on (each product's 008-canvas canvas-and-palette.md, Work Tracker 961).
  'src/components/primitives/menu-flyout-side.ts',
  // The Picker's one face, its reel and strip (each canvas product's 012-collaboration picker.md, Work Tracker 1506).
  'src/components/canvas/picker/**',
  // A live embed's rules (liveworkspace/docs/specs/004-index/live-embeds.md, Work Tracker 930).
  'src/components/live-embed/live-embed-target.ts',
  'src/components/live-embed/live-embed-slots.ts',
  'src/components/live-embed/live-embed-ticket.ts',
  'src/components/live-embed/live-embed-words.ts',
  'src/components/live-embed/live-poster.ts',
  'src/components/live-embed/choose-live-embed.ts',
  'src/components/live-embed/useLiveEmbedFrame.ts',
  // Every AI feature's source line in an editor (ai-keys.md "The source line").
  'src/components/ai/WorkbenchAiSource.tsx',
  'src/components/ai/ai-source-scope.ts',
  'src/components/canvas/PageContentsList.tsx',
  'src/components/canvas/PageContentsSidebar.tsx',
  // The left sidebars' width: the steps, the store and the handle (liveworkspace/docs/specs/011-workbench/
  // sidebar-width.md, Work Tracker 1439).
  'src/lib/sidebar-width.ts',
  'src/hooks/ui/useSidebarWidth.ts',
  'src/hooks/ui/useContentsSidebarWidth.ts',
  'src/components/canvas/SidebarResizeHandle.tsx',
  'src/components/canvas/ContentsSummary.tsx',
  'src/components/canvas/PageRowMenu.tsx',
  'src/lib/editor-arrival.ts',
  'src/lib/editor-path.ts',
  'src/lib/guard-run.ts',
  'src/lib/room-presence.ts',
  // Sends held before the room client exists (each product's collab-race-hardening.md, Work Tracker 1263).
  'src/lib/pre-room-outbox.ts',
  'src/hooks/ui/usePageContents.ts',
  // Pages mode's pages and Contents' pictures, shared by livedesign, livedocuments and liveknowledge (Work Tracker
  // 1589).
  'src/hooks/editor/usePagesMode.ts',
  'src/hooks/ui/usePageThumbnails.ts',
  'src/components/canvas/arrow-view-parts.tsx',
  'src/lib/editor-search/build-search-results.ts',
  'src/lib/api/core.ts',
  'src/lib/api/tab-delta-save.ts',
  'src/lib/api/tab-drafts.ts',
  'src/lib/api/tab-draft-store.ts',
  // The last seen copy a cloud item warm-opens from (Work Tracker 890).
  'src/lib/api/last-seen-copies.ts',
  'src/lib/api/last-seen-store.ts',
  'src/lib/api/last-seen-follower.ts',
  'src/hooks/persistence/useLastSeenFollow.ts',
  'src/lib/warm-open.ts',
  // The deferred-auth provider, whose bridge mounts as its code lands (Work Tracker 960).
  'src/components/providers/auth-provider.tsx',
  // The tab title an editor route holds (offline-mode.md "The tab title" in each product).
  'src/hooks/editor/useBrowserTabTitle.ts',
  'src/lib/api/tab-saved.ts',
  'src/hooks/persistence/useTabDrafts.ts',
  'src/lib/api/xhr-fetch.ts',
  'src/components/start/StartPanel.tsx',
  'src/lib/canvas-backgrounds.ts',
  'src/lib/tab-looks.ts',
  'src/lib/editor-viewport-defaults.ts',
  // A lane's gutter strip (docs/specs/009-elements/lane.md), drawn by livediagram's and liveplanner's canvases.
  'src/components/canvas/LaneGutterStrip.tsx',
  'src/components/canvas/upright-title.ts',
  'src/components/canvas/label-align.ts',
  'src/components/dialogs/export-tab-dialog.tsx',
  'src/lib/tab-export-name.ts',
  'src/hooks/ui/useEditorUiScales.ts',
  'src/hooks/ui/useSignInNudge.ts',
  'src/hooks/ui/useSignInToast.ts',
  'src/hooks/ui/useBackOutOnRestore.ts',
  'src/hooks/persistence/useResolveSelf.ts',
  'src/hooks/canvas/useCanvasSurfaceGestures.ts',
  'src/hooks/canvas/useFocusCanvasOnMount.ts',
  // The selection toolbar's placement every editor's FloatingToolbar and SelectionPopover share
  // (docs/specs/008-canvas/canvas-performance.md "A gesture frame never reads layout after writing it").
  'src/hooks/canvas/useEdgeAwarePlacement.ts',
  // Escape on a start panel with the focus outside it (start-diagramming.md "Search", Work Tracker 1026).
  'src/components/start/useStartEscape.ts',
  // A toolbar moving without resizing, and the menu box's room beside the strip (toolbar-layout.md, Work Tracker
  // 1027 and 1038).
  'src/lib/watch-move.ts',
  'src/components/chrome/useMenuCardRoom.ts',
  // A selection toolbar re-placing as an obstacle arrives (Work Tracker 1032).
  'src/hooks/canvas/toolbar-obstacle.ts',
  // The menu box's uncapped edge (Work Tracker 1038).
  'src/components/canvas/menu-join.tsx',
  'src/components/chrome/menu-card-form.ts',
  // The dot-vote overlay livediagram and liveplanner both mount (docs/specs/012-collaboration/session-tools.md).
  'src/components/canvas/ElementVoteOverlay.tsx',
  'src/components/canvas/VoteStepper.tsx',
  'src/components/canvas/VoteDot.tsx',
  'src/components/canvas/vote-badge.ts',
  // The assigned-action pieces the four editors kept as near-copies (assigned-actions.md, Work Tracker 1250).
  'src/components/dialogs/AssignActionAssigneePicker.tsx',
  'src/hooks/collab/team-member-rows.ts',
  'src/hooks/collab/useAssigneeOptions.ts',
  'src/components/panels/ActionPopover.tsx',
  // An image picker's gallery in its spaces (liveworkspace/docs/specs/006-media/media.md "Team galleries").
  'src/components/panels/PickerGallerySections.tsx',
  'src/components/panels/collaborate/CollaborateRows.tsx',
  'src/lib/identity-fill.ts',
  // The new version prompt all five editors bind (docs/specs/016-platform/new-version-prompt.md).
  'src/components/chrome/NewVersionPrompt.tsx',
  'src/hooks/ui/useNewerEditorLive.ts',
  // A changed name or colour said to the room live, in four editors (liveworkspace accounts.md "Profiles").
  'src/hooks/collab/useAnnounceSelf.ts',
  'src/lib/live-editor-build.ts',
  // Round 12: editor copies the products held byte for byte, one home each.
  'src/hooks/collab/useFollowMe.ts',
  // The header, its visibility pill and the Settings host every editor carried a copy of.
  'src/components/chrome/EditorHeader.tsx',
  'src/components/dialogs/EditorSettingsDialog.tsx',
  'src/lib/preferences-local-only.ts',
  // The account control and the Settings panel host, the last of the header's five copies.
  'src/components/chrome/AuthControls.tsx',
  'src/components/dialogs/settings/settings-panel-host.tsx',
  // Settings › Profile's identity card, its avatar the person's own picture (Work Tracker 905).
  'src/components/dialogs/settings/SettingsIdentityRow.tsx',
  // The selection lock held until the holder's change lands, and the holds on our saves it reads, in every editor
  // (docs/specs/007-editor/editor-app.md "Held until the holder's change lands", Work Tracker 862).
  'src/lib/own-writes.ts',
  'src/lib/selection-write-hold.ts',
  'src/lib/remote-selection.ts',
  'src/components/comments/CommentMarks.tsx',
  // The palette's Icons category, icons and stickers in one (docs/specs/008-canvas/canvas-and-palette.md "Icons
  // category" in each editor).
  'src/components/palette/IconsCategoryTab.tsx',
  // The tab drag the side by side drop zone answers, ended however the drag ends, a drop into a tab folder included
  // (docs/specs/007-editor/split-view.md "Opening", Work Tracker 1223).
  'src/lib/tab-drag-store.ts',
  'src/components/chrome/useTabReorderDrag.ts',
  // A disclosure's open state remembered per browser: livediagram's optional palette groups, BPMN first
  // (livediagram docs/specs/007-editor/toolbar-layout.md "Optional groups", Work Tracker 973).
  'src/hooks/ui/useStoredOpen.ts',
  'src/components/primitives/AccordionSection.tsx',
  // A text colour picker's readability row and the swatch it judges, in livediagram, livedocuments and livedesign
  // (docs/specs/004-interface-design/colour-picker.md "Reading on its ground", Work Tracker 1108).
  'src/components/colour/ContrastHint.tsx',
  'src/components/colour/useJudgedSwatch.ts',
  // The open and the unload flush every editor bound a copy of (each product's 006-*/offline-mode.md and
  // per-tab-storage.md "Saving", Work Tracker 1243).
  'src/hooks/persistence/useIdentityBootstrapCore.ts',
  'src/hooks/persistence/useUnloadFlushCore.ts',
  'src/lib/load-progress.ts',
  // The modifier hint, the start-again tray and the category bar every editor carried a copy of (Work Tracker 1217).
  'src/components/chrome/ModifierHintBanner.tsx',
  'src/components/start/StartAgainTray.tsx',
  'src/components/palette/CategoryBar.tsx',
  // The category flyout, its side panel and their keyboard, every editor's one copy (Work Tracker 1261).
  'src/components/palette/CategoryBarFlyout.tsx',
  'src/components/palette/CategoryFlyout.tsx',
  'src/components/palette/CategoryFlyoutSide.tsx',
  'src/components/palette/category-flyout-items.tsx',
  'src/components/palette/category-flyout-keys.ts',
  'src/components/palette/category-flyout-kit.ts',
  // The view across an import's undo and redo, every editor's one copy (each editor's 008-canvas
  // canvas-and-palette.md "Undoing an import brings its view back", Work Tracker 1247).
  'src/lib/import-undo-view.ts',
  'src/hooks/canvas/useImportUndoView.ts',
  // The editor's door to Inbox notices (liveworkspace/docs/specs/004-index/inbox-notices.md, Work Tracker 1309).
  'src/components/chrome/useEditorInbox.tsx',
  // The Tab Style dialog the five editors kept as near-copies, one home with each editor's profile
  // (liveworkspace/docs/specs/011-workbench/tab-style.md).
  'src/components/dialogs/tab-style/*.{ts,tsx}',
  // Mixed-direction text painted a line at a time in the shared label editor
  // (liveworkspace/docs/specs/011-workbench/label-editor.md, Work Tracker 1188).
  'src/components/label-editor/rich-text-lines.ts',
  // The label toolbar kept inside the screen at every edge (label-editor.md "The toolbar", Work Tracker 1313).
  'src/components/label-editor/useLabelToolbarPlacement.ts',
  'src/lib/clamp-to-viewport.ts',
  // The Sync gate a tool opens on an item kept Offline, every editor's one copy (each app's offline-mode.md, the
  // platform's automations.md "Who may do what").
  'src/components/dialogs/SyncGateDialog.tsx',
  // Connect as tabs in every Send to picker: its row and its words
  // (liveworkspace/docs/specs/004-index/connected-tabs.md "Linked from a Send to", Work Tracker 1429).
  'src/components/link-tabs/LinkTabsOption.tsx',
  'src/components/link-tabs/link-tabs-words.ts',
  // Send to Plan: the picker, its entries, the chips' store and the words read as a card
  // (liveworkspace/docs/specs/004-index/send-to-plan.md, Work Tracker 1365).
  'src/components/send-to-plan/article-send-dom.ts',
  'src/components/send-to-plan/article-send-press.ts',
  'src/components/send-to-plan/article-sent.ts',
  'src/components/send-to-plan/send-cards.ts',
  'src/components/send-to-plan/send-memory.ts',
  'src/components/send-to-plan/send-menu-item.tsx',
  'src/components/send-to-plan/send-store.ts',
  'src/components/send-to-plan/press-hold.ts',
  'src/components/send-to-plan/send-to-plan-entry.ts',
  // The selection menu in an article's writing (liveworkspace/docs/specs/004-index/send-to-plan.md "The selection menu",
  // Work Tracker 1462).
  'src/components/selection-menu/article-selection-menu.ts',
  'src/components/selection-menu/selection-clipboard.ts',
  'src/components/selection-menu/selection-menu-store.ts',
  'src/components/selection-menu/SelectionMenu.tsx',
  'src/components/send-to-plan/send-words.ts',
  // Send to Diagram (liveworkspace/docs/specs/004-index/send-to-diagram.md, Work Tracker 1393).
  'src/components/send-to-diagram/**',
  'src/components/send-to-plan/SendPlanList.tsx',
  'src/components/send-to-plan/SendToPlanButton.tsx',
  'src/components/send-to-plan/SendToPlanDialog.tsx',
  'src/components/send-to-plan/SendToPlanHost.tsx',
  'src/components/send-to-plan/SendWordsButton.tsx',
  'src/components/send-to-plan/sent-card-indicator.ts',
  'src/components/send-to-plan/SentChip.tsx',
  'src/components/send-to-plan/ThreadSendToPlan.tsx',
  // An Ask AI answer sent on (liveworkspace/docs/specs/020-ask/ask.md "Sending an answer on", Work Tracker 1433).
  'src/components/send-to-plan/AnswerSendActions.tsx',
  'src/components/send-to-plan/answer-items.ts',
  // The Table dialog's controls and the text style glyphs, the editors' one copy (each editor's 008-canvas
  // canvas-and-palette.md "The Table dialog").
  'src/components/dialogs/TableSettings.tsx',
  'src/components/palette/text-style-icons.tsx',
  // The element rows dialogs and the Resources dialog, the editors' one copy (each editor's 008-canvas
  // canvas-and-palette.md "A category that opens a dialog" and element-menu-quick-bar.md "Resources").
  'src/components/dialogs/ElementRowsDialogs.tsx',
  'src/components/dialogs/ElementResourcesDialog.tsx',
  // A hovered page layout placed through the path a press takes, livedocuments' and livedesign's one copy
  // (011-workbench/page-layout-preview.md, Work Tracker 1507).
  'src/lib/page-layout-preview.ts',
  'src/lib/layout-preview-settle.ts',
];

export default defineProject({
  // The editors compile this package's JSX with the automatic runtime (Next's default, no React
  // import in scope), so a test that renders a component is transformed the same way.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    // Unmount rendered trees after each test: a tree left mounted when jsdom is torn down crashes a
    // later file in the same worker. The shared setup file says why in full.
    setupFiles: ['@liveworkspace/vitest-config/react-cleanup'],
    coverage: {
      thresholds: Object.fromEntries(
        HELD_AT_100.map((glob) => [
          glob,
          { statements: 100, branches: 100, functions: 100, lines: 100 },
        ]),
      ),
    },
  },
});
