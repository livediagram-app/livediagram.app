import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { CHANGESET_MAX_OPERATIONS } from '@livediagram/api-schema';
import { elementFingerprint, type Element } from '@livediagram/document';
import { accountsServiceFor } from '../test-accounts-service';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { captureTelemetry, TELEMETRY_ON } from '@liveworkspace/telemetry/testing';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import { makeTestRouteContext } from './test-route-context';
import { refreshAfterRead } from './changesets';
import { handleDocuments } from './documents';

// The changeset routes end to end on real SQLite (docs/specs/024-agents/agent-changesets.md; blueprint
// "Testing"): submit, list, one, revert, with a recording room.

const OWNER = 'user_owner';
const box = (id: string, label = id, x = 0): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 120,
  height: 60,
  label,
});

type Selection = { elementIds: string[]; name: string; color: string; mine: boolean };

function room(selections: Selection[] | 'down' = []) {
  const calls: { url: string; body: unknown }[] = [];
  const binding = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (input: string, init?: RequestInit) => {
        calls.push({ url: input, body: init?.body ? sentJson(init) : null });
        if (input.includes('/selections')) {
          return selections === 'down'
            ? new Response('no', { status: 500 })
            : Response.json({ selections });
        }
        return new Response(null, { status: 204 });
      },
    }),
  };
  return { calls, binding };
}

type Who = { owner?: string; token?: boolean; headers?: Record<string, string> };

// Work the routes schedule off the response path (telemetry, the index's events), awaited by `settled`.
const pending: Promise<unknown>[] = [];
const settled = () => Promise.all(pending.splice(0));

function call(db: SqliteD1, method: string, path: string, body?: unknown, who: Who = {}) {
  const owner = who.owner ?? OWNER;
  return handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner,
      accountUserId: who.token ? null : owner,
      verifiedUserId: owner,
      body,
      headers: who.headers,
      token: who.token ? { id: 'tok_1' } : null,
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

async function setUp(
  selections: Selection[] | 'down' = [],
  elements = [box('a'), box('b', 'b', 200)],
) {
  const r = room(selections);
  sent = captureTelemetry();
  const db = sqliteD1({
    DOCUMENT_ROOM: r.binding,
    ...TELEMETRY_ON,
  } as unknown as Partial<Env>);
  const accounts = accountsServiceFor(db.env);
  accounts.accounts.set(OWNER, { name: 'Webber', email: null });
  accounts.profiles.set(OWNER, { name: 'Webber', color: '#123456', createdAt: 1 });
  const created = await call(db, 'POST', '/api/documents', {
    id: 'D',
    name: 'Board',
    tabs: [{ id: 't1', name: 'Board', elements }],
  });
  expect(created.status).toBe(201);
  return { db, room: r };
}

const submit = (db: SqliteD1, body: unknown, who: Who = { token: true }, query = '') =>
  call(db, 'POST', `/api/documents/D/tabs/t1/changesets${query}`, body, who);
const stored = (db: SqliteD1, tab = 't1') =>
  (
    JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tab)!.data as string) as {
      elements?: Element[];
    }
  ).elements ?? [];
const records = (db: SqliteD1) =>
  db.sql.prepare('SELECT * FROM agent_changesets ORDER BY rev').all() as Record<string, unknown>[];
let sent: TelemetryWireEvent[] = [];
const events = (_db: SqliteD1) =>
  sent.filter((e) => e.category === 'Agent').map((e) => ({ action: e.action, type: e.type }));

afterEach(() => vi.restoreAllMocks());
const quiet = () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
};

