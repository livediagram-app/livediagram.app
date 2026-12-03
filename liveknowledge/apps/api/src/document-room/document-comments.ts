// The document's comment threads for the data export (liveworkspace/docs/specs/003-accounts/data-export.md "The apps'
// doors"; docs/specs/015-api/api.md "Internal"): the export door's `comments` format. Every thread on every tab, in the
// tabs' order and each tab's element order, with its comments oldest first and each comment's real author id, never
// redacted: the data export picks out the comments a person wrote by it. Read inside the document's Durable Object,
// from the same tab read the Drive file makes (document-content.ts readContentTabRows); nothing is written. Every
// room's export (@liveworkspace/index-app room/storage/comments.ts).

import type { ExportCommentsResult } from '@liveworkspace/index-app';
import {
  exportRoomComments,
  exportedComment,
} from '@liveworkspace/index-app/room/storage/comments';
import type { DocumentEnv } from '../types';
import { readContentTabRows, readDocumentHead } from './document-content';
import { readAllPageThreads } from '../knowledge/page-threads';

// Every thread in the document, or `not_found` for a document not started.
export function exportDocumentComments(
  env: DocumentEnv,
  documentId: string,
): Promise<ExportCommentsResult> {
  return exportRoomComments({
    started: async () => (await readDocumentHead(env, documentId)).meta !== null,
    rows: () => readContentTabRows(env, documentId, null),
    // The threads at the foot of each page (docs/specs/030-knowledgebase/page-comments.md "Data export"), after the
    // page's own: on the page as a whole, so `on` is null.
    more: async (rows) => {
      const names = new Map(rows.map((row) => [row.id, row.name]));
      return (await readAllPageThreads(env)).flatMap((t) =>
        names.has(t.tab)
          ? [
              {
                id: `${t.tab}:page:${t.id}`,
                tabId: t.tab,
                tabName: names.get(t.tab) ?? null,
                on: null,
                resolved: t.resolved,
                comments: t.comments.map((c) => exportedComment(c)),
              },
            ]
          : [],
      );
    },
  });
}
