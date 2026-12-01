import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';
import { handleInternalItems } from './internal-items';

// PUT /api/documents/:id renaming a document (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab
// renames"): an agent's rename reaches the open editors as the document-meta op an editor's own rename sends; an
// editor's rename, which the editor sends to the room itself, is not relayed again.

function roomRecorder(status = 204) {
  const bodies: unknown[] = [];
  const binding = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (_url: string, init?: RequestInit) => {
        bodies.push(init?.body ? sentJson(init) : null);
        if (status === 0) throw new Error('room down');
        return new Response(null, { status });
      },
    }),
  };
  return { bodies, binding };
}

let pending: Promise<unknown>[] = [];

function call(db: SqliteD1, method: string, path: string, body: unknown, token: boolean) {
  return handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: 'user_o',
      accountUserId: token ? null : 'user_o',
      verifiedUserId: 'user_o',
      body,
      token: token ? { id: 'tok_1' } : null,
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

async function setUp(status?: number) {
  pending = [];
  const room = roomRecorder(status);
  const db = sqliteD1({
    DOCUMENT_ROOM: room.binding,
    INDEX_KEY: 'index-key',
  } as unknown as Partial<Env>);
  await call(
    db,
    'POST',
    '/api/documents',
    {
      id: 'D',
      name: 'Shop',
      tabs: [
        { id: 't1', name: 'Main', elements: [] },
        { id: 't2', name: 'Flow', elements: [] },
      ],
    },
    false,
  );
  room.bodies.length = 0;
  return { db, room };
}

afterEach(() => vi.restoreAllMocks());

describe('a document rename', () => {
  it('relays an agent’s rename to the room with the tabs in order', async () => {
    const { db, room } = await setUp();
    expect((await call(db, 'PUT', '/api/documents/D', { name: 'Shop v2' }, true)).status).toBe(200);
    await Promise.all(pending);
    expect(room.bodies).toEqual([
      {
        op: {
          kind: 'document-meta',
          name: 'Shop v2',
          tabs: [
            { id: 't1', name: 'Main', orderIndex: 0 },
            { id: 't2', name: 'Flow', orderIndex: 1 },
          ],
        },
      },
    ]);
  });

  it('relays neither an editor’s rename nor an agent’s unchanged name', async () => {
    const { db, room } = await setUp();
    await call(db, 'PUT', '/api/documents/D', { name: 'Shop v2' }, false);
    await call(db, 'PUT', '/api/documents/D', { name: 'Shop v2' }, true);
    await Promise.all(pending);
    expect(room.bodies).toEqual([]);
  });

  it('keeps the rename and logs when the room cannot take it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const status of [500, 0]) {
      const { db } = await setUp(status);
      expect(
        (await call(db, 'PUT', '/api/documents/D', { name: `Shop ${status}` }, true)).status,
      ).toBe(200);
      await Promise.all(pending);
    }
    expect(warn.mock.calls.map((c): unknown => [c[0], (c[1] as { error: string }).error])).toEqual([
      ['[room-mutation] document-meta did not reach the room', 'status 500'],
      ['[room-mutation] document-meta did not reach the room', 'Error: room down'],
    ]);
  });
});

// An agent's tab order and tab folders (docs/specs/006-document/tab-folders.md "Agents", the MCP's change_tabs) reach the
// open editors the same way, so their bars regroup at once; an editor's own reorder is sent to the room by the editor.
describe('a tab order with tab folders', () => {
  const order = {
    tabs: [
      { id: 't2', folder: 'Plans' },
      { id: 't1', folder: null },
    ],
  };

  it('relays an agent’s order with each tab’s folder', async () => {
    const { db, room } = await setUp();
    expect((await call(db, 'PUT', '/api/documents/D', order, true)).status).toBe(200);
    await Promise.all(pending);
    expect(room.bodies).toEqual([
      {
        op: {
          kind: 'document-meta',
          name: 'Shop',
          tabs: [
            { id: 't2', name: 'Flow', orderIndex: 0, folder: 'Plans' },
            { id: 't1', name: 'Main', orderIndex: 1 },
          ],
        },
      },
    ]);
  });

  it('is an Editor’s alone: a Participant’s or a Viewer’s grant is refused, and nothing is relayed', async () => {
    const { db, room } = await setUp();
    for (const level of ['participate', 'view']) {
      const response = await handleDocuments(
        makeTestRouteContext('PUT', '/api/documents/D', {
          env: db.env,
          owner: 'user_v',
          accountUserId: null,
          verifiedUserId: 'user_v',
          body: order,
          token: { id: 'tok_v' },
          grant: {
            item: 'D',
            level,
            tab: null,
            sub: 'user_v',
            team: null,
            exp: 2_000_000_000,
            shareCode: null,
            token: 'g',
          } as never,
          waitUntil: (p) => void pending.push(p),
        }),
      );
      expect(response.status).toBe(403);
    }
    await Promise.all(pending);
    expect(room.bodies).toEqual([]);
  });

  it('does not relay an editor’s order again', async () => {
    const { db, room } = await setUp();
    expect((await call(db, 'PUT', '/api/documents/D', order, false)).status).toBe(200);
    await Promise.all(pending);
    expect(room.bodies).toEqual([]);
  });

  // Work Tracker 1567: renamed at the index (the Explorer page, a row in the panel), the editors open on it take the
  // name as they take an agent's, so their name and browser tab follow it; the name it holds already relays nothing.
  it('relays a rename at the index to the room, and nothing for the name it holds', async () => {
    const { db, room } = await setUp();
    const renameAtIndex = (title: string) =>
      handleInternalItems(
        new Request('https://api.test/api/internal/items/D/title', {
          method: 'POST',
          headers: { Authorization: 'Bearer index-key', 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        }),
        db.env,
      );
    expect((await renameAtIndex('Shop')).status).toBe(200);
    expect(room.bodies).toEqual([]);
    expect((await renameAtIndex('Shop Renamed')).status).toBe(200);
    expect(room.bodies).toEqual([
      {
        op: {
          kind: 'document-meta',
          name: 'Shop Renamed',
          tabs: [
            { id: 't1', name: 'Main', orderIndex: 0 },
            { id: 't2', name: 'Flow', orderIndex: 1 },
          ],
        },
      },
    ]);
  });
});
