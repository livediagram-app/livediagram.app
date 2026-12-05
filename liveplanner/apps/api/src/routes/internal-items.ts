// /api/internal/items/**: the One Explorer index's doors into a plan's content (docs/specs/015-api/api.md
// "Internal"), served by @liveworkspace/index-app's handleInternalItems with the app's key (INDEX_KEY). See it for
// the doors: a purge (one plan, or up to a hundred for a closed account), revoked links, notices for the emails,
// a copy into a new plan, and a workbench pairing's sessions closed in a plan's room (liveworkspace/docs/specs/011-workbench/workbench.md
// "Ending access").
//
// Each is a call to the plan's Durable Object (plan-client.ts). Where the plan is filed, its sharing and its
// Trash are the index's; a purge also drops the plan's previews at liveworkspace's media service (db/projects.ts
// `purgePlanPreviews`). The export door draws a plan for those previews (liveworkspace/docs/specs/006-media/previews.md), on the
// index's key or the media service's (MEDIA_KEY), and answers a plan's whole file for liveworkspace's Drive mirror, which
// calls it and the import door with DRIVE_KEY (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps",
// routes/internal-file.ts). liveworkspace's data export (liveworkspace/docs/specs/003-accounts/data-export.md) calls the
// export door alone with DATA_EXPORT_KEY, in every format, and reads a plan's boards and Sheets as CSV and its
// comment threads through the `csv` and `comments` formats. A notice is worked out off the index's path: a share link made (the first-share milestone),
// or someone's first time in through a link (the owner's "someone joined" email, and Project·Joined).
import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import {
  askIndexCommunityStates,
  JOINED_TELEMETRY_TYPE,
  checkMigrationTabSizes,
  handleInternalItems as handle,
  planKnowledgeChunks,
  knowledgeTextFromExport,
} from '@liveworkspace/index-app';
import { MAX_TAB_BYTES } from '../limits';
import { communityService } from '../community-service';
import {
  notifyAccessGranted,
  notifyAccessRequested,
  notifyApprovalRequested,
  notifyFirstShare,
} from '../email/notifications';
import { deleteAccount } from '../db/account';
import { purgePlanPreviews, getProject } from '../db/projects';
import { mediaClient, mediaOwner } from '../media';
import { planRoom } from '../plan-client';
import { closeTokenSessions, closeWorkbenchSessions } from '../room-access-client';
import { reportServerEvent } from '../server-telemetry';
import { importProjectFileFor } from './internal-file';
import { projectFromTemplate } from './internal-template';
import { indexAppClient, indexService } from '../index-service';
import { capStoredName } from '../names';
import type { Env } from '../types';
import { relayProjectRename } from '../room-client';

