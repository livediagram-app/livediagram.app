import { parseViewport } from '@liveworkspace/api-schema/viewport';
import { setRemoteBesideTab } from '@liveworkspace/workbench/lib/split-presence';
import { parseArticleCaret, parseArticleHold } from '@liveknowledge/api-schema';
import type { RoomHandlers } from '@/lib/api-client';
import { parseLaserConfig } from '@/lib/laser-config';
import type { PresenceCoalescer } from '@liveworkspace/workbench/lib/presence-coalescer';
import { applyRoomOpToTabs, remoteRoomOp } from './room-op-apply';
import { keepUnsavedTabChanges } from './meta-keep-local';
import { foldRemoteOpIntoBaseline } from './save-baseline';
import { withoutPeerKnowledge } from './peer-knowledge';
import { isSupersededByOwnWrite, withoutSupersededArticleOps } from './own-element-writes';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { shareLinkOpEffect } from '@liveworkspace/workbench/lib/share-link-ops';
import { endPeerDragPreview, receivePeerDragPreview } from '@/hooks/collab/peer-drag-previews';
import { receiveArticleCaret } from '@/lib/article/article-carets-store';
import { receiveArticleHold } from '@/lib/article/article-holds-store';
import type { RoomConnectionOptions } from './useRoomConnection.types';
import { remoteSelectionOf } from '@/lib/presence-rows';
import { knowledgeStyleStore } from '@/lib/knowledge-style/knowledge-style-store';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { notePeerSaved } from '@/lib/page-edit/page-edit-store';
import { pageThreadsStore } from '@/lib/page-threads/page-threads-store';
import { pageReactionsStore } from '@/lib/page-reactions/page-reactions-store';
import { suggestionsView } from '@/lib/knowledge/page-suggestions-view';

type RoomOpFrom = Parameters<NonNullable<RoomHandlers['onOp']>>[0];
type RoomOp = Parameters<NonNullable<RoomHandlers['onOp']>>[1];

