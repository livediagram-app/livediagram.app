// A room's item as its Google Drive file (liveworkspace/docs/specs/005-drive/drive.md "The file", "Contracts > The
// apps"; liveworkspace/docs/specs/002-architecture/architecture.md "One room, five products"): the envelope the CLI
// exports, every tab with its folder. The export runs inside the room, from the same tab read a copy makes, stamped
// with the item's last save so unchanged content is byte-identical. The import's file is read in the worker (parsed,
// the tab cap) into the tabs a copy lands. The product brings its envelope and its tab body's migrations and checks.
// A connected tab's connection travels as exactly `{ id, app, itemId }` (connected-tabs.md "Copies carry nothing").

import { tabFolderColourOf } from '@liveworkspace/api-schema/tab-folder-colour';
import { MAX_TAB_BYTES } from '@liveworkspace/api-schema/tab-size';
import type { TabConnection } from '@liveworkspace/index-client';
import { storedTabConnection, tabConnectionOf } from '../../connected-tabs';

/** A stored tab as the file read finds it (each product's readContentTabRows). */
export type FileTabRow = {
  id: string;
  name: string;
  folder: string | null;
  folder_color?: string | null;
  data: string;
  connection: string | null;
};

/** How a product's tab rides its file. */
export type FileTabOptions = {
  // The stored body as every tab read migrates it.
  migrate: (body: object) => object;
  // The body's elements as the file carries them (a chart linked to a liveplanner sheet freezes its values and names
  // no plan, @liveworkspace/element-model withoutSheetSources); unchanged when absent.
  elements?: (elements: unknown[]) => unknown[];
  // Whether a tab in a folder carries its folder's hue (`folderColor`): yes, but in liveknowledge.
  folderColour?: boolean;
};

/** One stored tab as the envelope carries it: its body, its id and name, its folder when it is in one, and its
 *  connection. The row's own bookkeeping (revision, order, save time) stays behind: the order is the array's. */
export function envelopeTabOfRow<T>(row: FileTabRow, opts: FileTabOptions): T {
  const body = opts.migrate(JSON.parse(row.data) as object) as Record<string, unknown>;
  const { folder: _stale, ...rest } = body;
  const folderColour = opts.folderColour ?? true;
  if (folderColour) delete rest.folderColor;
  if (opts.elements && Array.isArray(rest.elements)) rest.elements = opts.elements(rest.elements);
  const connection = storedTabConnection(row.connection);
  const colour = folderColour && row.folder ? tabFolderColourOf(row.folder_color) : undefined;
  return {
    ...rest,
    id: row.id,
    name: row.name,
    ...(row.folder ? { folder: row.folder } : {}),
    ...(colour ? { folderColor: colour } : {}),
    ...(connection ? { connection } : {}),
  } as T;
}

/** The file, or `unchanged` when the caller already holds this last save, or `not_found` for an item not started.
 *  `body` writes the envelope from the item's head (its meta and last save, and whatever else the product's head
 *  read holds) and its tabs. */
export async function exportRoomFile<
  Head extends { meta: object | null; savedAt: number },
  Row extends FileTabRow,
  Tab,
>(opts: {
  head: () => Promise<Head>;
  ifVersion: number | null;
  rows: () => Promise<Row[]>;
  tab: (row: Row) => Tab;
  body: (meta: NonNullable<Head['meta']>, tabs: Tab[], head: Head) => string | Promise<string>;
  contentType: string;
}): Promise<
  | { status: 'ok'; body: string; contentType: string; version: number }
  | { status: 'unchanged'; version: number }
  | { status: 'not_found' }
> {
  const head = await opts.head();
  const { meta, savedAt } = head;
  if (!meta) return { status: 'not_found' };
  if (opts.ifVersion === savedAt) return { status: 'unchanged', version: savedAt };
  const tabs = (await opts.rows()).map(opts.tab);
  return {
    status: 'ok',
    body: await opts.body(meta, tabs, head),
    contentType: opts.contentType,
    version: savedAt,
  };
}

