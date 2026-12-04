import {
  MAX_COLOR_LEN,
  cutParticipantName,
  type CommentListStatus,
  type ProjectCommentThread,
} from '@liveplanner/api-schema';
import type { AgentCommentStamp } from '@liveworkspace/index-app';
import {
  cleanReactions,
  isSafeColourValue,
  commentWithReactions,
  elementThreads,
  mapElementThreads,
  reactionSummary,
  sanitizeMentions,
  threadHolding,
  withThreadAt,
  type Comment,
  type CommentMention,
  type CommentThread,
  type Element,
  type Tab,
} from '@liveplanner/project';
import { buildViewModel, commentHosts } from '@liveplanner/project-views';

// Who is saving: their profile, or only their id when no profile could be read (a guest who never set a name; a
// deployment with no accounts Worker keeps none). Either way the author lock below holds, so nobody else's comment can be
// relabelled; their own new comments keep the name and colour they were posted under, clamped and checked.
type CommentWriter = { id: string; name: string | null; color: string | null };

// The comment author fallbacks, as the comment routes use them.
const UNKNOWN_AUTHOR_NAME = 'Anonymous';
const UNKNOWN_AUTHOR_COLOR = '#94a3b8';

// Rewrite newly-added comments so the author fields come from the
// server-trusted participant record, not whatever the client posted.
// Compares each comment's id against the prior tab's comments by
// id: anything new is attributed to the writer (the resolved owner
// of the PUT); anything pre-existing passes through with its
// stored author fields restored. Closes the comment-author
// spoofing surface called out in the security audit (a share-link
// visitor could otherwise stamp another participant's name +
// colour onto a comment, or relabel someone else's existing one).
//
// A save can also carry SOMEBODY ELSE's new comment: it reached the saver
// live, and their save landed in D1 before the author's own. That comment is
// credited by `roomAuthors`, the name the room stamped it with when it was
// posted (docs/specs/012-collaboration/collab-race-hardening.md), not to the saver, which is what used to happen. Its
// author id stays empty (the saver's copy has none: it is stripped from every
// room op) until the author's own save claims it; see below.
//
// Pure helper, exported so the api worker's PUT-tab handler and
// the colocated tests both consume the same implementation.
export function rewriteCommentAuthors(
  nextElements: Element[],
  prevElements: Element[],
  writer: CommentWriter & { agent?: AgentCommentStamp | null },
  roomAuthors: ReadonlyMap<string, { authorName: string; authorColor: string }> = new Map(),
): Element[] {
  // Index existing comments by id so the lookup per new comment is
  // O(1). A comment id collision across two different elements is
  // impossible by construction (uuids) so flat indexing is safe.
  const existingComments = new Map<
    string,
    {
      text: string;
      createdAt: number;
      authorName: string;
      authorColor: string;
      authorId?: string;
      tokenId?: string;
      mentions?: CommentMention[];
      ai?: true;
      agent?: string;
      needsResponse?: true;
      editedAt?: number;
    }
  >();
  // Every thread an element holds: its own and, on a Sheet, its cells' (docs/specs/029-sheets/sheet.md "Cell
  // comments"), so a cell comment's author locks the same way.
  for (const { thread } of prevElements.flatMap(elementThreads)) {
    if (!thread?.comments) continue;
    for (const c of thread.comments) {
      existingComments.set(c.id, {
        text: c.text,
        createdAt: c.createdAt,
        authorName: c.authorName,
        authorColor: c.authorColor,
        authorId: c.authorId,
        tokenId: c.tokenId,
        mentions: c.mentions,
        ai: c.ai,
        agent: c.agent,
        needsResponse: c.needsResponse,
        editedAt: c.editedAt,
      });
    }
  }
  return nextElements.map((el) =>
    mapElementThreads(el, (thread) => {
      if (!thread?.comments?.length) return thread;
      const sanitised = thread.comments.map((c) => {
        const prior = existingComments.get(c.id);
        if (prior) {
          // Existing comment: lock author fields (incl. the author id
          // used for delete-own checks) to whatever was stored. Stops a
          // malicious edit-role visitor from mutating someone else's
          // already-posted comment author or reassigning its ownership.
          //
          // The one opening: a comment stored WITHOUT an author id (credited
          // from the room, above) is claimed by the save that carries the
          // writer's own id on it, which only the author's copy does. What it
          // grants is delete-own over REST, and an edit-role writer can already
          // delete any comment through this very PUT.
          // Mentions (docs/specs/012-collaboration/comment-mentions.md) lock the same way: nobody retargets
          // someone else's mention after it was sent.
          const claimed = prior.authorId === undefined && c.authorId === writer.id;
          // The words and the time lock the same way for anyone but the comment's author: an
          // edit-role writer may delete someone else's comment, never put words in their mouth.
          // A claim takes the id only: the id on a saved copy is the saver's to write, so any Editor could claim a
          // comment credited from the room, and its words stay as the room credited them.
          const own = prior.authorId !== undefined && prior.authorId === writer.id;
          // The token id locks the same way (agent-presence I7): only the server stamps it.
          // The Generated by AI mark and the edit time lock the same way: only the comment routes stamp them.
          const {
            mentions: _sent,
            tokenId: _token,
            ai: _ai,
            agent: _agent,
            needsResponse: _needs,
            editedAt: _edited,
            ...body
          } = c;
          return {
            ...body,
            ...(own ? {} : { text: prior.text, createdAt: prior.createdAt }),
            authorName: prior.authorName,
            authorColor: prior.authorColor,
            authorId: claimed ? writer.id : prior.authorId,
            ...(prior.tokenId ? { tokenId: prior.tokenId } : {}),
            ...(prior.mentions ? { mentions: prior.mentions } : {}),
            ...(prior.ai ? { ai: true as const } : {}),
            // The agent's name and its ask lock the same way (inbox-reading.md "AI comments").
            ...(prior.agent ? { agent: prior.agent } : {}),
            ...(prior.needsResponse ? { needsResponse: true as const } : {}),
            ...(prior.editedAt ? { editedAt: prior.editedAt } : {}),
          };
        }
        // Somebody else's comment, arriving in this writer's save before
        // their own: credited as the room saw it posted.
        // A new comment's mentions arrive from a client: cleaned, never trusted.
        // A token id a client sends on a new comment is dropped: only the comment routes stamp one.
        // So is a Generated by AI mark or an edit time: a person's save never marks a comment an agent's.
        const {
          mentions: raw,
          tokenId: _sentToken,
          ai: _sentAi,
          agent: _sentAgent,
          needsResponse: _sentNeeds,
          editedAt: _sentEdited,
          ...fresh
        } = c;
        const mentions = sanitizeMentions(raw);
        const withMentions = mentions ? { mentions } : {};
        const posted = roomAuthors.get(c.id);
        if (posted && c.authorId !== writer.id) {
          const { authorId: _none, ...rest } = fresh;
          return {
            ...rest,
            authorName: posted.authorName,
            authorColor: posted.authorColor,
            ...withMentions,
          };
        }
        // New comment: server-authoritative author (name, colour, and the
        // stable id that later authorises delete-own). A writer with no profile
        // keeps the name and colour its own client put on it, clamped and checked.
        return {
          ...fresh,
          authorName: writer.name ?? claimedName(fresh.authorName),
          authorColor: writer.color ?? claimedColor(fresh.authorColor),
          authorId: writer.id,
          ...withMentions,
          // An agent's changeset stamps its new comments as a comment route does (inbox-reading.md "AI comments").
          ...(writer.agent ?? {}),
        };
      });
      // Reactions (docs/specs/012-collaboration/comment-reactions.md) are public and an Editor's save may carry
      // anyone's (they reached it live), so they pass, cleaned: a malformed one never reaches D1 or a peer.
      const comments = sanitised.map((c) =>
        commentWithReactions(c as Comment, cleanReactions((c as Comment).reactions)),
      );
      return { ...thread, comments };
    }),
  );
}