describe('submitting a changeset', () => {
  it('applies, records the token and the author, relays, logs and counts', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const res = await submit(
      db,
      {
        operations: [{ op: 'set', target: 'a', fields: { label: 'Sign in' } }],
        summary: '  rename a  ',
      },
      { token: true, headers: { 'X-Livediagram-Client': 'mcp' } },
    );
    expect(res.status).toBe(200);
    const body = await res.json<{
      changeset: { id: string; rev: number; previousRev: number };
      text: string;
      warnings: string[];
    }>();
    expect(body.changeset).toMatchObject({ rev: 2, previousRev: 1, rebasedOver: 0 });
    expect(body.warnings).toContain('no_base');
    expect(body.text).toContain(body.changeset.id);
    expect(stored(db).find((e) => e.id === 'a')).toMatchObject({ label: 'Sign in' });
    expect(records(db)[0]).toMatchObject({
      token_id: 'tok_1',
      author_id: OWNER,
      author_name: 'Webber',
      author_color: '#123456',
      summary: 'rename a',
      changed: 1,
    });
    const relay = r.calls.find((c) => c.url.endsWith('/mutation'))!.body as {
      op: Record<string, unknown>;
    };
    expect(relay.op).toMatchObject({
      kind: 'changeset',
      id: body.changeset.id,
      rev: 2,
      prevRev: null,
      author: { name: 'Webber', color: '#123456' },
      summary: 'rename a',
      counts: { added: 0, changed: 1, removed: 0 },
    });
    expect(relay.op.agentKey).toMatch(/^[0-9a-f]{12}$/);
    expect(console.info).toHaveBeenCalledWith(
      '[changeset] applied',
      expect.objectContaining({ documentId: 'D', rev: 2, agent: true }),
    );
    await settled();
    expect(events(db)).toContainEqual({ action: 'Applied', type: 'Mcp' });
  });

  it("records no token for a person's session, and holds nothing against them", async () => {
    quiet();
    const { db } = await setUp([{ elementIds: ['a'], name: 'Bea', color: '#f00', mine: false }]);
    const res = await submit(db, { operations: [{ op: 'rm', target: 'a' }] }, {});
    expect(res.status).toBe(200);
    expect(records(db)[0]).toMatchObject({ token_id: null, removed: 1 });
  });

  it("creates a tab with a replace on an id the document lacks, and refuses another document's tab", async () => {
    quiet();
    const { db, room: r } = await setUp();
    const res = await call(
      db,
      'POST',
      '/api/documents/D/tabs/t2/changesets',
      { replace: { graph: { nodes: [{ id: 'x', label: 'X' }], edges: [] }, name: 'Detail' } },
      { token: true },
    );
    expect(res.status).toBe(200);
    expect(db.sql.prepare("SELECT name, rev FROM tabs WHERE id = 't2'").get()).toEqual({
      name: 'Detail',
      rev: 1,
    });
    expect(records(db)[0]).toMatchObject({ created_tab: 1, rev: 1 });
    const relay = r.calls.find((c) => c.url.endsWith('/mutation'))!.body as {
      op: { tab?: { name: string } };
    };
    expect(relay.op.tab).toMatchObject({ name: 'Detail' });
  });

  // A replace drawn other than as asked says so (docs/specs/024-agents/agent-changesets.md "A replace says what it
  // drew"): seven services that cross at least three times as many lines drawn down as across (graph-turn.ts).
  it('answers the notes of a graph drawn the other way, on a dry run and a write', async () => {
    quiet();
    const { db } = await setUp();
    const turning = {
      direction: 'down',
      nodes: Array.from({ length: 7 }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
      edges: '0>1 1>2 4>0 0>6 0>2 0>6 6>3 2>6 2>4 1>2 0>5 3>6 2>1'.split(' ').map((pair) => {
        const [from, to] = pair.split('>');
        return { from: `n${from}`, to: `n${to}` };
      }),
    };
    const note = /^drawn right, not down as asked: down crossed \d+ lines, right crosses \d+\.$/;
    const send = async (query = '') =>
      await (
        await call(
          db,
          'POST',
          `/api/documents/D/tabs/t2/changesets${query}`,
          { replace: { graph: turning, name: 'Turn' } },
          { token: true },
        )
      ).json<{ notes?: string[]; changeset: unknown }>();
    const dry = await send('?dryRun=1');
    expect(dry.notes).toEqual([expect.stringMatching(note)]);
    const written = await send();
    expect(written.changeset).not.toBeNull();
    expect(written.notes).toEqual([expect.stringMatching(note)]);
    // A graph drawn as asked answers no notes at all, as an older answer had none.
    const plain = await (
      await call(
        db,
        'POST',
        '/api/documents/D/tabs/t3/changesets',
        { replace: { graph: { nodes: [{ id: 'x', label: 'X' }], edges: [] }, name: 'Calm' } },
        { token: true },
      )
    ).json<Record<string, unknown>>();
    expect(plain).not.toHaveProperty('notes');
  });

  // A tab-scoped grant never makes a tab (docs/specs/013-workspace/tab-scoped-share-links.md): its tab deleted
  // reads as missing, so a `replace` cannot bring it back.
  it("never recreates a tab-scoped grant's deleted tab", async () => {
    quiet();
    const { db } = await setUp();
    db.sql.prepare("DELETE FROM tabs WHERE id = 't1'").run();
    const res = await handleDocuments(
      makeTestRouteContext('POST', '/api/documents/D/tabs/t1/changesets', {
        env: db.env,
        owner: 'guest_v',
        grant: {
          item: 'D',
          level: 'edit',
          tab: 't1',
          sub: 'link:abc',
          team: null,
          exp: 2_000_000_000,
          shareCode: 'abc',
          token: 'g',
        },
        body: { replace: { graph: { nodes: [{ id: 'x', label: 'X' }], edges: [] }, name: 'Back' } },
        waitUntil: (p) => void pending.push(p),
      }),
    );
    expect(res.status).toBe(404);
    expect(db.sql.prepare("SELECT id FROM tabs WHERE id = 't1'").get()).toBeUndefined();
    expect(records(db)).toEqual([]);
  });

  it('writes nothing on any refusal, and says why', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const before = stored(db);
    const refusals = [
      [
        { operations: [{ op: 'set', target: 'nope', fields: { label: 'x' } }] },
        422,
        'target_not_found',
      ],
      [{ operations: [{ op: 'paint', target: 'a' }] }, 400, 'unknown_operation'],
      [{ operations: 'set a label="x' }, 400, 'parse_error'],
      [{ operations: 'set nope label=x' }, 422, 'target_not_found'],
      [{ operations: 7 }, 400, 'invalid_body'],
      [{ operations: [], replace: { elements: [] } }, 400, 'invalid_body'],
      [
        {
          operations: [{ op: 'set', target: 'a', fields: { label: 'x' } }],
          summary: 'x'.repeat(81),
        },
        422,
        'invalid_value',
      ],
      [
        { operations: [{ op: 'set', target: 'a', fields: {} }], base: { rev: 99 } },
        400,
        'invalid_base',
      ],
      [
        { operations: [{ op: 'set', target: 'a', fields: {} }], strict: true },
        400,
        'strict_needs_base',
      ],
      [
        {
          operations: Array.from({ length: CHANGESET_MAX_OPERATIONS + 1 }, () => ({
            op: 'rm',
            target: 'a',
          })),
        },
        413,
        'too_large',
      ],
    ] as const;
    for (const [body, status, error] of refusals) {
      const res = await submit(db, body);
      expect(res.status, error).toBe(status);
      expect(await res.json(), error).toMatchObject({ error });
    }
    expect(stored(db)).toEqual(before);
    expect(records(db)).toEqual([]);
    expect(r.calls.some((c) => c.url.endsWith('/mutation'))).toBe(false);
  });

  it('applies the line form, answering the result lines', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(db, { operations: 'set a fill=green\nconnect a -> b label=next' });
    expect(res.status).toBe(200);
    const body = await res.json<{
      text: string;
      lint: { measures: { boxes: number } } | null;
    }>();
    expect(body.text.split('\n').at(-1)).toMatch(
      /^rev 1→2 · cs_\w+ · lint (clean|\d+ \w+(, \d+ \w+)*) · revert: /,
    );
    expect(body.lint).toMatchObject({ measures: { boxes: 2, arrows: 1 } });
    expect(body.text.split('\n').slice(0, 2)).toEqual([
      '~ a  fill →green · textSize →md',
      '+ next  a→b "next"',
    ]);
    expect(stored(db).find((e) => e.id === 'next')).toMatchObject({
      type: 'arrow',
      label: 'next',
    });
  });

  it('answers a dry run with the plan only', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(
      db,
      { operations: [{ op: 'rm', target: 'b' }] },
      { token: true },
      '?dryRun=1',
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      dryRun: true,
      changeset: null,
      text: expect.stringMatching(/dry run · rev 1 · lint clean · nothing written$/),
      lint: { counts: { error: 0, warning: 0, info: 0 }, measures: { boxes: 1 } },
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)).toEqual([]);
  });

  it('writes nothing for a changeset that changes nothing', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(db, {
      operations: [{ op: 'set', target: 'a', fields: { label: 'a' } }],
    });
    expect(await res.json()).toMatchObject({ changeset: null });
    expect(records(db)).toEqual([]);
  });

  it('lets an edit share link submit, and refuses a view link', async () => {
    quiet();
    const { db } = await setUp();
    testShareLink(db, 'D', 'EDITCODE', 'edit');
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const edit = await submit(
      db,
      { operations: [{ op: 'rm', target: 'b' }] },
      { owner: 'guest-1', headers: { 'X-Share-Code': 'EDITCODE' } },
    );
    expect(edit.status).toBe(200);
    const view = await submit(
      db,
      { operations: [{ op: 'rm', target: 'a' }] },
      { owner: 'guest-2', headers: { 'X-Share-Code': 'VIEWCODE' } },
    );
    expect(view.status).toBe(403);
  });
});

