import { describe, expect, it, vi } from 'vitest';
import { settleItemCounts, type CountsRoom } from './item-counts';

// The knowledgebase's counts told again on a join and in the daily upkeep (docs/specs/030-knowledgebase/tiers.md
// "Counts heal"): its pages as the page tree counts them (connected rows left out), and its rules.

type Row = { id: string; parent: unknown; connected: unknown };

function roomOf(
  rows: Row[],
  {
    on = true,
    documentId = 'kb_1',
    stored = true,
    rules = 2,
  }: { on?: boolean; documentId?: string | null; stored?: boolean; rules?: number } = {},
) {
  const settle = vi.fn(async () => undefined);
  const exec = vi.fn((_query: string, ..._bindings: unknown[]) => ({ toArray: () => rows }));
  const room: CountsRoom = {
    documentId,
    storedSchema: () => stored,
    state: { storage: { sql: { exec } } },
    automations: { store: { count: () => rules } },
    tier: { on, settle },
  };
  return { room, settle, exec };
}

describe('settleItemCounts', () => {
  it('tells the pages the tree counts, connected rows left out, and the rules', async () => {
    const { room, settle, exec } = roomOf([
      { id: 'a', parent: null, connected: 0 },
      { id: 'b', parent: 'a', connected: 0 },
      { id: 'c', parent: null, connected: 1 },
    ]);
    await settleItemCounts(room);
    expect(exec.mock.calls[0]?.[1]).toBe('kb_1');
    expect(settle).toHaveBeenCalledWith('kb_1', { pages: 2, rules: 2 });
  });

  it('asks nothing with Pro off, before the document is known, or with no schema stored', async () => {
    for (const options of [{ on: false }, { documentId: null }, { stored: false }]) {
      const { room, settle, exec } = roomOf([], options);
      await settleItemCounts(room);
      expect(settle).not.toHaveBeenCalled();
      expect(exec).not.toHaveBeenCalled();
    }
  });

  it('never throws: a read that fails is logged', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { room, settle } = roomOf([]);
    room.state.storage.sql.exec = () => {
      throw new Error('no such table');
    };
    await expect(settleItemCounts(room)).resolves.toBeUndefined();
    expect(settle).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('[knowledge] counts.settle.failed', {
      error: 'Error: no such table',
    });
    warn.mockRestore();
  });
});