// docs/specs/026-plan/plan-mode.md "No comment thread on any canvas element" (Work Tracker 878): the comments a save or a
// changeset adds to an element's OWN thread, dropped, so the retired path is closed at the server whatever an older
// editor or a hand-made body sends. The comments already stored on it stay (resolve, reopen and delete still work on
// them), as does a resolved flag the save changed; a thread left with no comment goes, as removeComment does. A Sheet
// cell's thread is untouched. The SAME array when nothing is dropped, so an untouched save allocates nothing.
export function withoutNewElementComments(
  nextElements: Element[],
  prevElements: Element[],
): Element[] {
  let stored: Set<string> | null = null;
  const storedIds = (): Set<string> => {
    if (stored) return stored;
    const ids = new Set<string>();
    for (const { thread } of prevElements.flatMap(elementThreads)) {
      for (const c of thread?.comments ?? []) ids.add(c.id);
    }
    stored = ids;
    return ids;
  };
  let changed = false;
  const out = nextElements.map((el) => {
    const own = (el as { commentThread?: CommentThread }).commentThread;
    if (!own?.comments?.length) return el;
    const ids = storedIds();
    const kept = own.comments.filter((c) => ids.has(c.id));
    if (kept.length === own.comments.length) return el;
    changed = true;
    return withThreadAt(el, undefined, kept.length ? { ...own, comments: kept } : undefined);
  });
  return changed ? out : nextElements;
}

