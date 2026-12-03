// The design as its Google Drive file (liveworkspace/docs/specs/005-drive/drive.md "The file", "Contracts > The apps";
// docs/specs/015-api/api.md "Internal"): the `livedesign.design` envelope the CLI's pull files write, every tab with
// its per-design folder. The export runs inside the design's Durable Object, from the same tab
// read a copy makes (design-content.ts readContentTabRows), stamped with the design's last save so unchanged content
// is byte-identical. The import's file is read in the worker (readDesignFile: parsed, fresh ids, limits) and written
// inside the new design's object (importDesignFile) as a copy lands, then started as its owner's. A file written
// while livedesign had slide decks still imports, its `presentation` left behind
// (docs/specs/012-collaboration/presentation-mode.md "Saved data").

import {
  capElementActions,
  copyDesignEnvelope,
  designToEnvelopeText,
  drawnCount,
  isValidTab,
  migrateIncomingTab,
  migrateStoredTab,
  parseDesignEnvelope,
  type EnvelopeTab,
  type Tab,
  withoutSheetSources,
} from '@livedesign/design';
import { APP_FILE_FORMATS } from '@liveworkspace/drive/formats';
import { storedTabConnection, tabConnectionOf, type ExportResult } from '@liveworkspace/index-app';
import { MAX_TAB_BYTES, byteLength, logTabRefused } from '../limits';
import { capStoredName } from '../names';
import { readComponents } from '../db/components';
import type { DesignEnv } from '../types';
import { hostRulesForFile, type CopiedRules } from '@liveworkspace/automations/room';
import {
  importDesignCopy,
  initDesign,
  readContentTabRows,
  readDesignHead,
  type ContentTabRow,
  type DesignCopy,
} from './design-content';
import {
  copiedRulesOf,
  envelopeTabOfRow,
  exportRoomFile,
  readFileTabs,
} from '@liveworkspace/api-kit/room/storage/file';

const DESIGN_FILE_FORMAT = APP_FILE_FORMATS.livedesign;

// ---------- Export ------------------------------------------------------------------------------------------------

// One stored tab as the envelope carries it: its body as every tab read migrates it, its id and name, and its folder
// when it is in one. The row's own bookkeeping (revision, order, save time) stays behind: the order is the array's.
const envelopeTabOf = (row: ContentTabRow): EnvelopeTab =>
  envelopeTabOfRow<EnvelopeTab>(row, {
    migrate: (body) => migrateStoredTab(body as Omit<Tab, 'id' | 'name'>),
    // A chart linked to a liveplanner sheet travels with its last values and no link (docs/specs/009-elements/
    // pie-chart.md "Charts linked to a liveplanner sheet"): the file freezes them, and names no plan.
    elements: (elements) => withoutSheetSources(elements as Tab['elements']),
    folderColour: true,
    // A connected tab's connection travels as exactly `{ id, app, itemId }` (connected-tabs.md "Copies carry nothing").
    connection: storedTabConnection,
  });

// The file, or `unchanged` when the caller already holds this last save, or `not_found` for a design not started.
export function exportDesignFile(
  env: DesignEnv,
  designId: string,
  ifVersion: number | null,
): Promise<ExportResult> {
  return exportRoomFile({
    head: () => readDesignHead(env, designId),
    ifVersion,
    rows: () => readContentTabRows(env, designId, null),
    tab: envelopeTabOf,
    body: async (meta, tabs, { savedAt }) =>
      designToEnvelopeText(
        // The design's rules ride its file (@liveworkspace/automations/room rules-file.ts): each one's body and
        // whether it was on.
        { id: designId, name: meta.name, automations: hostRulesForFile(env) },
        tabs,
        savedAt,
        // The component library rides with the tabs (docs/specs/009-elements/components.md), so an import draws them.
        await readComponents(env),
      ),
    contentType: DESIGN_FILE_FORMAT.mimeType,
  });
}

// ---------- Import ------------------------------------------------------------------------------------------------

// What a new design is made of: its tabs as a copy carries them (fresh ids, links re-pointed). No placement
// grants, image owners or photo blobs travel: the file names images, it holds no right to serve them.
export type DesignFileContent = { copy: DesignCopy };

type DesignFileRead =
  { ok: true; content: DesignFileContent } | { ok: false; failure: 'invalid_file' | 'too_large' };

// The fields a tab read adds beside the body (tab-row.ts rowToTab), which a file the CLI wrote carries; the body is
// stored without them.
// A connected tab's `connection` is its own column, read with tabConnectionOf, never stored in the body.
const ROW_FIELDS = [
  'designId',
  'orderIndex',
  'updatedAt',
  'rev',
  'folder',
  'folderColor',
  'connection',
] as const;

// Read a file's text as a new design's content: another kind, an unreadable envelope or a malformed tab is
// `invalid_file`; a tab past the tab cap `too_large` (docs/specs/015-api/api.md "Tab size").
// `keepIds` reads it back into the design it came from, as a snapshot's revert does (design-snapshots.ts): its tabs
// keep their ids, so links, comments and history still point at them.
export function readDesignFile(text: string, opts: { keepIds?: boolean } = {}): DesignFileRead {
  const parsed = parseDesignEnvelope(text);
  if (!parsed.ok) return { ok: false, failure: 'invalid_file' };
  // A revert (`keepIds`) puts back content only: the design's rules stay as they are, so the file's are not read.
  const { tabs, components, tabIds } = opts.keepIds
    ? {
        tabs: parsed.envelope.design.tabs,
        components: parsed.envelope.design.components ?? [],
        tabIds: null,
      }
    : copyDesignEnvelope(parsed.envelope);
  const automations: CopiedRules | null = copiedRulesOf(tabIds, parsed.envelope.design.automations);
  const read = readFileTabs(tabs, {
    migrate: migrateIncomingTab,
    isValid: isValidTab,
    elements: capElementActions,
    rowFields: ROW_FIELDS,
    folderColour: true,
    maxTabBytes: MAX_TAB_BYTES,
    byteLength,
    refused: (id, bytes) => logTabRefused('drive-import', id, bytes),
    name: (name) => capStoredName(name, null, 'tab'),
    elementCount: drawnCount,
    connection: tabConnectionOf,
  });
  if (!read.ok) return read;
  const copied: DesignCopy['tabs'] = read.tabs;
  return {
    ok: true,
    content: {
      copy: {
        opensIn: null,
        tabKind: null,
        tabs: copied,
        grants: [],
        owners: [],
        blobs: [],
        ...(components.length > 0 ? { components } : {}),
        ...(automations ? { automations } : {}),
      },
    },
  };
}

export type DesignFileImport = DesignFileContent & { name: string; ownerId: string };

// Inside the new design's object: its tabs and deck land as a copy's do (one transaction, refused when the design
// already holds content), then its row is started as its owner's, with its name.
export async function importDesignFile(
  env: DesignEnv,
  designId: string,
  file: DesignFileImport,
  now = Date.now(),
): Promise<void> {
  await importDesignCopy(env, designId, file.copy, now);
  await initDesign(env, designId, {
    name: file.name,
    ownerId: file.ownerId,
    teamId: null,
    source: null,
    opensIn: null,
    tabKind: null,
    savedAt: now,
    createdAt: now,
  });
}
