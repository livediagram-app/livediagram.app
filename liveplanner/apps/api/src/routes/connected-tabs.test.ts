import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IndexError,
  type IndexAppClient,
  type Level,
  type TabConnection,
} from '@liveworkspace/index-client';
import { connectionLeftKeyOf } from '@liveworkspace/index-app';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { deleteTabRow } from '../db/tabs';
import type { PlanGrant as ItemGrant } from '../index-service';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';
import {
  addConnectedPlanTab,
  connectedTabArrival,
  removeConnectedPlanTab,
} from '../plan-room/connected-tab';
import { exportPlanCopy, importPlanCopy } from '../plan-room/plan-content';
import { exportProjectFile, readProjectFile } from '../plan-room/project-file';
import { redactProjectForScope } from '../redact-project';
import { opForScope } from '../room-scope';
import { drainOutbox } from '../plan-room/plan-outbox';

// Connected tabs in a plan (liveworkspace/docs/specs/004-index/connected-tabs.md, blueprint "Each app"): the
// column, the editor's save that adds one and the index's confirm, the removal the index hears, the reverse write,
// scope redaction, copies, exports, the tab kinds' own writes, and who may do each (Editor, Participant, Viewer).

const told = { confirm: vi.fn(), remove: vi.fn() };
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexAppClient: () => ({
    confirmConnection: async (...args: unknown[]) => void told.confirm(...args),
    removeConnection: async (...args: unknown[]) => void told.remove(...args),
  }),
}));

const OWNER = 'user_owner';
const CONNECTION: TabConnection = { id: 'cn_abcdefghijklmnop', app: 'livediagram', itemId: 'd1' };
const AGAIN: TabConnection = { id: 'cn_qrstuvwxyz012345', app: 'livedesign', itemId: 'g1' };

const grantAt = (level: Level, tab: string | null = null): ItemGrant => ({
  item: 'D',
  level,
  tab,
  sub: 'guest_00000000-0000-4000-8000-000000000002',
  team: null,
  exp: 9_999_999_999,
  shareCode: 'LINK',
  token: 'signed',
});

async function call(
  db: SqliteD1,
  method: string,
  path: string,
  opts: { body?: unknown; token?: boolean; grant?: ItemGrant; owner?: string } = {},
) {
  const waits: Promise<unknown>[] = [];
  const res = await handleProjects(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: opts.owner ?? OWNER,
      accountUserId: opts.token ? null : (opts.owner ?? OWNER),
      verifiedUserId: opts.owner ?? OWNER,
      body: opts.body,
      token: opts.token ? { id: 'tok_1' } : null,
      ...(opts.grant ? { grant: opts.grant } : {}),
      waitUntil: (p) => void waits.push(p),
    }),
  );
  await Promise.all(waits);
  return res;
}

async function plan(): Promise<SqliteD1> {
  const db = sqliteD1();
  const res = await call(db, 'POST', '/api/projects', {
    body: { id: 'D', name: 'Board', tabs: [{ id: 't1', name: 'Board', elements: [] }] },
  });
  expect(res.status).toBe(201);
  return db;
}

const column = (db: SqliteD1, tabId: string) =>
  db.sql.prepare('SELECT connection, data FROM tabs WHERE id = ?').get(tabId) as
    { connection: string | null; data: string } | undefined;

// The removals the item's outbox owes the index (connected-tabs.md "Removing"), as their keys.
const removals = (db: SqliteD1) =>
  db.sql
    .prepare("SELECT key FROM outbox WHERE kind = 'connection_left' ORDER BY id")
    .all()
    .map((r) => String(r.key));
const LEFT_T2 = connectionLeftKeyOf({ connectionId: CONNECTION.id, tabId: 't2' });

// The index as the room's drain reaches it: every push taken, and the removals failing while `down` says so.
function drainIndex(down: () => boolean) {
  const removed: string[] = [];
  const removeConnection = async (hostId: string, connectionId: string, tabId: string) => {
    if (down()) throw new IndexError(503, 'unavailable');
    removed.push(`${hostId}/${connectionId}/${tabId}`);
  };
  const client = new Proxy(
    {},
    {
      get: (_target, name) =>
        name === 'removeConnection' ? removeConnection : async () => ({ results: [] }),
    },
  ) as IndexAppClient;
  return { client, removed };
}

