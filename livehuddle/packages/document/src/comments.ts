// Per-element comment threads: the Comment / CommentThread shapes plus the
// helpers that create a comment and count the active (unresolved) ones. Split
// out of index.ts so the comments model lives in one focused module. Re-exported
// from ./index, so the public `@livehuddle/document` surface is unchanged.
// (The ./index import below is type-only — erased at compile — so it can't
// re-introduce the runtime module cycle this split avoided.)

import type { Element, Tab } from './index';
import type { ElementAction } from '@liveworkspace/element-model/element-action';
import type { CommentMention } from '@liveworkspace/model-core/comment-mentions';
import type { CommentReaction } from '@liveworkspace/model-core/comment-reactions';
import { isComment } from './element-deltas';
import { withLiveCustomColours } from '@liveworkspace/element-model/custom-colours';

// A single comment inside a thread. The author is the participant who
// wrote it (per `apps/editor/lib/identity.ts`). The participant model is
// local-session-only today; the comment carries a denormalised copy of
// the name + colour so the badge keeps rendering even if the participant
// list later evolves (e.g. user renames themselves mid-session).
export type Comment = {
  id: string;
  text: string;
  createdAt: number; // unix ms
  authorName: string;
  authorColor: string;
  // Stable id of the participant who wrote it (their account id or guest
  // owner id). Server-stamped and server-trusted, never read from the
  // client. Lets a view-role visitor delete their OWN comments without
  // being able to touch anyone else's. When serving a document to a
  // non-owner the API blanks this on comments they didn't write (same
  // anti-claim redaction `redactOwner` applies to the document owner id),
  // so a visitor only ever sees their own author id. Optional so
  // comments written before this field existed still parse.
  authorId?: string;
  // Teammates this comment @-tags (docs/specs/012-collaboration/comment-mentions.md). The handles also sit in
  // `text` as typed; this is who they resolve to. Absent when none.
  mentions?: CommentMention[];
  // The API token a comment was posted with, for the audit trail (docs/specs/024-agents/agent-presence.md
  // "Attribution"). Server-stamped, kept by every later save, seen only by its author; never sent to a room.
  tokenId?: string;
  // Who reacted with which of the six emoji (docs/specs/012-collaboration/comment-reactions.md), in the order
  // they did; one each per person, under their public collab key. Absent when none, so older comments read as
  // they always did.
  reactions?: CommentReaction[];
};

// Threads live on elements (currently boxed only). `resolved` is sticky:
// users can resolve and unresolve a thread without losing the comments.
export type CommentThread = {
  comments: Comment[];
  resolved: boolean;
};

export function createComment(
  text: string,
  author: { id?: string; name: string; color: string },
  mentions?: CommentMention[],
): Comment {
  return {
    id: crypto.randomUUID(),
    text,
    createdAt: Date.now(),
    authorName: author.name,
    authorColor: author.color,
    authorId: author.id,
    ...(mentions?.length ? { mentions } : {}),
  };
}

// Count of comments shown on the badge. Resolved threads return 0 so the
// badge hides — the comments still exist and reappear on unresolve.
export function activeCommentCount(thread: CommentThread | undefined): number {
  if (!thread || thread.resolved) return 0;
  return thread.comments.length;
}

// A comment's `authorId` is its author's OWNER id, and for a guest that id is
// the credential their api calls carry. D1 keeps it (the delete-own check
// needs it) and a tab GET redacts it for everyone but the author, so the one
// place it could still escape is the realtime room, which fans every element
// op out to every socket. Everything the editor sends the room goes through
// this first (docs/specs/012-collaboration/collab-race-hardening.md); the author's own local copy keeps it.
export function withoutCommentAuthorId(comment: Comment): Comment {
  if (comment.authorId === undefined && comment.tokenId === undefined) return comment;
  const { authorId: _drop, tokenId: _token, ...rest } = comment;
  return rest;
}

function withoutCommentAuthorIds<E extends Element>(el: E): E {
  const thread = (el as { commentThread?: CommentThread }).commentThread;
  if (!thread?.comments.some((c) => c.authorId !== undefined || c.tokenId !== undefined)) return el;
  return {
    ...el,
    commentThread: { ...thread, comments: thread.comments.map(withoutCommentAuthorId) },
  };
}

