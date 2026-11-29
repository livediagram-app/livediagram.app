'use client';

import { openSearchWithPrefetch } from '@liveworkspace/workbench/lib/open-search';
import { dropsOnTap } from '@/lib/draw-mode';
import { selectAllIds } from '@/lib/select-all-ids';
import { useEditorKeyboardShortcuts } from '@/hooks/canvas/useEditorKeyboardShortcuts';
import type { EditorSelectionSlice } from './useEditorSelection';
import type { EditorDialogsSlice } from './useEditorDialogs';
import type { EditorToolsSlice } from './useEditorTools';
import type { EditorCollaborationSlice } from './useEditorCollaboration';
import type { EditorRoomSlice } from './useEditorRoom';
import type { EditorActiveTabSlice } from './useEditorActiveTab';
import type { EditorViewportSlice } from './useEditorViewport';
import type { EditorEditingSlice } from './useEditorEditing';
import type { EditorCreationSlice } from './useEditorCreation';
import type { EditorInteractionSlice } from './useEditorInteraction';
import type { EditorStyleSlice } from './useEditorStyle';

// The global keyboard shortcuts. A slice of useEditorState (../useEditorState.ts): it takes the slices composed
// before it and returns its own, with `view`, its part of the editor's view-model.
export function useEditorKeyboard({
  fromSelection,
  fromStyle,
  fromDialogs,
  fromTools,
  fromCollaboration,
  fromRoom,
  fromActiveTab,
  fromViewport,
  fromEditing,
  fromCreation,
  fromInteraction,
}: {
  fromSelection: EditorSelectionSlice;
  fromStyle: Pick<EditorStyleSlice, 'lockSelected' | 'turnSelected'>;
  fromDialogs: EditorDialogsSlice;
  fromTools: EditorToolsSlice;
  fromCollaboration: EditorCollaborationSlice;
  fromRoom: EditorRoomSlice;
  fromActiveTab: EditorActiveTabSlice;
  fromViewport: EditorViewportSlice;
  fromEditing: EditorEditingSlice;
  fromCreation: EditorCreationSlice;
  fromInteraction: EditorInteractionSlice;
}) {
  const { editingId, readSelection, setMultiSelectedIds, setSelectedId } = fromSelection;
  const { dialogs } = fromDialogs;
  const { canvasTool, pickCanvasTool, shortcutsEnabled } = fromTools;
  const { isReadOnly } = fromCollaboration;
  const { loadAllTabs } = fromRoom;
  const { activeTab } = fromActiveTab;
  const { fitToScreen, getViewportCenter, setViewportZoom } = fromViewport;
  const { redo, undo } = fromEditing;
  const {
    cancelDrawShape,
    commitDraw,
    deleteMultiSelected,
    deleteSelected,
    duplicateMultiSelected,
    duplicateSelected,
    pendingDraw,
  } = fromCreation;
  const { beginEdit, copySelection, nudgeSelection, typeIntoSelected } = fromInteraction;
  // Global keyboard shortcuts (Escape cancels modes / deselects, Delete /
  // Backspace wipes selection, Cmd-Z / Cmd-Shift-Z undo / redo, Cmd-X / -C
  // / -V cut / copy / paste, Cmd-D duplicate, V / H / K canvas-tool switch,
  // z-order + fit-to-screen). The full keymap + rationale lives in
  // useEditorKeyboardShortcuts and is catalogued in docs/specs/008-canvas/canvas-and-palette.md.
  useEditorKeyboardShortcuts({
    readSelection,
    editingId,
    isReadOnly,
    deleteSelected,
    deleteMultiSelected,
    undo,
    redo,
    copySelection,
    setCanvasTool: pickCanvasTool,
    canvasTool,
    onBeginEditSelected: beginEdit,
    onNudgeSelection: nudgeSelection,
    onTypeIntoSelected: typeIntoSelected,
    pendingDraw,
    onCancelDraw: cancelDrawShape,
    onDropDrawAtCentre: () => {
      if (!dropsOnTap(pendingDraw)) return false;
      const centre = getViewportCenter();
      commitDraw(pendingDraw, centre.x, centre.y, centre.x, centre.y);
      return true;
    },
    onSelectAll: () => {
      const allIds = selectAllIds(activeTab);
      if (allIds.size === 0) return;
      setSelectedId(null);
      setMultiSelectedIds(allIds);
    },
    onDuplicate: () => {
      if (readSelection().multiSelectedIds.size > 0) {
        duplicateMultiSelected();
      } else {
        duplicateSelected();
      }
    },
    onCut: () => {
      // Copy to the in-app clipboard, then delete: the two halves the
      // editor already exposes, composed into one undo-friendly action. It copies only what it deletes (a room's
      // contents stay, so they are not on the clipboard either).
      copySelection({ alone: true });
      if (readSelection().multiSelectedIds.size > 0) {
        deleteMultiSelected();
      } else {
        deleteSelected();
      }
    },
    // Cmd/Ctrl+Shift+L locks the selection (docs/specs/008-canvas/element-locking.md "Locking").
    onLockSelection: fromStyle.lockSelected,
    onTurnSelection: fromStyle.turnSelected,
    onFitToScreen: fitToScreen,
    onDeselect: () => {
      setSelectedId(null);
      setMultiSelectedIds(new Set());
    },
    onZoomIn: () => setViewportZoom((z) => Math.min(5, Math.round((z + 0.1) * 10) / 10)),
    onZoomOut: () => setViewportZoom((z) => Math.max(0.1, Math.round((z - 0.1) * 10) / 10)),
    onZoomReset: () => setViewportZoom(1),
    onOpenSearch: () => openSearchWithPrefetch(dialogs.setSearchOpen, loadAllTabs),
    enabled: shortcutsEnabled,
  });
  return {
    view: {},
  };
}

export type EditorKeyboardSlice = ReturnType<typeof useEditorKeyboard>;