// One op from the room, already checked and migrated, applied to the page (useRoomConnection's onOp): the incoming
// half of the room's vocabulary (room-op-vocabulary.test.ts reads its `op.kind` chain). Split out of
// useRoomConnection.ts; it runs inside that hook's effect event, so `opts` is always the current props.
export function receiveRoomOp(
  from: RoomOpFrom,
  op: RoomOp,
  presence: PresenceCoalescer,
  opts: RoomConnectionOptions,
  // Each peer's server-verified role by presence id (the hook's presence list keeps it), read when a preview asks.
  roleByPresenceRef: { readonly current: ReadonlyMap<string, string | undefined> },
): void {
  const {
    markSeen,
    saveBaseline,
    ownWrites,
    countAppliedOp,
    sessionShareCodeRef,
    applyRemoteOp,
    loadedTabIdsRef,
    markTabLoaded,
    setRemoteSelections,
    setRemoteTabFocus,
    setRemoteViewports,
    setDocumentName,
    receiveDocumentTrashed,
    receiveChangeset,
    receiveTabSaved,
  } = opts;
  // Any op from a peer counts as "they're still here". Bumps
  // the idle timer used by the away/offline status
  // derivation. Cursor packets are the most frequent so this
  // doubles as a perfectly fine activity heartbeat.
  markSeen(from);
  if (
    op.kind === 'tab' ||
    op.kind === 'el' ||
    op.kind === 'el-delta' ||
    op.kind === 'tab-meta' ||
    op.kind === 'article' ||
    op.kind === 'document-meta'
  ) {
    // A document change from a peer: a whole tab, one element (docs/specs/012-collaboration/realtime-conflict-resolution.md),
    // one tick / comment (docs/specs/012-collaboration/collab-race-hardening.md),
    // non-element tab fields, or the document's name
    // and tab list. One pure function applies each (room-op-apply.ts),
    // to the tabs on screen AND to the autosave's baseline, so the
    // change is known to be the peer's and is never saved or broadcast
    // back as if it were ours (docs/specs/012-collaboration/collab-race-hardening.md).
    if (op.kind === 'document-meta') setDocumentName(op.name);
    // The Knowledgebase Style, when the api stored a new one (page-surface.md "Knowledgebase Style"): every
    // mounted page and the chrome redraw in it; no tab is touched.
    if (op.kind === 'document-meta' && op.knowledgeStyle && opts.documentId)
      knowledgeStyleStore.take(opts.documentId, op.knowledgeStyle);
    // The knowledgebase's Review Period, when the api stored a new one (verification.md "The Review Period"):
    // every tick, Due pill and due date on screen follows it.
    if (op.kind === 'document-meta' && op.knowledgeSettings && opts.documentId)
      knowledgeSettingsStore.take(opts.documentId, op.knowledgeSettings);
    // A tab not fetched yet is a placeholder: an element added to it would make it look edited, so
    // its fetch would be thrown away and the next save would write the placeholder over the real
    // tab. Its fetch brings the element. A whole tab from a peer is its content: loaded.
    if (op.kind === 'el' && !loadedTabIdsRef.current.has(op.tabId)) return;
    if (op.kind === 'tab') markTabLoaded(op.tabId);
    // A dragger's real change has arrived: their live preview has done its job.
    endPeerDragPreview(from);
    // Ordered before our own pending write of the same element, which replaces it on every screen: showing it
    // here alone would leave this screen on the peer's copy (realtime-conflict-resolution.md "Same-element
    // edits converge").
    if (ownWrites && isSupersededByOwnWrite(ownWrites, op)) {
      debugLog('[room] peer update superseded by our pending write');
      return;
    }
    // The same for the blocks and cells of an article this editor is writing (own-element-writes.ts). A page's own
    // fields come from the api alone: a peer's op loses them (peer-knowledge.ts).
    const fromPeer = withoutPeerKnowledge(from, op);
    const incoming = ownWrites ? withoutSupersededArticleOps(ownWrites, fromPeer) : fromPeer;
    if (incoming === null) {
      debugLog('[room] peer writing superseded by our pending write');
      return;
    }
    // A peer's tab list keeps what this editor has not saved yet: a tab added here, one deleted here
    // (keepUnsavedTabChanges), judged against the baseline as it was before the list arrived.
    const savedBefore = saveBaseline.tabs.current;
    // The undo snapshots take the op when one is restored, a run of element ops together (remoteRoomOp).
    applyRemoteOp(
      incoming.kind === 'document-meta'
        ? (prev) => keepUnsavedTabChanges(prev, applyRoomOpToTabs(prev, incoming), savedBefore)
        : remoteRoomOp(incoming),
    );
    foldRemoteOpIntoBaseline(saveBaseline, incoming);
    // In the same batch as the tabs update, so the render that shows the op also counts it.
    countAppliedOp();
  } else if (op.kind === 'select') {
    setRemoteSelections((prev) => {
      const next = new Map(prev);
      // tabId scopes the badge + docs/specs/007-editor/editor-app.md lock to the sender's tab;
      // absent (older peer) = tab-unknown, shown everywhere.
      // elementIds = the whole selection, and what they let go of until it lands, so all of it holds.
      next.set(from, remoteSelectionOf(op));
      return next;
    });
  } else if (op.kind === 'cursor') {
    // Coalesced: buffered and committed once per animation frame
    // (see createPresenceCoalescer). Cursor
    // packets arrive at up to 30 Hz PER PEER, and a setState per
    // packet re-rendered the whole editor tree per message.
    presence.cursor(
      from,
      op.x !== null && op.y !== null ? { tabId: op.tabId, x: op.x, y: op.y } : null,
    );
  } else if (op.kind === 'article-caret') {
    // A collaborator's caret in an article's writing (docs/specs/007-editor/article-pages.md
    // "Collaboration"), checked field by field; drawn by that article's writing, never written.
    const caret = parseArticleCaret(op);
    if (caret) receiveArticleCaret(from, caret);
  } else if (op.kind === 'article-hold') {
    // A collaborator's paragraph hold (docs/specs/007-editor/article-pages.md "Holding a paragraph"), checked field
    // by field; the writing outlines it and refuses typing in it.
    const hold = parseArticleHold(op);
    if (hold) receiveArticleHold(from, hold);
  } else if (op.kind === 'laser') {
    // Same coalescing as cursors; points accumulate in the buffer
    // and land in one Map commit per frame.
    presence.laser(from, {
      tabId: op.tabId,
      point: { x: op.x, y: op.y, t: performance.now() },
      // The sender's pen (docs/specs/008-canvas/laser-panel.md), parsed field by field so a token
      // from a newer client costs that field and not the trail.
      config: op.look ? parseLaserConfig(op.look) : undefined,
    });
  } else if (op.kind === 'drag-preview') {
    // A collaborator mid-drag (docs/specs/008-canvas/drag-preview.md): drawn, never written.
    receivePeerDragPreview(from, op, (id) => roleByPresenceRef.current.get(id));
  } else if (op.kind === 'viewport') {
    // Latest-wins per peer: a camera has one position.
    // Applied straight through rather than batched with the presence
    // flush, a follower's view should track the presenter's hand, and a
    // 10 Hz stream needs no coalescing.
    // Checked here too (a room from before the gate checked it relays any): a malformed camera is dropped
    // rather than sending a follower's canvas to a blank view.
    const seen = parseViewport(op);
    if (seen) {
      setRemoteViewports((prev) => {
        const next = new Map(prev);
        next.set(from, { tabId: seen.tabId, pan: seen.pan, zoom: seen.zoom, size: seen.size });
        return next;
      });
    }
  } else if (op.kind === 'tab-focus') {
    setRemoteTabFocus((prev) => {
      const next = new Map(prev);
      next.set(from, op.tabId);
      return next;
    });
    // Their other pane, side by side (docs/specs/007-editor/split-view.md "Presence").
    setRemoteBesideTab(from, op.besideTabId);
  } else if (op.kind === 'share-revoked' || op.kind === 'share-rescoped') {
    // The owner revoked or rescoped a share link (share-link-ops.ts).
    // A session hydrated with that exact code leaves the editor on a
    // revoke and reloads into the new scope on a rescope; the room
    // closes its socket either way. Everyone else keeps their session.
    const effect = shareLinkOpEffect(op, from, sessionShareCodeRef.current);
    if (effect === 'leave') {
      // The Explorer says why we arrived, rather than landing without a word. The note rides in the address:
      // the Explorer is liveworkspace's, on another origin (liveworkspace/docs/specs/010-site/site.md "Addresses handed over").
      window.location.assign('/explorer?ended=revoked');
    } else if (effect === 'reload') window.location.reload();
  } else if (op.kind === 'page-saved') {
    // A peer saved a page's draft (docs/specs/030-knowledgebase/editing.md "Save"): whoever is editing it is told who.
    if (typeof op.tabId === 'string') notePeerSaved(from, op.tabId);
  } else if (op.kind === 'tab-saved') {
    // A peer's save landed (docs/specs/006-document/delta-saves.md "A peer's save moves the base copy"): its element
    // ops came first and are in the baseline, so the baseline's tab is what it stored unless something else differs.
    // A tab not loaded here has no baseline to prove.
    if (!loadedTabIdsRef.current.has(op.tabId)) return;
    const tab = saveBaseline.tabs.current.find((t) => t.id === op.tabId);
    if (tab) receiveTabSaved?.(tab, op.rev, op.digest);
  } else if (op.kind === 'changeset') {
    // An agent's changeset, applied, outlined and toasted by useChangesetFeed. System-only, like
    // the share ops: the room refuses one from a client socket.
    if (from === 'system') receiveChangeset(op);
  } else if (op.kind === 'document-trashed') {
    // The document went to the Trash. System-only, like the share ops:
    // the room refuses it from a client socket.
    if (from === 'system') receiveDocumentTrashed();
  } else if (op.kind === 'page-thread') {
    // A thread at a page's foot changed (docs/specs/030-knowledgebase/page-comments.md "Live"): the api's, never a
    // client's, like the share ops.
    if (from === 'system' && opts.documentId) pageThreadsStore.receive(opts.documentId, op);
  } else if (op.kind === 'page-reaction') {
    // A reaction on a page (docs/specs/030-knowledgebase/page-reactions.md "Live"): the api's, never a client's.
    if (from === 'system' && opts.documentId) pageReactionsStore.receive(opts.documentId, op);
  } else if (op.kind === 'page-suggestions') {
    // An agent suggested an edit, or one was accepted or dismissed (docs/specs/030-knowledgebase/insights.md "On
    // the page"): the api's, never a client's. The open page reads its health again once.
    if (from === 'system') suggestionsView.notePushed();
  }
}
