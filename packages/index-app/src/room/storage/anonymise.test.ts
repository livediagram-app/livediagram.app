import { describe, expect, it, vi } from 'vitest';
import { anonymiseRoom, anonymiseTabVersions } from './anonymise';
import { ROOM_TABLES, roomTestDb } from './test-db';

// @liveworkspace/index-app's rules, cut down: an id in a text is replaced wherever it appears.
vi.mock('../../anonymise', () => {
  const replaceAll = (text: string, needles: readonly string[], to: string) => {
    let value = text;
    for (const n of needles) value = value.split(`"${n}"`).join(`"${to}"`);
    return { value, changed: value !== text };
  };
  return {
    ANONYMISED_PERSON: 'anon',
    ANONYMISED_NAME: 'Deleted account',
    closedPersonIds: (personId: string, guestIds: readonly string[] = []) => [
      personId,
      ...guestIds,
    ],
    anonymiseJsonText: (text: string, ids: string | readonly string[]) =>
      replaceAll(text, typeof ids === 'string' ? [ids] : ids, 'anon'),
    anonymiseReactionsText: (text: string, persons: readonly string[]) =>
      replaceAll(text, persons, 'gone'),
    isAnySql: (column: string, param = '?') =>
      `${column} IN (SELECT value FROM json_each(${param}))`,
    mentionsAnySql: (column: string, param = '?') =>
      `EXISTS (SELECT 1 FROM json_each(${param}) WHERE instr(${column}, value) > 0)`,
  };
});

const SCHEMA = `${ROOM_TABLES}
CREATE TABLE agent_changesets (document_id TEXT, author_id TEXT, author_name TEXT);
CREATE TABLE notify_claims (sender TEXT);
CREATE TABLE tab_versions (id TEXT PRIMARY KEY, data TEXT, bytes INTEGER, author_id TEXT, author_name TEXT);
`;

function open() {
  const { db, raw } = roomTestDb(SCHEMA);
  raw.exec(`INSERT INTO document VALUES ('doc', 1, 'user_a')`);
  raw.exec(
    `INSERT INTO tabs (id, data, rev) VALUES ('t1', '{"by":"user_a"}', 4), ('t2', '{"by":"user_b"}', 1)`,
  );
  raw.exec(`INSERT INTO document_tabs VALUES ('doc', 't1', 0), ('doc', 't2', 1)`);
  raw.exec(
    `INSERT INTO agent_changesets VALUES ('doc', 'guest_g', 'Ada'), ('doc', 'user_b', 'Ben')`,
  );
  raw.exec(`INSERT INTO notify_claims VALUES ('user_a'), ('user_b')`);
  raw.exec(
    `INSERT INTO tab_versions VALUES ('v1', '{"by":"user_a"}', 15, 'user_a', 'Ada'), ('v2', '{"by":"x"}', 10, 'user_b', 'Ben')`,
  );
  return { db, raw };
}