const addConnected = (db: SqliteD1, tabId = 't2', connection = CONNECTION, grant?: ItemGrant) =>
  call(db, 'PUT', `/api/projects/D/tabs/${tabId}`, {
    body: { id: tabId, name: 'Plan', elements: [], connection: { ...connection, code: 'secret' } },
    ...(grant ? { grant } : {}),
  });

beforeEach(() => {
  told.confirm.mockReset();
  told.remove.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('the editor adds a connected tab', () => {
  it('keeps exactly { id, app, itemId } in the column, never in the body, and confirms it', async () => {
    const db = await plan();
    const res = await addConnected(db);
    expect(res.status).toBe(200);
    expect((await res.json<{ tab: { connection: unknown } }>()).tab.connection).toEqual(CONNECTION);
    const row = column(db, 't2')!;
    expect(JSON.parse(row.connection!)).toEqual(CONNECTION);
    expect(row.data).not.toContain('connection');
    expect(told.confirm).toHaveBeenCalledWith('D', CONNECTION.id, 't2');
  });

  it('reads it back on the tab, in the outline, and in the project', async () => {
    const db = await plan();
    await addConnected(db);
    const tab = await (
      await call(db, 'GET', '/api/projects/D/tabs/t2')
    ).json<{
      tab: { connection?: TabConnection };
    }>();
    expect(tab.tab.connection).toEqual(CONNECTION);
    const doc = await (
      await call(db, 'GET', '/api/projects/D')
    ).json<{
      project: { tabs: { id: string; connection?: TabConnection }[] };
    }>();
    expect(doc.project.tabs.find((t) => t.id === 't2')?.connection).toEqual(CONNECTION);
    expect(doc.project.tabs.find((t) => t.id === 't1')?.connection).toBeUndefined();
  });

  // A fresh load (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): a renamed connected tab's
  // summary names its file before its body loads; a tab that follows its file, and a tab of content, carry none.
  it("names a renamed connected tab's file in the outline, before its body loads", async () => {
    const db = await plan();
    await addConnected(db);
    await addConnected(db, 't3', AGAIN);
    await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      body: { id: 't2', name: 'Roadmap', targetName: 'Launch plan', elements: [] },
    });
    const doc = await (
      await call(db, 'GET', '/api/projects/D')
    ).json<{
      project: { tabs: { id: string; name: string; targetName?: string }[] };
    }>();
    const summary = (id: string) => doc.project.tabs.find((t) => t.id === id);
    expect(summary('t2')).toMatchObject({ name: 'Roadmap', targetName: 'Launch plan' });
    expect(summary('t3')).not.toHaveProperty('targetName');
    expect(summary('t1')).not.toHaveProperty('targetName');
  });

  it('keeps it through an autosave that leaves it out, and confirms only a new one', async () => {
    const db = await plan();
    await addConnected(db);
    told.confirm.mockReset();
    await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      body: { id: 't2', name: 'Plan', elements: [] },
    });
    expect(JSON.parse(column(db, 't2')!.connection!)).toEqual(CONNECTION);
    await addConnected(db);
    expect(told.confirm).not.toHaveBeenCalled();
    // Connect Again: the same tab, a new connection.
    await addConnected(db, 't2', AGAIN);
    expect(JSON.parse(column(db, 't2')!.connection!)).toEqual(AGAIN);
    expect(told.confirm).toHaveBeenCalledWith('D', AGAIN.id, 't2');
  });

  it('never turns a tab of content into a connected one', async () => {
    const db = await plan();
    await addConnected(db, 't1');
    expect(column(db, 't1')!.connection).toBeNull();
    expect(told.confirm).not.toHaveBeenCalled();
  });

  it('drops a malformed connection', async () => {
    const db = await plan();
    await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      body: { id: 't2', name: 'Plan', elements: [], connection: { id: 'nope', app: 'x' } },
    });
    expect(column(db, 't2')!.connection).toBeNull();
  });
});

