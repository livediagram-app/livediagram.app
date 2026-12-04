import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHANGESET_MERGE_WINDOW_MS } from '@liveplanner/api-schema';
import { elementFingerprint, type Element, type ElementOp } from '@liveplanner/project';
import { presetSetup } from '@liveplanner/items';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import type { ChangesetRecord } from '../db/changesets';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// The editor's whole-tab save (docs/specs/024-agents/blueprints/agent-changesets.md "The tab PUT"):
// refused to tokens, merged with the changesets the saver had not seen, written at the revision it
// read.

const OWNER = 'user_owner';
const box = (id: string, label = id): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  label,
});

function call(
  db: SqliteD1,
  method: string,
  path: string,
  opts: { body?: unknown; headers?: Record<string, string>; token?: boolean } = {},
) {
  return handleProjects(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: OWNER,
      accountUserId: opts.token ? null : OWNER,
      verifiedUserId: OWNER,
      body: opts.body,
      headers: opts.headers,
      token: opts.token ? { id: 'tok_1' } : null,
    }),
  );
}

async function projectWith(elements: Element[], env: Partial<Env> = {}): Promise<SqliteD1> {
  const db = sqliteD1(env);
  const res = await call(db, 'POST', '/api/projects', {
    body: { id: 'D', name: 'Board', tabs: [{ id: 't1', name: 'Board', elements }] },
  });
  expect(res.status).toBe(201);
  return db;
}

const stored = (db: SqliteD1) =>
  (
    JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as {
      elements: Element[];
    }
  ).elements;
const revOf = (db: SqliteD1) => db.sql.prepare("SELECT rev FROM tabs WHERE id = 't1'").get()!.rev;

// A changeset recorded as the pipeline records it: the tab advanced to `rev` with `n` added.
// Straight through SQLite, so a test may run it from inside an intercepted D1 batch.
function recordAdd(db: SqliteD1, n: Element, createdAt = Date.now()): number {
  const rev = Number(revOf(db)) + 1;
  const elements = [...stored(db), n];
  db.sql
    .prepare("UPDATE tabs SET data = ?, rev = ? WHERE id = 't1'")
    .run(JSON.stringify({ elements }), rev);
  const record: ChangesetRecord = {
    id: `cs_${String(rev).padStart(10, '0')}`,
    projectId: 'D',
    tabId: 't1',
    rev,
    baseRev: null,
    authorId: OWNER,
    authorName: 'Webber',
    authorColor: '#0ea5e9',
    tokenId: 'tok_1',
    summary: null,
    fingerprints: { before: {}, after: { [n.id]: elementFingerprint(n) } },
    counts: { added: 1, changed: 0, removed: 0 },
    createdTab: false,
    revertOf: null,
    createdAt,
  };
  const ops: ElementOp[] = [{ kind: 'add', element: n, at: elements.length - 1 }];
  db.sql
    .prepare(
      `INSERT INTO agent_changesets (id, plan_id, tab_id, rev, author_id, author_name,
         author_color, token_id, fingerprints, added, changed, removed, created_at)
       VALUES (?, 'D', 't1', ?, ?, 'Webber', '#0ea5e9', 'tok_1', ?, 1, 0, 0, ?)`,
    )
    .run(record.id, rev, OWNER, JSON.stringify(record.fingerprints), createdAt);
  db.sql
    .prepare("INSERT INTO agent_changeset_parts (changeset_id, part, data) VALUES (?, 'ops', ?)")
    .run(record.id, JSON.stringify(ops));
  return rev;
}

const save = (
  db: SqliteD1,
  elements: Element[],
  headers: Record<string, string> = {},
  extra = {},
) =>
  call(db, 'PUT', '/api/projects/D/tabs/t1', {
    body: { id: 't1', name: 'Board', elements, ...extra },
    headers,
  });

afterEach(() => vi.restoreAllMocks());

