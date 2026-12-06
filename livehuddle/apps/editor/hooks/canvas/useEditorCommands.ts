// Binds the contextual command catalogue (lib/editor-commands.ts) to the live
// editor so the SearchPanel can surface a keyboard-first action palette (docs/specs/008-canvas/canvas-and-palette.md
// "Search panel"). Reads the selection + the editor's existing action
// handlers off EditorContext, returns the searchable `commandItems` the
// panel matches against plus a `runCommand` dispatcher.
//
// Each handler delegates to the SAME editor action the context menu / toolbar
// / header uses (so behaviour + telemetry can't drift); view-only sessions
// get the view-safe subset only (fit / export, docs/specs/007-editor/command-palette.md), with every
// mutating command withheld inside the pure builder.

import { useSelectionOf } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { EMPTY_SELECTION, type Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useCallback, useMemo } from 'react';
import { isBoxed } from '@livehuddle/document';
import { turnsAQuarter } from '@/lib/quarter-turn';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import type { CanvasTool } from '@/components/palette/palette.types';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import {
  buildEditorCommands,
  type CommandContext,
  type CommandHandlers,
} from '@/lib/editor-commands';
import type { CommandSearchItem } from '@/lib/search';
import { track } from '@/lib/telemetry';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

// What the catalogue is built with: which commands exist, and their words, depend on the context
// alone, never on the handlers, so the searchable list needs none.
const noop = () => {};
const INERT_HANDLERS: CommandHandlers = {
  deleteSelection: noop,
  duplicateSelection: noop,
  turn: noop,
  clearAnimation: noop,
  setMarker: noop,
  createTab: noop,
  renameDocument: noop,
  deleteDocument: noop,
  renameTab: noop,
  openShare: noop,
  openCollaborators: noop,
  undo: noop,
  redo: noop,
  fitToScreen: noop,
  autoAlign: noop,
  openExport: noop,
  openImport: noop,
  openSettings: noop,
  openShortcuts: noop,
  setTool: noop,
};