describe('anonymiseRoom', () => {
  it('takes every id they had off the tabs, changesets, owner, email claims and snapshots, once', async () => {
    const { db, raw } = open();
    const clear = vi.fn(async () => 2);
    const changed = await anonymiseRoom({
      db,
      clearSnapshotAuthors: clear,
      itemId: 'doc',
      personId: 'user_a',
      guestIds: ['guest_g'],
    });
    expect(raw.prepare('SELECT id, data, rev FROM tabs ORDER BY id').all()).toEqual([
      { id: 't1', data: '{"by":"anon"}', rev: 5 },
      { id: 't2', data: '{"by":"user_b"}', rev: 1 },
    ]);
    expect(
      raw.prepare('SELECT author_id, author_name FROM agent_changesets ORDER BY author_id').all(),
    ).toEqual([
      { author_id: 'anon', author_name: 'Deleted account' },
      { author_id: 'user_b', author_name: 'Ben' },
    ]);
    expect(raw.prepare('SELECT owner_id FROM document').get()).toEqual({ owner_id: 'anon' });
    expect(raw.prepare('SELECT sender FROM notify_claims').all()).toEqual([{ sender: 'user_b' }]);
    expect(clear).toHaveBeenCalledWith(db, ['user_a', 'guest_g'], {
      id: 'anon',
      name: 'Deleted account',
    });
    // A tab, a changeset, the owner and a claim, plus the snapshots' two.
    expect(changed).toBe(6);
    // Again: nothing names them.
    expect(
      await anonymiseRoom({
        db,
        clearSnapshotAuthors: vi.fn(async () => 0),
        itemId: 'doc',
        personId: 'user_a',
      }),
    ).toBe(0);
  });

  it("adds the product's own rows to the batch, and the versions' authors and bodies, then its own versions last", async () => {
    const { db, raw } = open();
    const order: string[] = [];
    const clear = vi.fn(async () => {
      order.push('snapshots');
      return 0;
    });
    const changed = await anonymiseRoom({
      db,
      clearSnapshotAuthors: clear,
      itemId: 'doc',
      personId: 'user_a',
      writes: async (ctx) => {
        expect(JSON.parse(ctx.needles)).toEqual(['user_a', ctx.persons[0]]);
        expect(ctx.rewrite('{"x":1}')).toBeNull();
        return [];
      },
      versions: async () => {
        order.push('versions');
        return 1;
      },
    });
    expect(order).toEqual(['snapshots', 'versions']);
    expect(
      raw.prepare('SELECT id, data, bytes, author_id FROM tab_versions ORDER BY id').all(),
    ).toEqual([
      { id: 'v1', data: '{"by":"anon"}', bytes: 13, author_id: 'anon' },
      { id: 'v2', data: '{"by":"x"}', bytes: 10, author_id: 'user_b' },
    ]);
    // A tab, the owner, a claim, a version's author, a version's body, and the product's own one.
    expect(changed).toBe(6);
  });

  it('leaves a tab or version that holds the id only inside other text, and answers the rows it did change', async () => {
    const { db, raw } = open();
    // Found by the id inside the text, but not named by it: the rewrite leaves it.
    raw.exec(`UPDATE tabs SET data = '{"note":"ask user_a"}' WHERE id = 't2'`);
    raw.exec(
      `INSERT INTO tab_versions VALUES ('v3', '{"note":"ask user_a"}', 20, 'user_b', 'Ben')`,
    );
    const changed = await anonymiseRoom({
      db,
      clearSnapshotAuthors: vi.fn(async () => 0),
      itemId: 'doc',
      personId: 'user_a',
      versions: async () => 0,
    });
    expect(raw.prepare('SELECT id, data, rev FROM tabs ORDER BY id').all()).toEqual([
      { id: 't1', data: '{"by":"anon"}', rev: 5 },
      { id: 't2', data: '{"note":"ask user_a"}', rev: 1 },
    ]);
    expect(
      raw
        .prepare('SELECT id, data, bytes FROM tab_versions WHERE id IN (?, ?) ORDER BY id')
        .all('v1', 'v3'),
    ).toEqual([
      { id: 'v1', data: '{"by":"anon"}', bytes: 13 },
      { id: 'v3', data: '{"note":"ask user_a"}', bytes: 20 },
    ]);
    // A tab, the owner, a claim, a version's author and a version's body.
    expect(changed).toBe(5);
    // Only unchanged versions left: nothing is written and none is counted.
    expect(
      await anonymiseTabVersions(db, {
        ids: ['user_a'],
        persons: [],
        idList: '["user_a"]',
        needles: '["user_a"]',
        now: 0,
        rewrite: () => null,
      }),
    ).toBe(0);
  });

  it('answers no version rows when no version names them', async () => {
    const { db } = open();
    const ctx = {
      ids: ['nobody'],
      persons: [],
      idList: '["nobody"]',
      needles: '["nobody"]',
      now: 0,
      rewrite: () => null,
    };
    expect(await anonymiseTabVersions(db, ctx)).toBe(0);
  });
});
