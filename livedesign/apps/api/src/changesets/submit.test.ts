import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livedesign/design';
import { getDesign } from '../db';
import { seedTabs } from '../db/tabs';
import * as componentStore from '../db/components';
import { putComponent } from '../db/components';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { parseChangesetRequest } from './request';
import { submitChangeset } from './submit';

// The pipeline's attempt loop and relay (docs/specs/024-agents/blueprints/agent-changesets.md "The
// pipeline" steps 9 and 10), on real SQLite with an injected interleaving.

const box = (id: string, label = id): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 120,
  height: 60,
  label,
});

function roomThat(relay: 'ok' | 'throws') {
  return {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (url: string) => {
        if (url.includes('/selections')) return Response.json({ selections: [] });
        if (relay === 'throws') throw new Error('room gone');
        return new Response(null, { status: 204 });
      },
    }),
  };
}

async function setUp(relay: 'ok' | 'throws' = 'ok'): Promise<SqliteD1> {
  const db = sqliteD1({ DESIGN_ROOM: roomThat(relay) } as unknown as Partial<Env>);
  db.sql.exec(`INSERT INTO test_designs (id, owner_id, name, shareable, saved_at, created_at)
               VALUES ('D', 'user_o', 'Doc', 0, 1, 1)`);
  await seedTabs(db.env, 'D', [{ id: 't1', name: 'T', elements: [box('a'), box('b')] }]);
  return db;
}

async function submit(db: SqliteD1, operations: unknown[]) {
  const parsed = parseChangesetRequest({ operations });
  if (!parsed.ok) throw new Error('bad request');
  return submitChangeset({
    env: db.env,
    design: (await getDesign(db.env, 'D'))!,
    tabId: 't1',
    request: parsed.value,
    dryRun: false,
    author: { id: 'user_o', name: 'W', color: '#000' },
    tokenId: 'tok_1',
    frontDoor: 'Api',
  });
}

const labels = (db: SqliteD1) =>
  (
    JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as {
      elements: Element[];
    }
  ).elements.map((e) => [e.id, (e as { label?: string }).label]);

// Every batch the pipeline sends meets a person's save first, `times` times.
function interleave(db: SqliteD1, times: number) {
  const batch = db.env.DESIGN_DB.batch.bind(db.env.DESIGN_DB);
  let left = times;
  db.env.DESIGN_DB.batch = async (statements: D1PreparedStatement[]) => {
    // Only a tab write meets the race: the design's reads (its outline, the outbox drain) batch too.
    const writesTab = statements.some((st) =>
      /INSERT INTO tabs\b/.test((st as unknown as { query: string }).query),
    );
    if (writesTab && left > 0) {
      left -= 1;
      const row = db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!;
      const data = JSON.parse(row.data as string) as { elements: Element[] };
      data.elements = data.elements.map((e) => (e.id === 'b' ? box('b', `person ${left}`) : e));
      db.sql
        .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
        .run(JSON.stringify(data));
    }
    return batch(statements);
  };
}

afterEach(() => vi.restoreAllMocks());

describe('submitChangeset', () => {
  it('repeats a lost race once, compiling on the winner, keeping its write', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await setUp();
    interleave(db, 1);
    const res = await submit(db, [{ op: 'set', target: 'a', fields: { label: 'agent' } }]);
    expect(res.status).toBe(200);
    expect(labels(db)).toEqual([
      ['a', 'agent'],
      ['b', 'person 0'],
    ]);
    expect(warn).toHaveBeenCalledWith(
      '[changeset] lost-race',
      expect.objectContaining({ attempt: 1 }),
    );
  });

  it('answers tab_busy after a second lost race, writing nothing of its own', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await setUp();
    interleave(db, 2);
    const res = await submit(db, [{ op: 'set', target: 'a', fields: { label: 'agent' } }]);
    expect(res).toMatchObject({ status: 409, body: { error: 'tab_busy' } });
    expect(labels(db)[0]).toEqual(['a', 'a']);
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM agent_changesets').get()!.n).toBe(0);
  });

  it('answers 200 when the relay throws: D1 holds the changeset, and the warning says so', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await setUp('throws');
    const res = await submit(db, [{ op: 'rm', target: 'b' }]);
    expect(res.status).toBe(200);
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM agent_changesets').get()!.n).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      '[changeset] relay-failed',
      expect.objectContaining({ designId: 'D' }),
    );
  });
});

