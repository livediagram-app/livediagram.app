// /api/internal/items/**: the One Explorer index's doors into a design's content (docs/specs/015-api/api.md
// "Internal"), served by @liveworkspace/index-app's handleInternalItems with the app's key (INDEX_KEY). See it for
// the doors: a purge (one design, or up to a hundred for a closed account), revoked links, notices for the emails,
// a copy into a new design, and a workbench pairing's sessions closed in a design's room
// (liveworkspace/docs/specs/011-workbench/workbench.md "Ending access").
//
// Each is a call to the design's Durable Object (design-client.ts). Where the design is filed, its sharing and its
// Trash are the index's; a purge also drops the design's previews in liveworkspace's media service
// (liveworkspace/docs/specs/006-media/previews.md "Purging"). A notice is worked out off the index's path: a share link made (the
// first-share milestone), or someone's first time in through a link (the owner's "someone joined" email). The export
// door draws the design for liveworkspace's previews, which call it with MEDIA_KEY, and answers its whole file for
// liveworkspace's Drive mirror, which calls it and the import door with DRIVE_KEY (liveworkspace/docs/specs/005-drive/drive.md
// "Contracts > The apps", routes/internal-file.ts), and its comment threads for liveworkspace's data export, which calls
// with DATA_EXPORT_KEY (liveworkspace/docs/specs/003-accounts/data-export.md).
import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import {
  askIndexCommunityStates,
  JOINED_TELEMETRY_TYPE,
  checkMigrationTabSizes,
  handleInternalItems as handle,
  canvasKnowledgeChunks,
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
import { mergeMediaOwner } from '../media';
import { purgeDesignPreviews, getDesign } from '../db/designs';
import { designRoom } from '../design-client';
import {
  closeArchivedSessions,
  closeTokenSessions,
  closeWorkbenchSessions,
  tellTrashed,
} from '../room-access-client';
import { reportServerEvent } from '../server-telemetry';
import { importDesignFileFor } from './internal-file';
import { designFromTemplate } from './internal-template';
import { indexAppClient } from '../index-service';
import { capStoredName } from '../names';
import type { Env } from '../types';
import { relayDesignRename } from '../room-client';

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
    app: 'livedesign',
    migrationKey: serviceKeys(env, 'MIGRATION_KEY'),
    // The Community's sweep calls its door with the same key this api publishes with (liveworkspace community.md).
    communityKey: serviceKeys(env, 'COMMUNITY_KEY'),
    waitUntil,
    handlers: {
      // Where Community posts' items stand, as the index reads them, for the Community's sweep.
      communityStates: (posts) => askIndexCommunityStates(indexAppClient(env), posts),
      purge: async (id) => {
        await designRoom(env, id).purge();
        await purgeDesignPreviews(env, id);
      },
      // A rescoped link (another level or tab) reloads its visitors into what it now opens; a revoked one sends
      // them away.
      revoke: (id, codes, reason) => designRoom(env, id).revokeCodes(codes, reason),
      // An approval request (liveworkspace approvals.md): the approvers' email.
      approvalRequested: (id, notice) => notifyApprovalRequested(env, id, notice),
      // Request Access (liveworkspace request-access.md "The emails"): a manager's email when someone asks, and the
      // requester's when a manager shares it.
      // And Access Requested, for the design's rules that hear it (docs/specs/013-workspace/automations.md).
      accessRequested: async (id, notice) => {
        await Promise.all([
          notifyAccessRequested(env, id, notice),
          designRoom(env, id)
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
              designRoom(env, id).joined(notice.personId, notice.level),
              reportServerEvent(env, 'Document', 'Joined', JOINED_TELEMETRY_TYPE[notice.level]),
            ]),
      // A Sheet a chart in the design reads changed (liveworkspace/docs/specs/004-index/sheet-sources.md): the
      // room tells every open session, which reads it again with its own access.
      sourceChanged: (id, change) => designRoom(env, id).sourceChanged(change),
      // A closed account, wherever it was closed: what livedesign keeps for them beside their designs (their images),
      // and their name off each design of someone else's that names them.
      personClosed: (personId) => deleteAccount(env, personId),
      // A guest who became an account (accounts merged them; the index tells each app): their images in
      // liveworkspace's media service and their Community copies become the account's. A guest has no workbench (it
      // needs a token), and their designs are the index's to move.
      personMerged: async (guestId, userId) => {
        await mergeMediaOwner(env, guestId, userId);
        await communityService.mergeCopier(env, guestId, userId);
      },
      anonymise: (id, personId, guestIds) => designRoom(env, id).anonymise(personId, guestIds),
      // A workbench pairing's access ended at liveworkspace: its sockets in this design's room close.
      // An old livediagram.app document's livedesign part, into its design's room (design-room/design-migration.ts). A tab
      // over the tab cap refuses the whole part (413) before the room is called.
      migrate: async (payload) => {
        checkMigrationTabSizes(payload, MAX_TAB_BYTES);
        return designRoom(env, payload.id).importMigrated(payload);
      },
      // The reverse of a connection made both ways (liveworkspace/docs/specs/004-index/connected-tabs.md): one
      // connected tab at the end of the design's tab bar.
      connectedTab: (id, write) => designRoom(env, id).addConnectedTab(write),
      // Connect as tabs: the linked tab whose pair was removed in the other file.
      disconnectedTab: (id, connectionId) => designRoom(env, id).removeConnectedTab(connectionId),
      workbenchClose: (id, pairingId) => closeWorkbenchSessions(env, id, pairingId),
      // A revoked API token: the sockets its room tickets opened (public-api-and-tokens.md "Revoking a token").
      tokenClose: (id, tokenId) => closeTokenSessions(env, id, tokenId),
      // Where the design stands after an archive, move, trash or restore (docs/specs/013-workspace/trash.md "Open
      // editors"): trashed anywhere (the api, MCP, the Explorer), its room tells every editor and
      // closes. Nothing is kept, so a restore reopens as before.
      // The room keeps where it stands first (@liveworkspace/automations/room standing.ts): put away, its rules run
      // nothing.
      standing: async (id, standing) => {
        await designRoom(env, id).takeStanding(standing);
        if (standing.trashed) await tellTrashed(env, id, 'design-trashed');
        // Archived from anywhere (one-explorer.md "Archived from elsewhere while open"): every session ends with 4010,
        // and each editor leaves for the Explorer. A move or a restore (neither flag) closes nothing.
        else if (standing.archived) await closeArchivedSessions(env, id);
      },
      // Renamed at the index (one-explorer-contracts.md "An item's name", Work Tracker 1567): the design takes the
      // name, and the editors open on it hear it as an agent's rename, so their name and browser tab follow it.
      renamed: async (id, title) => {
        if ((await designRoom(env, id).takeTitle(title)) === null) return;
        const named = await getDesign(env, id);
        if (named) await relayDesignRename(env, id, named.name, named.tabs);
      },
      copy: async (from, to, tabId, copier, title) => {
        // The source as the copier may take it: anyone but the owner takes the comments as the tab read serves them;
        // through the design's Community post's link, without its comments or the people on its actions.
        const source = await designRoom(env, from).exportCopy(tabId, copier);
        // No such design, or no such tab in it.
        if (!source || (tabId && source.copy.tabs.length === 0)) return 'not_found';
        const { copy } = source;
        // The target is a new design: a copy into one that already holds this content fails its keys, and nothing
        // is written (importCopy is one transaction); the kit answers that as a conflict.
        // Named as the index titled the copy (an older index sends none), so its first open starts it with the
        // name the Explorer lists, never as Untitled.
        const name = title ? capStoredName(title, null, 'design') : '';
        await designRoom(env, to).importCopy(name ? { ...copy, name } : copy);
        // A copy through a Community post's link counts toward the post (docs/specs/025-community/community.md
        // "Likes, reports and moderation"), once per copier and at most a few from one network: the copier's address
        // as the index saw it (an Explorer's copy). The api's own copy door counted it first
        // (routes/design-index-routes.ts), so this adds nothing then. An index that names no address counts the
        // copier as their own network.
        if (source.community && copier.by)
          waitUntil(
            communityService.countCopy(env, from, copier.by, copier.ip ?? `copier:${copier.by}`),
          );
        return { tabs: copy.tabs.length, items: 0 };
      },
      // The design drawn, for liveworkspace's previews (design-room.ts `exportImage`), or its whole file, for the
      // Drive mirror (`exportFile`).
      export: (id, query) =>
        query.format === 'file'
          ? designRoom(env, id).exportFile(query)
          : designRoom(env, id).exportImage(query),
      // The design's indexable text for a knowledgebase reading it (liveworkspace/docs/specs/004-index/
      // knowledge-sources.md): its whole file, read as the export door reads it, walked by the shared canvasKnowledgeChunks.
      knowledgeText: knowledgeTextFromExport(
        (id, query) => designRoom(env, id).exportFile(query),
        canvasKnowledgeChunks,
      ),
      // Every comment thread in the design with its real authors, for the data export (design-room.ts
      // `exportComments`). It has no boards or sheets, so the door's `csv` format is a 404.
      exportComments: (id) => designRoom(env, id).exportComments(),
      // A new design from a Drive file, as its owner's (routes/internal-file.ts).
      import: (input) => importDesignFileFor(env, input),
      // A new item from one of this app's templates, a project kit's part (internal-template.ts).
      fromTemplate: (input) => designFromTemplate(env, input),
    },
  });
}
