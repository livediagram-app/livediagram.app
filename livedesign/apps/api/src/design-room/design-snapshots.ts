// A design's snapshots (docs/specs/013-workspace/snapshots.md; liveworkspace/docs/specs/014-snapshots/snapshots.md):
// the thin door onto @liveworkspace/snapshots. A snapshot is the design's own file (design-file.ts), components
// included, and a revert reads it back keeping every tab's id, puts the component library back as it was, writes its
// tabs in place, then tells the room, which forgets its ledger and closes every socket so each open editor reloads.

import type { Tab } from '@livedesign/design';
import { knownItemOwnerScope } from '@liveworkspace/media';
import {
  serveSnapshots,
  type SnapshotCaller,
  type SnapshotDoor,
  snapshotRetention,
} from '@liveworkspace/snapshots/server';
import { componentInsertStatements } from '../db/components';
import { replaceTabs } from '../db/tabs';
import { authorOf } from '../routes/changesets';
import { gateEdit, type DesignRouteContext } from '../routes/context';
import { hearsEvent, keptSnapshots, queueEvent, silently } from '@liveworkspace/automations/room';
import type { DesignEnv } from '../types';
import { exportDesignFile, readDesignFile } from './design-file';

export function designSnapshotDoor(env: DesignEnv, designId: string): SnapshotDoor {
  return {
    exportFile: async () => {
      const file = await exportDesignFile(env, designId, null);
      if (file.status !== 'ok') return null;
      return typeof file.body === 'string' ? file.body : new TextDecoder().decode(file.body);
    },
    replaceContent: async (text) => {
      const read = readDesignFile(text, { keepIds: true });
      if (!read.ok) return read.failure === 'too_large' ? 'too_large' : 'invalid';
      const { tabs, components = [] } = read.content.copy;
      // Nothing a revert rewrites is an edit, a tab added or a tab removed to the design's rules, whoever reverts
      // (docs/specs/013-workspace/automations.md; liveworkspace 018-automations "Revert to Snapshot"), and its
      // library coming back is no Component Changed. Its rules stay as they are: a snapshot puts back content,
      // never a rule.
      await silently(env, async () => {
        // The library first: a main made since goes, the snapshot's come back as they were. Each tab write after
        // replaces that tab's component references.
        await env.DESIGN_DB.batch([
          env.DESIGN_DB.prepare(
            `DELETE FROM components WHERE id NOT IN (SELECT value ->> '$.id' FROM json_each(?1))`,
          ).bind(JSON.stringify(components)),
          ...componentInsertStatements(env, components),
        ]);
        await replaceTabs(
          env,
          designId,
          tabs.map((t) => ({
            tab: {
              ...(JSON.parse(t.data) as Omit<Tab, 'id' | 'name'>),
              id: t.id,
              name: t.name,
            },
            folder: t.folder,
            folderColor: t.folderColor ?? null,
            connection: t.connection,
          })),
        );
      });
      return 'ok';
    },
    afterRevert: (generation) => env.SNAPSHOT_REVERTED?.(generation),
    // The snapshots the design's rules revert to: kept beside the latest five, and not deletable.
    kept: () => keptSnapshots(env),
  };
}

// Editors of the whole design: a tab-scoped link, a workbench embed and a Participant or Viewer see nothing, and an
// API token is refused before anything is read.
async function snapshotCaller(ctx: DesignRouteContext, designId: string): Promise<SnapshotCaller> {
  const owner = ctx.resolveOwner();
  const mayUse = owner !== null && !ctx.workbench && (await gateEdit(ctx, designId));
  return {
    token: ctx.token !== null,
    mayUse,
    person: mayUse && owner !== null ? await authorOf(ctx, owner) : null,
  };
}

// Every request the room answers passes here: `/api/designs/<id>/snapshots...` is answered, a write on the design
// from before a revert is fenced, and the rest go on to `handle`.
export async function serveDesignSnapshots(
  ctx: DesignRouteContext,
  handle: () => Promise<Response>,
): Promise<Response> {
  // By index, and the rest as a slice: the drift test's sweep follows which segments a request reads
  // (docs/specs/015-api/api-documentation.md "Drift test"), and a rest pattern reads them all.
  const { segments } = ctx;
  const designId = segments[2];
  if (segments[0] !== 'api' || segments[1] !== 'designs' || !designId) return handle();
  const rest = segments.slice(3);
  const answer = await serveSnapshots({
    db: ctx.env.DESIGN_DB,
    itemId: designId,
    request: ctx.request,
    rest,
    caller: () => snapshotCaller(ctx, designId),
    door: () => designSnapshotDoor(ctx.env, designId),
    handle,
    // With Pro on, what the owner's tier keeps (liveworkspace/docs/specs/014-snapshots/snapshots.md "With Pro on"): the
    // owner is the index's grant's, and nothing is asked with Pro off.
    retention: () =>
      snapshotRetention(
        ctx.env,
        'livedesign.app',
        knownItemOwnerScope(ctx.grant?.item === designId ? ctx.grant : null),
      ),
  });
  // Snapshot Taken (docs/specs/013-workspace/automations.md): a person's take, never a rule's own or a revert's
  // safety snapshot.
  const taken =
    rest.length === 1 &&
    rest[0] === 'snapshots' &&
    ctx.request.method.toUpperCase() === 'POST' &&
    answer.status === 201;
  if (taken && hearsEvent(ctx.env, 'snapshot_taken')) {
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
