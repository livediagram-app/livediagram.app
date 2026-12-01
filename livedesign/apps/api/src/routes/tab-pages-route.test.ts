import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import type { PagesAnswer } from '@livedesign/api-schema';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import { pagesRoomOps } from '../changesets/tab-fields';
import { layoutCatalogueFor } from '@livedesign/templates';

// POST /api/designs/:id/tabs/:tabId/pages (docs/specs/024-agents/pages-for-agents.md
// "The route"): page changes, at the tab's revision, relayed to the room as an
// editor's own edit.

function roomRecorder(status = 204) {
  type Relayed = { op: { kind: string; [k: string]: unknown } };
  const bodies: Relayed[] = [];
  const binding = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (_url: string, init?: RequestInit) => {
        if (init?.body) bodies.push(sentJson(init) as Relayed);
        return new Response(null, { status });
      },
    }),
  };
  return { bodies, binding };
}

const call = (
  db: SqliteD1,
  body: unknown,
  { owner = 'user_o', token = true, path = '/api/designs/D/tabs/t1/pages' } = {},
) =>
  handleDesigns(
    makeTestRouteContext('POST', path, {
      env: db.env,
      owner,
      accountUserId: token ? null : owner,
      verifiedUserId: owner,
      body,
      token: token ? { id: 'tok_1' } : null,
    }),
  );

async function setUp(status = 204, tab: Record<string, unknown> = {}) {
  const room = roomRecorder(status);
  const db = sqliteD1({ DESIGN_ROOM: room.binding } as unknown as Partial<Env>);
  await handleDesigns(
    makeTestRouteContext('POST', '/api/designs', {
      env: db.env,
      owner: 'user_o',
      accountUserId: 'user_o',
      verifiedUserId: 'user_o',
      body: { id: 'D', name: 'Doc', tabs: [{ id: 't1', name: 'Board', elements: [], ...tab }] },
    }),
  );
  room.bodies.length = 0;
  return { db, room };
}

// The stored tab, as far as these tests read it.
type StoredTab = {
  elements: unknown[];
  opensIn?: string;
  pages?: unknown[];
};

const stored = (db: SqliteD1) => {
  const row = db.sql.prepare("SELECT data, rev FROM tabs WHERE id = 't1'").get() as {
    data: string;
    rev: number;
  };
  return { ...(JSON.parse(row.data) as StoredTab), rev: row.rev };
};

afterEach(() => vi.restoreAllMocks());