describe('the tab PUT', () => {
  // A malformed element is refused by the schema gate like any other, never thrown on by the migrations that run
  // before it: a step chip's label a number, not text, threw in settleChips and answered 500.
  it('refuses a malformed chip as an invalid tab, not a server error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    const step = { ...box('s'), shape: 'step', label: 5 } as unknown as Element;
    const res = await save(db, [box('a'), step]);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_request', message: 'invalid tab' });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('refuses an API token with use_changesets, naming the route, before reading anything', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    const res = await call(db, 'PUT', '/api/projects/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [] },
      token: true,
    });
    expect(res.status).toBe(405);
    expect(await res.json()).toEqual({
      error: 'use_changesets',
      message:
        'Agents and scripts write tabs with changesets: POST /api/projects/D/tabs/t1/changesets',
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
    expect(info).toHaveBeenCalledWith('[changeset] whole-tab-refused', {
      projectId: 'D',
      tabId: 't1',
      tokenId: 'tok_1',
    });
  });

  // docs/specs/024-agents/agent-changesets.md: a workbench session is a person's editor, not a token, so its
  // whole-tab save goes through as the owner's own.
  it('saves a workbench session tab as a person editor would', async () => {
    const db = await projectWith([box('a')]);
    const res = await handleProjects(
      makeTestRouteContext('PUT', '/api/projects/D/tabs/t1', {
        env: db.env,
        owner: OWNER,
        accountUserId: null,
        verifiedUserId: OWNER,
        token: null,
        workbench: { sessionId: 's', ownerId: OWNER, projectId: 'D' } as never,
        body: { id: 't1', name: 'Board', elements: [box('a'), box('b')] },
      }),
    );
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('answers the new revision and strips record fields from the body', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    const res = await save(
      db,
      [box('a', 'b')],
      {},
      { rev: 99, projectId: 'X', orderIndex: 7, updatedAt: 1 },
    );
    expect(res.status).toBe(200);
    const { tab } = await res.json<{
      tab: { rev: number; projectId: string; orderIndex: number };
    }>();
    expect(tab).toMatchObject({ rev: 2, projectId: 'D', orderIndex: 0 });
    const data: unknown = JSON.parse(
      db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string,
    );
    expect(data).not.toHaveProperty('rev');
    expect(data).not.toHaveProperty('projectId');
  });

  it('merges a changeset the saver had not seen, and logs it', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    const seen = revOf(db);
    recordAdd(db, box('n'));
    const res = await save(db, [box('a', 'edited')], { 'X-Changeset-Seen': String(seen) });
    expect(res.status).toBe(200);
    expect(stored(db).map((e) => [e.id, (e as { label?: string }).label])).toEqual([
      ['a', 'edited'],
      ['n', 'n'],
    ]);
    expect(info).toHaveBeenCalledWith(
      '[changeset] merged-on-save',
      expect.objectContaining({ projectId: 'D', tabId: 't1', elements: 1 }),
    );
  });

  it('merges nothing the saver has already seen', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    const rev = recordAdd(db, box('n'));
    await save(db, [box('a')], { 'X-Changeset-Seen': String(rev) });
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('without the header (an older editor), merges the last 10 minutes only', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    recordAdd(db, box('old'), Date.now() - CHANGESET_MERGE_WINDOW_MS - 1000);
    recordAdd(db, box('recent'));
    await save(db, [box('a')]);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
  });

  it('reads an unparsable header as absent, and logs it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    recordAdd(db, box('recent'));
    await save(db, [box('a')], { 'X-Changeset-Seen': 'soon' });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'recent']);
    expect(warn).toHaveBeenCalledWith(
      '[changeset] seen-invalid',
      expect.objectContaining({ length: 4 }),
    );
  });

  it('repeats a lost race once, merging what won, then answers tab_busy', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    const seen = String(revOf(db));
    // A changeset lands between the save's read and its write, once.
    const batch = db.env.PLAN_DB.batch.bind(db.env.PLAN_DB);
    let interleave = 1;
    db.env.PLAN_DB.batch = async (statements: D1PreparedStatement[]) => {
      // Only a tab write meets the race: the plan's reads (its outline, the outbox drain) batch too.
      const writesTab = statements.some((st) =>
        /INSERT INTO tabs\b/.test((st as unknown as { query: string }).query),
      );
      if (writesTab && interleave > 0) {
        interleave -= 1;
        recordAdd(db, box(`raced${interleave}`));
      }
      return batch(statements);
    };
    expect((await save(db, [box('a', 'mine')], { 'X-Changeset-Seen': seen })).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'raced0']);

    interleave = 5;
    expect((await save(db, [box('a')], { 'X-Changeset-Seen': seen })).status).toBe(409);
  });
});