describe('held elements', () => {
  it("refuses a token's changeset on an element a person holds, naming them, and writes nothing", async () => {
    quiet();
    const { db } = await setUp([
      { elementIds: ['a', 'x'], name: 'Bea', color: '#f00', mine: false },
    ]);
    const res = await submit(db, {
      operations: [{ op: 'set', target: 'a', fields: { label: 'z' } }],
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: 'elements_held',
      held: [{ id: 'a', by: { name: 'Bea', color: '#f00' } }],
    });
    expect(records(db)).toEqual([]);
    await settled();
    expect(events(db)).toContainEqual({ action: 'Held', type: 'Api' });
  });

  it("never holds against the agent's owner", async () => {
    quiet();
    const { db } = await setUp([
      { elementIds: ['a'], name: 'Webber', color: '#123456', mine: true },
    ]);
    expect((await submit(db, { operations: [{ op: 'rm', target: 'a' }] })).status).toBe(200);
  });

  it('applies when the room cannot answer, and logs it', async () => {
    quiet();
    const { db } = await setUp('down');
    expect((await submit(db, { operations: [{ op: 'rm', target: 'a' }] })).status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith(
      '[changeset] selections-unreachable',
      expect.objectContaining({ documentId: 'D' }),
    );
  });
});

describe('conflicts', () => {
  it('rebases over writes that left the targets alone', async () => {
    quiet();
    const { db } = await setUp();
    const a = stored(db).find((e) => e.id === 'a')!;
    await submit(db, { operations: [{ op: 'set', target: 'b', fields: { label: 'other' } }] }, {});
    const res = await submit(db, {
      operations: [{ op: 'set', target: 'a', fields: { label: 'mine' } }],
      base: { rev: 1, elements: { a: elementFingerprint(a) } },
    });
    expect(await res.json()).toMatchObject({ changeset: { rebasedOver: 1 } });
  });

  it("refuses a target changed since the agent's read, with the element now", async () => {
    quiet();
    const { db } = await setUp();
    const a = stored(db).find((e) => e.id === 'a')!;
    await submit(db, { operations: [{ op: 'set', target: 'a', fields: { label: 'person' } }] }, {});
    const res = await submit(db, {
      operations: [{ op: 'set', target: 'a', fields: { label: 'agent' } }],
      base: { rev: 1, elements: { a: elementFingerprint(a) } },
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({
      error: 'changeset_conflict',
      rev: 2,
      conflicts: [{ id: 'a', reason: 'changed', now: { label: 'person' } }],
    });
    await settled();
    expect(events(db)).toContainEqual({ action: 'Conflicted', type: 'Api' });
  });

  it('answers stale_tab for strict on a moved tab', async () => {
    quiet();
    const { db } = await setUp();
    await submit(db, { operations: [{ op: 'rm', target: 'b' }] }, {});
    const res = await submit(db, {
      operations: [{ op: 'rm', target: 'a' }],
      base: { rev: 1 },
      strict: true,
    });
    expect(res.status).toBe(412);
    expect(await res.json()).toEqual({ error: 'stale_tab', rev: 2 });
  });
});

describe('the history and one changeset', () => {
  it('lists newest first, showing the token id to its author only, and reads one with its text', async () => {
    quiet();
    const { db } = await setUp();
    const first = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }], summary: 'drop b' })
    ).json<{ changeset: { id: string }; text: string }>();
    await submit(db, { operations: [{ op: 'set', target: 'a', fields: { label: 'z' } }] });
    const mine = await (
      await call(db, 'GET', '/api/documents/D/changesets')
    ).json<{
      changesets: { id: string; tokenId?: string }[];
    }>();
    expect(mine.changesets).toHaveLength(2);
    expect(mine.changesets[1]).toMatchObject({
      id: first.changeset.id,
      tokenId: 'tok_1',
      summary: 'drop b',
      agent: true,
    });
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const theirs = await (
      await call(db, 'GET', '/api/documents/D/changesets?limit=1', undefined, {
        owner: 'guest',
        headers: { 'X-Share-Code': 'VIEWCODE' },
      })
    ).json<{ changesets: Record<string, unknown>[] }>();
    expect(theirs.changesets).toHaveLength(1);
    expect(theirs.changesets[0]).not.toHaveProperty('tokenId');
    expect((await call(db, 'GET', '/api/documents/D/changesets?limit=0')).status).toBe(400);
    const one = await call(db, 'GET', `/api/documents/D/changesets/${first.changeset.id}`);
    expect(await one.json()).toMatchObject({
      changeset: { id: first.changeset.id },
      text: first.text,
    });
  });
});

