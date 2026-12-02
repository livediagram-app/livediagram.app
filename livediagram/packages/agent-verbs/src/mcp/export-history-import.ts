// export_document, list_changes, revert_change and import_document (docs/specs/024-agents/mcp-export-history-import.md):
// a tab taken out as SVG, PNG or Mermaid; the document's changesets listed and one undone; and a document made from
// another tool's text. The words and schemas live here, as every tool's do (./mcp-tools.ts); the MCP runs them
// (apps/mcp/src/export-tool.ts, history-tools.ts, import-tool.ts).

import { CHANGESET_LIST_MAX, CHANGESET_RETENTION_DAYS } from '@livediagram/api-schema';
import { mcpTool } from '@liveworkspace/agent-verbs/mcp/tool';
import { z } from 'zod';
import { nameField } from './schema';

/** An exported SVG past this many bytes is refused (nearly always pictures inlined), never cut. */
export const EXPORT_SVG_MAX_BYTES = 1_000_000;
/** The most text import_document takes, in characters. */
export const IMPORT_TEXT_MAX_CHARS = 2_000_000;
/** How many changes list_changes answers when no limit is given. */
export const CHANGES_DEFAULT_LIMIT = 20;
/** An imported document's name when neither the call nor the text names it. */
export const IMPORT_DEFAULT_NAME = 'Imported diagram';

export const EXPORT_FORMATS = ['svg', 'png', 'mermaid'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];
// Read: mermaid, excalidraw and drawio. Accepted so the refusal can say what to do instead: plantuml.
export const IMPORT_FORMATS = ['mermaid', 'excalidraw', 'drawio', 'plantuml'] as const;
export type ImportFormat = (typeof IMPORT_FORMATS)[number];
/** The formats import_document reads (every one but those it refuses with what to give instead). */
export const IMPORT_READ_FORMATS = ['mermaid', 'excalidraw', 'drawio'] as const;

const documentId = z.string().describe('The document id (from find_documents).');
const url = z.string().describe('Link that opens the document in the livediagram editor.');
const notes = z
  .array(z.string())
  .optional()
  .describe('What the export or import could not carry over, one line each.');

export const exportDocumentShape = {
  documentId,
  tabId: z.string().optional().describe('The tab, by id or name; the first tab when left out.'),
  format: z
    .enum(EXPORT_FORMATS)
    .describe(
      'svg: the drawing as SVG text (for a README, a page or a pull request). png: a picture, up to 2048 px on ' +
        'its longer side. mermaid: a flowchart of its boxes and arrows as Mermaid text.',
    ),
};

export const exportDocumentOutput = {
  documentId: z.string().describe('The document id.'),
  tabId: z.string().describe('The tab exported.'),
  name: z.string().describe('The tab name.'),
  format: z.enum(EXPORT_FORMATS).describe('The format asked for.'),
  mimeType: z.string().describe('image/svg+xml, image/png or text/vnd.mermaid.'),
  bytes: z.number().int().describe('The size of the SVG, the PNG or the Mermaid text, in bytes.'),
  text: z.string().optional().describe('The SVG or the Mermaid text; a PNG is the image content.'),
  width: z.number().optional().describe('The drawing’s width in px (svg and png).'),
  height: z.number().optional().describe('The drawing’s height in px (svg and png).'),
  url,
  notes,
};

export const mcpExportDocument = mcpTool('export_document', {
  behaviour: 'read',
  title: 'Export a tab',
  description:
    'Export one tab as an SVG file’s text, a PNG picture or Mermaid text, drawn by the same renderer as the ' +
    'editor’s Export: for putting a diagram in a README, a pull request, a page or another tool. One tab a call. ' +
    `An SVG over ${EXPORT_SVG_MAX_BYTES.toLocaleString('en-GB')} bytes is refused rather than cut. Mermaid ` +
    'holds the boxes and arrows only (a flowchart).',
  inputSchema: exportDocumentShape,
  outputSchema: exportDocumentOutput,
});