// A room op with every comment author id taken out, whichever kind carries
// one: an element add / update, a whole tab, or a posted comment. The ONE
// definition of what may not reach the wire (docs/specs/012-collaboration/collab-race-hardening.md): the editor applies it
// to everything it sends, and the room to everything it relays, so neither a
// new send path nor an old client can leak one. Anything else passes through
// untouched (same object back).
export function opForTheWire(op: unknown): unknown {
  const o = op as {
    kind?: unknown;
    tab?: { elements?: Element[] };
    op?: { kind?: unknown; element?: Element };
    delta?: { kind?: unknown; comment?: unknown };
    elementOps?: unknown[];
  } | null;
  if (!o || typeof o !== 'object') return op;
  if (o.kind === 'tab' && Array.isArray(o.tab?.elements)) {
    return { ...o, tab: { ...o.tab, elements: o.tab.elements.map(withoutCommentAuthorIds) } };
  }
  if (o.kind === 'el' && (o.op?.kind === 'add' || o.op?.kind === 'update') && o.op.element) {
    return { ...o, op: { ...o.op, element: withoutCommentAuthorIds(o.op.element) } };
  }
  // An agent changeset (docs/specs/024-agents/agent-changesets.md): every element an add or an
  // update carries.
  if (o.kind === 'changeset' && Array.isArray(o.elementOps)) {
    return { ...o, elementOps: o.elementOps.map(elementOpForTheWire) };
  }
  if (o.kind === 'el-delta' && o.delta?.kind === 'comment-add' && isComment(o.delta.comment)) {
    return { ...o, delta: { ...o.delta, comment: withoutCommentAuthorId(o.delta.comment) } };
  }
  return op;
}

function elementOpForTheWire(op: unknown): unknown {
  const o = op as { kind?: unknown; element?: Element } | null;
  if (!o || (o.kind !== 'add' && o.kind !== 'update') || !o.element) return op;
  const element = withoutCommentAuthorIds(o.element);
  return element === o.element ? op : { ...o, element };
}

// Stamp a comment an editor posts with the name and colour of the session
// that sent it, the identity everyone already sees on that person's cursor
// (docs/specs/012-collaboration/collab-race-hardening.md). The room holds no verified identity (docs/specs/015-api/public-api-and-tokens.md §6); this makes
// the comment's name agree with the session it came from rather than with
// whatever the frame said. Run after `opForTheWire`, which has already taken
// any author id out.
//
// A reaction (docs/specs/012-collaboration/comment-reactions.md) is stamped the same way: the name the session
// shows, and the collab key its hello published, so nobody reacts in somebody else's name.
//
// And the reactor's `person` (their hashed person id, so a closed account's reactions can be found and anonymised) is
// the one the server knows for the session, never the frame's: a claimed one is taken out, and none is stamped for a
// session with no identity.
export function stampCommentAuthor(
  op: unknown,
  presence: { name: string; color: string; key?: string },
  person: string | null = null,
): unknown {
  const o = op as { kind?: unknown; delta?: { kind?: unknown; comment?: unknown } };
  if (o?.kind === 'el-delta' && o.delta?.kind === 'comment-react') {
    const delta: Record<string, unknown> = {
      ...o.delta,
      name: presence.name,
      ...(presence.key ? { by: presence.key } : {}),
    };
    if (person) delta.person = person;
    else delete delta.person;
    return { ...o, delta };
  }
  if (o?.kind !== 'el-delta' || o.delta?.kind !== 'comment-add') return op;
  if (!isComment(o.delta.comment)) return op;
  return {
    ...o,
    delta: {
      ...o.delta,
      comment: { ...o.delta.comment, authorName: presence.name, authorColor: presence.color },
    },
  };
}

// The per-element fields that mutate OUTSIDE undo history and therefore
// need re-grafting onto restored snapshots: comment threads (docs/specs/008-canvas/canvas-and-palette.md),
// and assigned actions (docs/specs/012-collaboration/assigned-actions.md: Cmd+Z must never silently unassign work). A
// snapshot from before somebody commented would otherwise take their comment away from the whole room the moment
// anyone pressed undo.
//
// Also what an element fingerprint leaves out (docs/specs/024-agents/agent-changesets.md): people
// change these through deltas that never conflict with an agent's edit.
export const LIVE_ELEMENT_FIELDS = ['commentThread', 'action', 'actions'] as const;
type LiveFieldBag = {
  commentThread?: CommentThread;
  action?: ElementAction;
  actions?: ElementAction[];
};

function applyLiveField<K extends keyof LiveFieldBag>(
  target: LiveFieldBag,
  field: K,
  value: LiveFieldBag[K],
): void {
  if (value === undefined) delete target[field];
  else target[field] = value;
}

