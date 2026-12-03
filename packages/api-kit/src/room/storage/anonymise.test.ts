import { describe, expect, it, vi } from 'vitest';
import {
  anonymiseRoom,
  anonymiseTabVersions,
  tabVersionAuthorsWrite,
  type AnonymiseKit,
} from './anonymise';
import { ROOM_TABLES, roomTestDb } from './test-db';

// The kit as @liveworkspace/index-app's rules shape it, cut down: an id in a text is replaced wherever it appears.
const replaceAll = (text: string, needles: readonly string[], to: string) => {
  let value = text;
  for (const n of needles) value = value.split(n).join(to);
  return { value, changed: value !== text };
};
const kit = (clear = vi.fn(async () => 2)): AnonymiseKit => ({
  ANONYMISED_PERSON: 'anon',
  ANONYMISED_NAME: 'Deleted account',
  closedPersonIds: (personId, guestIds = []) => [personId, ...guestIds],
  anonymiseJsonText: (text, ids) => replaceAll(text, typeof ids === 'string' ? [ids] : ids, 'anon'),
  anonymiseReactionsText: (text, persons) => replaceAll(text, persons, 'gone'),
  isAnySql: (column, param = '?') => `${column} IN (SELECT value FROM json_each(${param}))`,
  mentionsAnySql: (column, param = '?') =>
    `EXISTS (SELECT 1 FROM json_each(${param}) WHERE instr(${column}, value) > 0)`,
  clearSnapshotAuthors: clear,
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
const shape = { itemTable: 'document', linkTable: 'document_tabs', itemColumn: 'document_id' };

describe('anonymiseRoom', () => {
  it('takes every id they had off the tabs, changesets, owner, email claims and snapshots, once', async () => {
    const { db, raw } = open();
    const clear = vi.fn(async () => 2);
    const changed = await anonymiseRoom({
      db,
      kit: kit(clear),
      shape,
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
        kit: kit(vi.fn(async () => 0)),
        shape,
        itemId: 'doc',
        personId: 'user_a',
      }),
    ).toBe(0);
  });

  it("adds the product's own rows to the batch and runs its after step last", async () => {
    const { db, raw } = open();
    const order: string[] = [];
    const clear = vi.fn(async () => {
      order.push('snapshots');
      return 0;
    });
    const changed = await anonymiseRoom({
      db,
      kit: kit(clear),
      shape,
      itemId: 'doc',
      personId: 'user_a',
      writes: async (ctx) => {
        expect(JSON.parse(ctx.needles)).toEqual(['user_a', ctx.persons[0]]);
        expect(ctx.rewrite('{"x":1}')).toBeNull();
        return [tabVersionAuthorsWrite(db, ctx)];
      },
      after: async (ctx) => {
        order.push('after');
        return anonymiseTabVersions(db, ctx);
      },
    });
    expect(order).toEqual(['snapshots', 'after']);
    expect(
      raw.prepare('SELECT id, data, bytes, author_id FROM tab_versions ORDER BY id').all(),
    ).toEqual([
      { id: 'v1', data: '{"by":"anon"}', bytes: 13, author_id: 'anon' },
      { id: 'v2', data: '{"by":"x"}', bytes: 10, author_id: 'user_b' },
    ]);
    // A tab, the owner, a claim, a version's author, and a version's body.
    expect(changed).toBe(5);
  });

  it('answers no version rows when no version names them', async () => {
    const { db } = open();
    const ctx = {
      kit: kit(),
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
