// The design-level reads and writes of a design's own SQLite (docs/specs/015-api/api.md "Storage"): the tab outline
// a design read carries, the design row a create makes, and a copy's export and import. Runs inside the design's
// Durable Object, on `env.DESIGN_DB`. The design row's `presentation` column (the slide deck livedesign no longer
// has, docs/specs/012-collaboration/presentation-mode.md "Saved data") is never read or written: whatever a design
// holds there stays as it is.

import {
  componentRefIdsFromData,
  remapTabLinks,
  type DesignComponent,
  type Element,
} from '@livedesign/design';
import { redactTabDataForCommunity } from '@liveworkspace/community/app';
import { redactTabDataAuthors } from '../comments';
import { copyDataWithoutPeople, ownIdIs } from '@liveworkspace/api-kit/hidden-people';
import { mainsForReader } from '../component-redact';
import {
  componentInsertStatements,
  componentRefAddStatements,
  readComponents,
} from '../db/components';
import { servableImageIds } from '../db/image-grants';
import { imageRefAddStatements } from '../db/image-refs';
import { blobRefsOfTabs, markBlobsHeld, type PhotoBlobMeta } from '../db/photo-blobs';
import { tabStatsOfData, tabStatsStatement } from '../db/tab-stats';
import { imageRefIdsFromData } from '@liveworkspace/api-kit/image-refs';
import { rowToTabSummary, type TabRow } from '../tab-row';
import {
  storedTabConnection,
  tabConnectionStatement,
  takeItemTitle,
} from '@liveworkspace/index-app';
import type { TabConnection } from '@liveworkspace/index-client';
import type { DesignEnv, TabSummaryDTO } from '../types';
import { KINDS } from '@livedesign/design/automations';
import {
  copiedRulesOf,
  landedRuleStatements,
  type CopiedRules,
} from '@liveworkspace/automations/room';
import { tabFolderColourOf } from '@liveworkspace/api-schema/tab-folder-colour';
import { capStoredName } from '../names';

// What the design knows of itself (design-schema.ts): its name, owner, team, provenance and creation intent. Null
// until the design is started, by a create or by its first open with a grant (startDesign).
export type DesignMeta = {
  name: string;
  ownerId: string;
  teamId: string | null;
  source: string | null;
  opensIn: string | null;
  tabKind: string | null;
  createdAt: number;
};

// What a design read takes from the design: its tabs in order (no body) and what it knows of itself.
export type DesignOutline = {
  tabs: TabSummaryDTO[];
  // The design's last save.
  savedAt: number;
  meta: DesignMeta | null;
};

type DesignHeadRow = {
  saved_at: number;
  created_at: number;
  name: string;
  owner_id: string;
  team_id: string | null;
  source: string | null;
  opens_in: string | null;
  tab_kind: string | null;
};

const DESIGN_HEAD_COLS =
  'saved_at, created_at, name, owner_id, team_id, source, opens_in, tab_kind';

function metaOf(head: DesignHeadRow | null): DesignMeta | null {
  if (!head || !head.created_at) return null;
  return {
    name: head.name,
    ownerId: head.owner_id,
    teamId: head.team_id,
    source: head.source,
    opensIn: head.opens_in,
    tabKind: head.tab_kind,
    createdAt: head.created_at,
  };
}

export async function readDesignOutline(env: DesignEnv, designId: string): Promise<DesignOutline> {
  const [tabs, design] = await env.DESIGN_DB.batch([
    env.DESIGN_DB.prepare(
      `SELECT t.id, dt.design_id, t.name, dt.order_index, '' AS data, t.updated_at, dt.folder, dt.folder_color, t.connection,
              CASE WHEN t.connection IS NOT NULL AND json_valid(t.data) THEN json_extract(t.data, '$.targetName') END AS target_name
         FROM design_tabs dt
         JOIN tabs t ON t.id = dt.tab_id
        WHERE dt.design_id = ?
        ORDER BY dt.order_index ASC`,
    ).bind(designId),
    env.DESIGN_DB.prepare(`SELECT ${DESIGN_HEAD_COLS} FROM design WHERE id = ?`).bind(designId),
  ]);
  const head = (design?.results?.[0] ?? null) as DesignHeadRow | null;
  return {
    tabs: ((tabs?.results ?? []) as TabRow[]).map(rowToTabSummary),
    savedAt: head?.saved_at ?? 0,
    meta: metaOf(head),
  };
}

