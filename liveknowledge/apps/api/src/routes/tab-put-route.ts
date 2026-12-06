// PUT /api/documents/<id>/tabs/<tabId>: the editor's whole-tab autosave and nothing else's
// (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames"; blueprint "The tab
// PUT"). A token is refused; the save is merged with every recorded changeset its editor had not
// seen and with the room's collaboration ledger, then written at the revision it read.

import { pageCount } from '@liveknowledge/document';
import { restoreHiddenPeople } from '@liveworkspace/api-kit/hidden-people';
import {
  countPages,
  knowledgePagesMax,
  pagesRefused,
  pageTreeConflict,
  workerTierOf,
} from '../knowledge/tier-limits';
import { relinkTrashedTab } from '../document-room/page-trash';
import { SOMEONE, asTabWriter } from '@liveworkspace/automations/room';
import { pageCreatorOf } from '../knowledge/knowledge-caller';
import { keepStoredKnowledge, ownerPatch } from '../knowledge/page-knowledge';
import { savedBy } from '../knowledge/page-writer';
import { notePageWrite, savedPageChanged } from '../knowledge/page-authors';
import { noteWatched, personActor } from '../knowledge/watch-notes';
import {
  CHANGESET_MERGE_WINDOW_MS,
  CHANGESET_SEEN_HEADER,
  TAB_SAVE_CAS_ATTEMPTS,
  TAB_SAVE_CHANGES_HEADER,
  parseChangesetSeen,
  readTabSaveChanges,
} from '@liveknowledge/api-schema';
import {
  holdsDraft,
  isValidTab,
  mergeSaveOverStored,
  migrateIncomingTab,
  type Tab,
} from '@liveknowledge/document';
import {
  confirmTabConnection,
  connectionToKeep,
  sameConnection,
  tabConnectionOf,
} from '@liveworkspace/index-app';
import { indexAppClient } from '../index-service';
import { mergeChangesetsIntoSave } from '../changesets/plans';
import { newCommentsBy, rewriteCommentAuthors } from '../comments';
import {
  changesetMergePages,
  getTab,
  isTabRevStale,
  saveVersionStampStatement,
  upsertTabAtRev,
} from '../db';
import { getParticipant } from '../person/profiles';
import { emailEnabled } from '../email/client';
import { notifyMentions, notifyNewComment } from '../email/notifications';
import { pushItemOf, pushNewComments } from '../person/push';
import { MAX_TAB_BYTES, bodyExceedsCap, storeTab } from '../limits';
import { capStoredName } from '../names';
import { badRequest, conflict, json, notFound, payloadTooLarge } from '../responses';
import { applyRoomLedger, fetchRoomLedger, relayPages } from '../room-client';
import { readStoredPages, tabParentRefusal } from '../document-room/page-tree-store';
import type { TabSaveDocument } from '../db/tab-save-document';
import { grantOn, readBody, type DocumentRouteContext } from './context';

// Fields of the stored record, not of the tab body; a client echoing them back never stores them
// (CS32).
// `connection` is the tab's own column (connected-tabs.md), read from the save on its own (connectionToKeep).
const RECORD_FIELDS = ['rev', 'documentId', 'orderIndex', 'updatedAt', 'connection'] as const;

// A token never does a whole-tab save (CS45): answered before anything is read.
export function refuseTokenTabPut(
  ctx: DocumentRouteContext,
  documentId: string,
  tabId: string,
): Response | null {
  if (!ctx.token) return null;
  console.info('[changeset] whole-tab-refused', { documentId, tabId, tokenId: ctx.token.id });
  return json(
    {
      error: 'use_changesets',
      message: `Agents and scripts write tabs with changesets: POST /api/documents/${documentId}/tabs/${tabId}/changesets`,
    },
    { status: 405 },
  );
}

// The caller has passed the edit gate for this tab.
export async function handleTabPut(
  ctx: DocumentRouteContext,
  existing: TabSaveDocument,
  tabId: string,
  owner: string,
): Promise<Response> {
  const read = await readBody(ctx);
  if (read instanceof Response) return read;
  const saved = await writeTabSave(ctx, existing, tabId, owner, read);
  return saved instanceof Response ? saved : json({ tab: saved.tab });
}

// The stored tab as getTab answers it.
type StoredTab = Awaited<ReturnType<typeof getTab>>;

// What a whole-tab save wrote: the echo the PUT answers, the elements now stored and the revision written.
type SavedTab = {
  tab: Tab & Record<string, unknown>;
  elements: Tab['elements'];
  rev: number;
};