export function handleInternalItems(
  request: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void = (p) => void p,
): Promise<Response> {
  return handle(request, {
    key: serviceKeys(env, 'INDEX_KEY'),
    exportKey: serviceKeys(env, 'MEDIA_KEY'),
    driveKey: serviceKeys(env, 'DRIVE_KEY'),
    dataExportKey: serviceKeys(env, 'DATA_EXPORT_KEY'),
    app: 'liveplanner',
    migrationKey: serviceKeys(env, 'MIGRATION_KEY'),
    // The Community's sweep calls its door with the same key this api publishes with (liveworkspace community.md).
    communityKey: serviceKeys(env, 'COMMUNITY_KEY'),
    waitUntil,
    verifyGrant: (grant, id) => indexService.verifyGrant(env, grant, id),
    handlers: {
      // Where Community posts' items stand, as the index reads them, for the Community's sweep.
      communityStates: (posts) => askIndexCommunityStates(indexAppClient(env), posts),
      purge: async (id) => {
        await planRoom(env, id).purge();
        await purgePlanPreviews(env, id);
      },
      // A rescoped link (another level or tab) reloads its visitors into what it now opens; a revoked one sends
      // them away.
      // The plan drawn for liveworkspace's previews, or its whole file for the Drive mirror, by its Durable Object,
      // where the content is.
      export: (id, query) =>
        query.format === 'file'
          ? planRoom(env, id).exportFile(query)
          : planRoom(env, id).exportImage(query),
      // The plan's indexable text for a knowledgebase reading it (liveworkspace/docs/specs/004-index/
      // knowledge-sources.md): its whole file, read as the export door reads it, walked by the shared planKnowledgeChunks.
      knowledgeText: knowledgeTextFromExport(
        (id, query) => planRoom(env, id).exportFile(query),
        planKnowledgeChunks,
      ),
      // The plan for liveworkspace's data export (liveworkspace/docs/specs/003-accounts/data-export.md), by its Durable
      // Object: its boards and Sheets as CSV, and every comment thread with its real authors (plan-room/plan-export.ts).
      exportTables: (id) => planRoom(env, id).exportTables(),
      exportComments: (id) => planRoom(env, id).exportComments(),
      // A chart in a livedocuments item reading one range of a Sheet (liveworkspace/docs/specs/004-index/
      // sheet-sources.md), in the plan's room where the Sheets are: the plan's Sheets, and the range's read with a
      // watch for the item that asked.
      listSheets: (id) => planRoom(env, id).listSheets(),
      sheetRange: (id, ask, watcher) => planRoom(env, id).readSheetRange(ask, watcher),
      // A chart or table counting the plan's cards or showing a Dashboard metric (live-data.md), in the plan's room.
      planDataList: (id) => planRoom(env, id).planDataList(),
      planData: (id, ask, watcher) => planRoom(env, id).planData(ask, watcher),
      // A new plan from a Drive file, as its owner's (routes/internal-file.ts).
      import: (input) => importProjectFileFor(env, input),
      // A new item from one of this app's templates, a project kit's part (internal-template.ts).
      fromTemplate: (input) => projectFromTemplate(env, input),
      revoke: (id, codes, reason) => planRoom(env, id).revokeCodes(codes, reason),
      // Archived, moved out, trashed or restored at the index: the plan's time rules, Waits and repeating cards stop
      // while it is put away and take up again when it comes back (plan-room/plan-standing.ts).
      standing: (id, standing) => planRoom(env, id).takeStanding(standing),
      // An approval request (liveworkspace approvals.md, docs/specs/013-workspace/approvals.md): the approvers' email.
      approvalRequested: (id, notice) => notifyApprovalRequested(env, id, notice),
      // Request Access (liveworkspace request-access.md "The emails"): a manager's email when someone asks, and the
      // requester's when a manager shares it.
      accessRequested: (id, notice) => notifyAccessRequested(env, id, notice),
      accessGranted: (id, notice) => notifyAccessGranted(env, id, notice),
      // Someone's first time in through a link: the owner's email, and Project·Joined by the link's level.
      notice: (id, notice) =>
        notice.type === 'shared'
          ? notifyFirstShare(env, notice.actorId)
          : Promise.all([
              planRoom(env, id).joined(notice.personId),
              reportServerEvent(env, 'Project', 'Joined', JOINED_TELEMETRY_TYPE[notice.level]),
            ]),
      // A closed account, wherever it was closed: what liveplanner keeps for them beside their plans, and their name
      // off each plan of someone else's that names them.
      // Cards this plan sent to another plan changed (liveworkspace/docs/specs/004-index/send-to-plan.md "The chip"):
      // the room tells every open session, which reads its chips again with its own access.
      sourceChanged: (id, change) => planRoom(env, id).sourceChanged(change),
      personClosed: (personId) => deleteAccount(env, personId),
      // A guest who became an account (accounts merged them; the index tells each app): the pictures they uploaded
      // for Image fields, in liveworkspace's media service, become the account's. A guest is named there by a hash
      // of this app and their id (media.ts mediaOwner), so only this app can ask. Their plans are the index's, and
      // the sender's hourly notification allowance at liveworkspace is a rolling window not worth carrying over.
      // Their Community copies become the account's too (docs/specs/025-community/community.md).
      personMerged: async (guestId, userId) => {
        const media = mediaClient(env);
        if (media) {
          const merged = await media.mergeOwner(
            await mediaOwner(guestId),
            await mediaOwner(userId),
          );
          if (!merged.ok)
            throw new Error(`media: merging the guest's images answered ${merged.status}`);
        }
        await communityService.mergeCopier(env, guestId, userId);
      },
      anonymise: (id, personId, guestIds) => planRoom(env, id).anonymise(personId, guestIds),
      // An AI tool whose last token was revoked at liveworkspace: the plan forgets it and hands its cards back to the
      // person it worked for (plan-room/assistant-revoked.ts).
      assistantRevoked: (id, personId, client) =>
        planRoom(env, id).assistantRevoked(personId, client),
      // The reverse of a connection made both ways (liveworkspace/docs/specs/004-index/connected-tabs.md): one
      // connected tab at the end of the plan's tab bar.
      connectedTab: (id, write) => planRoom(env, id).addConnectedTab(write),
      // Connect as tabs: the linked tab whose pair was removed in the other file.
      disconnectedTab: (id, connectionId) => planRoom(env, id).removeConnectedTab(connectionId),
      // A rule's step from another app on this plan, and what its pickers may name here: the author's grant is
      // checked first (`verifyGrant` below), then the room makes the card in the step's chain.
      automationStep: (id, call) => planRoom(env, id).automationStep(call),
      automationTarget: (id) => planRoom(env, id).automationTarget(),
      // Send to Plan (plan-room/plan-send-door.ts): the person's Editor grant checked first, as a step's is.
      planSend: (id, call) => planRoom(env, id).planSend(call),
      // Diagrams and Plans (plan-room/plan-diagram-door.ts): a make or an edit on an Editor's grant, a graph or a
      // watch on any read, checked first by the internal door.
      planDiagram: (id, call) => planRoom(env, id).planDiagram(call),
      // A workbench pairing's access ended at liveworkspace: its sockets in this plan's room close.
      // An old livediagram.app document's liveplanner part, into its plan's room (plan-room/plan-migration.ts). A tab
      // over the tab cap refuses the whole part (413) before the room is called.
      migrate: async (payload) => {
        checkMigrationTabSizes(payload, MAX_TAB_BYTES);
        return planRoom(env, payload.id).importMigrated(payload);
      },
      workbenchClose: (id, pairingId) => closeWorkbenchSessions(env, id, pairingId),
      // A revoked API token: the sockets its room tickets opened (public-api-and-tokens.md "Revoking a token").
      tokenClose: (id, tokenId) => closeTokenSessions(env, id, tokenId),
      // Renamed at the index (one-explorer-contracts.md "An item's name", Work Tracker 1567): the plan takes the
      // name, and the editors open on it hear it as an agent's rename, so their name and browser tab follow it.
      renamed: async (id, title) => {
        if ((await planRoom(env, id).takeTitle(title)) === null) return;
        const named = await getProject(env, id);
        if (named) await relayProjectRename(env, id, named.name, named.tabs);
      },
      copy: async (from, to, tabId, copier, title) => {
        // The source as the copier may take it; through the plan's Community post's link, without its comments, its
        // people or its form responses' answers (community-redact.ts).
        // The source vouches for the copy's pictures until the copy's own report lands (copy-image-claims.ts).
        const source = await planRoom(env, from).exportCopy(tabId, copier, to);
        // No such plan, or no such tab in it.
        if (!source || (tabId && source.copy.tabs.length === 0)) return 'not_found';
        const { copy } = source;
        // The target is a new plan: a copy into one that already holds this content fails its keys, and nothing
        // is written (importCopy is one transaction); the kit answers that as a conflict.
        // Named as the index titled the copy (an older index sends none), so its first open starts it with the
        // name the Explorer lists, never as Untitled.
        const name = title ? capStoredName(title, null, 'project') : '';
        await planRoom(env, to).importCopy(name ? { ...copy, name } : copy);
        // A copy through a Community post's link counts toward the post (docs/specs/025-community/community.md
        // "Likes, reports and moderation"), once per copier and at most a few from one network: the copier's address
        // as the index saw it (an Explorer's copy). The api's own copy door counted it first
        // (routes/project-index-routes.ts), so this adds nothing then. An index that names no address counts the
        // copier as their own network.
        if (source.community && copier.by)
          waitUntil(
            communityService.countCopy(env, from, copier.by, copier.ip ?? `copier:${copier.by}`),
          );
        return { tabs: copy.tabs.length, items: copy.items.length };
      },
    },
  });
}