export const listChangesShape = {
  documentId,
  tabId: z.string().optional().describe('Only this tab’s changes, by id or name.'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(CHANGESET_LIST_MAX)
    .optional()
    .describe(`At most this many, newest first (default ${CHANGES_DEFAULT_LIMIT}).`),
};

const change = z.object({
  id: z.string().describe('The change’s id (cs_…), what revert_change takes.'),
  tabId: z.string().describe('The tab it changed.'),
  tab: z.string().describe('The tab’s name.'),
  rev: z.number().describe('The tab revision it produced.'),
  author: z
    .string()
    .describe('Who it is credited to: a person, or an agent and its person ("Claude for Ana").'),
  agent: z.boolean().describe('Whether a token (an agent or a script) wrote it.'),
  yours: z.boolean().describe('Whether it was written through one of your own tokens.'),
  summary: z.string().nullable().describe('What the writer said it does.'),
  counts: z
    .object({
      added: z.number().describe('Elements added.'),
      changed: z.number().describe('Elements changed.'),
      removed: z.number().describe('Elements removed.'),
    })
    .describe('How many elements it added, changed and removed.'),
  revertOf: z.string().nullable().describe('The change this one reverted, when it is a revert.'),
  createdAt: z.string().describe('When, as an ISO time.'),
});

export const listChangesOutput = {
  documentId: z.string().describe('The document id.'),
  changes: z.array(change).describe('The changes, newest first; empty when there are none.'),
  url,
};

export const mcpListChanges = mcpTool('list_changes', {
  behaviour: 'read',
  title: 'List recent changes',
  description:
    'List the recent changes agents and scripts made to a document (every write through this server is one ' +
    'change): who, which tab, what they said it does, how many elements it added, changed and removed, and ' +
    'when, newest first. A change’s id is what revert_change takes. A person’s own edits in the editor are not ' +
    `changes and are not listed. Changes are kept for ${CHANGESET_RETENTION_DAYS} days.`,
  inputSchema: listChangesShape,
  outputSchema: listChangesOutput,
});

export const revertChangeShape = {
  documentId,
  changesetId: z.string().min(1).describe('The change to undo, cs_… (from list_changes).'),
};

export const revertChangeOutput = {
  documentId: z.string().describe('The document id.'),
  tabId: z.string().nullable().describe('The tab the revert wrote; null when nothing was written.'),
  reverted: z.number().int().describe('How many elements were put back.'),
  kept: z
    .array(
      z.object({
        id: z.string().describe('The element id.'),
        reason: z.string().describe('changed, gone, present or order.'),
      }),
    )
    .describe('Elements left as they are, each with why (changed since, gone, already present).'),
  changesetId: z
    .string()
    .nullable()
    .describe('The revert’s own change id; null when nothing was left to revert.'),
  rev: z.number().nullable().describe('The tab revision now; null when nothing was written.'),
  url,
  lint: z.string().describe('How the tab is drawn now, in one line.'),
};

export const mcpRevertChange = mcpTool('revert_change', {
  behaviour: 'destructive',
  title: 'Revert a change',
  description:
    'Undo one change (from list_changes) as a new change, shown live to everyone with the tab open. An element ' +
    'someone changed since is left as it is and listed in kept, so a person’s later work is never lost. Only an ' +
    'Editor of the document may revert; a Participant or a Viewer is refused.',
  inputSchema: revertChangeShape,
  outputSchema: revertChangeOutput,
});

export const importDocumentShape = {
  text: z
    .string()
    .min(1)
    .max(IMPORT_TEXT_MAX_CHARS)
    .describe(
      'The diagram as text: Mermaid (flowchart, sequenceDiagram, stateDiagram, erDiagram), an Excalidraw ' +
        'file’s JSON (.excalidraw), or a draw.io file’s XML (.drawio or .xml, plain or compressed pages, or a ' +
        `.drawio.svg), up to ${IMPORT_TEXT_MAX_CHARS.toLocaleString('en-GB')} characters.`,
    ),
  format: z
    .enum(IMPORT_FORMATS)
    .optional()
    .describe(
      'mermaid, excalidraw or drawio; read from the text when left out. plantuml is not read yet: the answer ' +
        'says what to give instead.',
    ),
  name: nameField(
    'Name for the new document; the text’s own title, else "Imported diagram", when left out.',
  ).optional(),
};

export const importDocumentOutput = {
  id: z.string().describe('The new document id.'),
  documentId: z
    .string()
    .describe('The document id again, under the name the other tools take it by.'),
  tabId: z.string().describe('The new document’s first tab.'),
  tabCount: z
    .number()
    .int()
    .describe('How many tabs it has: one, or one per page of a draw.io file.'),
  name: z.string().describe('The stored name.'),
  format: z.enum(IMPORT_READ_FORMATS).describe('The format the text was read as.'),
  elementCount: z.number().int().describe('How many elements its tabs hold together.'),
  folder: z
    .string()
    .describe('The Explorer folder it appears in: "My Work", or the user’s default folder.'),
  url,
  notes,
};

export const mcpImportDocument = mcpTool('import_document', {
  behaviour: 'write',
  title: 'Import a diagram',
  description:
    'Make a new document from a diagram drawn in another tool: Mermaid text, an Excalidraw file’s JSON or a ' +
    'draw.io file’s XML, read by the same importers as the editor’s Import (an Excalidraw drawing keeps its ' +
    'colours and opens in Draw mode; each draw.io page becomes a tab). Returns the link and a PNG of the first ' +
    'tab. PlantUML is not read yet.',
  inputSchema: importDocumentShape,
  outputSchema: importDocumentOutput,
});
