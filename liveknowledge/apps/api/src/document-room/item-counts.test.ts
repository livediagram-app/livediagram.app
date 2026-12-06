import { describe, expect, it, vi } from 'vitest';
import { settleItemCounts, type CountsRoom } from './item-counts';

// The knowledgebase's count told again on a join and in the daily upkeep (docs/specs/030-knowledgebase/tiers.md
// "Counts heal"): its rules. Its pages are not counted: no limit holds an owner's pages over all their knowledgebases.

function roomOf({
  on = true,
  documentId = 'kb_1',
  stored = true,
  rules = 2,
}: { on?: boolean; documentId?: string | null; stored?: boolean; rules?: number } = {}) {
  const settle = vi.fn(async () => undefined);
  const room: CountsRoom = {
    documentId,
    storedSchema: () => stored,
    automations: { store: { count: () => rules } },
    tier: { on, settle },
  };
  return { room, settle };
}

describe('settleItemCounts', () => {
  it('tells the rules alone', async () => {
    const { room, settle } = roomOf();
    await settleItemCounts(room);
    expect(settle).toHaveBeenCalledWith('kb_1', { rules: 2 });
  });

  it('asks nothing with Pro off, before the document is known, or with no schema stored', async () => {
    for (const options of [{ on: false }, { documentId: null }, { stored: false }]) {
      const { room, settle } = roomOf(options);
      await settleItemCounts(room);
      expect(settle).not.toHaveBeenCalled();
    }
  });

  it('never throws: a count that fails is logged', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { room } = roomOf();
    room.automations.store.count = () => {
      throw new Error('no such table');
    };
    await expect(settleItemCounts(room)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[knowledge] counts.settle.failed', {
      error: 'Error: no such table',
    });
    warn.mockRestore();
  });
});