// The whole-tab save's pipeline, from the body on: the PUT's, and the delta save's with the tab it rebuilt
// (docs/specs/006-document/delta-saves.md). `stored` is a read the caller already made, used by the first attempt in
// place of its own; a lost race reads again. Answers a Response for any refusal.
export async function writeTabSave(
  ctx: DocumentRouteContext,
  existing: TabSaveDocument,
  tabId: string,
  owner: string,
  read: Record<string, unknown>,
  opts: { stored?: StoredTab } = {},
): Promise<Response | SavedTab> {
  const { request, env } = ctx;
  const id = existing.id;
  // A former stored shape (freehand points before docs/specs/006-document/stroke-points.md,
  // from a browser loaded before a deploy) is migrated, not refused.
  const received = migrateIncomingTab(read) as Tab;
  // Structural schema gate (shared with the app, @liveknowledge/document): discriminant, required
  // fields, endpoints, array bounds + unique ids.
  if (!isValidTab(received)) return badRequest('invalid tab');
  // Byte cap on the single tab (the body cap bounds the whole request; this bounds one tab's
  // element + comment tree). See bodyExceedsCap for why the header alone isn't enough.
  if (bodyExceedsCap(request, received, MAX_TAB_BYTES)) return payloadTooLarge();
  const incoming = withoutRecordFields({ ...received, id: tabId });
  // A connected tab the editor adds, or connects again (connected-tabs.md "Connecting"): exactly
  // `{ id, app, itemId }`, after the index made the connection for this tab. The index opens it only here.
  const sentConnection = tabConnectionOf(received);
  const seenHeader = request.headers.get(CHANGESET_SEEN_HEADER);
  const seen = parseChangesetSeen(seenHeader);
  if (seenHeader !== null && seen === null) {
    console.warn('[changeset] seen-invalid', { documentId: id, tabId, length: seenHeader.length });
  }

  // What this save changed, by id (docs/specs/012-collaboration/collab-race-hardening.md "A save is merged with the
  // stored tab"): merged over the stored tab, so a peer's page or writing this save never saw stays. Absent (an
  // editor from before it) or unreadable, the tab is stored as sent.
  const changesHeader = request.headers.get(TAB_SAVE_CHANGES_HEADER);
  const changes = readTabSaveChanges(changesHeader);
  if (changesHeader !== null && changes === null) {
    console.warn('[tab-save] changes-invalid', {
      documentId: id,
      tabId,
      length: changesHeader.length,
    });
  }
  const scoped = (grantOn(ctx, id)?.tabScope ?? null) !== null;
  for (let attempt = 1; attempt <= TAB_SAVE_CAS_ATTEMPTS; attempt += 1) {
    // The stored tab and the changesets this editor had not seen, read together. Changesets merge
    // first, so their before-image compare sees the save as sent; then the room's ledger.
    // The room's ledger is fetched alongside them (it needs only the tab's id), and merged after.
    const [existingTab, merge, fetchedLedger] = await Promise.all([
      attempt === 1 && opts.stored !== undefined ? opts.stored : getTab(env, id, tabId),
      mergeUnseenChangesets(ctx, incoming, seen),
      fetchRoomLedger(env, id, tabId, request.headers.get('X-Room-Cursor')),
    ]);
    // A page in the Trash saved again (an Undo, or a peer still writing in it): linked back first, and read again as
    // stored (knowledgebases-and-pages.md "The page Trash").
    if (!existingTab && !scoped && (await relinkTrashedTab(env, id, tabId))) continue;
    // The page tree's check (docs/specs/030-knowledgebase/blueprints/page-tree.md "The room's check"): a new page
    // past the limit, or a page placed where the tree does not take it, is refused before anything is merged or
    // written. A stored page saved where it already sits reads nothing more.
    if (!existingTab || (existingTab.parent ?? undefined) !== (incoming.parent ?? undefined)) {
      // A save holding a connection is a connected row, which never meets the page limit (links-and-embeds.md).
      // A new page is told to the owner's Knowledgebase Pages too (tiers.md), asked only with Pro on.
      const [stored, tier] = await Promise.all([
        readStoredPages(env, id),
        workerTierOf(env, existing),
      ]);
      const refused = tabParentRefusal(
        stored,
        tabId,
        incoming.parent,
        sentConnection !== undefined,
        knowledgePagesMax(),
      );
      if (refused) {
        console.warn('[tab-save] page tree refused', { documentId: id, tabId, reason: refused });
        return pageTreeConflict(refused);
      }
      if (!existingTab && sentConnection === undefined) {
        const over = await countPages(tier, id, pageCount(stored) + 1);
        if (over) {
          console.warn('[tab-save] page tree refused', { documentId: id, tabId, reason: 'pages' });
          return pagesRefused(tier, over);
        }
      }
    }
    const ledger = applyRoomLedger(merge.tab, fetchedLedger);
    const commentAuthors = ledger.commentAuthors;
    // A copy: each attempt starts again from the save as sent, merged over the tab as this attempt read it, with
    // every id a Viewer's copy had hidden put back from the stored tab first, so no rule below reads a placeholder
    // and no save wipes an id (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees").
    const sent = restoreHiddenPeople(ledger.tab, existingTab);
    const body: Tab =
      existingTab && changes ? mergeSaveOverStored(existingTab, sent, changes) : { ...sent };
    // The name cap (docs/specs/006-document/name-length.md): a new or changed name is shortened;
    // an autosave echoing the stored name unchanged keeps it.
    body.name = capStoredName(body.name, existingTab?.name ?? null, 'tab');
    // A page's knowledge fields are the knowledge routes' to write (knowledge/page-knowledge.ts): a whole-tab save
    // keeps what is stored, so an editor that has not heard of a Verify cannot undo it. A new page's owner is the
    // signed-in person making it, from the credentials, never the body (verification.md "The owner").
    const creator = pageCreatorOf(ctx);
    const owned = keepStoredKnowledge(body, existingTab, creator);
    // A tab's name is structure (docs/specs/013-workspace/tab-scoped-share-links.md): a tab-scoped
    // editor's save stores its content under the name the tab already has, and never makes a tab: its
    // tab gone (deleted while its editor was open) reads as missing rather than coming back.
    if (scoped) {
      if (!existingTab) return notFound();
      body.name = existingTab.name;
    }
    // Data-loss backstop (docs/specs/006-document/per-tab-storage.md): refuse to blank a tab that
    // holds content unless the editor marks the empty write intentional (`X-Allow-Empty: 1`, set
    // only when it had the tab's content authoritatively loaded).
    if (
      body.elements.length === 0 &&
      existingTab &&
      existingTab.elements.length > 0 &&
      request.headers.get('X-Allow-Empty') !== '1'
    ) {
      return conflict('empty_tab_overwrite_blocked');
    }
    const orderIndex = existingTab?.orderIndex ?? existing.nextOrderIndex;
    // Newly added comments carry the resolved owner's profile, never the client's claim
    // (docs/specs/014-identity/auth-and-guest-access.md). Read from the accounts Worker and remembered
    // per isolate for a minute (person/profiles.ts), so a run of autosaves asks once.
    // With no profile the writer is still the owner: the comments already stored stay locked.
    const writerParticipant = await getParticipant(env, owner);
    const sanitised: Tab = {
      ...body,
      elements: rewriteCommentAuthors(
        body.elements,
        existingTab?.elements ?? [],
        writerParticipant ?? { id: owner, name: '', color: '', createdAt: 0 },
        commentAuthors,
      ),
    };
    const connection = connectionToKeep(sentConnection, {
      exists: existingTab !== null,
      connection: existingTab?.connection ?? null,
    });
    let rev = 0;
    try {
      // The merged tab may outgrow the request: the storage layer measures what it stores
      // (docs/specs/015-api/api.md "Tab size").
      const store = () =>
        storeTab(async () => {
          rev = await upsertTabAtRev(
            env,
            id,
            sanitised,
            orderIndex,
            existingTab?.rev ?? 0,
            connection,
          );
        });
      // A save that makes its tab says who made it, for a Tab Added rule (docs/specs/013-workspace/automations.md).
      const written = await (existingTab
        ? store()
        : asTabWriter(
            env,
            'tab_added',
            async () => ({
              by: {
                id: owner,
                name: writerParticipant?.name ?? SOMEONE.name,
                color: writerParticipant?.color ?? SOMEONE.color,
              },
              role: 'editor' as const,
            }),
            store,
          ));
      if (!written) return payloadTooLarge();
    } catch (err) {
      if (!isTabRevStale(err)) throw err;
      console.warn('[changeset] lost-race', { documentId: id, tabId, attempt, write: 'save' });
      continue;
    }
    logMerge(id, tabId, merge);
    // The page's new owner to every open editor, its maker's included: the save it sent carried none.
    if (owned && creator) {
      const told = relayPages(env, id, [ownerPatch(tabId, creator)], '[knowledge]').catch(() => 0);
      if (ctx.waitUntil) ctx.waitUntil(told);
      else await told;
    }
    // Who made the page and who last changed it (knowledge/page-authors.ts), for Page Health: a draft's autosave is
    // not a change to the page (docs/specs/030-knowledgebase/editing.md "Save").
    // A Save keeps a version of the page as saved (the save trigger, VH1a), which names the person who pressed Save.
    if (savedPageChanged(existingTab, sanitised))
      await notePageWrite(
        env,
        tabId,
        savedBy(owner, writerParticipant?.name),
        undefined,
        writerParticipant && !holdsDraft(sanitised)
          ? [
              saveVersionStampStatement(env, tabId, rev, {
                id: owner,
                name: writerParticipant.name,
                color: writerParticipant.color,
              }),
            ]
          : [],
      );
    // A stored page saved under a new parent is a move to its watchers (watching.md "Moved").
    if (existingTab && (existingTab.parent ?? undefined) !== (sanitised.parent ?? undefined))
      await noteWatched(env, { tabs: [tabId], kind: 'moved', actor: personActor(env, owner) });
    // The tab holding a new connection is in: the index confirms it, or its sweep takes it back within the hour.
    const kept = connection ?? existingTab?.connection;
    if (connection && !sameConnection(connection, existingTab?.connection)) {
      ctx.waitUntil?.(confirmTabConnection(indexAppClient(env), id, tabId, connection));
    }
    // docs/specs/014-identity/transactional-email.md (#1): an edit-role visitor adding a comment
    // notifies the owner; on a team document, the teammates the writer's new comments @-mention hear of it
    // (docs/specs/012-collaboration/comment-mentions.md). Their own comments only, read from the authors the
    // server just set.
    // Only a save that could email anyone looks: a visitor's (the owner's email), or any on a team document (mentions).
    const fresh =
      emailEnabled(env) && (owner !== existing.ownerId || existing.teamId)
        ? newCommentsBy(sanitised.elements, existingTab?.elements ?? [], owner)
        : [];
    if (fresh.length > 0 && owner !== existing.ownerId) {
      ctx.waitUntil?.(
        notifyNewComment(
          env,
          { id, ownerId: existing.ownerId, name: existing.name, teamId: existing.teamId ?? null },
          writerParticipant?.name ?? null,
        ),
      );
    }
    if (existing.teamId && fresh.some((c) => c.mentions?.length)) {
      ctx.waitUntil?.(
        notifyMentions(env, {
          document: { id, name: existing.name, teamId: existing.teamId },
          authorId: owner,
          authorFallbackName: ctx.accountEmail,
          comments: fresh,
        }),
      );
    }
    // Phone notifications for the writer's new comments (docs/specs/014-identity/phone-notifications.md), email or
    // not. An API token never gets here (CS45, refused above).
    ctx.waitUntil?.(
      pushNewComments(env, {
        document: pushItemOf({ ...existing, id }),
        tabId,
        authorId: owner,
        authorName: writerParticipant?.name ?? null,
        next: sanitised.elements,
        previous: existingTab?.elements ?? [],
      }),
    );
    // Echo what was just written instead of reading it back; folder is link metadata the client
    // strips before persisting, so it is absent by design.
    return {
      tab: {
        ...sanitised,
        id: tabId,
        name: body.name,
        documentId: id,
        orderIndex,
        updatedAt: Date.now(),
        rev,
        ...(kept ? { connection: kept } : {}),
      },
      elements: sanitised.elements,
      rev,
    };
  }
  return conflict('tab_busy');
}

