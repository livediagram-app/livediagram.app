// Emptying a whole Trash (one-explorer-contracts.md "Items", `DELETE /trash`): the index purges at most
// EMPTY_TRASH_MAX items a call, so the Explorer's Empty Trash and each app's `DELETE /api/trash` ask again while a
// call purged that many, up to EMPTY_TRASH_ROUNDS_MAX calls. Answers how many were purged in all.

import { EMPTY_TRASH_MAX, EMPTY_TRASH_ROUNDS_MAX, type App } from './constants';

type EmptyTrash = (query: { team?: string; app?: App }) => Promise<{ purged: number }>;

export async function emptyWholeTrash(
  emptyTrash: EmptyTrash,
  query: { team?: string; app?: App } = {},
): Promise<{ purged: number }> {
  let purged = 0;
  for (let round = 0; round < EMPTY_TRASH_ROUNDS_MAX; round++) {
    const answer = await emptyTrash(query);
    purged += answer.purged;
    if (answer.purged < EMPTY_TRASH_MAX) break;
  }
  return { purged };
}