// docs/specs/026-plan/plan-mode.md "No comment thread on any canvas element" (Work Tracker 751): retiring element
// threads strips nothing, so a tab carrying them round-trips through a save unchanged.
describe('a stored element comment thread', () => {
  it('is kept exactly as stored through a save, on a shape and on a Comment panel', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const thread = {
      resolved: true,
      comments: [
        {
          id: 'c1',
          text: 'Why here?',
          createdAt: 5,
          authorName: 'Priya',
          authorColor: '#123456',
          authorId: 'priya',
        },
      ],
    };
    const elements = [
      { ...box('a'), commentThread: thread },
      { ...box('p'), shape: 'comment-pin', commentThread: thread },
    ] as Element[];
    const db = await projectWith(elements);
    expect((await save(db, [...elements, box('b')])).status).toBe(200);
    const kept = stored(db) as (Element & { commentThread?: unknown })[];
    expect(kept.map((e) => e.commentThread)).toEqual([thread, thread, undefined]);
  });
});

// Work Tracker 878: the retired path is closed at the server. A save that adds a comment to an element's own thread has it
// dropped; the stored ones stay, and a Sheet cell's new comment lands.
describe('a new element comment in a save', () => {
  const comment = (id: string) => ({
    id,
    text: 'Why here?',
    createdAt: 5,
    authorName: 'Priya',
    authorColor: '#123456',
    authorId: 'priya',
  });
  it('is stripped, the stored ones and the rest of the save kept', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const before = { resolved: false, comments: [comment('c1')] };
    const db = await projectWith([{ ...box('a'), commentThread: before }] as Element[]);
    const sent = [
      { ...box('a'), commentThread: { resolved: true, comments: [comment('c1'), comment('c2')] } },
      { ...box('n'), commentThread: { resolved: false, comments: [comment('c3')] } },
    ] as Element[];
    expect((await save(db, sent)).status).toBe(200);
    const kept = stored(db) as (Element & { commentThread?: unknown })[];
    expect(kept.map((e) => e.commentThread)).toEqual([
      { resolved: true, comments: [expect.objectContaining({ id: 'c1' })] },
      undefined,
    ]);
    expect(kept.map((e) => e.id)).toEqual(['a', 'n']);
  });

  it('on a Sheet cell lands', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([{ ...box('s'), shape: 'plan-sheet' }] as Element[]);
    const cellComments = { 'row001:cola01': { resolved: false, comments: [comment('c9')] } };
    const sent = [{ ...box('s'), shape: 'plan-sheet', cellComments }] as Element[];
    expect((await save(db, sent)).status).toBe(200);
    const kept = stored(db) as (Element & { cellComments?: typeof cellComments })[];
    expect(kept[0]?.cellComments?.['row001:cola01']?.comments.map((c) => c.id)).toEqual(['c9']);
  });
});