type MergeOutcome = { tab: Tab; records: number; merged: number; superseded: number };

// Every recorded changeset of this tab after the revision the editor has seen, or, from an editor
// too old to say (no header), those of the last CHANGESET_MERGE_WINDOW_MS, page by page.
async function mergeUnseenChangesets(
  ctx: DocumentRouteContext,
  save: Tab,
  seen: number | null,
): Promise<MergeOutcome> {
  const after =
    seen === null ? { since: Date.now() - CHANGESET_MERGE_WINDOW_MS } : { afterRev: seen };
  let outcome: MergeOutcome = { tab: save, records: 0, merged: 0, superseded: 0 };
  for await (const page of changesetMergePages(ctx.env, save.id, after)) {
    const step = mergeChangesetsIntoSave(outcome.tab, page);
    outcome = {
      tab: step.tab,
      records: outcome.records + page.length,
      merged: outcome.merged + step.merged,
      superseded: outcome.superseded + step.superseded,
    };
  }
  return outcome;
}

function logMerge(documentId: string, tabId: string, merge: MergeOutcome): void {
  if (merge.merged > 0) {
    console.info('[changeset] merged-on-save', {
      documentId,
      tabId,
      records: merge.records,
      elements: merge.merged,
    });
  }
  if (merge.superseded > 0) {
    console.info('[changeset] superseded-on-save', {
      documentId,
      tabId,
      elements: merge.superseded,
    });
  }
}

function withoutRecordFields(tab: Tab): Tab {
  const copy = { ...tab } as Tab & Partial<Record<(typeof RECORD_FIELDS)[number], unknown>>;
  for (const field of RECORD_FIELDS) delete copy[field];
  return copy;
}
