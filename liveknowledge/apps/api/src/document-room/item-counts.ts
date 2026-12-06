// The knowledgebase's standing count told again (docs/specs/030-knowledgebase/tiers.md "Counts heal";
// liveworkspace/docs/specs/019-subscription/subscription.md "Meters"): its rules, through the room's ItemTier's
// `settle`, which tells only a number this room has not told already. A knowledgebase nobody has changed since Pro
// was switched on was never counted: this is what counts it.
import type { ItemTier } from '@liveworkspace/subscription';

/** What a settle reads of the room: the document it holds, its rules and its tier. */
export type CountsRoom = {
  readonly documentId: string | null;
  storedSchema(): boolean;
  readonly automations: { readonly store: { count(): number } };
  readonly tier: Pick<ItemTier, 'on' | 'settle'>;
};

/** The room's rule count, settled. Nothing with Pro off or before the schema stands. Never throws. */
export async function settleItemCounts(room: CountsRoom): Promise<void> {
  const documentId = room.documentId;
  if (!room.tier.on || documentId === null || !room.storedSchema()) return;
  try {
    await room.tier.settle(documentId, { rules: room.automations.store.count() });
  } catch (error) {
    console.warn('[knowledge] counts.settle.failed', { error: String(error) });
  }
}
