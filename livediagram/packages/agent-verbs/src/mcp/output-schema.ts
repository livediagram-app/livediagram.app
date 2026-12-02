// The tools' zod output shapes (docs/specs/015-api/mcp-server.md §4.17): what each tool returns on
// success, advertised as its `outputSchema` and carried as `structuredContent`.
// The SDK validates every successful result against these on the way out, so a
// shape here that stops matching tools.ts fails the call rather than shipping a
// wrong contract. Error results are exempt and carry text only.
import { EMPTY_DOCUMENT_STALE_DAYS, TRASH_REASONS } from '@livediagram/api-schema';
import { z } from 'zod';
import { foundArchived } from './archive-tools';
import { addedTabFolder, listedTab } from './tab-folder-tools';

const url = z.string().describe('Link that opens the document in the livediagram editor.');
const documentId = z.string().describe('The document id.');
const tabId = z.string().describe('The tab id.');

export const findDocumentsOutput = {
  count: z.number().int().describe('How many documents matched.'),
  documents: z
    .array(
      z.object({
        id: documentId,
        name: z.string().describe('The document name.'),
        updatedAt: z.number().describe('When it was last saved, as a ms epoch.'),
        library: z
          .string()
          .describe('Where it lives: "personal", or the name of the team whose library holds it.'),
        url,
        archived: foundArchived,
      }),
    )
    .describe('The matches, most recently saved first.'),
};

export const readDocumentOutput = {
  id: documentId,
  name: z.string().describe('The document name.'),
  tab: z
    .object({
      id: tabId,
      name: z.string().describe('The tab name.'),
      rev: z.number().describe('The tab revision: pass it as rev to update_document.'),
      view: z.string().optional().describe('The view read (format "view").'),
      text: z.string().optional().describe('The view text (format "view").'),
      elements: z
        .array(z.record(z.string(), z.unknown()))
        .optional()
        .describe(
          'The tab elements (format "json"), in the format of the livediagram://schema/elements resource.',
        ),
    })
    .describe('The tab that was read.'),
  tabs: z
    .array(listedTab)
    .describe('Every tab of the document, in order: pass one as tabId to read it.'),
  url,
};

export const searchIconsOutput = {
  icons: z
    .array(
      z.object({
        id: z.string().describe('The id, as "iconId" takes it.'),
        label: z.string().describe('What the icon shows.'),
        set: z.string().describe('Its catalogue: line-art, or Technology (brand and cloud marks).'),
      }),
    )
    .describe('The best matches first.'),
  more: z.number().describe('How many more matched beyond the limit.'),
};

export const listTemplatesOutput = {
  categories: z
    .array(
      z.object({
        id: z.string().describe('The category id each template references.'),
        label: z.string().describe('The category display name.'),
        description: z.string().describe('What the category holds.'),
      }),
    )
    .describe('The template categories, in display order.'),
  templates: z
    .array(
      z.object({
        kind: z.string().describe('Pass as "template" on create_document / add_tab.'),
        title: z.string().describe('The template display name.'),
        description: z.string().describe('What the template scaffolds.'),
        category: z.string().describe('The id of the category it belongs to.'),
      }),
    )
    .describe('Every template in the library.'),
};

// The look the server picked when the call left it out (docs/specs/011-theme/style-guide.md), and why.
const look = z
  .string()
  .optional()
  .describe(
    'The look (theme, finish, font) the server picked from the diagram when the call named none, why, and how ' +
      'to change it.',
  );

export const createDocumentOutput = {
  id: documentId,
  documentId: documentId.describe(
    'The document id again, under the name the other tools take it by.',
  ),
  name: z.string().describe('The stored name (shortened if it was over the cap).'),
  tabCount: z.number().int().describe('How many tabs were created.'),
  tabIds: z.array(z.string()).describe('The new tab ids, in order.'),
  folder: z
    .string()
    .describe(
      'The Explorer folder it appears in: "My Work" for the root, or the name of the user\'s ' +
        'default folder it was filed in.',
    ),
  rev: z
    .number()
    .optional()
    .describe('The first tab’s revision now, to pass as rev on the next update_document.'),
  url,
  lint: z
    .array(z.string())
    .describe('The diagram lint summary line of each tab as written, in tabIds order.'),
  notes: z
    .array(z.string())
    .optional()
    .describe(
      'What a graph or Mermaid tab could not keep of what it asked (a nested subgraph folded), the slides a ' +
        'presented template added to the deck, and crossings the server untangled or the call that fixes them, ' +
        'each naming its tab.',
    ),
  look,
};