// Remove a single comment by id from whichever element's thread holds
// it, dropping the thread entirely once its last comment goes (so the
// element's comment badge clears, mirroring the client's deleteComment).
// Returns the elements unchanged when the id isn't present.
export function removeComment(elements: Element[], commentId: string): Element[] {
  return elements.map((el) => {
    const holder = threadHolding(el, commentId);
    if (!holder) return el;
    const remaining = holder.thread.comments.filter((c) => c.id !== commentId);
    return withThreadAt(
      el,
      holder.cell,
      remaining.length ? { ...holder.thread, comments: remaining } : undefined,
    );
  });
}

// The comment, the element whose thread holds it, and the cell when it is a Sheet cell's thread.
export function findCommentHost(
  elements: Element[],
  commentId: string,
): { comment: Comment; elementId: string; cell?: string } | null {
  for (const el of elements) {
    const holder = threadHolding(el, commentId);
    if (!holder) continue;
    const comment = holder.thread.comments.find((c) => c.id === commentId)!;
    return {
      comment,
      elementId: el.id,
      ...(holder.cell !== undefined ? { cell: holder.cell } : {}),
    };
  }
  return null;
}

// Blank the author id on every comment a given visitor did NOT write,
// before serving a tab to a non-owner. The author id is the project /
// guest owner id of whoever posted the comment; exposing other people's
// ids to a visitor would re-open the observe-then-claim vector that
// `redactOwner` closes for the project owner id. A visitor still sees
// their OWN author id (which they already know — it's their own id), so
// the client can light up a delete button on their own comments. Pass
// the project owner's id as `viewerId` to no-op (the owner sees all).
export function redactCommentAuthorIds(elements: Element[], viewerId: string | null): Element[] {
  return elements.map((el) =>
    mapElementThreads(el, (thread) => {
      if (!thread?.comments?.length) return thread;
      const comments = thread.comments.map((c) =>
        c.authorId && c.authorId === viewerId
          ? c
          : { ...c, authorId: undefined, tokenId: undefined },
      );
      return { ...thread, comments };
    }),
  );
}

// A stored tab's data (JSON) with its comments' author ids redacted for `viewerId`, as
// redactCommentAuthorIds: a copy made by someone other than the owner carries no one else's ids.
// Data with no author id at all is returned as it is, without a parse.
export function redactTabDataAuthors(data: string, viewerId: string): string {
  if (!data.includes('"authorId"') && !data.includes('"tokenId"')) return data;
  try {
    const parsed = JSON.parse(data) as { elements?: unknown };
    if (!Array.isArray(parsed.elements)) return data;
    return JSON.stringify({
      ...parsed,
      elements: redactCommentAuthorIds(parsed.elements as Element[], viewerId),
    });
  } catch {
    return data;
  }
}

