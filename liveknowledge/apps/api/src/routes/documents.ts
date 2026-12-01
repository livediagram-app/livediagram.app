// /api/documents: a document's content and what it knows of itself (name, owner, provenance), its tabs, pages,
// comments and slide deck, and the realtime room. Where a document is filed, who may open it, its sharing and its
// Trash are the index's (liveworkspace/docs/specs/004-index/one-explorer.md); the doors an API client still calls for those are
// answered from it (document-index-routes.ts).

import { AGENT_HEADERS } from '../changesets/front-door';
import { pageCount } from '@liveknowledge/document';
import {
  countPages,
  knowledgePagesMax,
  knowledgeTierInfo,
  pagesRefused,
  pageTreeConflict,
  workerTierOf,
} from '../knowledge/tier-limits';
import { notePageWrites } from '../knowledge/page-authors';
import { writerOf } from '../knowledge/page-writer';
import { pageCreatorOf } from '../knowledge/knowledge-caller';
import { keepStoredKnowledge } from '../knowledge/page-knowledge';
import { documentSeen, seerFor } from '../knowledge/viewer-people';
import type { Tab } from '@liveknowledge/document';
import {
  carriedKnowledgeStyle,
  isReviewEvery,
  isValidTab,
  migrateIncomingTab,
  parseKnowledgeSettings,
} from '@liveknowledge/document';
import {
  createItemGrant,
  itemSourceOf,
  itemTabsOf,
  itemTabsRequest,
  itemTabsResponse,
  type ItemCreateRequest,
  itemAgentOf,
  forgetPutAwayGrant,
} from '@liveworkspace/index-app';
import { capStoredName } from '../names';
import {
  MAX_DECK_LEN,
  MAX_TAB_BYTES,
  TabTooLargeError,
  logTabRefused,
  tabDataBytes,
} from '../limits';
import {
  INDEX_GRANT_HEADER,
  indexIntentOf,
  INTENT_INVALID,
  MARK_USED_INVALID,
  readCreationIntent,
  readMarkUsed,
  type CreationIntent,
} from '@liveknowledge/api-schema';
import { getDocument, readReorderEntries, reorderTabs, seedTabs } from '../db';
import { relinkListedPages } from '../document-room/page-trash';
import { scopeRefusalOf, withAgentAccess } from '../knowledge/agent-access';
import {
  badRequest,
  CORS_HEADERS,
  documentTrashed,
  forbidden,
  json,
  notFound,
  payloadTooLarge,
} from '../responses';
import {
  placedEntries,
  readStoredPages,
  tabListRefusal,
  writeTabParents,
} from '../document-room/page-tree-store';
import { parseTabParent } from '@liveknowledge/document';
import { noteWatched, personActor } from '../knowledge/watch-notes';
import { documentDates, isDocumentSource } from '@liveknowledge/api-schema';
import {
  redactDocumentForCommunity,
  redactDocumentForReader,
  redactDocumentForScope,
} from '../redact-document';
import { handleCommunityOwnerRoutes } from './community-owner-routes';
import { answerOverview, parseViewQuery } from './document-views-route';
import { handleDocumentSharedTabs } from './document-shared-tabs-route';
import { relayDocumentRename } from '../room-client';
import { handleDocumentRoomRoutes } from './document-room-routes';
import { handleDocumentSubresources } from './document-subresource-routes';
import { compileSeededTabs, seedIntentOf } from './document-seed';
import { readDeckWrite } from './deck-write';
import { readStyleWrite, relayStyle, writeStyle } from './knowledge-style-write';
import type { DocumentDTO } from '../types';
import { notifyMilestone } from '../email/notifications';
import { reportOwnerActivity } from '../person/account-app';
import {
  initDocument,
  readDocumentMeta,
  readDocumentTabs,
  renameDocument,
  mergeDocumentPresentation,
  patchDocumentPresentation,
  setDocumentPresentation,
} from '../document-room/document-content';
import { identityOf } from '../document-room/document-route';
import { readOwnerCommunityState } from '../document-room/community-post';
import { documentRoom } from '../document-client';
import { indexFor, indexService, linkCodeOf } from '../index-service';
import { handleDocumentIndexRoutes, handleDocumentList } from './document-index-routes';
import { resolveDocumentGrant } from './document-grant';
import {
  COMMUNITY_CONTENT,
  gateEdit,
  gateWrite,
  gateGrant,
  grantCallerOf,
  missingDocument,
  requireOwner,
  type DocumentRouteContext,
  type RouteContext,
  readBody,
} from './context';

