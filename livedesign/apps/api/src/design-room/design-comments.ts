// The design's comment threads for the data export (liveworkspace/docs/specs/003-accounts/data-export.md "The apps'
// doors"; docs/specs/015-api/api.md "Internal"): the export door's `comments` format. Every thread on every tab, in the
// tabs' order and each tab's element order, with its comments oldest first and each comment's real author id, never
// redacted: the data export picks out the comments a person wrote by it. Read inside the design's Durable Object,
// from the same tab read the Drive file makes (design-content.ts readContentTabRows); nothing is written. Every
// room's export (@liveworkspace/index-app room/storage/comments.ts).

import type { ExportCommentsResult } from '@liveworkspace/index-app';
import { exportRoomComments } from '@liveworkspace/index-app/room/storage/comments';
import type { DesignEnv } from '../types';
import { readContentTabRows, readDesignHead } from './design-content';

// Every thread in the design, or `not_found` for a design not started.
export function exportDesignComments(
  env: DesignEnv,
  designId: string,
): Promise<ExportCommentsResult> {
  return exportRoomComments({
    started: async () => (await readDesignHead(env, designId)).meta !== null,
    rows: () => readContentTabRows(env, designId, null),
  });
}