describe('who a list credits (CS49)', () => {
  type Listed = { author: { name: string }; agent: boolean; agentName?: string; credit?: string };
  // A document whose owner has no profile, only an account (or not even a name there), touched only by an agent.
  async function agentOnly(
    owner: string,
    accountName: string | null,
    headers: Record<string, string>,
  ) {
    const { db } = await setUp();
    accountsServiceFor(db.env).accounts.set(owner, { name: accountName ?? '', email: null });
    const made = await call(
      db,
      'POST',
      '/api/documents',
      { id: 'E', name: 'Agent board', tabs: [{ id: 'e1', name: 'Board', elements: [box('a')] }] },
      { owner },
    );
    expect(made.status).toBe(201);
    const who = { owner, token: true, headers };
    const res = await call(
      db,
      'POST',
      '/api/documents/E/tabs/e1/changesets',
      { operations: [{ op: 'set', target: 'a', fields: { label: 'z' } }] },
      who,
    );
    expect(res.status).toBe(200);
    const list = await call(db, 'GET', '/api/documents/E/changesets', undefined, who);
    return { db, listed: (await list.json<{ changesets: Listed[] }>()).changesets };
  }

  it("credits an MCP-only document's change to the agent for the account's own name", async () => {
    quiet();
    const { listed } = await agentOnly('user_ana', 'Ana', {
      'X-Livediagram-Client': 'mcp',
      'X-Livediagram-Agent': 'Claude',
    });
    expect(listed[0]).toMatchObject({
      author: { name: 'Ana' },
      agent: true,
      agentName: 'Claude',
      credit: 'Claude for Ana',
    });
  });

  it('credits the agent alone when the person has no name anywhere, never "Someone"', async () => {
    quiet();
    const { listed } = await agentOnly('user_noname', null, { 'X-Livediagram-Client': 'mcp' });
    expect(listed[0]!.author.name).toBe('Someone');
    expect(listed[0]!.credit).toBeTruthy();
    expect(listed[0]!.credit).not.toBe('Someone');
    expect(listed[0]!.credit).toBe(listed[0]!.agentName);
  });

  it("credits a person's change, and an agent's from before the name was kept, to the person", async () => {
    quiet();
    const { db } = await setUp();
    await submit(db, { operations: [{ op: 'rm', target: 'b' }] }, {});
    await submit(db, { operations: [{ op: 'set', target: 'a', fields: { label: 'z' } }] });
    db.sql
      .prepare('UPDATE agent_changesets SET agent_name = NULL WHERE token_id IS NOT NULL')
      .run();
    const listed = (
      await (await call(db, 'GET', '/api/documents/D/changesets')).json<{ changesets: Listed[] }>()
    ).changesets;
    expect(listed.map((c) => [c.agent, c.credit, c.agentName])).toEqual([
      [true, 'Webber', undefined],
      [false, 'Webber', undefined],
    ]);
  });
});