describe('share roles', () => {
  it('lets an Editor add one, and neither a Participant nor a Viewer', async () => {
    const db = await plan();
    const other = 'guest_00000000-0000-4000-8000-000000000002';
    for (const level of ['view', 'participate'] as const) {
      const res = await call(db, 'PUT', '/api/projects/D/tabs/t2', {
        body: { id: 't2', name: 'Plan', elements: [], connection: CONNECTION },
        grant: grantAt(level),
        owner: other,
      });
      expect(res.status).toBe(403);
      expect(column(db, 't2')).toBeUndefined();
    }
    const res = await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      body: { id: 't2', name: 'Plan', elements: [], connection: CONNECTION },
      grant: grantAt('edit'),
      owner: other,
    });
    expect(res.status).toBe(200);
    expect(JSON.parse(column(db, 't2')!.connection!)).toEqual(CONNECTION);
  });

  it('shows every role the connected tab, and only an Editor removes it', async () => {
    const db = await plan();
    await addConnected(db);
    const other = 'guest_00000000-0000-4000-8000-000000000002';
    for (const level of ['view', 'participate', 'edit'] as const) {
      const read = await call(db, 'GET', '/api/projects/D/tabs/t2', {
        grant: grantAt(level),
        owner: other,
      });
      expect((await read.json<{ tab: { connection?: unknown } }>()).tab.connection).toEqual(
        CONNECTION,
      );
    }
    for (const level of ['view', 'participate'] as const) {
      const res = await call(db, 'DELETE', '/api/projects/D/tabs/t2', {
        grant: grantAt(level),
        owner: other,
      });
      expect(res.status).toBe(403);
    }
    expect(removals(db)).toEqual([]);
    const res = await call(db, 'DELETE', '/api/projects/D/tabs/t2', {
      grant: grantAt('edit'),
      owner: other,
    });
    expect(res.status).toBe(204);
    expect(removals(db)).toEqual([LEFT_T2]);
    expect(told.remove).not.toHaveBeenCalled();
  });
});

describe('removing', () => {
  it('keys the removal in the outbox once a connected tab has left, and nothing for any other tab', async () => {
    const db = await plan();
    await addConnected(db);
    await call(db, 'PUT', '/api/projects/D/tabs/t3', {
      body: { id: 't3', name: 'Other', elements: [] },
    });
    expect((await call(db, 'DELETE', '/api/projects/D/tabs/t3')).status).toBe(204);
    expect(removals(db)).toEqual([]);
    expect((await call(db, 'DELETE', '/api/projects/D/tabs/t2')).status).toBe(204);
    expect(removals(db)).toEqual([LEFT_T2]);
    expect(told.remove).not.toHaveBeenCalled();
    expect(column(db, 't2')).toBeUndefined();
  });

  it('retries a removal the index did not take, with backoff, until it is told', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await plan();
    await addConnected(db);
    expect((await call(db, 'DELETE', '/api/projects/D/tabs/t2')).status).toBe(204);
    let down = true;
    const index = drainIndex(() => down);
    const t0 = Date.now();
    await drainOutbox(db.env, 'D', index.client);
    // The first call failed: its key stays, counted, waiting out its backoff.
    expect(index.removed).toEqual([]);
    const waiting = db.sql
      .prepare("SELECT attempts, retry_at FROM outbox WHERE kind = 'connection_left'")
      .get() as { attempts: number; retry_at: number };
    expect(waiting.attempts).toBe(1);
    expect(waiting.retry_at).toBeGreaterThan(t0);
    // Not before the wait is over.
    down = false;
    await drainOutbox(db.env, 'D', index.client);
    expect(index.removed).toEqual([]);
    vi.spyOn(Date, 'now').mockReturnValue(waiting.retry_at);
    await drainOutbox(db.env, 'D', index.client);
    expect(index.removed).toEqual([`D/${CONNECTION.id}/t2`]);
    expect(removals(db)).toEqual([]);
  });
});

describe('agents and the API', () => {
  it('keep no connection on a create', async () => {
    const db = sqliteD1();
    const res = await call(db, 'POST', '/api/projects', {
      token: true,
      body: {
        id: 'D',
        name: 'Board',
        tabs: [{ id: 't1', name: 'Plan', elements: [], connection: CONNECTION }],
      },
    });
    expect(res.status).toBe(201);
    expect(column(db, 't1')!.connection).toBeNull();
  });

  it('keep a well-formed one on an editor’s create (an Offline Mode sync), out of the body', async () => {
    const db = sqliteD1();
    await call(db, 'POST', '/api/projects', {
      body: {
        id: 'D',
        name: 'Board',
        tabs: [{ id: 't1', name: 'Plan', elements: [], connection: { ...CONNECTION, x: 1 } }],
      },
    });
    const row = column(db, 't1')!;
    expect(JSON.parse(row.connection!)).toEqual(CONNECTION);
    expect(row.data).not.toContain('connection');
  });
});

