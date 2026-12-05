// /api/internal/items/**: the liveworkspace index's doors into a canvas's content (docs/specs/015-api/api.md
// "Internal"), answered by the shared kit (@liveworkspace/index-app handleInternalItems): the bearer check against
// INDEX_KEY, the paths and their bodies. See it for the doors: a purge (one canvas, or up to a hundred for a closed
// account), revoked links, notices for the emails, a copy into a new canvas, a person closed, merged or
// anonymised, and a workbench pairing's sessions closed in a canvas's room (liveworkspace/docs/specs/011-workbench/workbench.md
// "Ending access").
//
// Each is a call to the canvas's Durable Object (document-client.ts) or the person's own stores. Where the canvas is
// filed, its sharing and its Trash are the index's; a purge also tells the media service the canvas places nothing
// now and drops its previews there (liveworkspace/docs/specs/006-media/previews.md "Purging"). A notice is worked out off the index's
// path: a share link made (the first-share milestone), or someone's first time in through a link (the owner's
// "someone joined" email). The export door draws the canvas for liveworkspace's previews, which call it with
// MEDIA_KEY, and answers its whole file for liveworkspace's Drive mirror, which calls it and the import door with
// DRIVE_KEY (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps", routes/internal-file.ts), and its comment
// threads for liveworkspace's data export, which calls with DATA_EXPORT_KEY
// (liveworkspace/docs/specs/003-accounts/data-export.md). The migration's two doors
// take MIGRATION_KEY (docs/migration.md "Tooling"): a document's part into its room, and a person's shape libraries.
import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { indexService } from '../index-service';
import {
  askIndexCommunityStates,
  JOINED_TELEMETRY_TYPE,
  checkMigrationTabSizes,
  handleInternalItems as handle,
  canvasKnowledgeChunks,
  knowledgeTextFromExport,
} from '@liveworkspace/index-app';
import { MAX_TAB_BYTES } from '../limits';
import { countCommunityCopy } from '../community-service';
import { deleteAccount, mergeGuest } from '../db/account';
import { purgeDocumentPreviews, getDocument } from '../db/documents';
import { documentRoom } from '../document-client';
import { forgetImageRefs } from '../document-room/document-outbox';
import {
  notifyAccessGranted,
  notifyAccessRequested,
  notifyApprovalRequested,
  notifyFirstShare,
} from '../email/notifications';
import { personStore } from '../person-client';
import {
  closeArchivedSessions,
  closeTokenSessions,
  closeWorkbenchSessions,
} from '../room-access-client';
import { reportServerEvent } from '../server-telemetry';
import { importDocumentFileFor } from './internal-file';
import { documentFromGraph } from './internal-graph';
import { documentFromTemplate } from './internal-template';
import { documentFromPlan } from './internal-plan-diagram';
import { indexAppClient } from '../index-service';
import { capStoredName } from '../names';
import type { Env } from '../types';
import { relayDocumentRename } from '../room-client';