/** A tab as a copy lands it. */
export type FileCopiedTab = {
  id: string;
  name: string;
  orderIndex: number;
  folder: string | null;
  folderColor?: string | null;
  data: string;
  elementCount: number;
  connection: TabConnection | null;
};

/** How a product reads a file's tabs. */
export type FileReadOptions<In, Tab extends { id: string; name: string; elements: unknown[] }> = {
  // The incoming tab as every import migrates it, and whether it is then a tab at all.
  migrate(incoming: In): unknown;
  isValid(tab: unknown): tab is Tab;
  // The elements as stored (each element's actions capped, say); unchanged when absent.
  elements?(elements: Tab['elements']): unknown[];
  // The item's word (`document` by default): a tab read names its item as `<item>Id`.
  item?: string;
  // Whether a tab in a folder keeps a hue name for it (anything else in a file is dropped: Automatic): yes, but in
  // liveknowledge, whose body keeps a `folderColor` it carries.
  folderColour?: boolean;
  // The stored name ('' for none).
  name(name: string): string;
  // The tab's drawn count.
  elementCount(tab: Tab): number;
};

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** A file's tabs as a copy lands them: a malformed tab is `invalid_file`, one past the tab cap `too_large`. */
/** The body is stored without the fields a tab read adds beside it (tab-row.ts rowToTab), which a file the CLI wrote
 *  carries; a connected tab's `connection` is its own column, never stored in the body. A tab past the tab cap
 *  (docs/specs/015-api/api.md "Tab size") is logged. */
export function readFileTabs<
  In extends { folder?: unknown; folderColor?: unknown },
  Tab extends { id: string; name: string; elements: unknown[] },
>(
  tabs: readonly In[],
  opts: FileReadOptions<In, Tab>,
): { ok: true; tabs: FileCopiedTab[] } | { ok: false; failure: 'invalid_file' | 'too_large' } {
  const folderColour = opts.folderColour ?? true;
  const rowFields = [
    `${opts.item ?? 'document'}Id`,
    'orderIndex',
    'updatedAt',
    'rev',
    'folder',
    ...(folderColour ? ['folderColor'] : []),
    'connection',
  ];
  const copied: FileCopiedTab[] = [];
  for (const [index, incoming] of tabs.entries()) {
    const tab = opts.migrate(incoming);
    if (!opts.isValid(tab)) return { ok: false, failure: 'invalid_file' };
    const folder = typeof incoming.folder === 'string' ? incoming.folder.trim() || null : null;
    const body: Record<string, unknown> = {
      ...tab,
      ...(opts.elements ? { elements: opts.elements(tab.elements) } : {}),
    };
    delete body.id;
    delete body.name;
    for (const field of rowFields) delete body[field];
    const data = JSON.stringify(body);
    const bytes = byteLength(data);
    if (bytes > MAX_TAB_BYTES) {
      console.warn('[tab-size] refused', {
        write: 'drive-import',
        tabId: tab.id,
        bytes,
        cap: MAX_TAB_BYTES,
      });
      return { ok: false, failure: 'too_large' };
    }
    copied.push({
      id: tab.id,
      name: opts.name(tab.name) || 'Untitled',
      orderIndex: index,
      folder,
      ...(folderColour
        ? { folderColor: folder ? (tabFolderColourOf(incoming.folderColor) ?? null) : null }
        : {}),
      data,
      elementCount: opts.elementCount(tab),
      connection: tabConnectionOf(incoming) ?? null,
    });
  }
  return { ok: true, tabs: copied };
}

/** A copy's rules as the file names them (@liveworkspace/automations/room CopiedRules): only for a copy (`tabIds`, its
 *  tabs' old and new ids), and only when the file has some. A revert puts back content only. */
export function copiedRulesOf(
  tabIds: Iterable<[string, string]> | null,
  filed: unknown[] | null | undefined,
): { rules: unknown[]; tabs: [string, string][] } | null {
  return tabIds && filed && filed.length > 0 ? { rules: filed, tabs: [...tabIds] } : null;
}
