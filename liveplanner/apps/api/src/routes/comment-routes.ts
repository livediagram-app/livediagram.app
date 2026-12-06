// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, delete-own,
// reply, resolve and reopen on a tab, and the thread listing across a project. People and agents use the same
// endpoints, gated by participation; every write goes through the tab's revision (I8), retried once on a lost
// race, and reaches the room as an `el-delta` without author or token ids.

import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { agentCommentMarksOf } from '@liveworkspace/index-app';
import { AGENT_HEADERS } from '../changesets/front-door';
import {
  COMMENT_TEXT_MAX,
  isCommentListStatus,
  type ProjectCommentThread,
  type ProjectCommentsResponse,
} from '@liveplanner/api-schema';
import {
  applyElementDelta,
  isCellKey,
  isCommentLabel,
  sanitizeMentions,
  takesCellThreads,
  threadAt,
  type Comment,
  type Element,
  type ElementDelta,
} from '@liveplanner/project';
import { findCommentHost, removeComment, threadsOfTab } from '../comments';
import { sheetCellNames } from '../sheet-cell-refs';
import { getProject, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
import { getParticipant } from '../person/profiles';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { storeTab } from '../limits';
import { pushItemOf, pushNewComments } from '../person/push';
import {
  badRequest,
  forbidden,
  json,
  methodNotAllowed,
  noContent,
  notFound,
  payloadTooLarge,
} from '../responses';
import { relayElementDelta } from '../room-client';
import type { TabDTO } from '../types';
import {
  deniedOnTab,
  deniedParticipate,
  gateParticipate,
  gateRead,
  missingProject,
  readBody,
  requireOwner,
  type PlanRouteContext,
} from './context';

type ThreadVerb = 'reply' | 'resolve' | 'reopen';

type Doc = NonNullable<Awaited<ReturnType<typeof getProject>>>;
type CommentCaller = { doc: Doc; owner: string };
type Caller = CommentCaller;

// The caller and the project, when the caller may take part on the tab.
async function participant(
  ctx: PlanRouteContext,
  id: string,
  tabId: string,
): Promise<Caller | Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const doc = await getProject(ctx.env, id);
  if (!doc) return missingProject(ctx, id);
  // Commenting is a Participant's (docs/specs/013-workspace/share-roles.md): a Viewer only looks.
  if (!(await gateParticipate(ctx, id, doc.ownerId, doc.teamId, tabId)))
    return deniedParticipate(ctx, doc, tabId);
  return { doc, owner };
}

// What a verb does to the tab it read: new elements and the delta the room hears, nothing to write, or a refusal.
type Change = { elements: Element[]; elementId: string; delta: ElementDelta };
type Mutation = Change | 'unchanged' | Response;

// Reads the tab, applies `mutate` and writes at the revision read; a lost race re-reads and repeats once, then
// answers 409 `tab_busy` (PR22). The delta is relayed after the write lands.
async function writeTab(
  ctx: PlanRouteContext,
  id: string,
  tabId: string,
  mutate: (tab: TabDTO) => Mutation,
): Promise<{ tab: TabDTO; change: Change | null } | Response> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const tab = await getTab(ctx.env, id, tabId);
    if (!tab) return notFound();
    const change = mutate(tab);
    if (change instanceof Response) return change;
    if (change === 'unchanged') return { tab, change: null };
    try {
      const write = () =>
        upsertTabAtRev(ctx.env, id, { ...tab, elements: change.elements }, tab.orderIndex, tab.rev);
      if (!(await storeTab(write))) return payloadTooLarge();
    } catch (err) {
      if (!isTabRevStale(err)) throw err;
      console.info('[comments] lost race', { projectId: id, tabId, attempt });
      continue;
    }
    ctx.waitUntil?.(relayElementDelta(ctx.env, id, tabId, change.elementId, change.delta));
    return { tab, change };
  }
  return json({ error: 'tab_busy', message: 'the tab kept changing; try again' }, { status: 409 });
}

