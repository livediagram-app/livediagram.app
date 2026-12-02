import { useWorkbenchEnd } from '../useWorkbenchEnd';
import { useWorkbenchMessages } from '../useWorkbenchMessages';
import type { EditorDesignSlice } from './useEditorDesign';
import type { EditorSelection } from './useEditorSelection';
import type { EditorSession } from './useEditorSession';
import type { EditorPersistence } from './useEditorPersistence';
import type { EditorCollaboration } from './useEditorCollaboration';

// The workbench's side of the conversation (useWorkbenchMessages) and the ends the editor learns of.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorWorkbench({
  designSlice,
  selectionSlice,
  sessionSlice,
  persistenceSlice,
  collaborationSlice,
}: {
  designSlice: EditorDesignSlice;
  selectionSlice: EditorSelection;
  sessionSlice: EditorSession;
  persistenceSlice: EditorPersistence;
  collaborationSlice: EditorCollaboration;
}) {
  const { workbench, tabs, designNotFound, loadError } = designSlice;
  const { activeId, selectionStore } = selectionSlice;
  const { selfParticipant, sessionRole, designName, designId, hydrated, designTrashed } =
    sessionSlice;
  const { tabRevisions } = persistenceSlice;
  const { revealChangesetRef, changesetFeed } = collaborationSlice;
  // The workbench's side of the conversation, and the ends the editor learns of.
  useWorkbenchMessages({
    workbench,
    hydrated,
    failed: designNotFound || loadError,
    designId,
    designName,
    tabs,
    activeId,
    sessionRole,
    selection: selectionStore,
    revOf: tabRevisions.revOf,
    revealInView: (tabId, ids) => revealChangesetRef.current?.(tabId, ids),
    reveals: changesetFeed.reveals,
    selfColor: selfParticipant.color,
  });
  useWorkbenchEnd(workbench, designTrashed.trashed);
}