// What the design knows of itself, alone (no tabs): for the doors that only need its owner or name.
export async function readDesignMeta(env: DesignEnv, designId: string): Promise<DesignMeta | null> {
  return (await readDesignHead(env, designId)).meta;
}

// What the design knows of itself and its last save, in one read: the export door's version
// (liveworkspace/docs/specs/006-media/previews.md), without the tab outline.
export async function readDesignHead(
  env: DesignEnv,
  designId: string,
): Promise<{ meta: DesignMeta | null; savedAt: number }> {
  const head = await env.DESIGN_DB.prepare(`SELECT ${DESIGN_HEAD_COLS} FROM design WHERE id = ?`)
    .bind(designId)
    .first<DesignHeadRow>();
  return {
    meta: metaOf(head ?? null),
    savedAt: head?.saved_at ?? 0,
  };
}

// The design's tabs alone, in order, for the Share dialog's tab picker (@liveworkspace/index-app tabs.ts): each tab's
// id and name from its row, and its kind from the stats written beside it (the editor mode it is drawn in), never
// its content.
export async function readDesignTabs(
  env: DesignEnv,
  designId: string,
): Promise<{ id: string; name: string; kind: string | null }[]> {
  const { results } = await env.DESIGN_DB.prepare(
    `SELECT t.id, t.name, s.mode AS kind
       FROM design_tabs dt
       JOIN tabs t ON t.id = dt.tab_id
       LEFT JOIN tab_stats s ON s.tab_id = t.id
      WHERE dt.design_id = ?
      ORDER BY dt.order_index ASC`,
  )
    .bind(designId)
    .all<{ id: string; name: string; kind: string | null }>();
  return results ?? [];
}

// What a create or a first open writes about the design (startDesign, upsertDesignMeta). A started design keeps its
// owner, team, provenance and intent; only its name and last save move after.
type DesignStart = {
  name: string;
  ownerId: string;
  teamId: string | null;
  source: string | null;
  opensIn: string | null;
  tabKind: string | null;
  savedAt: number;
  createdAt: number;
};

// Start the design (docs/specs/015-api/api.md "Storage"), or on a design already started rename it and move its
// last save.
export async function initDesign(env: DesignEnv, designId: string, d: DesignStart): Promise<void> {
  await env.DESIGN_DB.prepare(
    `INSERT INTO design (id, saved_at, created_at, name, owner_id, team_id, source, opens_in, tab_kind)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
     ON CONFLICT (id) DO UPDATE SET
       saved_at = excluded.saved_at,
       -- A copy lands unstarted with the index's title for it (its import): starting it keeps that name.
       name = CASE WHEN design.created_at = 0 AND design.name <> '' THEN design.name ELSE excluded.name END,
       created_at = CASE WHEN design.created_at = 0 THEN excluded.created_at ELSE design.created_at END,
       owner_id = CASE WHEN design.created_at = 0 THEN excluded.owner_id ELSE design.owner_id END,
       team_id = CASE WHEN design.created_at = 0 THEN excluded.team_id ELSE design.team_id END,
       source = CASE WHEN design.created_at = 0 THEN excluded.source ELSE design.source END,
       opens_in = CASE WHEN design.created_at = 0 THEN COALESCE(excluded.opens_in, design.opens_in)
                       ELSE design.opens_in END,
       tab_kind = CASE WHEN design.created_at = 0 THEN COALESCE(excluded.tab_kind, design.tab_kind)
                       ELSE design.tab_kind END`,
  )
    .bind(
      designId,
      d.savedAt,
      d.createdAt,
      d.name,
      d.ownerId,
      d.teamId,
      d.source,
      d.opensIn,
      d.tabKind,
    )
    .run();
}