// Full live-state graft for undo/redo: comment threads + assigned actions
// (above) PLUS the fields that change outside undo history (a notice board's notes, a Timer's clock,
// docs/specs/009-elements/timer-and-stopwatch.md): a press isn't undoable, so a restored snapshot predates it
// and would silently undo it for the whole room (autosave persists + broadcasts the restored tab).
export function graftLiveTabState(from: Tab[], onto: Tab[]): Tab[] {
  if (from === onto) return onto;
  return onto.map((restored) => {
    const src = from.find((t) => t.id === restored.id);
    if (!src) return restored;
    // The same tab object: nothing live can differ, so no element is walked (an undo leaves most tabs untouched).
    if (src === restored) return restored;
    // A tab's custom colours are recorded outside history (docs/specs/004-interface-design/colour-picker.md
    // "Custom colours"): a snapshot from before a pick would otherwise take the colour away from every picker.
    const tab = withLiveCustomColours(restored, src);
    const srcById = new Map(src.elements.map((el) => [el.id, el] as const));
    const liveFields = new Map<string, LiveFieldBag>(
      src.elements.map((el) => {
        const bag: LiveFieldBag = {};
        for (const field of LIVE_ELEMENT_FIELDS) {
          if (field in el) applyLiveField(bag, field, (el as LiveFieldBag)[field]);
        }
        return [el.id, bag];
      }),
    );
    let changed = false;
    const elements = tab.elements.map((el): Element => {
      const live = liveFields.get(el.id);
      if (!live) return el;
      let next = el;
      for (const field of LIVE_ELEMENT_FIELDS) {
        const liveValue = live[field];
        const current = (el as LiveFieldBag)[field];
        if (liveValue === current) continue;
        changed = true;
        if (next === el) next = { ...el };
        applyLiveField(next as LiveFieldBag, field, liveValue);
      }
      const liveEl = srcById.get(el.id);
      // A notice board's notes are live whole (docs/specs/009-elements/social-pieces.md "Notice Board"): a pin is
      // not undoable, like a comment, so a restored snapshot keeps the board's notes as they are now.
      if (
        next.type === 'shape' &&
        liveEl?.type === 'shape' &&
        next.noticeNotes !== liveEl.noticeNotes
      ) {
        changed = true;
        const { noticeNotes: _drop, ...rest } = next;
        next = liveEl.noticeNotes ? { ...rest, noticeNotes: liveEl.noticeNotes } : rest;
      }
      // A Timer's or Stopwatch's clock likewise: an undo never stops (or restarts) everyone's timer.
      if (
        next.type === 'shape' &&
        liveEl?.type === 'shape' &&
        next.pieceTimer !== liveEl.pieceTimer
      ) {
        changed = true;
        const { pieceTimer: _drop, ...rest } = next;
        next = liveEl.pieceTimer ? { ...rest, pieceTimer: liveEl.pieceTimer } : rest;
      }
      // A gathering piece's play likewise (gathering-pieces.md "The wire"): an undo never takes back a move or a burst.
      if (
        next.type === 'shape' &&
        liveEl?.type === 'shape' &&
        next.piecePlay !== liveEl.piecePlay
      ) {
        changed = true;
        const { piecePlay: _drop, ...rest } = next;
        next = liveEl.piecePlay ? { ...rest, piecePlay: liveEl.piecePlay } : rest;
      }
      // An Arcade Machine's High Scores likewise: a posted score is the room's, never one person's to undo.
      if (
        next.type === 'shape' &&
        liveEl?.type === 'shape' &&
        next.arcadeScores !== liveEl.arcadeScores
      ) {
        changed = true;
        const { arcadeScores: _drop, ...rest } = next;
        next = liveEl.arcadeScores ? { ...rest, arcadeScores: liveEl.arcadeScores } : rest;
      }
      // A Whiteboard's marks likewise (whiteboard.md "How a change travels"): an undo of a move never takes a stroke
      // back; the board's own Undo erases your own last mark as a delta.
      if (
        next.type === 'shape' &&
        liveEl?.type === 'shape' &&
        next.whiteboardMarks !== liveEl.whiteboardMarks
      ) {
        changed = true;
        const { whiteboardMarks: _drop, ...rest } = next;
        next = liveEl.whiteboardMarks ? { ...rest, whiteboardMarks: liveEl.whiteboardMarks } : rest;
      }
      return next;
    });
    return changed ? { ...tab, elements } : tab;
  });
}