// What a changeset answered (docs/specs/024-agents/agent-changesets.md): its id (null when it
// changed nothing), the revision it left the tab at, its result lines, and the lint's summary line
// (docs/specs/024-agents/diagram-lint.md).
const changesetAnswer = {
  changesetId: z.string().nullable().describe('The changeset written; null when nothing changed.'),
  rev: z.number().describe('The tab revision now, to pass as rev on the next update_document.'),
  text: z.string().describe('What the changeset did, one line per element, and how to revert it.'),
  lint: z.string().describe('The diagram lint summary line of the tab as written.'),
  notes: z
    .array(z.string())
    .optional()
    .describe(
      'What the graph or Mermaid could not keep of what it asked (a nested subgraph folded), and the slides a ' +
        'presented template added to the deck.',
    ),
};

export const addTabOutput = {
  documentId,
  tabId: tabId.describe('The new tab id.'),
  name: z.string().describe('The stored tab name (shortened if it was over the cap).'),
  folder: addedTabFolder,
  url,
  ...changesetAnswer,
  look,
};

export const updateDocumentOutput = {
  id: documentId,
  documentId: documentId.describe(
    'The document id again, under the name the other tools take it by.',
  ),
  tabId: tabId.describe('The tab that was edited.'),
  url,
  ...changesetAnswer,
};

export const shareDocumentOutput = {
  url: z
    .string()
    .describe('The share link. Opening it needs no sign-in unless the sign-in rule says so.'),
  signIn: z
    .object({
      requireAccount: z.boolean().describe('Only signed-in accounts can open a link: no guests.'),
      domains: z
        .array(z.string())
        .describe('The email domains an account must be at; empty for any account.'),
    })
    .optional()
    .describe('The sign-in rule now on every link, when requireSignIn or domains set it.'),
  role: z.enum(['view', 'participate', 'edit']).describe('What the link grants.'),
  expiresAt: z
    .number()
    .nullable()
    .describe('When the link stops working, as a ms epoch; null when it never expires.'),
  documentUrl: url,
};

export const renameDocumentOutput = {
  renamed: z
    .enum(['document', 'tab'])
    .describe('Whether the document or one of its tabs was renamed.'),
  name: z.string().describe('The stored name (shortened if it was over the cap).'),
  id: documentId.optional().describe('The renamed document id (document renames).'),
  tabId: tabId.optional().describe('The renamed tab id (tab renames).'),
  url: url.optional().describe('Link that opens the document (document renames).'),
};

export const styleDocumentOutput = {
  documentId,
  tabs: z
    .array(
      z.object({
        tabId,
        name: z.string().describe('The tab name.'),
        rev: z.number().describe('The tab revision after the restyle.'),
      }),
    )
    .describe('Each tab restyled, in order.'),
  lines: z.array(z.string()).describe('One line a tab, saying what changed.'),
};

export const deleteDocumentOutput = {
  deleted: z
    .enum(['document', 'tab'])
    .describe('Whether the document or one of its tabs was deleted.'),
  documentId,
  tabId: tabId.optional().describe('The deleted tab id (tab deletes).'),
  trashed: z.boolean().optional().describe('True when the document went to the Trash.'),
  restorableForDays: z
    .number()
    .int()
    .optional()
    .describe('Days the document can be restored with restore_document before it is purged.'),
};

export const listTrashOutput = {
  trash: z
    .array(
      z.object({
        id: documentId,
        name: z.string().describe('The document name.'),
        library: z
          .string()
          .describe('Whose Trash: "personal", or the name of the team (or "team").'),
        reason: z
          .enum(TRASH_REASONS)
          .describe(
            `Why it is in the Trash: "deleted" by someone, or "empty" (moved automatically after ${EMPTY_DOCUMENT_STALE_DAYS} days with no content).`,
          ),
        deletedAt: z.string().describe('When it was deleted, as an ISO timestamp.'),
        purgeAt: z.string().describe('When it is purged for good, as an ISO timestamp.'),
      }),
    )
    .describe('The documents that can still be restored.'),
};

export const restoreDocumentOutput = {
  restored: z.literal('document').describe('Always "document": tabs have no Trash.'),
  id: documentId,
  name: z.string().nullable().describe('The restored document name, or null if unknown.'),
  url,
};
