// Comment-thread state machine for the editor, lifted out of
// editor-page.tsx. The bundle covers:
//
// - `commentThreadOpenId`: which element's thread popover is open
//   (null when none). The dynamic `<CommentThreadPopover>` is
//   gated on this so the chunk only loads when a thread is opened.
// - every change goes out as ONE element delta (docs/specs/012-collaboration/collab-race-hardening.md): an add, a
//   delete, an id swap or a resolve, applied locally without a history
//   push (typing a comment then Ctrl+Z doesn't blow it away) and sent to
//   the room at once. The thread used to ride the whole-element update,
//   so two replies inside one save window lost one of them.
// - `openComments`, `closeComments`, `addComment`, `deleteComment`,
//   `resolveThread`, `unresolveThread`: the six actions the
//   comment thread popover + the Comment panel bind to.
//
// Telemetry (docs/specs/017-telemetry/telemetry.md) lives HERE, not at the call sites: the anchored
// popover and the Comment panel (docs/specs/012-collaboration/comment-pin.md) both drive these actions, and an
// emit beside one surface silently missed the other. Each action counts once,
// whichever surface ran it. Added / Deleted with a `persist` callback (the
// view-role path, which writes through the dedicated comment endpoints rather
// than the tab autosave) count only once the server accepted the write.
//
// History bypass is the key reason this lives in its own hook
// rather than alongside the main element-CRUD path: every other
// element mutation runs through `commit`, which captures
// a history snapshot. Comments must NOT
// snapshot history, so they go through `applyElementDelta`, which
// ticks. Keeping that rule in one file makes the policy auditable.

import { useState } from 'react';
import { createComment, type CommentMention, type CommentThread } from '@livediagram/document';
import { track } from '@/lib/telemetry';
import type { ApplyElementDelta } from '@/hooks/collab/useElementDeltas';

type EditorCommentsDeps = {
  // Applies one delta to a tab without pushing a snapshot (a comment is not an undoable edit) and sends it to the
  // room. Comments are tab-scoped: switching tabs while a thread is open keeps the popover up, and the write
  // targets whichever tab is active at call time.
  applyElementDelta: ApplyElementDelta;
  // The tab active now. Each action names it on every delta it sends, so a server's answer that lands after a
  // tab switch (a refused post, delete or resolve put back, a post's server id adopted) still reaches the
  // comment's own tab rather than whichever is active by then.
  activeTabId: string;
  // The local participant. Their name + color stamp every comment
  // the user adds so other participants see "Tom: ..." rather
  // than anonymous bubbles. The id is stamped as the comment's
  // authorId so the optimistic local copy already qualifies for the
  // delete-own affordance (it equals the server `owner` the API
  // stamps, for guests and account alike).
  selfParticipant: { id: string; name: string; color: string };
  // A comment with @-mentions just landed (docs/specs/012-collaboration/comment-mentions.md): count it and
  // ask the api to email the people named. Absent where nobody can be named.
  onMentioned?: (text: string, mentions: CommentMention[]) => void;
  // No comments at all (a Community visitor, docs/specs/025-community/community.md "Viewing a post's document"):
  // opening a thread and adding to one do nothing, since the api refuses a community link every comment door.
  commentsOff?: boolean;
};

// A view-role write through the dedicated comment endpoints (docs/specs/015-api/api.md). The
// add resolves to the server's comment (its id replaces the local one).
type PersistAdd = (localId: string) => Promise<{ id?: string } | null | undefined>;
// A delete, resolve or reopen through the comment endpoints.
type PersistDelete = () => Promise<unknown>;

type EditorCommentsApi = {
  commentThreadOpenId: string | null;
  // Toggle open / closed: clicking the same id again closes the
  // popover (matches the existing behaviour).
  openComments: (elementId: string) => void;
  closeComments: () => void;
  // Returns the minted comment id. With `persist` (view-role visitors, who
  // don't autosave the tab), the hook runs it, adopts the server-minted id
  // via `replaceCommentId`, and counts the add only once the server took it.
  addComment: (
    elementId: string,
    text: string,
    persist?: PersistAdd,
    mentions?: CommentMention[],
  ) => string;
  // Swap a comment's id in place — the view-role persist path gets the
  // authoritative id back from POST /comments, and without adopting it
  // the visitor's own delete sends an id the server doesn't have (the
  // comment resurrects on refresh).
  replaceCommentId: (elementId: string, oldId: string, newId: string) => void;
  // `thread` is the thread as it stood, so a delete the server refused goes back in its place.
  deleteComment: (
    elementId: string,
    commentId: string,
    persist?: PersistDelete,
    thread?: CommentThread,
  ) => void;
  // With `persist` (a session that may comment but not edit), the hook runs it and counts the change once the
  // server took it, as for an add.
  resolveThread: (elementId: string, persist?: PersistDelete) => void;
  unresolveThread: (elementId: string, persist?: PersistDelete) => void;
};