// `open`: the search is showing. Only then does the catalogue follow the selection, so a closed search
// never renders for a selection change (docs/specs/008-canvas/blueprints/selection-store.md).
export function useEditorCommands(open: boolean): {
  // Undefined (not []) when there are no commands, so the SearchPanel can omit
  // the prop the same way it omits palette items for read-only sessions.
  commandItems: CommandSearchItem[] | undefined;
  runCommand: (id: string) => void;
} {
  const ctx = useEditorContext();
  const { selectedId, multiSelectedIds } = useSelectionOf(
    useCallback((s: Selection) => (open ? s : EMPTY_SELECTION), [open]),
  );
  const {
    isReadOnly,
    canShareDocument,
    documentId,
    activeTab,
    deleteSelected,
    deleteMultiSelected,
    duplicateSelected,
    duplicateMultiSelected,
    turnSelected,
    clearAnimationsSelected,
    setMarkerSelected,
    addTab,
    deleteDocument,
    setShareDialogOpen,
    requestRenameDocument,
    requestRenameTab,
    undo,
    redo,
    canUndo,
    canRedo,
    fitToScreen,
    autoAlignTab,
    setExportOpen,
    setExportScope,
    setImportOpen,
    setSettingsOpen,
    openSettingsOn,
    canvasTool,
    setCanvasTool,
    can,
  } = ctx;

  // Offline documents (docs/specs/006-document/offline-mode.md) have nothing on the server to share, so the
  // Share command is withheld the same way the header hides its button.
  const isOffline = useIsOfflineDocument(documentId);

  const isMulti = multiSelectedIds.size > 0;
  const selectionCount = isMulti ? multiSelectedIds.size : selectedId ? 1 : 0;
  // The single selection's element (null for a multi- or empty selection), so
  // boxed-only / shape-only / animated gating can read its type + fields.
  const single =
    !isMulti && selectedId ? (activeTab.elements.find((e) => e.id === selectedId) ?? null) : null;
  const singleIsShape = single?.type === 'shape';
  // Rotate Left / Right (docs/specs/009-elements/furniture-facing.md): any selected piece that turns.
  const selectionTurns =
    selectionCount > 0 &&
    activeTab.elements.some(
      (el) => (isMulti ? multiSelectedIds.has(el.id) : el.id === selectedId) && turnsAQuarter(el),
    );
  const marker = single?.type === 'shape' ? (single.marker ?? null) : null;
  const hasAnimation =
    !!single &&
    isBoxed(single) &&
    (!!single.animation || !!(single as { textAnimation?: string }).textAnimation);

  // Read-only gating happens inside the pure builder (docs/specs/007-editor/command-palette.md): view-only
  // visitors keep the view-safe subset, editors get the full catalogue.
  const cmdCtx = useMemo<CommandContext>(
    () => ({
      isReadOnly,
      canUndo,
      canRedo,
      selectionCount,
      selectionTurns,
      singleIsShape,
      hasAnimation,
      marker,
      canShare: canShareDocument,
      isOffline,
      canvasTool,
      alwaysWalks: can.alwaysWalks,
    }),
    [
      isReadOnly,
      canUndo,
      canRedo,
      selectionCount,
      selectionTurns,
      singleIsShape,
      hasAnimation,
      marker,
      canShareDocument,
      isOffline,
      canvasTool,
      can.alwaysWalks,
    ],
  );

  // Each handler is the editor's own action for that verb, as it is at the moment a command runs.
  const handlers: CommandHandlers = {
    deleteSelection: () => (isMulti ? deleteMultiSelected() : deleteSelected()),
    duplicateSelection: () => (isMulti ? duplicateMultiSelected() : duplicateSelected()),
    turn: turnSelected,
    clearAnimation: () => clearAnimationsSelected(),
    setMarker: setMarkerSelected,
    createTab: addTab,
    renameDocument: requestRenameDocument,
    // deleteDocument confirms internally and (for the current document)
    // redirects to /explorer; it needs the document's own id.
    deleteDocument: () => {
      if (documentId) void deleteDocument(documentId);
    },
    renameTab: requestRenameTab,
    // Replicate the telemetry the menu/header entry points fire, since the
    // setters themselves don't track.
    openShare: () => {
      setShareDialogOpen(true);
      track('UI', 'Opened', 'Share');
    },
    // No focusId: search is "show me everyone", not "show me this person",
    // which is what the presence-stack entry point passes. The opener tracks
    // its own UI·Opened·Collaborators, so this adds none.
    openCollaborators: () => ctx.openCollaborators(null),
    // The remaining handlers track internally (undo/redo, fit,
    // auto-align) or have untracked entry points everywhere
    // (export / import / templates), so no extra telemetry here.
    undo,
    redo,
    fitToScreen,
    autoAlign: autoAlignTab,
    openExport: () => {
      setExportScope('tab');
      setExportOpen(true);
    },
    openImport: () => setImportOpen(true),
    openSettings: () => {
      setSettingsOpen(true);
      track('UI', 'Opened', 'Settings');
    },
    openShortcuts: () => {
      openSettingsOn('keyboard');
      track('UI', 'Opened', 'Shortcuts');
    },
    // The context's setter, not the raw one: it carries the pressed-state
    // and telemetry the dropdown's onChange relies on.
    setTool: (tool) => setCanvasTool(tool as CanvasTool),
  };

  // The searchable catalogue changes only with the gating inputs.
  const commandItems = useMemo(() => {
    const commands = buildEditorCommands(cmdCtx, INERT_HANDLERS);
    return commands.length
      ? commands.map(({ id, name, keywords }) => ({ id, name, keywords }))
      : undefined;
  }, [cmdCtx]);

  // Running one builds the commands from the context and handlers as they are now.
  const liveCtx = useLatest(cmdCtx);
  const liveHandlers = useLatest(handlers);
  const runCommand = useCallback(
    (id: string) => {
      buildEditorCommands(liveCtx.current, liveHandlers.current)
        .find((c) => c.id === id)
        ?.run();
    },
    [liveCtx, liveHandlers],
  );

  return { commandItems, runCommand };
}