function isDocumentContext(ctx: RouteContext): ctx is DocumentRouteContext {
  return 'DOCUMENT_DB' in ctx.env;
}

// The longest document id the worker names a Durable Object by. Ids are UUIDs; this only stops a hostile create from
// naming objects with megabyte ids.
const MAX_DOCUMENT_ID = 200;

function intentRejected(): Response {
  return json({ error: INTENT_INVALID }, { status: 400 });
}

// /api/documents in the worker. The list and the index's doors (delete, copy, share) are answered from the index;
// the realtime room's ticket and upgrade here; everything else about one document, a create included, runs inside that
// document's Durable Object (docs/specs/015-api/api.md "Storage"), with the caller's identity and the index's grant as
// settled here.
export async function handleDocuments(ctx: RouteContext): Promise<Response> {
  const { request, segments } = ctx;
  if (segments[1] !== 'documents') return notFound();
  if (isDocumentContext(ctx)) return handleDocumentRequest(ctx);
  if (segments.length === 2 && request.method === 'GET') return handleDocumentList(ctx);
  const indexResp = await handleDocumentIndexRoutes(ctx);
  if (indexResp) return indexResp;
  const roomResp = await handleDocumentRoomRoutes(ctx);
  if (roomResp) return roomResp;
  return forwardToDocument(ctx);
}