// A new comment from the caller, its author fields server-stamped (and the token id, for an agent: PR23). A
// Plan card's comment writes (item-routes.ts) post through it too (docs/specs/026-plan/items.md "Comments").
export async function newComment(
  ctx: PlanRouteContext,
  owner: string,
  body: Record<string, unknown>,
): Promise<Comment | Response> {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('missing text');
  if (text.length > COMMENT_TEXT_MAX) return badRequest('text too long');
  const mentions = sanitizeMentions(body.mentions);
  // What it says it is (items.md "Review Feedback"): a known label, else refused.
  if (body.label !== undefined && !isCommentLabel(body.label))
    return json(
      { error: 'label_invalid', message: 'label names review or nothing' },
      { status: 400 },
    );
  const label = body.label;
  const writer = await getParticipant(ctx.env, owner);
  return {
    id: crypto.randomUUID(),
    text,
    createdAt: Date.now(),
    authorName: writer?.name ?? 'Anonymous',
    authorColor: writer?.color ?? '#94a3b8',
    authorId: owner,
    // An agent's comment (an API token: the MCP, the CLI, a script) says so: Generated by AI (docs/specs/026-plan/
    // items.md "Generated by AI").
    ...(ctx.token
      ? {
          tokenId: ctx.token.id,
          ai: true as const,
          // Its assistant's name, and its ask when the body asks (inbox-reading.md "AI comments").
          ...agentCommentMarksOf(ctx.request, ctx.token, AGENT_HEADERS, body),
        }
      : {}),
    ...(mentions ? { mentions } : {}),
    ...(label ? { label } : {}),
  };
}

// Comment threads on canvas elements are retired (docs/specs/026-plan/plan-mode.md "No comment thread on any canvas
// element"): a new comment, or a reply, on an element's own thread is refused. A cell's thread takes both, and a stored
// element thread still resolves, reopens and loses its author's own comments.
function elementThreadRetired(): Response {
  return json(
    {
      error: 'element_comments_retired',
      message: 'canvas elements take no comments; comment on a Sheet cell or a card',
    },
    { status: 400 },
  );
}

// Which comment route a path of this many segments is; a thread verb names itself (its last segment).
const COMMENT_ROUTE_NAMES: Record<number, string> = { 4: 'list', 6: 'add', 7: 'delete' };

// Appends `comment` to the thread of `elementId` (or of its `cell`, a Sheet cell's, docs/specs/029-sheets/sheet.md
// "Cell comments"), as the editor does (it unresolves a resolved thread).
function appended(tab: TabDTO, elementId: string, comment: Comment, cell?: string): Mutation {
  const target = tab.elements.find((el) => el.id === elementId);
  if (!target || target.type === 'arrow') return notFound();
  if (cell !== undefined && !takesCellThreads(target)) return badRequest('cell_not_on_sheet');
  const { authorId: _a, tokenId: _t, ...publicComment } = comment;
  const at = cell !== undefined ? { cell } : {};
  const next = applyElementDelta(target, { kind: 'comment-add', comment, ...at });
  // The Sheet already holds as many cell threads as it may.
  if (next === target) return json({ error: 'too_many_threads' }, { status: 409 });
  return {
    elements: tab.elements.map((el) => (el.id === elementId ? next : el)),
    elementId,
    delta: { kind: 'comment-add', comment: publicComment, ...at },
  };
}

// The emails a posted comment sends (add and reply alike, on the canvas or on a card, `itemId` naming the card, and
// for a card's thread `<card>/<thread>`, so the button opens that thread):
// the owner's new-comment email, and on a team plan one to each teammate it @-mentions
// (docs/specs/012-collaboration/comment-mentions.md), for a signed-in person's comment (never an API token's).
export function afterCommentPosted(
  ctx: PlanRouteContext,
  caller: Caller,
  comment: Comment,
  itemId?: string,
): void {
  const { doc, owner } = caller;
  if (!emailEnabled(ctx.env)) return;
  if (owner !== doc.ownerId)
    ctx.waitUntil?.(
      notifyNewComment(
        ctx.env,
        { id: doc.id, ownerId: doc.ownerId, name: doc.name, teamId: doc.teamId ?? null },
        comment.authorName,
        comment.ai === true,
      ),
    );
  if (doc.teamId && comment.mentions?.length && !ctx.token)
    ctx.waitUntil?.(
      notifyMentions(ctx.env, {
        plan: { id: doc.id, name: doc.name, teamId: doc.teamId },
        authorId: owner,
        authorFallbackName: ctx.accountEmail,
        comments: [comment],
        ...(itemId ? { itemId } : {}),
      }),
    );
}