// A rename (and its save time) on a started design; false when the design is not started.
export async function renameDesign(
  env: DesignEnv,
  designId: string,
  name: string,
  savedAt: number,
): Promise<boolean> {
  const res = await env.DESIGN_DB.prepare(
    'UPDATE design SET name = ?, saved_at = ? WHERE id = ? AND created_at > 0',
  )
    .bind(name, savedAt, designId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

// The index's new name for the design (its title door, routes/internal-items.ts; liveworkspace
// one-explorer-contracts.md "An item's name"): written on a started design and on a copy not opened yet alike,
// whose first open keeps it (the start's name rule), so a copy renamed in the Explorer before anyone opens it opens
// under its new name (Work Tracker 1567). The name written, or null when it holds that name already or holds no row.
// Its last save stays: the index moved its own.
export function takeDesignTitle(
  env: DesignEnv,
  designId: string,
  title: string,
): Promise<string | null> {
  const db = env.DESIGN_DB;
  return takeItemTitle(title, {
    stored: async () =>
      (
        await db
          .prepare('SELECT name FROM design WHERE id = ?')
          .bind(designId)
          .first<{ name: string }>()
      )?.name ?? null,
    cap: (name, stored) => capStoredName(name, stored, 'design'),
    rename: (name) =>
      db.prepare('UPDATE design SET name = ? WHERE id = ?').bind(name, designId).run(),
  });
}

// docs/specs/014-identity/transactional-email.md (#1) throttle: claim the right to email the owner about a new
// comment, at most once per window. One conditional UPDATE, so a burst of comment saves can't each fire one.
export async function claimCommentNotify(
  env: DesignEnv,
  designId: string,
  now: number,
  cutoff: number,
): Promise<boolean> {
  const res = await env.DESIGN_DB.prepare(
    'UPDATE design SET comment_notified_at = ? WHERE id = ? AND (comment_notified_at IS NULL OR comment_notified_at < ?)',
  )
    .bind(now, designId, cutoff)
    .run();
  return res.meta.changes === 1;
}

// ---------- Copies --------------------------------------------------------------------------------------------

// A design's content as one Durable Object hands it to another for a copy (docs/specs/015-api/api.md "Copies"):
// tabs under fresh ids (their links re-pointed), the images the source may serve that the copy
// carries (as placement grants, docs/specs/009-elements/images.md "Placement grants"), and the photo blobs the
// copied tabs hold. Sent as one RPC message, so a design past the 32 MiB a message may carry cannot be copied this
// way (the follow-up is to stream it in pages).
export type DesignCopy = {
  // The copy's name, the index's title for it (internal-items.ts); absent from an index that does not send one,
  // and from a Drive file's import, which names the design as it starts it.
  name?: string;
  // The source's creation intent (docs/specs/013-workspace/default-folders.md): the copy opens as it did.
  opensIn: string | null;
  tabKind: string | null;
  tabs: {
    id: string;
    name: string;
    orderIndex: number;
    folder: string | null;
    // The folder's colour, a hue name; absent from a copy an older object sends.
    folderColor?: string | null;
    data: string;
    elementCount: number | null;
    // A connected tab's connection, carried as exactly `{ id, app, itemId }` (connected-tabs.md "Copies carry
    // nothing"): the index opens it only in its own host and tab, so in the copy it offers Connect Again.
    connection?: TabConnection | null;
  }[];
  // Images of the copied bodies the source may serve: granted on the copy.
  grants: string[];
  // Whose the copied bodies' images are, as the source learned them (image_owners), so the copy need not ask.
  owners: [id: string, owner: string][];
  // Photo blobs the copied tabs hold, by the copy's tab id.
  blobs: (PhotoBlobMeta & { tabId: string })[];
  // The component library (docs/specs/009-elements/components.md): every main, or for a one-tab copy the mains its
  // instances use. Absent from a copy of a design without one.
  components?: DesignComponent[];
  // The source's Automations rules (docs/specs/013-workspace/automations.md), for a copy its own people make and a
  // file's import: they land turned off, their tabs at the copy's ids. Absent from a copy made through a share link
  // or a Community post, whose maker never saw the rules.
  automations?: CopiedRules;
};

// Every tab of the design (or one) with its body, in order: the read a copy makes, and the Drive file's
// (design-file.ts).
export type ContentTabRow = {
  id: string;
  name: string;
  order_index: number;
  folder: string | null;
  folder_color: string | null;
  data: string;
  element_count: number | null;
  connection: string | null;
};

export async function readContentTabRows(
  env: DesignEnv,
  designId: string,
  onlyTabId: string | null,
): Promise<ContentTabRow[]> {
  const tabRows = await env.DESIGN_DB.prepare(
    `SELECT t.id, t.name, dt.order_index, dt.folder, dt.folder_color, t.data, t.element_count, t.connection
       FROM design_tabs dt
       JOIN tabs t ON t.id = dt.tab_id
      WHERE dt.design_id = ?${onlyTabId === null ? '' : ' AND dt.tab_id = ?'}
      ORDER BY dt.order_index ASC`,
  )
    .bind(...(onlyTabId === null ? [designId] : [designId, onlyTabId]))
    .all<ContentTabRow>();
  return tabRows.results ?? [];
}

// The source side of a copy. `onlyTabId`: a tab-scoped visitor's copy takes that tab only. `copierId`: who copies (null when the index did not say); anyone but the owner
// copies the comments as the tab read serves them to them, every author id but their own blanked.
// `community`: a copy through a Community post's open link (docs/specs/025-community/community.md) carries the
// design without its comments or the people on its actions.
export async function exportDesignCopy(
  env: DesignEnv,
  designId: string,
  onlyTabId: string | null,
  copierId: string | null,
  community = false,
  // The copy carries the design's Automations rules (design-room-doors.ts exportCopy decides).
  withRules = false,
): Promise<DesignCopy | null> {
  const design = await env.DESIGN_DB.prepare(
    'SELECT opens_in, tab_kind, owner_id FROM design WHERE id = ?',
  )
    .bind(designId)
    .first<{
      opens_in: string | null;
      tab_kind: string | null;
      owner_id: string | null;
    }>();
  const redactAuthorsFor = copierId !== null && copierId !== design?.owner_id ? copierId : null;
  const rows = await readContentTabRows(env, designId, onlyTabId);
  // Every fresh tab id minted up front, so a tab or element link on one tab can be re-pointed at its sibling's copy.
  const tabIdMap = new Map(rows.map((row) => [row.id, crypto.randomUUID()]));
  const tabs = rows.map((row) => {
    const remapped = remapTabDataLinks(row.data, tabIdMap);
    return {
      id: tabIdMap.get(row.id)!,
      name: row.name,
      orderIndex: row.order_index,
      folder: row.folder,
      folderColor: row.folder ? row.folder_color : null,
      data: community
        ? redactTabDataForCommunity(remapped).data
        : redactAuthorsFor !== null
          ? copyDataWithoutPeople(
              redactTabDataAuthors(remapped, redactAuthorsFor),
              ownIdIs(redactAuthorsFor),
            )
          : remapped,
      // Link remapping rewrites ids inside elements, never their number, so the count carries over.
      elementCount: row.element_count,
      // Not through a Community post's link: a stranger's copy names no other item.
      connection: community ? null : storedTabConnection(row.connection),
    };
  });
  const placed = [...new Set(rows.flatMap((row) => imageRefIdsFromData(row.data)))];
  const grants = [...(await servableImageIds(env, designId, placed))];
  const owners = await env.DESIGN_DB.prepare(
    'SELECT image_id AS id, owner_id FROM image_owners WHERE image_id IN (SELECT value FROM json_each(?))',
  )
    .bind(JSON.stringify(placed))
    .all<{ id: string; owner_id: string }>();
  const blobs = (await blobRefsOfTabs(env, [...tabIdMap.keys()])).map((b) => ({
    ...b,
    tabId: tabIdMap.get(b.tabId)!,
  }));
  // Mains keep their ids (the copied instances name them), redacted for the copier as the tabs are.
  const mains = await readComponents(env, onlyTabId === null ? {} : { tabIds: [onlyTabId] });
  const components = mainsForReader(mains, { community, redactFor: redactAuthorsFor });
  const rules = withRules && !community ? copiedRulesOf(env, tabIdMap) : null;
  return {
    opensIn: design?.opens_in ?? null,
    tabKind: design?.tab_kind ?? null,
    tabs,
    grants,
    owners: owners.results.map((r): [string, string] => [r.id, r.owner_id]),
    blobs,
    ...(components.length > 0 ? { components } : {}),
    ...(rules ? { automations: rules } : {}),
  };
}

// Re-point the tab / element links inside one tab's stored `data` JSON at the copy's tab ids. The data is only
// parsed when it mentions a tab id, so the common link-free tab is copied byte for byte.
function remapTabDataLinks(data: string, tabIdMap: Map<string, string>): string {
  // A tab or element link, or a Tab Window's tab: nothing to re-point without one.
  if (!data.includes('"tabId"') && !data.includes('"windowTabId"')) return data;
  try {
    const parsed = JSON.parse(data) as { elements?: Element[] };
    if (!Array.isArray(parsed.elements)) return data;
    return JSON.stringify({ ...parsed, elements: remapTabLinks(parsed.elements, tabIdMap) });
  } catch {
    return data;
  }
}

// The target side of a copy: the design's row and everything the export carried, in one transaction, so a copy
// lands whole or not at all. The photo blobs' markers go first (db/photo-blobs.ts). The collaboration index,
// listing summary and media references follow from the outbox.
export async function importDesignCopy(
  env: DesignEnv,
  designId: string,
  copy: DesignCopy,
  now = Date.now(),
): Promise<void> {
  const db = env.DESIGN_DB;
  // A copy makes a new design: one that already holds content keeps it, and nothing is written. Read and write
  // run back to back in the design's own object, so nothing lands between them.
  const held = await db
    .prepare('SELECT EXISTS (SELECT 1 FROM design_tabs WHERE design_id = ?1) AS held')
    .bind(designId)
    .first<{ held: number }>();
  if (held?.held) throw new Error('design_not_empty');
  await markBlobsHeld(env, designId, [...new Set(copy.blobs.map((b) => b.id))]);
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        // created_at stays 0: the copy's first open with a grant starts it, as its new owner (initDesign).
        // Its name is the index's title for it, which that start keeps (initDesign).
        `INSERT INTO design (id, saved_at, created_at, opens_in, tab_kind, name) VALUES (?1, ?2, 0, ?3, ?4, ?5)
         ON CONFLICT (id) DO UPDATE SET saved_at = excluded.saved_at,
           opens_in = excluded.opens_in, tab_kind = excluded.tab_kind,
           name = CASE WHEN design.created_at = 0 AND excluded.name <> '' THEN excluded.name ELSE design.name END`,
      )
      .bind(designId, now, copy.opensIn ?? null, copy.tabKind ?? null, copy.name ?? ''),
  ];
  for (const tab of copy.tabs) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES (?, ?, ?, ?, ?, 1)',
        )
        .bind(tab.id, tab.name, tab.data, now, tab.elementCount ?? null),
      db
        .prepare(
          'INSERT INTO design_tabs (design_id, tab_id, order_index, added_at, folder, folder_color) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(
          designId,
          tab.id,
          tab.orderIndex,
          now,
          tab.folder,
          tab.folder ? (tabFolderColourOf(tab.folderColor) ?? null) : null,
        ),
      // From the copied body itself (docs/specs/013-workspace/explorer-details-view.md).
      tabStatsStatement(env, tab.id, tabStatsOfData(tab.data).stats, now),
      // After the link, so the reference triggers queue the copy's images for the media service.
      ...imageRefAddStatements(env, tab.id, imageRefIdsFromData(tab.data)),
      ...componentRefAddStatements(env, tab.id, componentRefIdsFromData(tab.data)),
    );
    if (tab.connection) stmts.push(tabConnectionStatement(db, tab.id, tab.connection));
  }
  stmts.push(...componentInsertStatements(env, copy.components ?? []));
  if (copy.owners.length > 0) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO image_owners (image_id, owner_id)
           SELECT value ->> '$[0]', value ->> '$[1]' FROM json_each(?)`,
        )
        .bind(JSON.stringify(copy.owners)),
    );
  }
  // The placement grants the copy carries (db/image-grants.ts): the images its source could serve. The copier's own
  // need none, and one more grant than needed serves nothing the copy's owner could not already.
  if (copy.grants.length > 0) {
    stmts.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO image_grants (image_id, created_at) SELECT value, ? FROM json_each(?)',
        )
        .bind(now, JSON.stringify(copy.grants)),
    );
  }
  if (copy.blobs.length > 0) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO photo_blob_refs (tab_id, blob_id, created_at, content_type, byte_size)
           SELECT value ->> '$.tabId', value ->> '$.id', ?1, value ->> '$.type', value ->> '$.size'
             FROM json_each(?2)`,
        )
        .bind(now, JSON.stringify(copy.blobs)),
    );
  }
  // Its rules, turned off, in the same transaction (@liveworkspace/automations/room rules-file.ts). All off, so
  // nothing is heard or scheduled until someone turns one on.
  stmts.push(...landedRuleStatements(env.DESIGN_DB, KINDS, copy.automations, now));
  await db.batch(stmts);
}