// Hand a request about one document to its Durable Object, with the index's grant on it. A create names its document in
// the body, read here from a copy so the request goes on whole.
async function forwardToDocument(ctx: RouteContext): Promise<Response> {
  const { request, segments } = ctx;
  let documentId = segments[2] ?? '';
  let grant: Awaited<ReturnType<typeof resolveDocumentGrant>>;
  let renamedTo: string | null = null;
  // Where the index filed an API client's create, for its answer.
  let filed: { folderId: string | null; teamId: string | null } | null = null;
  // An API client's create that is a use of the document (docs/specs/015-api/api.md "Marking a document used").
  let marksUse = false;
  if (segments.length === 2) {
    if (request.method !== 'POST') return notFound();
    const read = await readBody({ ...ctx, request: request.clone() });
    if (read instanceof Response) return read;
    const owner = requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const { id: named, name } = read;
    if (typeof named !== 'string' || !named || typeof name !== 'string') {
      return badRequest('missing id/name');
    }
    documentId = named;
    if (documentId.length > MAX_DOCUMENT_ID) return notFound();
    if (request.headers.get(INDEX_GRANT_HEADER)) {
      grant = await resolveDocumentGrant(ctx, documentId);
    } else {
      // An API client's create (no grant): the index makes the item under the id the client minted, and the
      // document opens with the grant that comes back. The id already taken is the same client re-committing its
      // own document: the grant it holds decides (@liveworkspace/index-app createItemGrant).
      const create = createRequestOf(read);
      if (create instanceof Response) return create;
      const made = await createItemGrant(
        indexService,
        ctx.env,
        request,
        grantCallerOf(ctx),
        documentId,
        // The agent an API client's create was made by, for History (Work Tracker 1381).
        { ...create, agent: itemAgentOf(request, ctx.token, AGENT_HEADERS) ?? undefined },
        (body, status) => json(body, { status }),
      );
      if (made instanceof Response) return made;
      grant = made?.grant ?? null;
      // The index made the item now: a making (an id it already held is a re-commit, which is none).
      if (made?.item) {
        filed = { folderId: made.item.folderId, teamId: made.item.teamId };
        const making = readMarkUsed(read.markUsed);
        marksUse = making.ok && making.markUsed;
      }
    }
  } else {
    if (!documentId || documentId.length > MAX_DOCUMENT_ID) return notFound();
    grant = await resolveDocumentGrant(ctx, documentId);
    // An API client's rename is the index's title too; the editor renames there itself.
    if (segments.length === 3 && request.method === 'PUT' && (ctx.token || ctx.workbench)) {
      const body = await readBody({ ...ctx, request: request.clone() });
      if (!(body instanceof Response) && typeof body.name === 'string') renamedTo = body.name;
    }
  }
  if (grant instanceof Response) return grant;
  const res = await documentRoom(ctx.env, documentId).route(request, identityOf({ ...ctx, grant }));
  // A grant the room refused as put away is dropped, so the next call asks the index (Work Tracker 1323).
  forgetPutAwayGrant(indexService, request, grantCallerOf(ctx), documentId, res);
  // Making it is a use for the caller, recorded at the index beside the create as the editor records its own open;
  // never waited on. The room's 400 for a markUsed that is not a boolean made nothing, so it records nothing.
  if (marksUse && res.status === 201) {
    const client = indexFor(ctx.env, grantCallerOf(ctx));
    if (client)
      ctx.waitUntil?.(
        client.recordOpen(documentId, null).catch((err: unknown) => {
          console.warn('[documents] use not recorded', { documentId, error: String(err) });
        }),
      );
  }
  if (renamedTo !== null && res.ok) {
    const title = capStoredName(renamedTo, null, 'document');
    const client = indexFor(ctx.env, grantCallerOf(ctx));
    if (title && client)
      ctx.waitUntil?.(
        client.updateItem(documentId, { title }).catch((err: unknown) => {
          console.warn('[index] rename failed', { documentId, error: String(err) });
        }),
      );
  }
  // An API client's create answers where the index filed it (the MCP names the folder it landed in).
  if (filed && res.status === 201) {
    const answer = await res.json<{ document?: DocumentDTO | null }>();
    if (answer.document) answer.document = { ...answer.document, ...filed };
    return json(answer, { status: 201 });
  }
  return res;
}

// What an API client's create (POST /api/documents without a grant) asks the index for: the document's title,
// where it is filed (a folder or team named, else the index's default folder for its intent), its intent and
// provenance. The intent is the one the document records: the body's, else its seeded tabs'. A malformed intent
// refuses the create before the index makes anything.
function createRequestOf(body: Record<string, unknown>): ItemCreateRequest | Response {
  const given = body.intent === undefined ? null : readCreationIntent(body.intent);
  if (given && !given.ok) return intentRejected();
  const intent = given ? given.intent : seedIntentOf(body.tabs);
  const title =
    capStoredName(typeof body.name === 'string' ? body.name : '', null, 'document') || undefined;
  return {
    ...(title ? { title } : {}),
    // Left out, the index files it by its intent's default folder; a folder or team named is where it goes.
    ...(typeof body.folderId === 'string' || body.folderId === null
      ? { folderId: body.folderId }
      : {}),
    ...(typeof body.teamId === 'string' ? { teamId: body.teamId } : {}),
    intent: indexIntentOf(intent),
    source: itemSourceOf(body.source),
  };
}

// A document the index knows (the caller holds its grant) that nothing has started yet (a copy, or an item made in
// the Explorer and opened before its content was written) starts on its first read, as the owner the grant names
// (the index decides the owner). A grant from before the index named it falls back to its person, unless that person
// came in through a share link: a visitor, signed in or not, is never recorded as the owner. Null when there is no
// grant to start it with, or no owner to start it as.
async function startedDocument(ctx: DocumentRouteContext, id: string): Promise<DocumentDTO | null> {
  const found = await getDocument(ctx.env, id);
  if (found) return found;
  const grant = ctx.grant;
  if (!grant || grant.item !== id) return null;
  const ownerId = grant.owner ?? (linkCodeOf(grant.sub) || grant.shareCode ? null : grant.sub);
  if (!ownerId) return null;
  const now = Date.now();
  await initDocument(ctx.env, id, {
    name: 'Untitled',
    ownerId,
    teamId: grant.team,
    source: null,
    savedAt: now,
    createdAt: now,
  });
  console.info('[documents] started on open', { documentId: id });
  if (ownerId === grant.sub) ctx.waitUntil?.(notifyMilestone(ctx.env, ownerId));
  return getDocument(ctx.env, id);
}