describe('page changes', () => {
  it('writes the pages at the next revision and relays them', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    const res = await call(db, {
      pages: [
        { op: 'add', kind: 'logo' },
        { op: 'add', kind: 'logo', name: 'Two' },
      ],
    });
    expect(res.status).toBe(200);
    const body = await res.json<PagesAnswer>();
    expect(body.lines[0]).toBe('Added page 1 (logo, 1024 x 1024).');
    expect(body.pages.map((p) => [p.place, p.kind, p.name])).toEqual([
      [1, 'logo', null],
      [2, 'logo', 'Two'],
    ]);
    expect(body.changesetId).toBeNull();
    const tab = stored(db);
    expect(tab.pages).toHaveLength(2);
    expect(body.tab.rev).toBe(tab.rev);
    expect(room.bodies.map((b) => b.op.kind)).toEqual(['tab-meta']);
    expect(room.bodies[0]!.op).toMatchObject({ tabId: 't1', patch: { pages: tab.pages } });
    expect(info).toHaveBeenCalledWith(
      '[pages-agent] applied',
      expect.objectContaining({ changes: 2 }),
    );
  });

  it('lands a layout’s elements as a changeset, relayed before the pages', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    const layout = layoutCatalogueFor('logo').layouts[0]!.id;
    const res = await call(db, { pages: [{ op: 'add', kind: 'logo', layout }] });
    const body = await res.json<PagesAnswer>();
    expect(body.changesetId).toMatch(/^cs_/);
    expect(body.pages[0]!.elements).toBeGreaterThan(0);
    expect(room.bodies.map((b) => b.op.kind)).toEqual(['changeset', 'tab-meta']);
    expect(stored(db).elements.length).toBe(body.pages[0]!.elements);
  });

  // pages-for-agents.md "tab_style": the recoloured elements as a changeset, the style as a tab-meta.
  it('restyles the tab: its elements as a changeset, its theme and finish relayed', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp(204, {
      theme: 'ocean',
      elements: [
        {
          id: 'b',
          type: 'shape',
          shape: 'square',
          x: 0,
          y: 0,
          width: 40,
          height: 40,
          fillColor: '#cffafe',
        },
        {
          id: 'c',
          type: 'shape',
          shape: 'square',
          x: 60,
          y: 0,
          width: 40,
          height: 40,
          fillColor: '#123456',
        },
      ],
    });
    const res = await call(db, { pages: [{ op: 'tab_style', theme: 'forest', finish: 'sketch' }] });
    expect(res.status).toBe(200);
    const body = await res.json<PagesAnswer>();
    expect(body.lines).toEqual(['Restyled the tab: theme forest, finish sketch.']);
    expect(body.changesetId).toMatch(/^cs_/);
    const tab = stored(db) as StoredTab & { theme?: string; finish?: string };
    expect(tab).toMatchObject({ theme: 'forest', finish: 'sketch' });
    expect(tab.elements).toMatchObject([{ fillColor: '#dcfce7' }, { fillColor: '#123456' }]);
    expect(room.bodies.map((b) => b.op.kind)).toEqual(['changeset', 'tab-meta']);
    expect(room.bodies[1]!.op).toMatchObject({ patch: { theme: 'forest', finish: 'sketch' } });
  });

  it('refuses a malformed body and an engine refusal with 400 and the code', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db } = await setUp();
    const bad = await call(db, { pages: [{ op: 'fly' }] });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: 'invalid_value', change: 0 });
    const res = await call(db, { pages: [{ op: 'delete', page: 4 }] });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'page_unknown', change: 0 });
    expect(stored(db).opensIn).toBeUndefined();
  });

  it('is gated like any write (a read-only token is refused in index.ts): a stranger is refused, a missing tab is 404', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db } = await setUp();
    expect(
      (await call(db, { pages: [{ op: 'add', kind: 'logo' }] }, { owner: 'user_x' })).status,
    ).toBe(403);
    expect(
      (
        await call(
          db,
          { pages: [{ op: 'add', kind: 'logo' }] },
          { path: '/api/designs/D/tabs/nope/pages' },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await call(
          db,
          { pages: [{ op: 'add', kind: 'logo' }] },
          { path: '/api/designs/Z/tabs/t1/pages' },
        )
      ).status,
    ).toBe(404);
  });

  it('keeps the write when the room cannot be reached, logging it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { db } = await setUp(500);
    const res = await call(db, { pages: [{ op: 'add', kind: 'logo' }] });
    expect(res.status).toBe(200);
    expect(stored(db).pages).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(
      '[pages-agent] relay-missed',
      expect.objectContaining({ op: 'tab-meta' }),
    );
  });
});

describe('the room ops', () => {
  it('patches what changed and clears what went', () => {
    const before = {
      id: 't',
      name: 'T',
      elements: [],
      opensIn: 'pages' as const,
      pageOrientation: 'portrait' as const,
    };
    const after = { id: 't', name: 'T', elements: [], opensIn: 'pages' as const, pages: [] };
    expect(pagesRoomOps(before, after)).toEqual([
      {
        kind: 'tab-meta',
        tabId: 't',
        patch: { pages: [] },
        clear: ['pageOrientation'],
        // The pages' steps, so an open editor keeps a page it added meanwhile (collab-race-hardening.md "Pages").
        pageSteps: [{ kind: 'remove', id: 'page-1' }],
      },
    ]);
    expect(pagesRoomOps(after, after)).toEqual([]);
  });

  // A tab_style's fields reach open editors (pages-for-agents.md "tab_style"): the theme, what it moved, the finish.
  it('patches a restyle’s theme, backdrop and finish', () => {
    const before = { id: 't', name: 'T', elements: [], theme: 'ocean', backgroundColor: '#ecfeff' };
    const after = {
      id: 't',
      name: 'T',
      elements: [],
      theme: 'forest',
      backgroundColor: '#f0fdf4',
      finish: 'sketch' as const,
    };
    expect(pagesRoomOps(before, after)).toEqual([
      {
        kind: 'tab-meta',
        tabId: 't',
        patch: { theme: 'forest', backgroundColor: '#f0fdf4', finish: 'sketch' },
      },
    ]);
  });

  // An open editor drops `photos` from a tab-meta: a photo page an agent added or duplicated reached it
  // blank, and its next save wrote the photo away.
  it('sends the photo of a photo page added, after the pages', () => {
    const photo = { width: 640, height: 480, layers: [] };
    const before = { id: 't', name: 'T', elements: [], pages: [] };
    const after = {
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 'p2', kind: 'photo' }],
      photos: { p2: photo },
    } as never;
    const ops = pagesRoomOps(before, after);
    expect(ops.map((o) => o.kind)).toEqual(['tab-meta', 'photo']);
    expect(ops[1]).toMatchObject({ kind: 'photo', tabId: 't', pageId: 'p2' });
  });
});