// The phone notifications a comment posted on a tab sends (docs/specs/014-identity/phone-notifications.md): a
// signed-in person's, never an API token's.
function pushPosted(
  ctx: PlanRouteContext,
  caller: Caller,
  comment: Comment,
  tabId: string,
  written: { tab: TabDTO; change: Change | null },
): void {
  if (ctx.token || !written.change) return;
  ctx.waitUntil?.(
    pushNewComments(ctx.env, {
      plan: pushItemOf(caller.doc),
      tabId,
      authorId: caller.owner,
      authorName: comment.authorName ?? null,
      next: written.change.elements,
      previous: written.tab.elements,
    }),
  );
}

async function addComment(ctx: PlanRouteContext, id: string, tabId: string): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const elementId = typeof body.elementId === 'string' ? body.elementId : null;
  if (!elementId) return badRequest('missing elementId');
  // A Sheet cell's thread, by its cell key (`rowId:colId`).
  const cell = body.cell === undefined ? undefined : body.cell;
  if (cell !== undefined && !isCellKey(cell)) return badRequest('invalid cell');
  if (cell === undefined) return elementThreadRetired();
  const comment = await newComment(ctx, caller.owner, body);
  if (comment instanceof Response) return comment;
  const written = await writeTab(ctx, id, tabId, (tab) => appended(tab, elementId, comment, cell));
  if (written instanceof Response) return written;
  afterCommentPosted(ctx, caller, comment);
  pushPosted(ctx, caller, comment, tabId, written);
  console.info('[comments] added', {
    projectId: id,
    tabId,
    agent: ctx.token !== null,
    cell: cell !== undefined,
  });
  return json({ comment }, { status: 201 });
}

// Delete-own only: removing someone else's comment goes through the edit-gated tab save.
async function deleteOwn(
  ctx: PlanRouteContext,
  id: string,
  tabId: string,
  commentId: string,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    if (host.comment.authorId !== caller.owner) return forbidden();
    // An API token deletes only a comment an agent wrote, never its person's own words (docs/specs/024-agents/
    // agent-presence.md "Generated by AI"), as a card thread's delete (card-thread-routes.ts).
    if (ctx.token && !host.comment.ai)
      return json(
        {
          error: 'not_ai_comment',
          message: 'an agent deletes only the comments it wrote (marked ai)',
        },
        { status: 403 },
      );
    return {
      elements: removeComment(tab.elements, commentId),
      elementId: host.elementId,
      delta: { kind: 'comment-remove', commentId },
    };
  });
  if (written instanceof Response) return written;
  console.info('[comments] deleted', { projectId: id, tabId, agent: ctx.token !== null });
  return noContent();
}

async function threadVerb(
  ctx: PlanRouteContext,
  id: string,
  tabId: string,
  commentId: string,
  verb: ThreadVerb,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  if (verb === 'reply') {
    const body = await readBody(ctx);
    if (body instanceof Response) return body;
    const comment = await newComment(ctx, caller.owner, body);
    if (comment instanceof Response) return comment;
    const written = await writeTab(ctx, id, tabId, (tab) => {
      const host = findCommentHost(tab.elements, commentId);
      if (!host) return notFound();
      return host.cell === undefined
        ? elementThreadRetired()
        : appended(tab, host.elementId, comment, host.cell);
    });
    if (written instanceof Response) return written;
    afterCommentPosted(ctx, caller, comment);
    pushPosted(ctx, caller, comment, tabId, written);
    console.info('[comments] replied', { projectId: id, tabId, agent: ctx.token !== null });
    return json({ comment }, { status: 201 });
  }
  const resolved = verb === 'resolve';
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const el = tab.elements.find((e) => e.id === host.elementId)!;
    const thread = threadAt(el, host.cell)!;
    // Resolving a resolved thread, or reopening an open one, writes and relays nothing (PR17).
    if (thread.resolved === resolved) return 'unchanged';
    const delta: ElementDelta = {
      kind: 'comment-resolve',
      resolved,
      ...(host.cell !== undefined ? { cell: host.cell } : {}),
    };
    return {
      elements: tab.elements.map((e) => (e.id === el.id ? applyElementDelta(e, delta) : e)),
      elementId: el.id,
      delta,
    };
  });
  if (written instanceof Response) return written;
  console.info(
    `[comments] ${written.change ? (resolved ? 'resolved' : 'reopened') : `${verb} unchanged`}`,
    {
      projectId: id,
      tabId,
      agent: ctx.token !== null,
    },
  );
  return noContent();
}