describe('tab kinds', () => {
  it('never connects a Board, Sheet, Dashboard or Form tab', async () => {
    const db = await plan();
    for (const [index, kind] of (['board', 'sheet', 'dashboard', 'form'] as const).entries()) {
      const tabId = `k${index}`;
      const res = await call(db, 'PUT', `/api/projects/D/tabs/${tabId}`, {
        body: { id: tabId, name: 'Plan', kind, elements: [], connection: CONNECTION },
      });
      expect(res.status).toBe(200);
      expect((await res.json<{ tab: { connection?: unknown } }>()).tab.connection).toBeUndefined();
      expect(column(db, tabId)!.connection).toBeNull();
    }
    expect(told.confirm).not.toHaveBeenCalled();
  });

  it('lets no token write one or write over one: not a whole-tab save, nor a form write', async () => {
    const db = await plan();
    await addConnected(db);
    const put = await call(db, 'PUT', '/api/projects/D/tabs/t2', {
      token: true,
      body: { id: 't2', name: 'Plan', elements: [], connection: AGAIN },
    });
    expect(put.status).toBe(405);
    const form = await call(db, 'POST', '/api/projects/D/tabs/t2/form', {
      token: true,
      body: {
        form: { v: 1, heading: 'Bugs', sections: [{ id: 's', title: 'Bugs', questions: [] }] },
        connection: AGAIN,
      },
    });
    // A connected tab is no Form tab, so a form write never lands on it.
    expect(form.status).toBe(400);
    expect((await form.json<{ error: string }>()).error).toBe('not_a_form_tab');
    const row = column(db, 't2')!;
    expect(JSON.parse(row.connection!)).toEqual(CONNECTION);
    expect(row.data).not.toContain('connection');
    expect(told.confirm).toHaveBeenCalledTimes(1);
  });
});

describe('the reverse write', () => {
  it('appends an empty, loose tab holding the connection, once per connection', async () => {
    const db = await plan();
    const write = { name: 'Roadmap', connection: CONNECTION };
    const made = await addConnectedPlanTab(db.env, 'D', write);
    expect(made).toMatchObject({ made: true });
    const tabId = (made as { tabId: string }).tabId;
    expect(await addConnectedPlanTab(db.env, 'D', write)).toEqual({ tabId, made: false });
    const row = db.sql
      .prepare(
        'SELECT t.name, t.data, t.connection, dt.order_index, dt.folder FROM tabs t JOIN plan_tabs dt ON dt.tab_id = t.id WHERE t.id = ?',
      )
      .get(tabId) as Record<string, unknown>;
    expect(row).toMatchObject({ name: 'Roadmap', order_index: 1, folder: null });
    expect(JSON.parse(row.data as string)).toEqual({ elements: [] });
    expect(JSON.parse(row.connection as string)).toEqual(CONNECTION);
    // What open editors hear: the tab bar with it at the end.
    expect(await connectedTabArrival(db.env, 'D')).toEqual({
      kind: 'project-meta',
      name: 'Board',
      tabs: [
        { id: 't1', name: 'Board', orderIndex: 0 },
        { id: tabId, name: 'Roadmap', orderIndex: 1, connection: CONNECTION },
      ],
    });
  });

  it('is not_found for a plan not started', async () => {
    const db = sqliteD1();
    expect(await addConnectedPlanTab(db.env, 'none', { name: 'x', connection: CONNECTION })).toBe(
      'not_found',
    );
    expect(await connectedTabArrival(db.env, 'none')).toBeNull();
  });
});

