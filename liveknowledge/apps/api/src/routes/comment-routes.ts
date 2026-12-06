// The comment endpoints (docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add, delete-own,
// reply, resolve, reopen and react on a tab, and the thread listing across a document. People and agents use the same
// endpoints, gated by participation; every write goes through the tab's revision (I8), retried once on a lost
// race, and reaches the room as an `el-delta` without author or token ids.

import { collabKeyFor, reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { peopleForReader } from '@liveworkspace/api-kit/hidden-people';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { agentCommentMarksOf } from '@liveworkspace/index-app';
import { AGENT_HEADERS } from '../changesets/front-door';
import {
  COMMENT_TEXT_MAX,
  isCommentListStatus,
  type DocumentCommentThread,
  type DocumentCommentsResponse,
} from '@liveknowledge/api-schema';
import {
  applyElementDelta,
  isReactionId,
  sanitizeMentions,
  type Comment,
  type Element,
  type ElementDelta,
} from '@liveknowledge/document';
import { commentThreadOf, findCommentHost, removeComment, threadsOfTab } from '../comments';
import { getDocument, getTab, isTabRevStale, tabIdsWithComments, upsertTabAtRev } from '../db';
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
  grantOn,
  missingDocument,
  readBody,
  requireOwner,
  type DocumentRouteContext,
} from './context';

type ThreadVerb = 'reply' | 'resolve' | 'reopen';

type Doc = NonNullable<Awaited<ReturnType<typeof getDocument>>>;
type CommentCaller = { doc: Doc; owner: string };
type Caller = CommentCaller;

// The caller and the document, when the caller may take part on the tab.
async function participant(
  ctx: DocumentRouteContext,
  id: string,
  tabId: string,
): Promise<Caller | Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const doc = await getDocument(ctx.env, id);
  if (!doc) return missingDocument(ctx, id);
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
  ctx: DocumentRouteContext,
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
      console.info('[comments] lost race', { documentId: id, tabId, attempt });
      continue;
    }
    ctx.waitUntil?.(relayElementDelta(ctx.env, id, tabId, change.elementId, change.delta));
    return { tab, change };
  }
  return json({ error: 'tab_busy', message: 'the tab kept changing; try again' }, { status: 409 });
}

// The longest display name a comment takes from the caller (a presence name's bound).
const COMMENT_NAME_MAX = 80;

// A new comment from the caller, its author fields server-stamped (and the token id, for an agent: PR23).
async function newComment(
  ctx: DocumentRouteContext,
  owner: string,
  body: Record<string, unknown>,
): Promise<Comment | Response> {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('missing text');
  if (text.length > COMMENT_TEXT_MAX) return badRequest('text too long');
  const mentions = sanitizeMentions(body.mentions);
  const writer = await getParticipant(ctx.env, owner);
  // With no profile name (a guest, say), the name on the caller's cursor: display identity, as presence's is, and the
  // name the room would stamp on the same comment from an Editor. An agent's is its token's, never one it sends.
  const sent =
    !ctx.token && typeof body.name === 'string' ? body.name.trim().slice(0, COMMENT_NAME_MAX) : '';
  return {
    id: crypto.randomUUID(),
    text,
    createdAt: Date.now(),
    authorName: writer?.name || sent || 'Anonymous',
    authorColor: writer?.color ?? '#94a3b8',
    authorId: owner,
    // An agent's comment (an API token: the MCP, the CLI, a script) says so: Generated by AI
    // (docs/specs/024-agents/agent-presence.md "Comments").
    ...(ctx.token
      ? {
          tokenId: ctx.token.id,
          ai: true as const,
          // Its assistant's name, and its ask when the body asks (inbox-reading.md "AI comments").
          ...agentCommentMarksOf(ctx.request, ctx.token, AGENT_HEADERS, body),
        }
      : {}),
    ...(mentions ? { mentions } : {}),
  };
}

// Which comment route a path of this many segments is; a thread verb names itself (its last segment).
const COMMENT_ROUTE_NAMES: Record<number, string> = { 4: 'list', 6: 'add', 7: 'own' };

