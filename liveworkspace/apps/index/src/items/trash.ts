// An item into the Trash and out of it (one-explorer-contracts.md "Where an item stands"): what follows the row's
// move, the same for an Explorer Delete (DELETE /items/:id) and a Space made by Call whose call ended
// (item-call-sweep.ts), and for a restore (POST /items/:id/restore).

import { hideConnectedTabs, settleSoon, showConnectedTabs } from '../connection-trash';
import { touchItem, type DriveTouched } from '../drive';
import type { Env } from '../env';
import { signalKnowledgeSources } from '../knowledge-sources';
import type { ItemRow } from '../rows';
import { tellStanding } from '../standing';

/** After `row` moved into the Trash at `at`: its owner's Drive mirror, its app (which stops what it runs on its own
 *  clock for it), the knowledgebases reading it (knowledge-sources.md "Keeping in step") and every item holding a
 *  connected tab for it, which takes the tab out (connected-tabs.md "When the file goes to the Trash"). */
export function afterTrashed(
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  drive: DriveTouched,
  row: Pick<ItemRow, 'id' | 'app' | 'owner_id' | 'team_id' | 'archived_at'>,
  at: number,
): void {
  touchItem(drive, row);
  tellStanding(env, waitUntil, row.app, row.id, {
    archived: row.archived_at != null,
    trashed: true,
    at,
  });
  waitUntil(signalKnowledgeSources(env, row.id, true));
  waitUntil(settleSoon(hideConnectedTabs(env, [row.id])));
}

/** After `row` came out of the Trash at `at`: the same three hear it, each the other way round. Its app starts its
 *  own clock again (back to Archived, for an archived item), and the knowledgebases reading it read it again: the
 *  trash told them it was gone, so without this word a restored source stayed missing from their search and Ask
 *  until it next changed (knowledge-sources.md "Keeping in step"). */
export function afterRestored(
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
  drive: DriveTouched,
  row: Pick<ItemRow, 'id' | 'app' | 'owner_id' | 'team_id' | 'archived_at'>,
  at: number,
): void {
  touchItem(drive, row);
  tellStanding(env, waitUntil, row.app, row.id, {
    archived: row.archived_at != null,
    trashed: false,
    at,
  });
  waitUntil(signalKnowledgeSources(env, row.id));
  // Its connected tabs back in every host still holding the connection.
  waitUntil(settleSoon(showConnectedTabs(env, [row.id])));
}
