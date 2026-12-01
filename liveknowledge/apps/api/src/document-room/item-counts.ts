// The knowledgebase's standing counts told again (docs/specs/030-knowledgebase/tiers.md "Knowledgebase Pages", "Counts
// heal"; liveworkspace/docs/specs/019-subscription/subscription.md "Meters"): its pages, as the page tree counts them,
// and its rules, through the room's ItemTier's `settle`, which tells only a number this room has not told already. A
// knowledgebase nobody has changed since Pro was switched on was never counted: this is what counts it.
import { pageCount } from '@liveknowledge/document';
import type { ItemTier } from '@liveworkspace/subscription';
import { readStoredPagesSync } from './page-tree-store';

/** What a settle reads of the room: its SQLite, the document it holds, its rules and its tier. */
export type CountsRoom = {
  readonly documentId: string | null;
  storedSchema(): boolean;
  readonly state: {
    readonly storage: {
      readonly sql: {
        exec: (query: string, ...bindings: unknown[]) => { toArray: () => unknown[] };
      };
    };
  };
  readonly automations: { readonly store: { count(): number } };
  readonly tier: Pick<ItemTier, 'on' | 'settle'>;
};

/** The room's page and rule counts, settled. Nothing with Pro off or before the schema stands. Never throws. */
export async function settleItemCounts(room: CountsRoom): Promise<void> {
  const documentId = room.documentId;
  if (!room.tier.on || documentId === null || !room.storedSchema()) return;
  try {
    const sql = room.state.storage.sql;
    const pages = pageCount(readStoredPagesSync(sql, documentId));
    await room.tier.settle(documentId, { pages, rules: room.automations.store.count() });
  } catch (error) {
    console.warn('[knowledge] counts.settle.failed', { error: String(error) });
  }
}
