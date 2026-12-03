// The document's comment threads for the data export (liveworkspace/docs/specs/003-accounts/data-export.md "The apps'
// doors"; docs/specs/015-api/api.md "Internal"): the export door's `comments` format. Every thread on every tab, in the
// tabs' order and each tab's element order, with its comments oldest first and each comment's real author id, never
// redacted: the data export picks out the comments a person wrote by it. Read inside the document's Durable Object,
// from the same tab read the Drive file makes (document-content.ts readContentTabRows); nothing is written. Every
// room's export (@liveworkspace/api-kit room/storage/comments.ts).

import type { Element } from '@livedocuments/document';
import {
  ANONYMISED_PERSON,
  type ExportCommentsResult,
  type ExportThread,
} from '@liveworkspace/index-app';
import {
  exportRoomComments,
  exportThreadsOfElements,
} from '@liveworkspace/api-kit/room/storage/comments';
import type { DocumentEnv } from '../types';
import { readContentTabRows, readDocumentHead } from './document-content';

// One tab's threads in the shared shape.
export const exportThreadsOfTab = (tab: {
  id: string;
  name: string;
  elements: readonly Element[];
}): ExportThread[] => exportThreadsOfElements(tab, tab.elements, ANONYMISED_PERSON);

// Every thread in the document, or `not_found` for a document not started.
export function exportDocumentComments(
  env: DocumentEnv,
  documentId: string,
): Promise<ExportCommentsResult> {
  return exportRoomComments({
    started: async () => (await readDocumentHead(env, documentId)).meta !== null,
    rows: () => readContentTabRows(env, documentId, null),
    anonymised: ANONYMISED_PERSON,
  });
}