// GET /api/projects/:id/comments?status=: the threads across the project, one tab read at a time (PR21). A
// grant confined to one tab lists that tab only.
async function listThreads(ctx: PlanRouteContext, id: string): Promise<Response> {
  const status = ctx.url.searchParams.get('status') ?? 'open';
  if (!isCommentListStatus(status)) return json({ error: 'invalid_status' }, { status: 400 });
  const doc = await getProject(ctx.env, id);
  if (!doc) return missingProject(ctx, id);
  const whole = await gateRead(ctx, id, doc.ownerId, doc.teamId);
  const viewer = ctx.resolveOwner();
  const threads: ProjectCommentThread[] = [];
  let readable = whole;
  let tabsRead = 0;
  for (const tabId of await tabIdsWithComments(ctx.env, id)) {
    if (!whole && !(await gateRead(ctx, id, doc.ownerId, doc.teamId, tabId))) continue;
    readable = true;
    // A tab whose body does not parse is left out of the list, not the whole list refused (E21).
    try {
      const tab = await getTab(ctx.env, id, tabId);
      if (tab) {
        // A cell whose Sheet is not stored on the tab has no A1 either.
        const names = await sheetCellNames(ctx.env, id, tab.id, tab.elements);
        const refOf = (el: Element, cell: string) => {
          const sheetId = el.type === 'shape' ? el.planSheet?.sheetId : undefined;
          return (sheetId ? names.cellRef(sheetId, cell) : undefined) ?? null;
        };
        threads.push(...threadsOfTab(tab, status, viewer, refOf));
      }
      tabsRead++;
    } catch (err) {
      console.warn('[comments] list skipped tab', { projectId: id, tabId, error: String(err) });
    }
  }
  if (!readable) return deniedOnTab(ctx, doc);
  console.info('[comments] listed', { projectId: id, status, tabsRead, threads: threads.length });
  const body: ProjectCommentsResponse = { threads };
  return json(body);
}

// The comment routes, or null for a path that is not theirs. Every refusal is logged here, once, with its code.
export async function handleCommentRoutes(ctx: PlanRouteContext): Promise<Response | null> {
  const res = await commentRoute(ctx);
  if (res && res.status >= 400)
    await logRefusal('[comments] refused', res, {
      projectId: ctx.segments[2],
      tabId: ctx.segments[4] ?? null,
      route: COMMENT_ROUTE_NAMES[ctx.segments.length] ?? ctx.segments[7] ?? 'comments',
      agent: ctx.token !== null,
    });
  return res;
}

async function commentRoute(ctx: PlanRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  const id = segments[2]!;
  if (segments.length === 4 && segments[3] === 'comments')
    return request.method === 'GET' ? listThreads(ctx, id) : methodNotAllowed();
  if (segments[3] !== 'tabs' || segments[5] !== 'comments') return null;
  const tabId = segments[4]!;
  if (segments.length === 6 && request.method === 'POST') return addComment(ctx, id, tabId);
  if (segments.length === 7 && request.method === 'DELETE')
    return deleteOwn(ctx, id, tabId, segments[6]!);
  const verb: ThreadVerb | null =
    segments[7] === 'reply'
      ? 'reply'
      : segments[7] === 'resolve'
        ? 'resolve'
        : segments[7] === 'reopen'
          ? 'reopen'
          : null;
  if (segments.length === 8 && verb)
    return request.method === 'POST'
      ? threadVerb(ctx, id, tabId, segments[6]!, verb)
      : methodNotAllowed();
  return null;
}