describe("the index's removal of a linked tab (Connect as tabs)", () => {
  it('removes the tab holding the connection, keys its leaving, and sends the tab bar without it', async () => {
    const db = await plan();
    const made = await addConnectedPlanTab(db.env, 'D', {
      name: 'Roadmap',
      connection: CONNECTION,
    });
    const tabId = (made as { tabId: string }).tabId;
    expect(await removeConnectedPlanTab(db.env, 'D', AGAIN.id)).toBe('absent');
    expect(await removeConnectedPlanTab(db.env, 'D', CONNECTION.id)).toBe('removed');
    expect(column(db, tabId)).toBeUndefined();
    expect(removals(db)).toEqual([connectionLeftKeyOf({ connectionId: CONNECTION.id, tabId })]);
    const op = (await connectedTabArrival(db.env, 'D')) as { tabs: { id: string }[] };
    expect(op.tabs.map((t) => t.id)).not.toContain(tabId);
    expect(await removeConnectedPlanTab(db.env, 'D', CONNECTION.id)).toBe('absent');
  });

  it('gives an item whose only tab it is an empty Tab 1 first (Work Tracker 1599)', async () => {
    const db = await plan();
    const made = await addConnectedPlanTab(db.env, 'D', {
      name: 'Roadmap',
      connection: CONNECTION,
    });
    const tabId = (made as { tabId: string }).tabId;
    expect(await deleteTabRow(db.env, 'D', 't1', { keepLast: true })).toBeTruthy();
    expect(await removeConnectedPlanTab(db.env, 'D', CONNECTION.id)).toBe('removed');
    const op = (await connectedTabArrival(db.env, 'D')) as {
      tabs: { id: string; name: string; connection?: unknown }[];
    };
    expect(op.tabs).toHaveLength(1);
    expect(op.tabs[0]).toMatchObject({ name: 'Tab 1' });
    expect(op.tabs[0]!.id).not.toBe(tabId);
    expect(op.tabs[0]!.connection).toBeUndefined();
    expect(removals(db)).toEqual([connectionLeftKeyOf({ connectionId: CONNECTION.id, tabId })]);
  });

  it('is not_found for a plan not started', async () => {
    expect(await removeConnectedPlanTab(sqliteD1().env, 'none', CONNECTION.id)).toBe('not_found');
  });
});

describe('scope', () => {
  it('drops a connection with its name outside a tab-scoped visitor’s scope', async () => {
    const db = await plan();
    await addConnected(db);
    const doc = await (
      await call(db, 'GET', '/api/projects/D')
    ).json<{
      project: Parameters<typeof redactProjectForScope>[0];
    }>();
    const scoped = redactProjectForScope(doc.project, 't1');
    expect(scoped.tabs.find((t) => t.id === 't2')).not.toHaveProperty('connection');
    expect(
      redactProjectForScope(doc.project, 't2').tabs.find((t) => t.id === 't2')?.connection,
    ).toEqual(CONNECTION);
    const op = opForScope(
      {
        kind: 'project-meta',
        name: 'Board',
        tabs: [{ id: 't2', name: 'Plan', orderIndex: 1, connection: CONNECTION }],
      },
      't1',
    ) as { tabs: Record<string, unknown>[] };
    expect(op.tabs[0]).not.toHaveProperty('connection');
  });
});

describe('copies and exports', () => {
  it('carry exactly { id, app, itemId }', async () => {
    const db = await plan();
    await addConnected(db);
    const copy = (await exportPlanCopy(db.env, 'D', null, null))!;
    const copied = copy.tabs.find((t) => t.name === 'Plan')!;
    expect(copied.connection).toEqual(CONNECTION);
    expect(copied.data).not.toContain('connection');
    expect(copy.tabs.find((t) => t.name === 'Board')!.connection).toBeNull();
    await importPlanCopy(db.env, 'C', copy);
    expect(JSON.parse(column(db, copied.id)!.connection!)).toEqual(CONNECTION);
  });

  it('writes it into the Drive file, and reads it back from one', async () => {
    const db = await plan();
    await addConnected(db);
    const file = await exportProjectFile(db.env, 'D', null);
    expect(file.status).toBe('ok');
    const text = (file as { body: string }).body;
    expect(text).toContain('"connection"');
    expect(text).not.toContain('secret');
    const read = readProjectFile(text);
    expect(read.ok).toBe(true);
    const tabs = (read as { content: { copy: { tabs: { connection?: unknown; data: string }[] } } })
      .content.copy.tabs;
    expect(tabs.map((t) => t.connection ?? null)).toEqual([null, CONNECTION]);
    expect(tabs.every((t) => !t.data.includes('connection'))).toBe(true);
  });
});