// docs/specs/014-identity/transactional-email.md (#1): true when `nextElements` adds at least one
// comment id not in `prevElements` written by `authorId`. Used by the tab-autosave handler to fire
// the "someone commented on your project" notification only when a genuinely new comment landed
// (not on every autosave), and only for the writer's own: a save can carry a peer's comment that
// reached the writer live first, which is not the writer commenting. Pass the elements after
// rewriteCommentAuthors, whose author ids the server set.
export function hasNewComments(
  nextElements: Element[],
  prevElements: Element[],
  authorId: string,
): boolean {
  return newCommentsBy(nextElements, prevElements, authorId).length > 0;
}

// The comments `nextElements` adds over `prevElements` that `authorId` wrote, in order: what a save's
// new-comment email and mention emails (docs/specs/012-collaboration/comment-mentions.md) are about. One pass
// over each side's threads. Only a Sheet cell's: an element's own thread is retired (docs/specs/026-plan/plan-mode.md
// "No comment thread on any canvas element"), so it notifies no one.
export function newCommentsBy(
  nextElements: Element[],
  prevElements: Element[],
  authorId: string,
): Comment[] {
  const seen = new Set<string>();
  for (const { thread } of prevElements.flatMap(elementThreads)) {
    for (const c of thread?.comments ?? []) seen.add(c.id);
  }
  const out: Comment[] = [];
  for (const { cell, thread } of nextElements.flatMap(elementThreads)) {
    if (cell === undefined) continue;
    for (const c of thread?.comments ?? []) {
      if (!seen.has(c.id) && c.authorId === authorId) out.push(c);
    }
  }
  return out;
}

// One tab's threads as the project listing serves them (agent-presence blueprint "REST"): in the outline's order,
// with each element's ref and label, author ids redacted for everyone but their author, and threads filtered by
// status. A thread on a hidden layer is left out, as the views leave its element out. A Sheet's cell threads
// (docs/specs/029-sheets/sheet.md "Cell comments") follow its own, each with its cell and, from `cellRefOf` (the
// sheet's layout, when the caller read it), its A1.
export function threadsOfTab(
  tab: Tab & { name: string },
  status: CommentListStatus,
  viewerId: string | null,
  cellRefOf: (el: Element, cell: string) => string | null = () => null,
): ProjectCommentThread[] {
  const elements = redactCommentAuthorIds(tab.elements, viewerId);
  const byId = new Map(elements.map((el) => [el.id, el]));
  return commentHosts(buildViewModel({ ...tab, elements })).flatMap(({ el, ref, label }) => {
    const host = byId.get(el.id)!;
    return elementThreads(host).flatMap(({ cell, thread }) => {
      if (thread.comments.length === 0) return [];
      if (status !== 'all' && thread.resolved !== (status === 'resolved')) return [];
      const cellRef = cell === undefined ? null : cellRefOf(host, cell);
      return [
        {
          tabId: tab.id,
          tabName: tab.name,
          elementId: el.id,
          ref,
          label,
          ...(cell !== undefined ? { cell } : {}),
          ...(cellRef ? { cellRef } : {}),
          resolved: thread.resolved,
          comments: thread.comments.map((c) => ({
            id: c.id,
            text: c.text,
            createdAt: c.createdAt,
            authorName: c.authorName,
            authorColor: c.authorColor,
            ...(c.mentions ? { mentions: c.mentions } : {}),
            ...(c.reactions?.length ? { reactions: reactionSummary(c.reactions) } : {}),
            ...(c.authorId ? { authorId: c.authorId } : {}),
            ...(c.tokenId ? { tokenId: c.tokenId } : {}),
            ...(c.ai ? { ai: true as const } : {}),
            ...(c.agent ? { agent: c.agent } : {}),
            ...(c.needsResponse ? { needsResponse: true as const } : {}),
            ...(c.editedAt ? { editedAt: c.editedAt } : {}),
          })),
        },
      ];
    });
  });
}

// The name a writer without a profile posted their comment under, clamped as presence clamps it.
function claimedName(name: unknown): string {
  const trimmed = typeof name === 'string' ? cutParticipantName(name.trim()) : '';
  return trimmed || UNKNOWN_AUTHOR_NAME;
}

// Their colour, only when it is a safe one: it is painted into every peer's page.
function claimedColor(color: unknown): string {
  return typeof color === 'string' && color.length <= MAX_COLOR_LEN && isSafeColourValue(color)
    ? color
    : UNKNOWN_AUTHOR_COLOR;
}
