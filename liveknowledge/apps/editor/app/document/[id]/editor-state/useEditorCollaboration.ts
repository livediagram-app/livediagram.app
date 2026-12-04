import { leaveArchivedElsewhere } from '@liveworkspace/workbench/lib/archived';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useCommentMentions } from '@/hooks/collab/useCommentMentions';
import { useEditorMode } from '@/hooks/editor/useEditorMode';
import { useAddCustomColour } from '@/hooks/editor/useAddCustomColour';
import { useLivePosterWrite } from '@liveworkspace/workbench/components/live-embed/useLivePosterWrite';
import { useTagColourSetter } from '@/hooks/editor/useTagColourSetter';
import { useReleaseSelectionLock } from '@/hooks/collab/useReleaseSelectionLock';
import { useEditorBroadcast } from '@/hooks/collab/useEditorBroadcast';
import { participantKey } from '@/lib/identity';
import { ROOM_FULL_NOTICE } from '@/lib/api/room';
import { useTokenTeams } from '@/lib/explorer-host';
import { useCommentReactionScope } from '@/hooks/collab/useCommentReactionScope';
import { usePerTabLoad } from '../usePerTabLoad';
import { useRoomConnection } from '../useRoomConnection';
import { useRoomResync } from '../useRoomResync';
import { usePresenceBroadcast } from '../usePresenceBroadcast';
import { useAssignRef } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useChangesetFeed } from '../useChangesetFeed';
import { useDragPreviewBroadcast } from '@/hooks/collab/useDragPreviewBroadcast';
import { useArticleCaretBroadcast } from '@/hooks/collab/useArticleCaretBroadcast';
import { useArticleHoldBroadcast } from '@/hooks/collab/useArticleHoldBroadcast';
import type { EditorDocument } from './useEditorDocument';
import type { EditorSelection } from './useEditorSelection';
import type { EditorTools } from './useEditorTools';
import type { EditorSession } from './useEditorSession';
import type { EditorPersistence } from './useEditorPersistence';
import type { Tab } from '@liveknowledge/document';
import { pageEditLens, pageReadLens } from '@/lib/page-edit/lens';
import { pageViewLens } from '@/lib/page-surface/page-view-lens';
import { usePageViewState } from '@/lib/page-surface/page-view-store';
import { readLensLocked } from '@/lib/page-edit/page-edit-roles';
import { myEditingPage } from '@/lib/page-edit/page-edit-store';
import {
  useTabDrafts,
  type TabDraftDoors,
} from '@liveworkspace/workbench/hooks/persistence/useTabDrafts';
import {
  apiAdoptPeerSave,
  apiDiscardDraft,
  apiTakeDraftReplay,
  onTabDraft,
} from '@/lib/api-client';

// This editor's tab calls' draft doors, for the shared drafts hook (read when called).
const TAB_DRAFT_DOORS: TabDraftDoors<Tab> = {
  takeReplay: (...args) => apiTakeDraftReplay(...args),
  discard: (...args) => apiDiscardDraft(...args),
  onDraft: (listener) => onTabDraft(listener),
};