// Appends `comment` to the thread of `elementId`, as the editor does (it unresolves a resolved thread).
function appended(tab: TabDTO, elementId: string, comment: Comment): Mutation {
  const target = tab.elements.find((el) => el.id === elementId);
  if (!target || target.type === 'arrow') return notFound();
  const { authorId: _a, tokenId: _t, ...publicComment } = comment;
  const next = applyElementDelta(target, { kind: 'comment-add', comment });
  // A thread at the cap takes no more (COMMENTS_MAX): said, never answered 201 for a comment nobody stored, nor
  // written, relayed or emailed about.
  if (next === target) return json({ error: 'thread_full' }, { status: 409 });
  return {
    elements: tab.elements.map((el) => (el.id === elementId ? next : el)),
    elementId,
    delta: { kind: 'comment-add', comment: publicComment },
  };
}

// The emails a posted comment sends (add and reply alike): the owner's new-comment email, and on a team document
// one to each teammate it @-mentions (docs/specs/012-collaboration/comment-mentions.md), for a signed-in person's
// comment (never an API token's).
function afterCommentPosted(ctx: DocumentRouteContext, caller: Caller, comment: Comment): void {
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
        document: { id: doc.id, name: doc.name, teamId: doc.teamId },
        authorId: owner,
        authorFallbackName: ctx.accountEmail,
        comments: [comment],
      }),
    );
}

// The phone notifications a comment posted on a tab sends (docs/specs/014-identity/phone-notifications.md): a
// signed-in person's, never an API token's.
function pushPosted(
  ctx: DocumentRouteContext,
  caller: Caller,
  comment: Comment,
  tabId: string,
  written: { tab: TabDTO; change: Change | null },
): void {
  if (ctx.token || !written.change) return;
  ctx.waitUntil?.(
    pushNewComments(ctx.env, {
      document: pushItemOf(caller.doc),
      tabId,
      authorId: caller.owner,
      authorName: comment.authorName ?? null,
      next: written.change.elements,
      previous: written.tab.elements,
    }),
  );
}

async function addComment(ctx: DocumentRouteContext, id: string, tabId: string): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const elementId = typeof body.elementId === 'string' ? body.elementId : null;
  if (!elementId) return badRequest('missing elementId');
  const comment = await newComment(ctx, caller.owner, body);
  if (comment instanceof Response) return comment;
  const written = await writeTab(ctx, id, tabId, (tab) => appended(tab, elementId, comment));
  if (written instanceof Response) return written;
  afterCommentPosted(ctx, caller, comment);
  pushPosted(ctx, caller, comment, tabId, written);
  console.info('[comments] added', {
    documentId: id,
    tabId,
    agent: ctx.token !== null,
  });
  return json({ comment }, { status: 201 });
}

// Whether the caller may change `comment` (edit or delete it): their own, and for an API token only one an agent
// wrote, so an assistant never rewrites or removes a person's words, even its own person's (agent-presence.md "Edit
// and delete own").
function notOwned(ctx: DocumentRouteContext, caller: Caller, comment: Comment): Response | null {
  if (comment.authorId !== caller.owner) return forbidden();
  if (ctx.token && !comment.ai)
    return json(
      {
        error: 'not_ai_comment',
        message: 'an agent edits and deletes only the comments it wrote (marked ai)',
      },
      { status: 403 },
    );
  return null;
}

// Edit-own: the caller's own comment's text, stamped `editedAt` and relayed as a `comment-edit` delta.
async function editOwn(
  ctx: DocumentRouteContext,
  id: string,
  tabId: string,
  commentId: string,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('missing text');
  if (text.length > COMMENT_TEXT_MAX) return badRequest('text too long');
  const editedAt = Date.now();
  let edited: Comment | null = null;
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const refused = notOwned(ctx, caller, host.comment);
    if (refused) return refused;
    // The same words again write and relay nothing, and answer the comment as it is.
    if (host.comment.text === text) {
      edited = host.comment;
      return 'unchanged';
    }
    edited = { ...host.comment, text, editedAt };
    const delta: ElementDelta = { kind: 'comment-edit', commentId, text, editedAt };
    return {
      elements: tab.elements.map((el) =>
        el.id === host.elementId ? applyElementDelta(el, delta) : el,
      ),
      elementId: host.elementId,
      delta,
    };
  });
  if (written instanceof Response) return written;
  console.info('[comments] edited', { documentId: id, tabId, agent: ctx.token !== null });
  return json({ comment: edited });
}

