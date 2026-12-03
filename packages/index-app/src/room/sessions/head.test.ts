import { describe, expect, it, vi } from 'vitest';
import { sqlItemHeadSync, type ItemHeadRow } from './head';

// A row store answering the two statements the head makes.
function rowStore(row: { owner_id: string | null; team_id: string | null } | null) {
  const runs: unknown[][] = [];
  const sql = {
    exec: (query: string, ...bindings: unknown[]) => {
      runs.push([query, ...bindings]);
      if (query.startsWith('UPDATE') && row) {
        row.owner_id = bindings[0] as string;
        row.team_id = bindings[1] as string | null;
      }
      return { toArray: () => (query.startsWith('SELECT') && row ? [{ ...row }] : []) };
    },
  };
  return { sql: sql as unknown as SqlStorage, runs };
}

describe('the item head', () => {
  it("takes a grant's owner and team into the item's row, with what it read before", async () => {
    const { sql, runs } = rowStore({ owner_id: 'user_a', team_id: null });
    const taken = vi.fn();
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const row: ItemHeadRow<string> = {
      sql: () => sql,
      table: 'design',
      itemId: () => 'D',
      ensureSchema: vi.fn(),
      before: () => 'was',
      taken,
    };
    const head = sqlItemHeadSync(row);
    expect(await head.sync({ owner: 'user_b', team: 'team_1' })).toEqual({
      ownerId: 'user_b',
      teamId: 'team_1',
    });
    expect(taken).toHaveBeenCalledWith({ ownerId: 'user_b', teamId: 'team_1' }, 'was');
    expect(runs.at(-1)).toEqual([
      'UPDATE design SET owner_id = ?, team_id = ? WHERE id = ?',
      'user_b',
      'team_1',
      'D',
    ]);
    expect(row.ensureSchema).toHaveBeenCalled();
  });

  it('reads no head for an item with no id, no schema, or no row, and an owner never stamped as empty', async () => {
    const taken = vi.fn();
    const base = { table: 'document', ensureSchema: () => {}, taken };
    expect(
      await sqlItemHeadSync({ ...base, sql: () => rowStore(null).sql, itemId: () => null }).sync({
        owner: 'u',
        team: null,
      }),
    ).toBeNull();
    expect(
      await sqlItemHeadSync({
        ...base,
        sql: () => rowStore(null).sql,
        itemId: () => 'D',
        stored: () => false,
      }).sync({ owner: 'u', team: null }),
    ).toBeNull();
    expect(
      await sqlItemHeadSync({
        ...base,
        sql: () => rowStore(null).sql,
        itemId: () => 'D',
        stored: () => true,
      }).sync({ owner: 'u', team: null }),
    ).toBeNull();
    const blank = rowStore({ owner_id: null, team_id: null });
    vi.spyOn(console, 'info').mockImplementation(() => {});
    expect(
      await sqlItemHeadSync({ ...base, sql: () => blank.sql, itemId: () => 'D' }).sync({
        owner: 'u',
        team: null,
      }),
    ).toEqual({
      ownerId: 'u',
      teamId: null,
    });
    expect(taken).toHaveBeenCalledWith({ ownerId: 'u', teamId: null }, undefined);
  });
});