// The room: in-place resync, the agent changeset feed, the selection-lock release, the WebSocket room and presence
// broadcast, the lazy per-tab load, teams and comment mentions, the active tab, comment reactions, the editor mode,
// the outbound cursor / laser / drag / caret broadcasts, and the stranded-active-tab repair.
//
// One slice of useEditorState (../useEditorState.ts), which calls the slices in order and passes each the ones
// before it.
export function useEditorCollaboration({
  documentSlice,
  selectionSlice,
  toolsSlice,
  sessionSlice,
  persistenceSlice,
}: {
  documentSlice: EditorDocument;
  selectionSlice: EditorSelection;
  toolsSlice: EditorTools;
  sessionSlice: EditorSession;
  persistenceSlice: EditorPersistence;
}) {
  // Unmemoised by the React Compiler, as the one hook it was cut from was (see ../useEditorState.ts).
  'use no memo';
  const {
    workbenchMode,
    workbench,
    accountUserId,
    tabs,
    applyRemoteTabs,
    applyRemoteOp,
    tickTabs,
    commitTabs,
  } = documentSlice;
  const {
    sessionTabScope,
    activeId,
    setActiveId,
    selectionStore,
    setSelectedId,
    setEditingId,
    setMultiSelectedIds,
  } = selectionSlice;
  const { canvasTool } = toolsSlice;
  const {
    selfParticipant,
    setSelfParticipant,
    realtime,
    roomRef,
    documentShareable,
    documentTeamId,
    sessionShareCode,
    sessionShareCodeRef,
    applyElementDelta,
    mentionNotifyRef,
    toast,
    setDocumentName,
    setLivePresence,
    setLiveAgents,
    lastSeenRef,
    markSeen,
    setRemoteTabFocus,
    setRemoteSelections,
    setRemoteCursors,
    setRemoteLaserTrails,
    setRemoteViewports,
    setFollowerIds,
    followingRef,
    loadedTabIds,
    loadedTabIdsRef,
    setLoadedTabIds,
    setTabLoadErrors,
    tabLoadRetryNonce,
    markTabLoaded,
    documentId,
    hydrated,
    documentTrashed,
    canEdit,
    isReadOnly,
    participant,
  } = sessionSlice;
  const {
    lastSavedTabsRef,
    lastSavedNameRef,
    remoteOpJournalRef,
    ownWrites,
    countAppliedOp,
    tabsRef,
    selfParticipantRef,
  } = persistenceSlice;
  // In-place recovery when the room can't replay our reconnect gap
  // (docs/specs/012-collaboration/resync-without-reload.md), in place of the page reload this used to do.
  const resyncFromServer = useRoomResync({
    documentId,
    selfId: selfParticipant.id,
    sessionShareCode,
    tabsRef,
    loadedTabIdsRef,
    applyRemoteTabs,
    lastSavedTabsRef,
    setTabLoadErrors,
    noteChangesetSeen: realtime.changesetSeen.noteSeen,
    setDocumentName,
    lastSavedNameRef,
  });
  // The toast's Show, set with the viewport (useEditorViewport): declared here, before the feed that calls it.
  const revealChangesetRef = useRef<((tabId: string, ids: readonly string[]) => void) | null>(null);
  // Agent changesets relayed through the room (docs/specs/024-agents/agent-changesets.md "In the
  // editor"): applied, outlined, toasted. See useChangesetFeed.
  const changesetFeed = useChangesetFeed({
    documentId,
    selfId: selfParticipant.id,
    sessionShareCodeRef,
    seenRef: realtime.changesetSeen.seenRef,
    noteSeen: realtime.changesetSeen.noteSeen,
    loadedTabIdsRef,
    markTabLoaded,
    applyRemoteOp,
    saveBaseline: { tabs: lastSavedTabsRef, name: lastSavedNameRef, journal: remoteOpJournalRef },
    countAppliedOp,
    refetchTabs: resyncFromServer,
    // Declared with the viewport, further down.
    revealInView: (tabId, ids) => revealChangesetRef.current?.(tabId, ids),
    toast,
    canUndo: canEdit,
  });
  // Realtime room: WebSocket per shared document (presence + ops). See
  // useRoomConnection.
  // Free an element somebody else is holding (docs/specs/007-editor/editor-app.md lock).
  const releaseSelectionLock = useReleaseSelectionLock({
    send: (msg) => roomRef.current?.send(msg),
  });

  // Somebody has freed an element we were holding (docs/specs/007-editor/editor-app.md lock). Only our
  // socket is sent this, so there is no target id to check.
  //
  // Clearing `selectedId` is the whole of it: usePresenceBroadcast already
  // fires a `select` op on every change, so peers' locks fall away through the
  // path that was there before this feature, and the room announces nothing to
  // anyone else. Editing is dropped too — the lock exists precisely so two
  // people don't type into one element, and leaving an open editor behind
  // would hand back the thing the release was meant to take away.
  const receiveSelectionReleased = useCallback(
    ({ elementId }: { elementId: string; by: string }) => {
      setSelectedId((current) => (current === elementId ? null : current));
      setEditingId((current) => (current === elementId ? null : current));
      setMultiSelectedIds((prev) => {
        if (!prev.has(elementId)) return prev;
        const next = new Set(prev);
        next.delete(elementId);
        return next;
      });
      // Said plainly, because an element vanishing from under you with no
      // explanation reads as a bug.
      toast.info('Somebody freed an element you were holding');
    },
    [setSelectedId, setEditingId, setMultiSelectedIds, toast],
  );

  useRoomConnection({
    preRoomOutbox: realtime.preRoomOutbox,
    hydrated,
    documentId,
    documentServerStored: realtime.documentServerStored,
    // A workbench session that ended stops the room (blueprint "The workbench page" step 6).
    // A Community visitor never joins the room: no cursors, no presence (blueprints/community.md).
    enabled: realtime.sessionCommunity === null && !workbench?.ended,
    onWorkbenchEnded: workbench ? () => workbench.end('revoked') : undefined,
    onRoomFull: () => toast.warning(ROOM_FULL_NOTICE),
    // Archived from anywhere (liveworkspace one-explorer.md "Archived from elsewhere while open"): its owner leaves for
    // the Explorer's archived toast, anyone else for the Explorer saying its owner archived it.
    onItemArchived: () => {
      if (documentId)
        leaveArchivedElsewhere(
          'liveknowledge',
          { id: documentId, title: lastSavedNameRef.current || null },
          realtime.isOwner,
        );
    },
    documentTeamId,
    selfParticipant,
    sessionShareCode,
    lastSeenRef,
    markSeen,
    selfParticipantRef,
    saveBaseline: { tabs: lastSavedTabsRef, name: lastSavedNameRef, journal: remoteOpJournalRef },
    ownWrites,
    countAppliedOp,
    sessionShareCodeRef,
    roomRef,
    applyRemoteOp,
    loadedTabIdsRef,
    markTabLoaded,
    setLivePresence,
    setLiveAgents,
    setRemoteSelections,
    setRemoteCursors,
    setRemoteTabFocus,
    setRemoteLaserTrails,
    setRemoteViewports,
    setDocumentName,
    setSelfParticipant,
    receiveSelectionReleased,
    setFollowerIds,
    readFollowing: () => followingRef.current,
    receiveDocumentTrashed: () => documentTrashed.setDocumentTrashed(true),
    resyncFromServer,
    receiveChangeset: changesetFeed.receiveChangeset,
    // A peer's landed save moves this Editor's delta base copy, when its baseline proves to hold what was stored
    // (docs/specs/006-document/delta-saves.md "A peer's save moves the base copy"). Nobody else saves deltas.
    receiveTabSaved: (tab, rev, digest) => {
      if (!documentId || !canEdit || participant.participating) return;
      void apiAdoptPeerSave(documentId, tab, rev, digest);
    },
    onRoomJoined: () => {
      void changesetFeed.checkSinceLoad();
      // A fresh session holds no edit mode: say it again (docs/specs/030-knowledgebase/editing.md "Edit mode").
      const editing = myEditingPage();
      if (editing)
        roomRef.current?.send({ kind: 'op', op: { kind: 'page-editing', tabId: editing } });
    },
  });

  // This browser's drafts of unsaved changes: one a load put back goes on screen and saves, one overtaken is said
  // (docs/specs/006-document/delta-saves.md "Drafts of unsaved changes").
  useTabDrafts({
    drafts: TAB_DRAFT_DOORS,
    hydrated,
    itemId: documentId,
    selfId: selfParticipant.id,
    mayEdit: canEdit && !participant.participating,
    tabsRef,
    lastSavedTabsRef,
    loadedTabIds,
    applyLoaded: applyRemoteOp,
    toast,
  });

  // Broadcast local selection + active-tab focus to peers (presence
  // indicators + TabBar avatars). See usePresenceBroadcast. An element we let go of stays held while our change to it
  // has not landed (@liveworkspace/workbench/lib/selection-write-hold): one stable object, read when used.
  const presenceWriting = useMemo(
    () => ({ tabs: tabsRef, baseline: lastSavedTabsRef, writes: ownWrites }),
    [tabsRef, lastSavedTabsRef, ownWrites],
  );
  usePresenceBroadcast({
    hydrated,
    documentId,
    documentServerStored: realtime.documentServerStored,
    selection: selectionStore,
    activeId,
    roomRef,
    writing: presenceWriting,
  });

  // Lazy fetch the active tab's full payload on first open, plus the
  // search panel's load-everything prefetch. See usePerTabLoad.
  const { loadAllTabs } = usePerTabLoad({
    hydrated,
    documentId,
    activeId,
    selfId: selfParticipant.id,
    sessionShareCode,
    sessionTabScope,
    tabsRef,
    loadedTabIdsRef,
    setLoadedTabIds,
    setTabLoadErrors,
    retryNonce: tabLoadRetryNonce,
    lastSavedTabsRef,
    applyLoaded: applyRemoteOp,
    noteChangesetSeen: realtime.changesetSeen.noteSeen,
  });

  // Teams the signed-in user belongs to (docs/specs/013-workspace/teams.md), surfaced in the
  // search panel. Fetched lazily the first time search opens so
  // guest sessions and non-searching sessions never pay the request;
  // guests can't have teams, so the gate also requires an account id.
  // Signed-in only (guests can't have teams). Loaded for the whole
  // session, not just while search is open, because the floating
  // Explorer panel now surfaces teams + their documents (a Teams
  // accordion, team rows in Recent, the current team document —
  // docs/specs/013-workspace/team-shared-documents.md), so the data has to be present whenever the panel is.
  const teams = useTokenTeams(!!accountUserId && !workbenchMode);
  // Comment @-mentions (docs/specs/012-collaboration/comment-mentions.md): the document team's members as
  // candidates, and the notify a mentioning comment fires.
  const commentMentions = useCommentMentions({
    // A workbench reads no team and notifies no one.
    ownerId: workbenchMode ? null : (accountUserId ?? null),
    teams,
    documentTeamId,
    documentId,
  });
  useAssignRef(mentionNotifyRef, commentMentions.notifyMentioned);
  // The page as stored, and the page as this editor works on it (docs/specs/030-knowledgebase/editing.md): its draft
  // in edit mode, its saved writing otherwise, locked for an Editor who is reading (lib/page-edit/lens.ts). Every
  // reader of `activeTab` draws the lens; what is stored and what readers are told read `pageTab`.
  // Over either, the narrow view (docs/specs/030-knowledgebase/blueprints/page-surface.md "The narrow view"): in a
  // window too narrow for the page's column, the page as this window lays it out, never stored
  // (lib/page-surface/page-view-lens.ts); every commit passes through it too (useEditorDocument, pageViewRef).
  const pageTab = tabs.find((t) => t.id === activeId) ?? tabs[0]!;
  const pageView = usePageViewState();
  const activeTab = pageViewLens(
    documentSlice.editingTabId === pageTab.id
      ? pageEditLens(pageTab)
      : pageReadLens(
          pageTab,
          readLensLocked({ isReadOnly, participating: participant.participating }),
        ),
    pageView.room,
    pageView.layouts.get(pageTab.id),
  );
  useAssignRef(documentSlice.pageViewRef, pageTab.id);
  // Comment reactions (docs/specs/012-collaboration/comment-reactions.md): whoever may comment may react, under
  // the collab key their presence publishes; a session that may not edit sends them through the comment endpoints.
  const commentReactions = useCommentReactionScope({
    applyElementDelta,
    activeTab,
    selfKey: participantKey(selfParticipant),
    selfName: selfParticipant.name,
    canReact: participant.can.takePart,
    readOnly: isReadOnly,
    documentId,
    selfId: selfParticipant.id,
    shareCode: sessionShareCode,
  });
  // The tab's editor mode (docs/specs/007-editor/pages-mode.md "One mode"): Pages, the one mode.
  const editorMode = useEditorMode(canEdit);
  // A colour picked with + joins the tab's custom colours, which every picker offers.
  const addCustomColour = useAddCustomColour({ activeId: activeTab.id, canEdit, tickTabs });
  // A live embed's redrawn snapshot, outside undo history (live-embeds.md "Kept fresh").
  const refreshLivePoster = useLivePosterWrite(canEdit && !participant.participating, tickTabs);
  // A card tag's colour for the tab (docs/specs/009-elements/tag-colours.md).
  const setTagColour = useTagColourSetter({ activeTab, canEdit, commitTabs });
  // The tool the editor starts with is Select, on a phone too: a knowledgebase page has no hand tool
  // (docs/specs/030-knowledgebase/page-surface.md "No zoom and no panning").

  // Outbound realtime broadcasters (cursor + laser) and the local
  // laser-trail buffer live in useEditorBroadcast. Same throttle,
  // same gates, same trail-clears-on-tool-change behaviour as
  // before, just out of the page file.
  const { broadcastCursor, broadcastLaser, broadcastViewport, localLaserTrail } =
    useEditorBroadcast({
      roomRef,
      hydrated,
      documentId,
      documentShareable,
      documentTeamId,
      activeId,
      canvasTool,
    });
  // Our drags, live for collaborators (docs/specs/008-canvas/drag-preview.md), whenever the room is open.
  useDragPreviewBroadcast({
    roomRef,
    live: hydrated && !!documentId && (documentShareable || !!documentTeamId),
    activeId,
  });
  // Where we are writing in an article, live for collaborators (docs/specs/007-editor/article-pages.md).
  useArticleCaretBroadcast({
    roomRef,
    live: hydrated && !!documentId && (documentShareable || !!documentTeamId),
    activeId,
  });
  // The paragraph we are typing in, held for us (docs/specs/007-editor/article-pages.md "Holding a paragraph"):
  // whenever the room is open, a personal document's included, so our own agent never writes over it.
  useArticleHoldBroadcast({
    roomRef,
    live: hydrated && !!documentId && realtime.documentServerStored,
    activeId,
  });
  // Viewport state (pan offset, zoom, the canvas wrapper ref the
  // measurements read through, and a parallel zoomRef the drag hook
  // reads each pointer-move) lives in useEditorViewport. The hook
  // is invoked further down, once `activeTab` is in scope; it
  // also owns `getViewportCenter` and `fitToScreen`.

  // Same trick for selfParticipant — the WS effect intentionally
  // omits selfParticipant from its dep list (re-opening the socket
  // on every name/colour change would be wasteful), so the
  // presence callback would otherwise close over a stale value
  // when reconciling unique colours.

  // Reconcile a stranded activeId: undoing a tab add/duplicate (or a
  // remote peer deleting the tab under us) removes the tab the id
  // points at. The render fallback above masks it visually, but every
  // mutator writes via `patchTab(ts, activeId, …)`, which no-ops on a
  // missing id — so edits would silently stop landing until the user
  // clicked a tab. Snap to the surviving fallback instead.
  useEffect(() => {
    if (tabs.length > 0 && tabs.every((t) => t.id !== activeId)) {
      setActiveId(tabs[0]!.id);
    }
  }, [tabs, activeId, setActiveId]);

  return {
    revealChangesetRef,
    changesetFeed,
    releaseSelectionLock,
    loadAllTabs,
    teams,
    commentMentions,
    activeTab,
    pageTab,
    commentReactions,
    editorMode,
    addCustomColour,
    refreshLivePoster,
    setTagColour,
    broadcastCursor,
    broadcastLaser,
    broadcastViewport,
    localLaserTrail,
  };
}

export type EditorCollaboration = ReturnType<typeof useEditorCollaboration>;