// Delete-own only: removing someone else's comment goes through the edit-gated tab save.
async function deleteOwn(
  ctx: DocumentRouteContext,
  id: string,
  tabId: string,
  commentId: string,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const refused = notOwned(ctx, caller, host.comment);
    if (refused) return refused;
    return {
      elements: removeComment(tab.elements, commentId),
      elementId: host.elementId,
      delta: { kind: 'comment-remove', commentId },
    };
  });
  if (written instanceof Response) return written;
  console.info('[comments] deleted', { documentId: id, tabId, agent: ctx.token !== null });
  return noContent();
}

async function threadVerb(
  ctx: DocumentRouteContext,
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
      return host ? appended(tab, host.elementId, comment) : notFound();
    });
    if (written instanceof Response) return written;
    afterCommentPosted(ctx, caller, comment);
    pushPosted(ctx, caller, comment, tabId, written);
    console.info('[comments] replied', { documentId: id, tabId, agent: ctx.token !== null });
    return json({ comment }, { status: 201 });
  }
  const resolved = verb === 'resolve';
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const el = tab.elements.find((e) => e.id === host.elementId)!;
    const thread = commentThreadOf(el)!;
    // Resolving a resolved thread, or reopening an open one, writes and relays nothing (PR17).
    if (thread.resolved === resolved) return 'unchanged';
    const delta: ElementDelta = { kind: 'comment-resolve', resolved };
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
      documentId: id,
      tabId,
      agent: ctx.token !== null,
    },
  );
  return noContent();
}

// POST .../comments/:commentId/react { emoji, on }: a Participant's reaction on a comment
// (docs/specs/012-collaboration/comment-reactions.md "How it is stored and travels"). The room relays element deltas
// from an Editor only, so a session that may comment but not edit reacts here, as it comments. The name is the
// caller's profile's; `by` is their collab key, derived from who they are (docs/specs/013-workspace/share-roles.md
// "The collab key"), never a `key` the body names (an older editor still sends one, unread). People react,
// agents only read: a token is refused.
async function reactTo(
  ctx: DocumentRouteContext,
  id: string,
  tabId: string,
  commentId: string,
): Promise<Response> {
  const caller = await participant(ctx, id, tabId);
  if (caller instanceof Response) return caller;
  if (ctx.token) return forbidden();
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const { emoji, on } = body;
  if (!isReactionId(emoji)) return badRequest('unknown emoji');
  if (typeof on !== 'boolean') return badRequest('missing on');
  const writer = await getParticipant(ctx.env, caller.owner);
  // `person` is the reactor's hashed person id, so a closed account's reactions can be found and anonymised
  // (comment-reactions.md).
  const delta: ElementDelta = {
    kind: 'comment-react',
    commentId,
    emoji,
    by: await collabKeyFor(caller.owner),
    name: writer?.name ?? 'Anonymous',
    person: await reactionPersonFor(caller.owner),
    on,
  };
  const written = await writeTab(ctx, id, tabId, (tab) => {
    const host = findCommentHost(tab.elements, commentId);
    if (!host) return notFound();
    const el = tab.elements.find((e) => e.id === host.elementId)!;
    // A resolved thread keeps its chips but takes no new reaction until it is reopened
    // (docs/specs/012-collaboration/comment-reactions.md "Reacting"); taking one's own away still works.
    if (on && commentThreadOf(el)?.resolved === true)
      return json({ error: 'thread_resolved' }, { status: 409 });
    const next = applyElementDelta(el, delta);
    if (next === el) return 'unchanged';
    return {
      elements: tab.elements.map((e) => (e.id === el.id ? next : e)),
      elementId: el.id,
      delta,
    };
  });
  if (written instanceof Response) return written;
  console.info(
    `[comments] ${written.change ? (on ? 'reacted' : 'unreacted') : 'react unchanged'}`,
    {
      documentId: id,
      tabId,
    },
  );
  return noContent();
}