describe('reverting', () => {
  it('applies the inverse as a new changeset by the reverter, and a second revert changes nothing', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }] })
    ).json<{
      changeset: { id: string };
    }>();
    const res = await call(
      db,
      'POST',
      `/api/documents/D/changesets/${cs.changeset.id}/revert`,
      undefined,
      { headers: { 'X-Livediagram-Client': 'editor' } },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      reverted: 1,
      kept: [],
      changeset: { rev: 3 },
      lint: { measures: { boxes: 2 } },
    });
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
    expect(records(db)[1]).toMatchObject({ revert_of: cs.changeset.id, token_id: null, added: 1 });
    expect(r.calls.filter((c) => c.url.endsWith('/mutation'))).toHaveLength(2);
    await settled();
    expect(events(db)).toContainEqual({ action: 'Reverted', type: 'Editor' });
    const again = await call(db, 'POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`);
    expect(await again.json()).toMatchObject({
      changeset: null,
      reverted: 0,
      kept: [{ id: 'b', reason: 'present' }],
    });
  });

  // docs/specs/013-workspace/tab-scoped-share-links.md "Enforcement": a changeset on another tab reads as missing
  // to a scoped link (no existence leak), as reading it does; a grant below Editor on it is a 403.
  it('tells a link scoped to another tab 404, and a viewer 403, leaving the tab alone', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }] })
    ).json<{
      changeset: { id: string };
    }>();
    const as = (level: 'edit' | 'view', tab: string | null) =>
      handleDocuments(
        makeTestRouteContext('POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`, {
          env: db.env,
          owner: 'guest_v',
          grant: {
            item: 'D',
            level,
            tab,
            sub: 'link:abc',
            team: null,
            exp: 2_000_000_000,
            shareCode: 'abc',
            token: 'g',
          },
          waitUntil: (p) => void pending.push(p),
        }),
      );
    expect((await as('edit', 't2')).status).toBe(404);
    expect((await as('view', null)).status).toBe(403);
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
  });

  it('keeps an element a person changed since', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'set', target: 'a', fields: { label: 'agent' } }] })
    ).json<{ changeset: { id: string } }>();
    await submit(db, { operations: [{ op: 'set', target: 'a', fields: { label: 'person' } }] }, {});
    const res = await call(db, 'POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`);
    expect(await res.json()).toMatchObject({
      changeset: null,
      kept: [{ id: 'a', reason: 'changed' }],
    });
  });

  it('empties a tab the changeset created and keeps it', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await (
      await call(
        db,
        'POST',
        '/api/documents/D/tabs/t2/changesets',
        { replace: { elements: [box('x')] } },
        { token: true },
      )
    ).json<{ changeset: { id: string } }>();
    await call(db, 'POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`);
    expect(stored(db, 't2')).toEqual([]);
  });

  // docs/specs/024-agents/mcp-export-history-import.md "revert_change" (Roles): every role with a link reads the history,
  // only an Editor reverts; the MCP's list_changes and revert_change take these answers as they are.
  it('lets an Editor, a Participant and a Viewer list, and only the Editor revert', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }] })
    ).json<{ changeset: { id: string } }>();
    const levels = { EDITCODE: 'edit', PARTCODE: 'participate', VIEWCODE: 'view' } as const;
    for (const [code, level] of Object.entries(levels)) testShareLink(db, 'D', code, level);
    const as = (code: string, method: string, path: string) =>
      call(db, method, path, undefined, { owner: `g_${code}`, headers: { 'X-Share-Code': code } });
    for (const code of Object.keys(levels)) {
      const list = await as(code, 'GET', '/api/documents/D/changesets');
      expect(list.status, code).toBe(200);
      expect((await list.json<{ changesets: { id: string }[] }>()).changesets[0]!.id, code).toBe(
        cs.changeset.id,
      );
    }
    const revert = (code: string) =>
      as(code, 'POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`);
    expect((await revert('PARTCODE')).status).toBe(403);
    expect((await revert('VIEWCODE')).status).toBe(403);
    expect(stored(db).map((e) => e.id)).toEqual(['a']);
    expect((await revert('EDITCODE')).status).toBe(200);
    expect(stored(db).map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('refuses a viewer, and answers 404 for a changeset swept or of another document', async () => {
    quiet();
    const { db } = await setUp();
    const cs = await (
      await submit(db, { operations: [{ op: 'rm', target: 'b' }] })
    ).json<{
      changeset: { id: string };
    }>();
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const viewer = await call(
      db,
      'POST',
      `/api/documents/D/changesets/${cs.changeset.id}/revert`,
      undefined,
      { owner: 'g', headers: { 'X-Share-Code': 'VIEWCODE' } },
    );
    expect(viewer.status).toBe(403);
    db.sql.exec('DELETE FROM agent_changesets');
    expect(
      (await call(db, 'POST', `/api/documents/D/changesets/${cs.changeset.id}/revert`)).status,
    ).toBe(404);
  });
});

