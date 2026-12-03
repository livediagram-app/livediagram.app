// A document's snapshots (docs/specs/013-workspace/snapshots.md; liveworkspace/docs/specs/014-snapshots/snapshots.md):
// the thin door onto @liveworkspace/snapshots. A snapshot is the document's own file (document-file.ts), and a revert
// reads it back keeping every tab's id, writes its tabs and deck in place, then tells the room, which forgets its
// ledger and closes every socket so each open editor reloads onto the reverted document.

import {
  DEFAULT_KNOWLEDGE_SETTINGS,
  DEFAULT_KNOWLEDGE_STYLE,
  type Tab,
} from '@liveknowledge/document';
import { knownItemOwnerScope } from '@liveworkspace/media';
import {
  serveSnapshots,
  type SnapshotCaller,
  type SnapshotDoor,
  snapshotRetention,
} from '@liveworkspace/snapshots/server';
import { replaceTabs } from '../db/tabs';
import { authorOf } from '../routes/changesets';
import { gateEdit, type DocumentRouteContext } from '../routes/context';
import {
  isSnapshotTaken,
  revertedTabsOf,
  snapshotCallerOf,
  snapshotRouteOf,
  snapshotTextOf,
} from '@liveworkspace/index-app/room/storage/snapshots';
import type { TabConnection } from '@liveworkspace/index-client';
import { hearsEvent, keptSnapshots, queueEvent, silently } from '@liveworkspace/automations/room';
import {
  setDocumentPresentation,
  setKnowledgeSettings,
  setKnowledgeStyle,
} from './document-content';
import { exportDocumentFile, readDocumentFile } from './document-file';

export function documentSnapshotDoor(
  env: DocumentRouteContext['env'],
  documentId: string,
): SnapshotDoor {
  return {
    exportFile: async () => snapshotTextOf(await exportDocumentFile(env, documentId, null)),
    replaceContent: async (text) => {
      const read = readDocumentFile(text, { keepIds: true });
      if (!read.ok) return read.failure === 'too_large' ? 'too_large' : 'invalid';
      const tabs = revertedTabsOf<Omit<Tab, 'id' | 'name'>, TabConnection>(read.content.copy.tabs);
      // Nothing a revert rewrites is an edit, a page added or a page removed to the knowledgebase's rules, whoever
      // reverts (docs/specs/013-workspace/automations.md; liveworkspace 018-automations "Revert to Snapshot"). Its
      // rules stay as they are: a snapshot puts back content, never a rule.
      await silently(env, async () => {
        await replaceTabs(env, documentId, tabs);
        await setDocumentPresentation(env, documentId, read.content.presentation);
        // The Review Period as the snapshot held it; one that names none held the default.
        await setKnowledgeSettings(
          env,
          documentId,
          read.content.knowledgeSettings ?? DEFAULT_KNOWLEDGE_SETTINGS,
          Date.now(),
        );
        // The Knowledgebase Style as the snapshot held it, on the same terms.
        await setKnowledgeStyle(
          env,
          documentId,
          read.content.knowledgeStyle ?? DEFAULT_KNOWLEDGE_STYLE,
          Date.now(),
        );
      });
      return 'ok';
    },
    afterRevert: (generation) => env.SNAPSHOT_REVERTED?.(generation),
    // The snapshots the knowledgebase's rules revert to: kept beside the latest five, and not deletable.
    kept: () => keptSnapshots(env),
  };
}

// Editors of the whole document: a tab-scoped link, a workbench embed and a Participant or Viewer see nothing, and an
// API token is refused before anything is read.
const snapshotCaller = (ctx: DocumentRouteContext, documentId: string): Promise<SnapshotCaller> =>
  snapshotCallerOf({
    token: ctx.token !== null,
    owner: ctx.resolveOwner(),
    workbench: !!ctx.workbench,
    mayEdit: () => gateEdit(ctx, documentId),
    person: (owner) => authorOf(ctx, owner),
  });

// Every request the room answers passes here: `/api/documents/<id>/snapshots...` is answered, a write on the document
// from before a revert is fenced, and the rest go on to `handle`.
export async function serveDocumentSnapshots(
  ctx: DocumentRouteContext,
  handle: () => Promise<Response>,
): Promise<Response> {
  // By index, and the rest as a slice (docs/specs/015-api/api-documentation.md "Drift test").
  const route = snapshotRouteOf(ctx.segments, 'documents');
  if (!route) return handle();
  const { itemId: documentId, rest } = route;
  const answer = await serveSnapshots({
    db: ctx.env.DOCUMENT_DB,
    itemId: documentId,
    request: ctx.request,
    rest,
    caller: () => snapshotCaller(ctx, documentId),
    door: () => documentSnapshotDoor(ctx.env, documentId),
    handle,
    // With Pro on, what the owner's tier keeps (liveworkspace/docs/specs/014-snapshots/snapshots.md "With Pro on"): the
    // owner is the index's grant's, and nothing is asked with Pro off.
    retention: () =>
      snapshotRetention(
        ctx.env,
        'liveknowledge.app',
        knownItemOwnerScope(ctx.grant?.item === documentId ? ctx.grant : null),
      ),
  });
  // Snapshot Taken (docs/specs/013-workspace/automations.md): a person's take, never a rule's own or a revert's
  // safety snapshot.
  if (isSnapshotTaken(rest, ctx.request, answer) && hearsEvent(ctx.env, 'snapshot_taken')) {
    const owner = ctx.resolveOwner();
    queueEvent(ctx.env, {
      id: `snapshot:${crypto.randomUUID()}`,
      kind: 'snapshot_taken',
      at: Date.now(),
      ...(owner !== null ? { by: await authorOf(ctx, owner), role: 'editor' as const } : {}),
    });
  }
  return answer;
}