export function useEditorComments(deps: EditorCommentsDeps): EditorCommentsApi {
  const [commentThreadOpenId, setOpen] = useState<string | null>(null);

  const openComments = (elementId: string) => {
    if (deps.commentsOff) return;
    // Closure read before the toggle so we emit only on the open
    // transition, never on close, and never double-fire under React
    // strict mode (which would re-run an updater-internal side
    // effect).
    const wasOpen = commentThreadOpenId === elementId;
    setOpen((cur) => (cur === elementId ? null : elementId));
    if (!wasOpen) track('Comment', 'Opened');
  };
  const closeComments = () => setOpen(null);

  const addComment = (
    elementId: string,
    text: string,
    persist?: PersistAdd,
    mentions?: CommentMention[],
  ): string => {
    if (deps.commentsOff) return '';
    // Mint OUTSIDE the updater: state updaters must stay pure (strict
    // mode re-invokes them), and the caller needs the id.
    const comment = createComment(
      text,
      {
        id: deps.selfParticipant.id,
        name: deps.selfParticipant.name,
        color: deps.selfParticipant.color,
      },
      mentions,
    );
    const tabId = deps.activeTabId;
    // The people named are told once the comment is kept (docs/specs/012-collaboration/comment-mentions.md "The
    // email"): at once for an Editor, whose autosave carries it, and only once the server took it otherwise, so a
    // refused comment emails nobody.
    const mentioned = () => {
      if (mentions?.length) deps.onMentioned?.(text, mentions);
    };
    // Adding a comment unresolves a resolved thread (applyElementDelta):
    // the new message is itself a signal the conversation isn't done.
    deps.applyElementDelta(elementId, { kind: 'comment-add', comment }, tabId);
    if (persist) {
      void persist(comment.id)
        .then((created) => {
          if (created?.id) replaceCommentId(elementId, comment.id, created.id, tabId);
          track('Comment', 'Added');
          mentioned();
        })
        .catch((err: unknown) => {
          // A comment the server refused goes again, like a refused resolve (PR36): the room
          // refuses a non-edit session's delta, so it lived on this screen alone and would have
          // read as posted until a reload took it away.
          console.warn('[comments] comment not saved', { error: String(err) });
          deps.applyElementDelta(
            elementId,
            { kind: 'comment-remove', commentId: comment.id },
            tabId,
          );
        });
    } else {
      // Owners / editors persist through the tab autosave, the same path
      // as every element edit, so the local add is the event.
      track('Comment', 'Added');
      mentioned();
    }
    return comment.id;
  };

  const replaceCommentId = (
    elementId: string,
    oldId: string,
    newId: string,
    tabId = deps.activeTabId,
  ) => {
    deps.applyElementDelta(elementId, { kind: 'comment-rekey', from: oldId, to: newId }, tabId);
  };

  const deleteComment = (
    elementId: string,
    commentId: string,
    persist?: PersistDelete,
    thread?: CommentThread,
  ) => {
    const tabId = deps.activeTabId;
    // The last comment going takes the thread with it.
    deps.applyElementDelta(elementId, { kind: 'comment-remove', commentId }, tabId);
    if (persist) {
      void persist()
        .then(() => track('Comment', 'Deleted'))
        .catch((err: unknown) => {
          // A delete the server refused goes back where it was, as a refused post or resolve does: the room refuses
          // a non-edit session's delta, so it was gone on this screen alone until a reload brought it back.
          console.warn('[comments] comment delete not saved', { error: String(err) });
          const at = thread?.comments.findIndex((c) => c.id === commentId) ?? -1;
          if (!thread || at < 0) return;
          const before = thread.comments[at + 1]?.id;
          deps.applyElementDelta(
            elementId,
            { kind: 'comment-add', comment: thread.comments[at]!, ...(before ? { before } : {}) },
            tabId,
          );
          // Putting a comment back reopens the thread, as any add does; a resolved one stays resolved.
          if (thread.resolved)
            deps.applyElementDelta(elementId, { kind: 'comment-resolve', resolved: true }, tabId);
        });
    } else {
      track('Comment', 'Deleted');
    }
  };

  const setResolved = (elementId: string, resolved: boolean, persist?: PersistDelete) => {
    const tabId = deps.activeTabId;
    deps.applyElementDelta(elementId, { kind: 'comment-resolve', resolved }, tabId);
    const count = () => track('Comment', resolved ? 'Resolved' : 'Unresolved');
    if (!persist) return count();
    // A change the server refused goes back, so the thread never shows a state nobody else sees.
    void persist()
      .then(count)
      .catch((err: unknown) => {
        console.warn('[comments] thread state not saved', { resolved, error: String(err) });
        deps.applyElementDelta(elementId, { kind: 'comment-resolve', resolved: !resolved }, tabId);
      });
  };
  const resolveThread = (elementId: string, persist?: PersistDelete) =>
    setResolved(elementId, true, persist);
  const unresolveThread = (elementId: string, persist?: PersistDelete) =>
    setResolved(elementId, false, persist);

  return {
    commentThreadOpenId,
    openComments,
    closeComments,
    addComment,
    replaceCommentId,
    deleteComment,
    resolveThread,
    unresolveThread,
  };
}