// docs/specs/027-repositories/diagram-sources.md "Writing the record": a replace writes, clears and relays the tab's
// sources record; it is an Editor's write like any other.
describe('sources', () => {
  const files = [
    { name: 'wrangler.toml', format: 'wrangler', hash: '0a1b2c3d', text: 'name = "api"' },
  ];
  const graph = {
    nodes: [
      { id: 'api', label: 'api' },
      { id: 'db', label: 'db' },
    ],
    edges: [{ from: 'api', to: 'db' }],
  };
  const tabData = (db: SqliteD1, tab = 't1') =>
    JSON.parse(db.sql.prepare('SELECT data FROM tabs WHERE id = ?').get(tab)!.data as string) as {
      sources?: { nodes: Record<string, unknown>; files: unknown[]; readAt: number };
      elements: Element[];
    };
  const relayed = (r: ReturnType<typeof room>) =>
    r.calls
      .filter((c) => c.url.endsWith('/mutation'))
      .map((c) => (c.body as { op: Record<string, unknown> }).op);

  it('writes the record a graph replace brings, works out its nodes, and relays it', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const res = await submit(db, { replace: { graph, sources: { bridge: 'infra', files } } });
    expect(res.status).toBe(200);
    const { sources } = tabData(db);
    expect(sources).toMatchObject({
      bridge: 'infra',
      files,
      nodes: { api: { el: 'api' }, db: { el: 'db' } },
    });
    expect(sources!.readAt).toBeGreaterThan(0);
    expect(relayed(r)[0]).toMatchObject({ kind: 'changeset', sources: { bridge: 'infra', files } });
  });

  it('writes a record whose drawing is unchanged, and clears it with a replace that brings none', async () => {
    quiet();
    const { db, room: r } = await setUp();
    await submit(db, { replace: { graph, sources: { bridge: 'infra', files } } });
    const { elements, sources } = tabData(db);
    const newer = [{ ...files[0]!, hash: 'ffffffff', text: 'name = "api" # v2' }];
    const same = await submit(db, {
      replace: {
        elements,
        layout: 'preserve',
        sources: { bridge: 'infra', files: newer, nodes: sources!.nodes, edges: {} },
      },
    });
    expect(same.status).toBe(200);
    expect(await same.json()).toMatchObject({ changeset: { rev: 3 } });
    expect(tabData(db).sources!.files).toEqual(newer);
    await submit(db, { replace: { elements, layout: 'preserve' } });
    expect(tabData(db)).not.toHaveProperty('sources');
    expect(relayed(r).at(-1)).toMatchObject({ sources: null });
  });

  it('refuses a record that does not read, writing nothing', async () => {
    quiet();
    const { db } = await setUp();
    const res = await submit(db, { replace: { graph, sources: { bridge: 'infra', files: 'x' } } });
    expect(res.status).toBe(422);
    expect(JSON.stringify(await res.json())).toContain('replace.sources');
    expect(tabData(db)).not.toHaveProperty('sources');
    expect(records(db)).toEqual([]);
  });

  it('lets an edit link write a record, and refuses a view link', async () => {
    quiet();
    const { db } = await setUp();
    testShareLink(db, 'D', 'EDITCODE', 'edit');
    testShareLink(db, 'D', 'VIEWCODE', 'view');
    const body = { replace: { graph, sources: { bridge: 'infra', files } } };
    const view = await submit(db, body, {
      owner: 'guest-2',
      headers: { 'X-Share-Code': 'VIEWCODE' },
    });
    expect(view.status).toBe(403);
    expect(tabData(db)).not.toHaveProperty('sources');
    const edit = await submit(db, body, {
      owner: 'guest-1',
      headers: { 'X-Share-Code': 'EDITCODE' },
    });
    expect(edit.status).toBe(200);
    expect(tabData(db).sources).toMatchObject({ bridge: 'infra' });
  });

  it("writes the record a created document's graph tab brings", async () => {
    quiet();
    const { db } = await setUp();
    const res = await call(db, 'POST', '/api/documents', {
      id: 'D2',
      name: 'Infra',
      tabs: [{ id: 't9', name: 'Infra', graph, sources: { bridge: 'infra', files } }],
    });
    expect(res.status).toBe(201);
    expect(tabData(db, 't9').sources).toMatchObject({ files, nodes: { api: { el: 'api' } } });
  });
});