// /api/documents/<id>/tabs: the document's tabs alone, `{ tabs: [{ id, name, kind: null }] }` (@liveworkspace/index-app
// tabs.ts), for the Share dialog's tab picker on liveworkspace.app, which would otherwise read the whole document.
// Gated like a read: a miss is 404; a tab's share link sees its own tab alone.
async function documentTabs(ctx: DocumentRouteContext, id: string): Promise<Response> {
  const grant = await gateGrant(ctx, id);
  if (!grant) return notFound();
  const rows = await readDocumentTabs(ctx.env, id);
  if (rows.length === 0 && !(await readDocumentMeta(ctx.env, id))) return notFound();
  return itemTabsResponse(itemTabsOf(rows, grant.tabScope), CORS_HEADERS);
}

// Everything about one document, inside its Durable Object (document-room/document-route.ts). An API token's kind is
// settled first and, with its person's role, narrows what it may do in every route below (knowledge/agent-access.ts).
export async function handleDocumentRequest(given: DocumentRouteContext): Promise<Response> {
  const ctx = withAgentAccess(given);
  return scopeRefusalOf(ctx, await documentRequest(ctx));
}

async function documentRequest(ctx: DocumentRouteContext): Promise<Response> {
  const { request, env, segments } = ctx;
  if (segments[1] !== 'documents') return notFound();
  // A knowledgebase in the Trash answers its owner and team 410 `document_trashed`, as the index's grant says (or its
  // room, for a grant from before the trash: Work Tracker 1323; docs/specs/013-workspace/trash.md).
  if (ctx.grant?.trashed && segments.length >= 3) return documentTrashed();
  if (segments.length === 2) {
    if (request.method === 'POST') {
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as Omit<Partial<DocumentDTO>, 'tabs'> & {
        tabs?: Tab[];
        intent?: unknown;
        markUsed?: unknown;
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      if (!body.id || typeof body.name !== 'string') {
        return badRequest('missing id/name');
      }
      // The document's own dates (docs/specs/015-api/api.md "Document dates"), refused whole when
      // invalid, before anything is written.
      const dates = documentDates(body, Date.now());
      if (!dates.ok) return badRequest('invalid document dates');
      // Seeded tabs given as a template are compiled first (docs/specs/015-api/api.md);
      // with no intent given, the first compiled tab supplies it, as the MCP derives it.
      let derivedIntent: CreationIntent | null = null;
      if (Array.isArray(body.tabs)) {
        const seed = compileSeededTabs(body.tabs, body.id);
        if ('refusal' in seed) return json(seed.refusal.body, { status: seed.refusal.status });
        body.tabs = seed.tabs as Tab[];
        derivedIntent = seed.intent;
      }
      // The creation intent (docs/specs/013-workspace/default-folders.md): which default folder a
      // create at the root of My Work lands in. Malformed, it refuses the create.
      const intent =
        body.intent === undefined && derivedIntent
          ? { ok: true as const, intent: derivedIntent }
          : readCreationIntent(body.intent);
      if (!intent.ok) {
        console.warn('documents: rejected reason=intent_invalid');
        return intentRejected();
      }
      // Whether making it is a use (docs/specs/015-api/api.md "Marking a document used"): absent
      // counts; anything but a boolean refuses the create before anything is written.
      const making = readMarkUsed(body.markUsed);
      if (!making.ok) {
        console.warn('documents: rejected reason=mark_used_invalid');
        return badRequest(MARK_USED_INVALID);
      }
      // Validate any seeded tabs up front (structure + per-tab byte cap) so a
      // create can't smuggle a malformed / oversized tab past the tab gate.
      if (Array.isArray(body.tabs)) {
        // Former stored shapes (an offline sync, an API-token script) are
        // migrated before validation, as every tab read migrates them (docs/specs/015-api/api.md).
        body.tabs = body.tabs.map((tab) => migrateIncomingTab(tab) as Tab);
        for (const tab of body.tabs) {
          if (!isValidTab(tab)) return badRequest('invalid tab');
          // The tab size cap (docs/specs/015-api/api.md "Tab size"), measured as stored,
          // before anything is written, so a create never leaves a document without its tabs.
          const bytes = tabDataBytes(tab);
          if (bytes > MAX_TAB_BYTES) {
            logTabRefused('create', tab.id, bytes);
            return payloadTooLarge();
          }
        }
        // A knowledgebase made with its pages (tiers.md): the fixed bound, then its creator's Knowledgebase Pages
        // over all of theirs, since the creator owns it. Asked only with Pro on.
        const pages = pageCount(body.tabs);
        if (pages > knowledgePagesMax()) return pageTreeConflict('page_limit');
        if (pages > 0) {
          const tier = await workerTierOf(env, { ownerId: owner, teamId: ctx.grant?.team ?? null });
          const over = await countPages(tier, body.id, pages);
          if (over) return pagesRefused(tier, over);
        }
      }
      // A create is the index's item made a moment ago (or, for an API client, by the worker on its behalf): its
      // grant must be for this document, at edit. A document already started is a re-commit of its owner's own id, never
      // a way to take someone else's.
      if (!(await gateEdit(ctx, body.id))) return forbidden();
      const started = await getDocument(env, body.id);
      const clash = started;
      if (clash && clash.ownerId !== owner) return forbidden();
      // The name cap (docs/specs/006-document/name-length.md): shortened here,
      // whoever the caller. A re-commit of the caller's own id compares against
      // what it already stores, so an unchanged pre-cap name is kept.
      const name = capStoredName(body.name, clash?.name ?? null, 'document');
      if (!name) return badRequest('missing id/name');
      // Who owns the pages this create makes (verification.md "The owner"): the signed-in person making it, from the
      // credentials. What a page's knowledge says in the body is never taken: a re-commit keeps what is stored, as a
      // whole-tab save does (keepStoredKnowledge), and an import's pages say they take no owner.
      const creator = pageCreatorOf(ctx);
      const incomingTabs: Tab[] | null = Array.isArray(body.tabs)
        ? body.tabs.map((tab) => {
            const stored = clash?.tabs.find((t) => t.id === tab.id) ?? null;
            const seeded: Tab = {
              ...tab,
              // An agent's or the API's tab write keeps no connection (connected-tabs.md "Agents and the CLI").
              ...(ctx.token ? { connection: undefined } : {}),
              name: capStoredName(tab.name, stored?.name ?? null, 'tab'),
            };
            keepStoredKnowledge(seeded, stored, creator);
            return seeded;
          })
        : null;
      if (typeof body.presentation === 'string' && body.presentation.length > MAX_DECK_LEN) {
        return badRequest('presentation too large');
      }
      // Tabs are the document's own (each document has its own store), so a seeded tab id can never name another
      // document's tab: a synced-back offline copy keeps its ids.
      const seeded = incomingTabs;
      const presentation = typeof body.presentation === 'string' ? body.presentation : null;
      // Only a genuine create takes the body's dates: a re-commit keeps the stored created date
      // (the upsert never rewrites it) and is modified now.
      const savedAt = clash ? Date.now() : dates.savedAt;
      // The document's own row: what it knows of itself, its dates and, usually none, the slide deck an Offline Mode
      // sync built offline (docs/specs/006-document/offline-mode.md); a re-commit keeps its owner, team, provenance
      // and deck.
      await initDocument(env, body.id, {
        name,
        ownerId: owner,
        teamId: ctx.grant?.team ?? null,
        // Provenance (docs/specs/013-workspace/folders.md): only the closed set of generated sources
        // is accepted; anything else (or absent) is a user-made document.
        source: isDocumentSource(body.source) ? body.source : null,
        savedAt,
        createdAt: dates.createdAt,
        presentation: clash ? null : presentation,
        // The Review Period a knowledgebase kept Offline chose, on the create that syncs it (verification.md "The
        // Review Period"); a period the api does not know is left out, and the knowledgebase reads as the default.
        // AI Editing rides it only from a person: an agent never raises its own reach (ai-editing.md "Who sets it").
        ...(!clash && isReviewEvery(body.knowledgeSettings?.reviewEvery)
          ? {
              knowledgeSettings: carriedKnowledgeSettings(
                body.knowledgeSettings,
                !!(ctx.token || ctx.workbench),
              ),
            }
          : {}),
        // Its Knowledgebase Style, on the same terms (page-surface.md "Knowledgebase Style"): read forgivingly,
        // the default left out.
        ...(!clash ? carriedKnowledgeStyle(body.knowledgeStyle) : {}),
      });
      // Seed tabs if the caller provided them. The editor app's
      // welcome flow uses this when it commits a fresh document
      // id — it ships the templated tab inline so the very
      // first per-tab fetch already has data.
      if (seeded) {
        try {
          await seedTabs(env, body.id, seeded, savedAt);
          // Who made these pages (knowledge/page-authors.ts): one batch, a person's or an agent's.
          if (seeded.length > 0)
            await notePageWrites(
              env,
              seeded.map((t) => t.id),
              writerOf(ctx, owner),
              savedAt,
            );
        } catch (error) {
          if (error instanceof TabTooLargeError) return payloadTooLarge();
          throw error;
        }
      }
      const liveDoc = await getDocument(env, body.id);
      if (!clash)
        console.info('[documents] created', { documentId: body.id, marked: making.markUsed });
      // A genuine create may be the owner's tenth document (docs/specs/014-identity/transactional-email.md #6).
      if (!clash) ctx.waitUntil?.(notifyMilestone(env, owner));
      // Making a document is activity for liveworkspace's onboarding series (it has made something), even before
      // any content reaches its summary push. A guest's is not sent.
      if (!clash) ctx.waitUntil?.(reportOwnerActivity(env, owner, Date.now()));
      return json({ document: liveDoc }, { status: 201 });
    }
  }

  // /api/documents/<id>/tabs
  const tabsOf = itemTabsRequest(request.method, segments, 'documents');
  if (tabsOf) return documentTabs(ctx, tabsOf);

  // /api/documents/<id>
  if (segments.length === 3) {
    const id = segments[2]!;
    if (request.method === 'GET') {
      // Read access is the grant's (docs/specs/013-workspace/share-roles.md): a miss is 404, never 403, so a
      // guessed id can't probe existence.
      const view = parseViewQuery(new URL(request.url), 'document');
      if (view instanceof Response) return view;
      const grant = await gateGrant(ctx, id, null, null, COMMUNITY_CONTENT);
      if (!grant) return notFound();
      const d = await startedDocument(ctx, id);
      if (!d) return missingDocument(ctx, id);
      // Redacted for every non-owner (redact-document.ts); a Community visitor sees the post's redactions
      // (docs/specs/025-community/community.md); a tab-scoped visitor
      // (docs/specs/013-workspace/tab-scoped-share-links.md) sees the other tabs locked.
      // The owner's read carries their post's state, for the header's Public badge after a reload.
      const caller = ctx.resolveOwner();
      const own =
        caller !== null && caller === d.ownerId
          ? { ...d, communityState: await readOwnerCommunityState(ctx.env) }
          : d;
      const redacted = redactDocumentForReader(own, caller);
      // A Viewer reads each page's people (its owner, verifier and approval) as stand-ins, never their ids
      // (share-roles.md "Ids a Viewer sees"). A Community visitor's pages carry no people at all.
      const see =
        grant.community || (caller !== null && caller === d.ownerId)
          ? null
          : seerFor(grant.role, caller, d.id);
      const reader = see ? documentSeen(redacted, see) : redacted;
      const liveDoc = redactDocumentForScope(
        grant.community ? redactDocumentForCommunity(reader) : reader,
        grant.tabScope,
      );
      // The overview view (docs/specs/024-agents/document-views.md), after the same gate and scope.
      if (view) return answerOverview(ctx, view, liveDoc, grant.tabScope, grant.community);
      // With Pro on, the figures the knowledgebase's tier sets (tiers.md), the same for everyone who opens it.
      const tier = grant.community ? null : await workerTierOf(env, d);
      const knowledgeTier = knowledgeTierInfo(tier);
      return json({ document: liveDoc, ...(knowledgeTier ? { knowledgeTier } : {}) });
    }
    if (request.method === 'PUT') {
      // Body: { name?, tabIds?, tabs?, presentation? }: name renames the document here (the index's title is the editor's own call,
      // or the worker's for an API client); `tabs` (preferred, docs/specs/006-document/tab-folders.md) reorders
      // and sets each tab's folder; `tabIds` is the legacy folder-less shape. All optional.
      const read = await readBody(ctx);
      if (read instanceof Response) return read;
      const body = read as {
        name?: string;
        tabIds?: unknown;
        tabs?: unknown;
        // Slide deck (docs/specs/012-collaboration/presentation-mode.md): serialised StoredPresentation, or null to
        // clear. Absent leaves the stored deck alone, so an ordinary rename can never wipe it.
        presentation?: string | null;
        // The deck the editor built `presentation` on (docs/specs/012-collaboration/speaker-note-cards.md "Two people
        // writing at once"): sent with it, the note cards are merged by card id with the stored deck.
        presentationBase?: string | null;
        // Only the slides the editor changed, in place of `presentation` (speaker-note-cards.md "Saving"): the
        // unload save of a deck too large to outlive the page.
        presentationPatch?: unknown;
        // The Knowledgebase Style (page-surface.md "Knowledgebase Style"): any of its fields. Absent leaves it.
        knowledgeStyle?: unknown;
      };
      const owner = requireOwner(ctx);
      if (owner instanceof Response) return owner;
      // The page tree's order and places are a page writer's (an Editor or a Participant); the Knowledgebase Style
      // and the knowledgebase's own name are an Editor's (docs/specs/030-knowledgebase/knowledgebases-and-pages.md
      // "Share roles"), so a Participant's write that names either is refused whole.
      if (!(await gateWrite(ctx, id))) return (await gateGrant(ctx, id)) ? forbidden() : notFound();
      const existing = await startedDocument(ctx, id);
      if (!existing) return missingDocument(ctx, id);
      const renames = typeof body.name === 'string' && body.name !== existing.name;
      const restyles = body.knowledgeStyle !== undefined;
      if ((renames || restyles) && !(await gateEdit(ctx, id))) return forbidden();
      const order = Array.isArray(body.tabs)
        ? readReorderEntries(body.tabs)
        : Array.isArray(body.tabIds)
          ? readReorderEntries(body.tabIds)
          : undefined;
      if (order === null) return badRequest('invalid tabs');
      // Undo of a delete reaches the server as the list that names the pages again: a page this person put in the
      // knowledgebase's Trash is linked back where the list puts it (page-trash.ts relinkListedPages), so one that
      // was never opened, whose body the editor does not hold to save, comes back too.
      if (order && !ctx.token)
        await relinkListedPages(
          env,
          id,
          order.map((entry) => (typeof entry === 'string' ? entry : entry.id)),
          owner,
        );
      // A rename meets the name cap (docs/specs/006-document/name-length.md); a
      // name echoed back unchanged (a reorder) is kept even if it predates it.
      const name =
        typeof body.name === 'string'
          ? capStoredName(body.name, existing.name, 'document')
          : existing.name;
      if (!name) return badRequest('missing name');
      // The page tree the list asks for (docs/specs/030-knowledgebase/blueprints/page-tree.md "Storage"): each
      // entry's `parent` places its page. One the tree does not take refuses the save whole, before anything is
      // written; a list that names no parent reads nothing.
      const placed = placedEntries(body.tabs);
      const places = placed.some((entry) => Object.hasOwn(entry, 'parent'));
      const storedPages = places ? await readStoredPages(env, id) : [];
      if (places) {
        const refused = tabListRefusal(storedPages, placed, knowledgePagesMax());
        if (refused) {
          console.warn('[document-save] page tree refused', { documentId: id, reason: refused });
          return pageTreeConflict(refused);
        }
      }
      const deck = readDeckWrite(body);
      if (deck instanceof Response) return deck;
      // A style the write names wrongly refuses it whole, before anything is written.
      const style = readStyleWrite(existing.knowledgeStyle, body);
      if (style instanceof Response) return style;
      // The deck first: one refused (past the deck cap, as sent or as merged) changes nothing, not even the name.
      // Only when the caller actually sent the field: `undefined` means "not my business", which is what every
      // existing client sends. A deck sent with what it was built on is merged card by card; without, as sent.
      if (deck.kind === 'patch') {
        if ((await patchDocumentPresentation(env, id, deck.patch)) === 'too_large')
          return payloadTooLarge();
      } else if (deck.kind === 'merge') {
        if (
          (await mergeDocumentPresentation(env, id, deck.presentation, deck.base)) === 'too_large'
        )
          return payloadTooLarge();
      } else if (deck.kind === 'set') await setDocumentPresentation(env, id, deck.presentation);
      await renameDocument(env, id, name, Date.now());
      if (order) await reorderTabs(env, id, order);
      if (places) {
        await writeTabParents(env, storedPages, placed);
        // The pages given a new parent are moves to their watchers (watching.md "Moved").
        const was = new Map(storedPages.map((p) => [p.id, p.parent]));
        const moved = placed.flatMap((entry) =>
          Object.hasOwn(entry, 'parent') &&
          was.has(entry.id) &&
          (was.get(entry.id) ?? undefined) !== (parseTabParent(entry.parent) ?? undefined)
            ? [entry.id]
            : [],
        );
        await noteWatched(env, {
          tabs: moved,
          kind: 'moved',
          actor: personActor(env, ctx.resolveOwner()),
        });
      }
      const restyled = await writeStyle(env, existing, style);
      const liveDoc = await getDocument(env, id);
      // The style reaches every open editor from here, the one who set it included: awaited, as the Review
      // Period's is, so the save's answer means the room has it.
      if (restyled) await relayStyle(env, id);
      // An agent's rename reaches the open editors (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab
      // renames"); an editor sends its own rename to the room itself.
      if (ctx.token && liveDoc && name !== existing.name)
        ctx.waitUntil?.(relayDocumentRename(env, id, liveDoc.name, liveDoc.tabs));
      return json({ document: liveDoc ? redactDocumentForReader(liveDoc, owner) : liveDoc });
    }
  }

  // /api/documents/<id>/community: publish to, edit in or remove from Community
  // (docs/specs/025-community/community.md).
  {
    const communityResp = await handleCommunityOwnerRoutes(ctx);
    if (communityResp) return communityResp;
  }

  // /api/documents/<id>/shared-tabs — what a delete leaves behind in other
  // documents (docs/specs/006-document/tab-document-many-to-many.md).
  {
    const sharedTabsResp = await handleDocumentSharedTabs(ctx);
    if (sharedTabsResp) return sharedTabsResp;
  }

  const subResp = await handleDocumentSubresources(ctx);
  if (subResp) return subResp;

  return notFound();
}

// The settings a create carries: as stored, less AI Editing when an agent sends them.
function carriedKnowledgeSettings(sent: unknown, agent: boolean) {
  const settings = parseKnowledgeSettings(sent);
  if (!agent) return settings;
  const { aiEditing: _ai, aiEditUnverifies: _un, ...rest } = settings;
  return rest;
}
