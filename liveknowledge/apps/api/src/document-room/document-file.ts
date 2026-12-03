// The document as its Google Drive file (liveworkspace/docs/specs/005-drive/drive.md "The file", "Contracts > The apps";
// docs/specs/015-api/api.md "Internal"): the `liveknowledge.document` envelope the CLI's pull files write, every tab
// with its per-document folder, and the slide deck. The export runs inside the document's Durable Object, from the
// same tab read a copy makes (document-content.ts readContentTabRows), stamped with the document's last save so
// unchanged content is byte-identical. The import's file is read in the worker (readDocumentFile: parsed, fresh ids,
// limits) and written inside the new document's object (importDocumentFile) as a copy lands, then started as its
// owner's.

import {
  copyDocumentEnvelope,
  documentToEnvelopeText,
  isValidTab,
  migrateIncomingTab,
  migrateStoredTab,
  parseDocumentEnvelope,
  withoutSheetSources,
  type EnvelopeTab,
  type Tab,
  type KnowledgeSettings,
  type KnowledgeStyle,
} from '@liveknowledge/document';
import { APP_FILE_FORMATS } from '@liveworkspace/drive/formats';
import { storedTabConnection, tabConnectionOf, type ExportResult } from '@liveworkspace/index-app';
import { MAX_DECK_LEN, MAX_TAB_BYTES, byteLength, logTabRefused } from '../limits';
import { capStoredName } from '../names';
import { drawnCountWithWriting } from '../tab-writing';
import type { DocumentEnv } from '../types';
import { hostRulesForFile, type CopiedRules } from '@liveworkspace/automations/room';
import {
  importDocumentCopy,
  initDocument,
  readContentTabRows,
  readDocumentHead,
  type ContentTabRow,
  type DocumentCopy,
} from './document-content';
import {
  copiedRulesOf,
  envelopeTabOfRow,
  exportRoomFile,
  readFileTabs,
} from '@liveworkspace/api-kit/room/storage/file';
const DOCUMENT_FILE_FORMAT = APP_FILE_FORMATS.liveknowledge;

// ---------- Export ------------------------------------------------------------------------------------------------

// One stored tab as the envelope carries it: its body as every tab read migrates it, its id and name, and its folder
// when it is in one. The row's own bookkeeping (revision, order, save time) stays behind: the order is the array's.
const envelopeTabOf = (row: ContentTabRow): EnvelopeTab =>
  envelopeTabOfRow<EnvelopeTab>(row, {
    migrate: (body) => migrateStoredTab(body as Omit<Tab, 'id' | 'name'>),
    // A chart linked to a liveplanner sheet travels with its last values and no link (docs/specs/009-elements/
    // pie-chart.md "Charts linked to a liveplanner sheet"): the file freezes them, and names no plan.
    elements: (elements) => withoutSheetSources(elements as Tab['elements']),
    folderColour: false,
    // A connected tab's connection travels as exactly `{ id, app, itemId }` (connected-tabs.md "Copies carry nothing").
    connection: storedTabConnection,
  });

// The file, or `unchanged` when the caller already holds this last save, or `not_found` for a document not started.
export function exportDocumentFile(
  env: DocumentEnv,
  documentId: string,
  ifVersion: number | null,
): Promise<ExportResult> {
  return exportRoomFile({
    head: () => readDocumentHead(env, documentId),
    ifVersion,
    rows: () => readContentTabRows(env, documentId, null),
    tab: envelopeTabOf,
    body: (meta, tabs, { savedAt, presentation }) =>
      documentToEnvelopeText(
        {
          id: documentId,
          name: meta.name,
          presentation,
          knowledgeSettings: meta.knowledgeSettings,
          knowledgeStyle: meta.knowledgeStyle,
          // The knowledgebase's rules ride its file (@liveworkspace/automations/room rules-file.ts): each one's body
          // and whether it was on.
          automations: hostRulesForFile(env),
        },
        tabs,
        savedAt,
      ),
    contentType: DOCUMENT_FILE_FORMAT.mimeType,
  });
}

// ---------- Import ------------------------------------------------------------------------------------------------