describe('agent presence after a changeset (docs/specs/024-agents/agent-presence.md "Presence")', () => {
  const presenceCalls = (r: { calls: { url: string; body: unknown }[] }) =>
    r.calls.filter((c) => c.url.includes('/presence'));

  it('refreshes the token’s presence after a write, not after a dry run or a session’s write', async () => {
    quiet();
    const { db, room: r } = await setUp();
    await submit(db, { operations: 'set a label=A1' }, { token: true }, '?dryRun=1');
    await submit(db, { operations: 'set a label=A2' }, { token: false });
    await settled();
    expect(presenceCalls(r)).toEqual([]);
    await submit(db, { operations: 'set a label=A3' });
    await settled();
    expect(presenceCalls(r)).toEqual([
      {
        url: 'https://room/presence',
        body: expect.objectContaining({
          tokenId: 'tok_1',
          tabId: 't1',
          name: 'Webber',
          mode: 'refresh',
          role: 'edit',
        }),
      },
    ]);
  });

  it('refreshes after a token’s revert too', async () => {
    quiet();
    const { db, room: r } = await setUp();
    const written = await (
      await submit(db, { operations: 'set a label=A1' })
    ).json<{
      changeset: { id: string };
    }>();
    await settled();
    r.calls.splice(0);
    const res = await call(
      db,
      'POST',
      `/api/documents/D/changesets/${written.changeset.id}/revert`,
      undefined,
      { token: true },
    );
    expect(res.status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toHaveLength(1);
  });
});

describe('agent presence after a read (docs/specs/024-agents/agent-presence.md "Presence", PR38)', () => {
  const presenceCalls = (r: { calls: { url: string; body: unknown }[] }) =>
    r.calls.filter((c) => c.url.includes('/presence'));
  const read = (db: SqliteD1, query = '', token = true) =>
    call(db, 'GET', `/api/documents/D/tabs/t1${query}`, undefined, { token });

  it('refreshes the token’s presence on a read of the tab, once per stamp, and never on a session’s read', async () => {
    quiet();
    const { db, room: r } = await setUp();
    // Far from any stamp another test left in this isolate's map.
    let now = Date.now() + 10 * 3_600_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    expect((await read(db, '', false)).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([]);
    expect((await read(db)).status).toBe(200);
    // A view read inside the stamp writes nothing more.
    expect((await read(db, '?view=outline')).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toEqual([
      {
        url: 'https://room/presence',
        body: expect.objectContaining({
          tokenId: 'tok_1',
          tabId: 't1',
          mode: 'refresh',
          role: 'edit',
          ttlMs: 180_000,
        }),
      },
    ]);
    now += 30_000;
    expect((await read(db)).status).toBe(200);
    await settled();
    expect(presenceCalls(r)).toHaveLength(2);
  });

  it('does nothing without a token or a waitUntil, and logs a stamp that fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const waits: Promise<unknown>[] = [];
    const ctx = (token: { id: string } | null, waitUntil?: (p: Promise<unknown>) => void) =>
      makeTestRouteContext('GET', '/api/documents/X/tabs/t1', {
        owner: OWNER,
        grant: null,
        token,
        ...(waitUntil ? { waitUntil } : {}),
      });
    const target = { id: 'X', ownerId: OWNER, teamId: null };
    refreshAfterRead(
      ctx(null, (p) => void waits.push(p)),
      target,
      't1',
      OWNER,
    );
    refreshAfterRead(ctx({ id: 'tok_x' }), target, 't1', OWNER);
    expect(waits).toEqual([]);
    // A lookup that throws is logged, and the read stands.
    const broken = {
      id: 'tok_broken',
      get readOnly(): boolean {
        throw new Error('token store down');
      },
    };
    refreshAfterRead(
      ctx(broken, (p) => void waits.push(p)),
      target,
      't1',
      OWNER,
    );
    expect(waits).toHaveLength(1);
    await Promise.all(waits);
    expect(warn).toHaveBeenCalledWith('[agent-presence] read stamp failed', {
      documentId: 'X',
      tabId: 't1',
      error: 'Error: token store down',
    });
  });
});

// liveworkspace/docs/specs/004-index/inbox-reading.md "AI comments": a whole-tab replace can carry a new comment, and
// an agent's is stamped as its comment route stamps one, never stored as the person's own words.
describe("a changeset's new comments", () => {
  const withComment = (id: string) => ({
    ...box('a'),
    commentThread: {
      comments: [{ id, text: 'Check this', createdAt: 1, authorName: 'X', authorColor: '#000000' }],
    },
  });
  const commentOf = (db: SqliteD1) =>
    (stored(db).find((e) => e.id === 'a') as { commentThread?: { comments: object[] } })
      .commentThread!.comments[0];

  it("are marked AI with the agent's name and token for an agent", async () => {
    quiet();
    const { db } = await setUp();
    const body = { replace: { elements: [withComment('c1'), box('b', 'b', 200)] } };
    const res = await submit(db, body, {
      token: true,
      headers: { 'X-Livediagram-Client': 'mcp', 'X-Livediagram-Agent': 'Claude' },
    });
    expect(res.status).toBe(200);
    expect(commentOf(db)).toMatchObject({
      text: 'Check this',
      authorName: 'Webber',
      authorId: OWNER,
      tokenId: 'tok_1',
      ai: true,
      agent: 'Claude',
    });
  });

  it("stay a person's own for a person", async () => {
    quiet();
    const { db } = await setUp();
    const body = { replace: { elements: [withComment('c2'), box('b', 'b', 200)] } };
    expect((await submit(db, body, {})).status).toBe(200);
    const comment = commentOf(db);
    expect(comment).toMatchObject({ authorId: OWNER });
    expect(comment).not.toHaveProperty('ai');
    expect(comment).not.toHaveProperty('tokenId');
  });
});