// GET /api/documents/:id/comments?status=: the threads across the document, one tab read at a time (PR21). A
// grant confined to one tab lists that tab only.
async function listThreads(ctx: DocumentRouteContext, id: string): Promise<Response> {
  const status = ctx.url.searchParams.get('status') ?? 'open';
  if (!isCommentListStatus(status)) return json({ error: 'invalid_status' }, { status: 400 });
  const doc = await getDocument(ctx.env, id);
  if (!doc) return missingDocument(ctx, id);
  const whole = await gateRead(ctx, id, doc.ownerId, doc.teamId);
  const viewer = ctx.resolveOwner();
  const threads: DocumentCommentThread[] = [];
  let readable = whole;
  let tabsRead = 0;
  for (const tabId of await tabIdsWithComments(ctx.env, id)) {
    if (!whole && !(await gateRead(ctx, id, doc.ownerId, doc.teamId, tabId))) continue;
    readable = true;
    // A tab whose body does not parse is left out of the list, not the whole list refused (E21).
    try {
      const tab = await getTab(ctx.env, id, tabId);
      if (tab) threads.push(...threadsOfTab(tab, status, viewer));
      tabsRead++;
    } catch (err) {
      console.warn('[comments] list skipped tab', { documentId: id, tabId, error: String(err) });
    }
  }
  // A grant confined to a tab with no comments yet still reads that tab: an empty list, as a whole-canvas reader
  // gets, rather than the refusal a caller with no grant at all gets.
  const scope = whole || readable ? null : (grantOn(ctx, id)?.tabScope ?? null);
  if (scope !== null && (await gateRead(ctx, id, doc.ownerId, doc.teamId, scope))) readable = true;
  if (!readable) return deniedOnTab(ctx, doc);
  console.info('[comments] listed', { documentId: id, status, tabsRead, threads: threads.length });
  // A Viewer reads who was mentioned by name, not by id (share-roles.md "Ids a Viewer sees").
  const body: DocumentCommentsResponse = {
    threads: peopleForReader(threads, grantOn(ctx, id)?.role, viewer),
  };
  return json(body);
}

// The comment routes, or null for a path that is not theirs. Every refusal is logged here, once, with its code.
export async function handleCommentRoutes(ctx: DocumentRouteContext): Promise<Response | null> {
  const res = await commentRoute(ctx);
  if (res && res.status >= 400)
    await logRefusal('[comments] refused', res, {
      documentId: ctx.segments[2],
      tabId: ctx.segments[4] ?? null,
      route: COMMENT_ROUTE_NAMES[ctx.segments.length] ?? ctx.segments[7] ?? 'comments',
      agent: ctx.token !== null,
    });
  return res;
}

async function commentRoute(ctx: DocumentRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  const id = segments[2]!;
  if (segments.length === 4 && segments[3] === 'comments')
    return request.method === 'GET' ? listThreads(ctx, id) : methodNotAllowed();
  if (segments[3] !== 'tabs' || segments[5] !== 'comments') return null;
  const tabId = segments[4]!;
  if (segments.length === 6 && request.method === 'POST') return addComment(ctx, id, tabId);
  if (segments.length === 7 && request.method === 'DELETE')
    return deleteOwn(ctx, id, tabId, segments[6]!);
  if (segments.length === 7 && request.method === 'PUT')
    return editOwn(ctx, id, tabId, segments[6]!);
  const verb: ThreadVerb | null =
    segments[7] === 'reply'
      ? 'reply'
      : segments[7] === 'resolve'
        ? 'resolve'
        : segments[7] === 'reopen'
          ? 'reopen'
          : null;
  if (segments.length === 8 && segments[7] === 'react')
    return request.method === 'POST' ? reactTo(ctx, id, tabId, segments[6]!) : methodNotAllowed();
  if (segments.length === 8 && verb)
    return request.method === 'POST'
      ? threadVerb(ctx, id, tabId, segments[6]!, verb)
      : methodNotAllowed();
  return null;
}