export function handleInternalItems(
  request: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void = (p) => void p,
): Promise<Response> {
  return handle(request, {
    key: serviceKeys(env, 'INDEX_KEY'),
    app: 'livediagram',
    exportKey: serviceKeys(env, 'MEDIA_KEY'),
    driveKey: serviceKeys(env, 'DRIVE_KEY'),
    dataExportKey: serviceKeys(env, 'DATA_EXPORT_KEY'),
    migrationKey: serviceKeys(env, 'MIGRATION_KEY'),
    // The Community's sweep calls its door with the same key this api publishes with (liveworkspace community.md).
    communityKey: serviceKeys(env, 'COMMUNITY_KEY'),
    waitUntil,
    verifyGrant: (grant, id) => indexService.verifyGrant(env, grant, id),
    handlers: {
      // Where Community posts' items stand, as the index reads them, for the Community's sweep.
      communityStates: (posts) => askIndexCommunityStates(indexAppClient(env), posts),
      purge: async (id) => {
        await documentRoom(env, id).purge();
        // The media service hears the canvas places nothing now, so an image only it placed can be swept.
        await Promise.all([purgeDocumentPreviews(env, id), forgetImageRefs(env, id)]);
      },
      // A rescoped link (another level or tab) reloads its visitors into what it now opens; a revoked one sends
      // them away.
      revoke: (id, codes, reason) => documentRoom(env, id).revokeCodes(codes, reason),
      // An approval request (liveworkspace approvals.md): the approvers' email.
      approvalRequested: (id, notice) => notifyApprovalRequested(env, id, notice),
      // Request Access (liveworkspace request-access.md "The emails"): a manager's email when someone asks, and the
      // requester's when a manager shares it.
      // And Access Requested, for the canvas's rules that hear it (docs/specs/013-workspace/automations.md).
      accessRequested: async (id, notice) => {
        await Promise.all([
          notifyAccessRequested(env, id, notice),
          documentRoom(env, id)
            .accessRequested({
              id: notice.requesterId,
              name: notice.requesterName,
              requestId: notice.requestId,
            })
            .catch((err: unknown) =>
              console.warn('[automations] access request not heard', { error: String(err) }),
            ),
        ]);
      },
      accessGranted: (id, notice) => notifyAccessGranted(env, id, notice),
      notice: (id, notice) =>
        notice.type === 'shared'
          ? notifyFirstShare(env, notice.actorId)
          : // Someone's first time in through a link: the owner's email, and Document·Joined by the link's level.
            Promise.all([
              documentRoom(env, id).joined(notice.personId, notice.level),
              reportServerEvent(env, 'Document', 'Joined', JOINED_TELEMETRY_TYPE[notice.level]),
            ]),
      // Renamed at the index (one-explorer-contracts.md "An item's name", Work Tracker 1567): the canvas takes the
      // name, and the editors open on it hear it as an agent's rename, so their name and browser tab follow it.
      renamed: async (id, title) => {
        if ((await documentRoom(env, id).takeTitle(title)) === null) return;
        const named = await getDocument(env, id);
        if (named) await relayDocumentRename(env, id, named.name, named.tabs);
      },
      copy: async (from, to, tabId, copier, title) => {
        // The source as the copier may take it: anyone but the owner takes the comments as the tab read serves
        // them; through the canvas's Community post's link, without its comments or the people on its actions.
        const source = await documentRoom(env, from).exportCopy(tabId, copier);
        // No such canvas, or no such tab in it.
        if (!source || (tabId && source.copy.tabs.length === 0)) return 'not_found';
        // The target is a new canvas: importCopy is one transaction, so a copy into one that already holds this
        // content fails its keys and writes nothing (the kit answers 409). The copy carries a grant for each image
        // its source could serve, so it serves them too (docs/specs/009-elements/images.md "Placement grants").
        // Named as the index titled the copy (an older index sends none), so its first open starts it with the
        // name the Explorer lists, never as Untitled.
        const name = title ? capStoredName(title, null, 'document') : '';
        await documentRoom(env, to).importCopy(name ? { ...source.copy, name } : source.copy);
        // A copy through a Community post's link counts toward the post (docs/specs/025-community/community.md
        // "Likes"), once per copier and at most a few from one network: the copier's address as the index saw it
        // (an Explorer's copy). The api's own copy door counted it first (routes/document-index-routes.ts), so this
        // adds nothing then. An index that names no address counts the copier as their own network.
        if (source.community && copier.by)
          waitUntil(countCommunityCopy(env, from, copier.by, copier.ip ?? `copier:${copier.by}`));
        return { tabs: source.copy.tabs.length, items: 0 };
      },
      // A Sheet a chart in the document reads changed (liveworkspace/docs/specs/004-index/sheet-sources.md): the
      // room tells every open session, which reads it again with its own access.
      sourceChanged: (id, change) => documentRoom(env, id).sourceChanged(change),
      // A closed account, wherever it was closed: what livediagram keeps for them beside their canvases.
      personClosed: async (personId) => void (await deleteAccount(env, personId)),
      // A guest who became an account: what livediagram keeps for the guest becomes the account's. A returning guest
      // of the old site (`legacy`, docs/migration.md step 6) may merge into another guest: the same moves, since
      // every one of them is keyed by any owner id (the media owner of a guest is its hash, `mediaOwner`).
      personMerged: (guestId, intoId) => mergeGuest(env, guestId, intoId),
      // Their name off each canvas of someone else's that names them.
      anonymise: (id, personId, guestIds) => documentRoom(env, id).anonymise(personId, guestIds),
      // The canvas drawn, for liveworkspace's previews (document-room.ts `exportImage`), or its whole file, for the
      // Drive mirror (`exportFile`).
      export: (id, query) =>
        query.format === 'file'
          ? documentRoom(env, id).exportFile(query)
          : documentRoom(env, id).exportImage(query),
      // The canvas's indexable text for a knowledgebase reading it (liveworkspace/docs/specs/004-index/
      // knowledge-sources.md): its whole file, read as the export door reads it, walked by the shared canvasKnowledgeChunks.
      knowledgeText: knowledgeTextFromExport(
        (id, query) => documentRoom(env, id).exportFile(query),
        canvasKnowledgeChunks,
      ),
      // Every comment thread in the canvas with its real authors, for the data export (document-room.ts
      // `exportComments`). It has no boards or sheets, so the door's `csv` format is a 404.
      exportComments: (id) => documentRoom(env, id).exportComments(),
      // A new canvas from a Drive file, as its owner's (routes/internal-file.ts).
      import: (input) => importDocumentFileFor(env, input),
      // A new item from one of this app's templates, a project kit's part (internal-template.ts).
      fromTemplate: (input) => documentFromTemplate(env, input),
      // View As Diagram's new canvas or redrawn tab, from a liveplanner board's graph (internal-plan-diagram.ts).
      drawPlanDiagram: (draw) => documentFromPlan(env, draw),
      // Send to Diagram's new canvas, drawn from another app's graph (internal-graph.ts).
      fromGraph: (input) => documentFromGraph(env, input),
      // An old livediagram.app document's livediagram part, into its canvas's room (document-migration.ts). A tab over
      // the tab cap refuses the whole part (413) before the room is called.
      migrate: async (payload) => {
        checkMigrationTabSizes(payload, MAX_TAB_BYTES);
        return documentRoom(env, payload.id).importMigrated(payload);
      },
      // An old livediagram.app person's shape libraries, into their store (the person migration door,
      // docs/migration.md): added as a guest's are on sign-in, an id already there left alone.
      migratePerson: (payload) =>
        personStore(env, payload.personId).adoptShapeLibraries(payload.shapeLibraries),
      // The reverse of a connection made both ways (liveworkspace/docs/specs/004-index/connected-tabs.md): one
      // connected tab at the end of the canvas's tab bar.
      connectedTab: (id, write) => documentRoom(env, id).addConnectedTab(write),
      // Connect as tabs: the linked tab whose pair was removed in the other file.
      disconnectedTab: (id, connectionId) => documentRoom(env, id).removeConnectedTab(connectionId),
      // A rule's step from another app on this item, and what its pickers may name here: the author's grant is
      // checked first (`verifyGrant` below), then the room runs it in the step's chain.
      automationStep: (id, call) => documentRoom(env, id).automationStep(call),
      automationTarget: (id) => documentRoom(env, id).automationTarget(),
      // A workbench pairing's access ended at liveworkspace: its sockets in this canvas's room close.
      workbenchClose: (id, pairingId) => closeWorkbenchSessions(env, id, pairingId),
      // An API token was revoked at liveworkspace: the sockets its room tickets opened here (its live views) close.
      tokenClose: (id, tokenId) => closeTokenSessions(env, id, tokenId),
      // Where the canvas stands after an archive, move out, trash or restore (the index calls it off its own path, so
      // the room call costs the trash nothing). Into the Trash, from anywhere: its room ends every session now
      // (docs/specs/013-workspace/trash.md).
      // The room keeps where it stands (@liveworkspace/automations/room standing.ts): put away, its rules run nothing.
      standing: async (id, standing) => {
        await documentRoom(env, id).takeStanding(standing);
        if (standing.trashed) await documentRoom(env, id).trashed();
        // Archived from anywhere (one-explorer.md "Archived from elsewhere while open"): every session ends with 4010,
        // and each editor leaves for the Explorer. A move or a restore (neither flag) closes nothing.
        else if (standing.archived) await closeArchivedSessions(env, id);
      },
    },
  });
}