// What a new document is made of: its deck and its tabs as a copy carries them (fresh ids, links re-pointed). No
// placement grants travel: the file names images, it holds no right to serve them.
export type DocumentFileContent = {
  presentation: string | null;
  // The file's Review Period when it names one that is not the default.
  knowledgeSettings?: KnowledgeSettings;
  // The file's Knowledgebase Style when it names one that is not the default.
  knowledgeStyle?: KnowledgeStyle;
  copy: DocumentCopy;
};

type DocumentFileRead =
  { ok: true; content: DocumentFileContent } | { ok: false; failure: 'invalid_file' | 'too_large' };

// The fields a tab read adds beside the body (tab-row.ts rowToTab), which a file the CLI wrote carries; the body
// is stored without them.
// A connected tab's `connection` is its own column, read with tabConnectionOf, never stored in the body.
const ROW_FIELDS = [
  'documentId',
  'orderIndex',
  'updatedAt',
  'rev',
  'folder',
  'connection',
] as const;

// Read a file's text as a new document's content: another kind, an unreadable envelope or a malformed tab is
// `invalid_file`; a tab past the tab cap, or a deck past its cap, `too_large` (docs/specs/015-api/api.md "Tab size").
// `keepIds` reads it back into the document it came from, as a snapshot's revert does (document-snapshots.ts): its
// tabs keep their ids, so links, comments and Version History still point at them.
export function readDocumentFile(text: string, opts: { keepIds?: boolean } = {}): DocumentFileRead {
  const parsed = parseDocumentEnvelope(text);
  if (!parsed.ok) return { ok: false, failure: 'invalid_file' };
  // A revert (`keepIds`) puts back content only: the knowledgebase's rules stay as they are, so the file's are not
  // read.
  const { tabs, presentation, tabIds } = opts.keepIds
    ? {
        tabs: parsed.envelope.document.tabs,
        presentation: parsed.envelope.document.presentation ?? null,
        tabIds: null,
      }
    : copyDocumentEnvelope(parsed.envelope);
  const automations: CopiedRules | null = copiedRulesOf(
    tabIds,
    parsed.envelope.document.automations,
  );
  if (presentation !== null && presentation.length > MAX_DECK_LEN) {
    return { ok: false, failure: 'too_large' };
  }
  const knowledgeSettings = parsed.envelope.document.knowledgeSettings;
  const knowledgeStyle = parsed.envelope.document.knowledgeStyle;
  const read = readFileTabs(tabs, {
    migrate: migrateIncomingTab,
    isValid: isValidTab,
    rowFields: ROW_FIELDS,
    folderColour: false,
    maxTabBytes: MAX_TAB_BYTES,
    byteLength,
    refused: (id, bytes) => logTabRefused('drive-import', id, bytes),
    name: (name) => capStoredName(name, null, 'tab'),
    elementCount: drawnCountWithWriting,
    connection: tabConnectionOf,
  });
  if (!read.ok) return read;
  const copied: DocumentCopy['tabs'] = read.tabs;
  return {
    ok: true,
    content: {
      presentation,
      ...(knowledgeSettings ? { knowledgeSettings } : {}),
      ...(knowledgeStyle ? { knowledgeStyle } : {}),
      copy: { tabs: copied, images: [], ...(automations ? { automations } : {}) },
    },
  };
}

export type DocumentFileImport = DocumentFileContent & { name: string; ownerId: string };

// Inside the new document's object: its tabs land as a copy's do (one transaction, refused when the document already
// holds content), then its row is started as its owner's, with its name and deck.
export async function importDocumentFile(
  env: DocumentEnv,
  documentId: string,
  file: DocumentFileImport,
  now = Date.now(),
): Promise<void> {
  await importDocumentCopy(env, documentId, file.copy, now);
  await initDocument(env, documentId, {
    name: file.name,
    ownerId: file.ownerId,
    teamId: null,
    source: null,
    savedAt: now,
    createdAt: now,
    presentation: file.presentation,
    knowledgeSettings: file.knowledgeSettings,
    knowledgeStyle: file.knowledgeStyle,
  });
}