// A writer with no profile (a guest who never set a name) is still held to the author lock: their save can't
// relabel, reword or take over someone else's comment, nor mark it an agent's. It used to skip the lock and store
// the body as sent. Their own new comment keeps its claimed name, cut to a presence name's length.
describe('a profile-less writer', () => {
  const cell = 'row001:cola01';
  const sheet = (comments: object[]) =>
    [
      {
        ...box('s'),
        shape: 'plan-sheet',
        cellComments: { [cell]: { resolved: false, comments } },
      },
    ] as Element[];
  const priya = {
    id: 'c1',
    text: 'Why here?',
    createdAt: 5,
    authorName: 'Priya',
    authorColor: '#123456',
    authorId: 'priya',
  };
  const cellOf = (db: SqliteD1) =>
    (stored(db) as (Element & { cellComments?: Record<string, { comments: object[] }> })[])[0]
      ?.cellComments?.[cell]?.comments;

  it("can't rewrite someone else's comment", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith(sheet([priya]));
    const forged = {
      ...priya,
      text: 'Forged',
      authorName: 'Mallory',
      authorId: OWNER,
      ai: true,
      needsResponse: true,
    };
    expect((await save(db, sheet([forged]))).status).toBe(200);
    expect(cellOf(db)).toEqual([priya]);
  });

  it('posts their own under the name they claim, cut to length and theirs', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith(sheet([]));
    const mine = { ...priya, id: 'c2', authorName: 'x'.repeat(500), authorId: 'priya', ai: true };
    expect((await save(db, sheet([mine]))).status).toBe(200);
    const [kept] = (cellOf(db) ?? []) as (typeof priya & { ai?: true })[];
    expect(kept?.authorId).toBe(OWNER);
    expect(kept?.authorName).toBe('x'.repeat(120));
    expect(kept?.ai).toBeUndefined();
  });
});

describe('the tab read', () => {
  it('carries the revision in the body and as a weak ETag', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    await save(db, [box('a', 'b')]);
    const res = await call(db, 'GET', '/api/projects/D/tabs/t1');
    expect(res.headers.get('ETag')).toBe('W/"2"');
    expect((await res.json<{ tab: { rev: number } }>()).tab.rev).toBe(2);
  });
});

// Each plan stores its own tabs (its Durable Object), so a tab id is the plan's own: a save makes a new tab or
// revises one of this plan's.
describe('a tab id', () => {
  it('still saves a brand new tab, and the owner keeps saving their own', async () => {
    const db = await projectWith([box('a')]);
    const fresh = await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      body: { id: 't2', name: 'Second', elements: [box('b')] },
    });
    expect(fresh.status).toBeLessThan(300);
    const again = await call(db, 'PUT', '/api/projects/D/tabs/t1', {
      body: { id: 't1', name: 'Board', elements: [box('a', 'Edited')] },
    });
    expect(again.status).toBeLessThan(300);
  });
});

// docs/specs/026-plan/items.md "Who may do what": a board or plan view shows every card, so a link confined to one
// tab may not add the first one to it; a board already there stays theirs to edit around.
describe('a tab-scoped link and boards', () => {
  const board = {
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 800,
    height: 400,
    planBoard: presetSetup('kanban'),
  } as unknown as Element;
  const asVisitor = (db: SqliteD1, elements: Element[]) =>
    handleProjects(
      makeTestRouteContext('PUT', '/api/projects/D/tabs/t1', {
        env: db.env,
        owner: 'v',
        verifiedUserId: 'v',
        accountUserId: 'v',
        token: null,
        headers: { 'X-Share-Code': 'TAB1' },
        body: { id: 't1', name: 'Board', elements },
      }),
    );

  it("keeps the tab's structure when the link's save adds a board, and saves the rest", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await projectWith([box('a')]);
    db.sql
      .prepare(
        "INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('TAB1', 'D', 'edit', 't1', 1)",
      )
      .run();
    // A lagging autosave may carry a board the owner just removed: the save lands, the board doesn't.
    expect((await asVisitor(db, [box('a'), board])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
    // A plain edit from the link still saves.
    expect((await asVisitor(db, [box('a', 'moved')])).status).toBe(200);
    // The owner adds the board; the link may then save the tab with it.
    expect((await save(db, [box('a', 'moved'), board])).status).toBe(200);
    expect((await asVisitor(db, [box('a', 'again'), board])).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b1']);
  });
});