describe('submitChangeset with components', () => {
  const nav = {
    id: 'nav',
    name: 'Nav',
    width: 200,
    height: 40,
    updatedAt: 1,
    elements: [box('bar', 'Home')],
  };

  it('reads the library for an instance placed or detached, and places it at its main’s frame', async () => {
    const db = await setUp();
    await putComponent(db.env, nav);
    const read = vi.spyOn(componentStore, 'readComponents');
    const placed = await submit(db, [
      { op: 'add', kind: 'instance', id: 'hdr', fields: { componentId: 'nav' } },
    ]);
    expect(placed.status).toBe(200);
    expect(read).toHaveBeenCalledTimes(1);
    const detached = await submit(db, [{ op: 'detach', target: 'hdr' }]);
    expect(detached.status).toBe(200);
    expect(labels(db)).toEqual([
      ['a', 'a'],
      ['b', 'b'],
      ['home', 'Home'],
    ]);
  });

  it('reads no library for any other changeset', async () => {
    const db = await setUp();
    const read = vi.spyOn(componentStore, 'readComponents');
    expect((await submit(db, [{ op: 'set', target: 'a', fields: { label: 'A' } }])).status).toBe(
      200,
    );
    expect(read).not.toHaveBeenCalled();
  });
});

// docs/specs/024-agents/edit-operations.md "replace": a template on a tab that exists lands its pages
// with its elements, stored and sent to every open editor; before, only its elements landed and the tab was left
// without the template's pages.
describe('submitChangeset: a template replace on a tab that exists', () => {
  // The room, keeping every op relayed to it.
  async function recordingSetUp(elements: Element[]) {
    const sent: string[] = [];
    const room = {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async (url: string, init?: RequestInit) => {
          if (url.includes('/selections')) return Response.json({ selections: [] });
          if (typeof init?.body === 'string') sent.push(init.body);
          return new Response(null, { status: 204 });
        },
      }),
    };
    const db = sqliteD1({ DESIGN_ROOM: room } as unknown as Partial<Env>);
    db.sql.exec(`INSERT INTO test_designs (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('D', 'user_o', 'Doc', 0, 1, 1)`);
    await seedTabs(db.env, 'D', [{ id: 't1', name: 'T', elements }]);
    return { db, sent };
  }

  async function replaceWith(db: SqliteD1, template: string) {
    const parsed = parseChangesetRequest({ replace: { template } });
    if (!parsed.ok) throw new Error('bad request');
    return submitChangeset({
      env: db.env,
      design: (await getDesign(db.env, 'D'))!,
      tabId: 't1',
      request: parsed.value,
      dryRun: false,
      author: { id: 'user_o', name: 'W', color: '#000' },
      tokenId: 'tok_1',
      frontDoor: 'Api',
    });
  }

  const stored = (db: SqliteD1) =>
    JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as {
      pages?: { kind?: string }[];
      articles?: Record<string, unknown>;
    };

  it('stores and relays the pages along with the changeset', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, sent } = await recordingSetUp([box('a'), box('b')]);
    const res = await replaceWith(db, 'blank-logo');
    expect(res.status).toBe(200);
    const tab = stored(db);
    expect(tab.pages?.map((p) => p.kind)).toEqual(['logo']);
    expect(sent.some((body) => body.includes('"kind":"tab-meta"'))).toBe(true);
  });

  it('writes them even when no element changed, recording no changeset', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, sent } = await recordingSetUp([]);
    const res = await replaceWith(db, 'blank-logo');
    expect(res).toMatchObject({ status: 200, body: { changeset: null } });
    expect(stored(db).pages?.map((p) => p.kind)).toEqual(['logo']);
    expect(db.sql.prepare('SELECT COUNT(*) AS n FROM agent_changesets').get()!.n).toBe(0);
    expect(sent.some((body) => body.includes('"kind":"tab-meta"'))).toBe(true);
  });
});
