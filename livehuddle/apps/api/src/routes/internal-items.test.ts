// The index's doors into a canvas and about a person (docs/specs/015-api/api.md "Internal"): a copy into a new canvas,
// the notices for the emails, an account closed anywhere, a guest who became an account and a name taken off a canvas.
// What livehuddle keeps for a person beside their canvases is in their own stores.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import type { Comment, ShapeElement } from '@livehuddle/document';

const { notifyFirstShare, notifyDocumentJoin, reportServerEvent, countCommunityCopy } = vi.hoisted(
  () => ({
    notifyFirstShare: vi.fn(async () => {}),
    notifyDocumentJoin: vi.fn(async () => {}),
    reportServerEvent: vi.fn(async () => {}),
    countCommunityCopy: vi.fn(async () => {}),
  }),
);
const { tellTrashed, closeArchivedSessions } = vi.hoisted(() => ({
  tellTrashed: vi.fn(async (_env: unknown, _id: string, _kind: string) => true),
  closeArchivedSessions: vi.fn(async (_env: unknown, _id: string) => true),
}));
vi.mock('../room-access-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../room-access-client')>()),
  tellTrashed,
  closeArchivedSessions,
}));
// Where each item stands, as its room is told it for its rules (@liveworkspace/automations/room standing.ts).
const stoodRooms = vi.hoisted(() => [] as string[]);
vi.mock('../document-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../document-client')>();
  return {
    ...actual,
    documentRoom: (...args: Parameters<typeof actual.documentRoom>) => ({
      ...actual.documentRoom(...args),
      takeStanding: async (standing: { archived: boolean; trashed: boolean }) => {
        stoodRooms.push(`${args[1]}:${standing.archived || standing.trashed ? 'away' : 'live'}`);
      },
    }),
  };
});
vi.mock('../email/notifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../email/notifications')>()),
  notifyFirstShare,
  notifyDocumentJoin,
}));
vi.mock('../server-telemetry', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../server-telemetry')>()),
  reportServerEvent,
}));
vi.mock('../community-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../community-service')>()),
  countCommunityCopy,
}));

import { collabKeyFor } from '@liveworkspace/api-kit/collab-key';
import { ANONYMISED_NAME, ANONYMISED_PERSON } from '@liveworkspace/index-app';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { joinVisit } from '../db/tab-attendance';
import { upsertTab } from '../db/tabs';
import { saveCommunityPost } from '../document-room/community-post';
import { personStore } from '../person-client';
import { sqliteD1, testDocument } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';

const KEY = 'index-key';
const GUEST = 'guest_abc';
const USER = 'user_ada';
const OTHER = 'user_bob';

function arrange() {
  const db = sqliteD1({ INDEX_KEY: KEY });
  const { env } = db;
  const pending: Promise<unknown>[] = [];
  const send = (method: string, path: string, body?: unknown) =>
    handleInternalItems(
      new Request(`https://api.test/api/internal/${path}`, {
        method,
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
      (p) => void pending.push(p),
    );
  const call = (path: string, body: unknown) => send('POST', `people/${path}`, body);
  const settle = async () => {
    while (pending.length > 0) await Promise.all(pending.splice(0));
  };
  const library = (owner: string, id: string, name: string) =>
    personStore(env, owner).createShapeLibrary({ id, name, source: 'drawio', items: [] }, 50);
  return { db, env, sql: db.sql, send, call, settle, library };
}

const comment = (id: string, authorId: string): Comment => ({
  id,
  text: 'Looks good',
  createdAt: 1,
  authorName: authorId,
  authorColor: '#000',
  authorId,
});

const commented = (comments: Comment[]): ShapeElement => ({
  id: 'box',
  type: 'shape',
  shape: 'signpost',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  commentThread: { comments, resolved: false },
});

beforeEach(() => {
  for (const fn of [notifyFirstShare, notifyDocumentJoin, reportServerEvent, countCommunityCopy])
    fn.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/internal/items/:from/copy-to/:to', () => {
  // The owner's canvas A, one tab whose box carries a comment from them and one from Bob.
  async function source() {
    const world = arrange();
    testDocument(world.db, 'A', USER, { name: 'Plan' });
    await upsertTab(
      world.env,
      'A',
      {
        id: 't1',
        name: 'Tab 1',
        elements: [commented([comment('c1', USER), comment('c2', OTHER)])],
      },
      0,
    );
    const copied = (to: string) => {
      const row = world.sql
        .prepare(
          `SELECT t.data FROM document_tabs dt JOIN tabs t ON t.id = dt.tab_id WHERE dt.document_id = ?`,
        )
        .get(to) as { data: string } | undefined;
      if (!row) return null;
      const [box] = (JSON.parse(row.data) as { elements: ShapeElement[] }).elements;
      return (box!.commentThread?.comments ?? []).map((c) => c.authorId ?? null);
    };
    return { ...world, copied };
  }

  it('copies the canvas whole for its owner', async () => {
    const { send, copied } = await source();
    const res = await send('POST', 'items/A/copy-to/B', { by: USER });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, tabs: 1, items: 0 });
    expect(copied('B')).toEqual([USER, OTHER]);
  });

  it("takes everyone else's comment authors off a copy made by anyone but the owner", async () => {
    const { send, copied } = await source();
    expect((await send('POST', 'items/A/copy-to/B', { by: OTHER, code: 'LINK1' })).status).toBe(
      201,
    );
    expect(copied('B')).toEqual([null, OTHER]);
    expect((await send('POST', 'items/A/copy-to/C', { by: 'user_cy' })).status).toBe(201);
    expect(copied('C')).toEqual([null, null]);
    expect(countCommunityCopy).not.toHaveBeenCalled();
  });

  it("counts a copy through the canvas's Community post's link toward the post, keyed by the copier", async () => {
    const { env, send, settle, copied } = await source();
    await saveCommunityPost(
      env,
      { shareCode: 'POST1', authorId: USER, postId: 'p1', title: 'Plan', anonymous: false },
      Date.now(),
    );
    expect((await send('POST', 'items/A/copy-to/B', { by: OTHER, code: 'POST1' })).status).toBe(
      201,
    );
    await settle();
    expect(countCommunityCopy).toHaveBeenCalledTimes(1);
    expect(countCommunityCopy).toHaveBeenCalledWith(env, 'A', OTHER, `copier:${OTHER}`);
    // Through the post, the copy carries no comments at all.
    expect(copied('B')).toEqual([]);
  });

  it("counts an Explorer's copy through the post by the copier's network, as the index names it", async () => {
    const { env, send, settle } = await source();
    await saveCommunityPost(
      env,
      { shareCode: 'POST1', authorId: USER, postId: 'p1', title: 'Plan', anonymous: false },
      Date.now(),
    );
    const res = await send('POST', 'items/A/copy-to/B', {
      by: OTHER,
      code: 'POST1',
      ip: '198.51.100.7',
    });
    expect(res.status).toBe(201);
    await settle();
    expect(countCommunityCopy).toHaveBeenCalledWith(env, 'A', OTHER, '198.51.100.7');
  });

  it('counts nothing for a copy through the post from an index that does not say who copies', async () => {
    const { env, send, settle } = await source();
    await saveCommunityPost(
      env,
      { shareCode: 'POST1', authorId: USER, postId: 'p1', title: 'Plan', anonymous: false },
      Date.now(),
    );
    expect((await send('POST', 'items/A/copy-to/B', { code: 'POST1' })).status).toBe(201);
    await settle();
    expect(countCommunityCopy).not.toHaveBeenCalled();
  });

  it('answers 404 for a canvas or tab that is not there', async () => {
    const { send } = await source();
    expect((await send('POST', 'items/Z/copy-to/B', { by: USER })).status).toBe(404);
    expect((await send('POST', 'items/A/copy-to/B', { by: USER, tabId: 'nope' })).status).toBe(404);
  });
});

describe('POST /api/internal/items/:id/notices', () => {
  it("sends the actor's first-share milestone for a link made", async () => {
    const { env, send, settle } = arrange();
    const res = await send('POST', 'items/A/notices', { type: 'shared', actorId: USER });
    expect(res.status).toBe(202);
    await settle();
    expect(notifyFirstShare).toHaveBeenCalledWith(env, USER);
    expect(notifyDocumentJoin).not.toHaveBeenCalled();
    expect(reportServerEvent).not.toHaveBeenCalled();
  });

  it("tells the room someone came in by a link, and counts Document·Joined by the link's level", async () => {
    const { db, env, send, settle } = arrange();
    testDocument(db, 'A', USER, { name: 'Plan' });
    const res = await send('POST', 'items/A/notices', {
      type: 'joined',
      personId: OTHER,
      level: 'participate',
    });
    expect(res.status).toBe(202);
    await settle();
    expect(notifyDocumentJoin).toHaveBeenCalledWith(
      env,
      { id: 'A', ownerId: USER, name: 'Plan', teamId: null },
      OTHER,
    );
    expect(reportServerEvent).toHaveBeenCalledWith(env, 'Document', 'Joined', 'Participate');
    expect(notifyFirstShare).not.toHaveBeenCalled();
  });
});

describe('POST /api/internal/people/:id/purge', () => {
  it("empties the person's store, and no one else's", async () => {
    const { env, call, library } = arrange();
    await library(USER, 'lib-1', 'Mine');
    await library(OTHER, 'lib-2', 'Theirs');

    const res = await call(`${USER}/purge`, { items: [] });

    expect(res.status).toBe(200);
    expect(await personStore(env, USER).shapeLibraries()).toEqual([]);
    expect((await personStore(env, OTHER).shapeLibraries()).map((l) => l.id)).toEqual(['lib-2']);
  });

  it("takes the person's name off each canvas the index names", async () => {
    const { db, sql, call } = arrange();
    testDocument(db, 'A', OTHER, { name: 'Theirs' });
    await upsertTab(
      db.env,
      'A',
      { id: 't1', name: 'Tab 1', elements: [commented([comment('c1', USER)])] },
      0,
    );

    const res = await call(`${USER}/purge`, { items: ['A'] });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, anonymised: 1, unreached: [] });
    const { data } = sql.prepare(`SELECT data FROM tabs WHERE id = 't1'`).get() as { data: string };
    expect(data).not.toContain(USER);
  });
});

// docs/specs/012-collaboration/tab-attendance.md "Closing an account" (Work Tracker 730): a guest's visits from before
// they signed in go with the account, and nobody else's.
describe("a closed account's visits as the guest it signed in from", () => {
  it('anonymises them on every purge call, keeps everyone else, and the kept keys outlast the purge', async () => {
    const { db, env, sql, call } = arrange();
    testDocument(db, 'A', OTHER, { name: 'Theirs' });
    await upsertTab(db.env, 'A', { id: 't1', name: 'Tab 1', elements: [] }, 0);
    const item = nodeItemSql(sql);
    const visit = async (person: string, name: string) =>
      joinVisit(
        item,
        't1',
        await collabKeyFor(person),
        { name, color: '#111', picture: null, guest: true },
        1,
      );
    await visit(GUEST, 'Ada as a guest');
    await visit(USER, 'Ada');
    await visit(OTHER, 'Bob');
    const names = () =>
      (
        sql.prepare('SELECT person_key, name FROM tab_attendance ORDER BY id').all() as {
          person_key: string;
          name: string;
        }[]
      ).map((r) => (r.person_key === ANONYMISED_PERSON ? r.name : `${r.name} (kept)`));

    expect((await call(`${GUEST}/merge`, { into: USER })).status).toBe(200);
    // Nothing about the guest's visit changes while the account is open.
    expect(names()).toEqual(['Ada as a guest (kept)', 'Ada (kept)', 'Bob (kept)']);
    expect(await personStore(env, USER).mergedGuestKeys()).toEqual([await collabKeyFor(GUEST)]);

    const first = await call(`${USER}/purge`, { items: [] });
    expect(first.status).toBe(200);
    // The index's next call (its items come in chunks) still finds the guest's key after the store's purge.
    const second = await call(`${USER}/purge`, { items: ['A'] });
    expect(await second.json()).toMatchObject({ ok: true, anonymised: 1 });
    expect(names()).toEqual([ANONYMISED_NAME, ANONYMISED_NAME, 'Bob (kept)']);
  });

  it('passes on the keys of guests merged into the guest, and keeps only collab keys', async () => {
    const { env, call } = arrange();
    const earlier = 'guest_old';
    await personStore(env, GUEST).noteMergedGuests([await collabKeyFor(earlier), 'not-a-key']);
    expect((await call(`${GUEST}/merge`, { into: USER })).status).toBe(200);
    expect((await personStore(env, USER).mergedGuestKeys()).sort()).toEqual(
      [await collabKeyFor(GUEST), await collabKeyFor(earlier)].sort(),
    );
  });
});

describe('POST /api/internal/people/:guest/merge', () => {
  it("moves the guest's shape libraries to the account, once however often it is asked", async () => {
    const { env, call, library } = arrange();
    await library(GUEST, 'lib-g', 'Sketches');
    await library(USER, 'lib-u', 'Sketches');

    expect((await call(`${GUEST}/merge`, { into: USER })).status).toBe(200);
    expect((await call(`${GUEST}/merge`, { into: USER })).status).toBe(200);

    const names = (await personStore(env, USER).shapeLibraries()).map((l) => l.name).sort();
    expect(names).toEqual(['Sketches', 'Sketches (2)']);
    expect(await personStore(env, GUEST).shapeLibraries()).toEqual([]);
  });

  it('refuses anything but a guest into an account', async () => {
    const { call } = arrange();
    expect((await call(`${USER}/merge`, { into: OTHER })).status).toBe(404);
    expect((await call(`${GUEST}/merge`, { into: GUEST })).status).toBe(400);
  });
});

describe('PUT /api/internal/people/:id/migration', () => {
  const put = (env: ReturnType<typeof arrange>['env'], person: string, body: unknown) =>
    handleInternalItems(
      new Request(`https://api.test/api/internal/people/${person}/migration`, {
        method: 'PUT',
        headers: { Authorization: 'Bearer mig-key' },
        body: JSON.stringify(body),
      }),
      { ...env, MIGRATION_KEY: 'mig-key' },
    );
  const old = (id: string, name: string) => ({
    id,
    name,
    source: 'drawio',
    items: '[]',
    createdAt: 5,
    updatedAt: 6,
  });

  it("adds an old person's shape libraries to their store, once, with their old times", async () => {
    const { env, library } = arrange();
    await library(USER, 'lib-new', 'Sketches');
    const body = {
      v: 1,
      app: 'livediagram',
      personId: USER,
      shapeLibraries: [old('lib-old', 'Sketches'), old('lib-two', 'Flows')],
    };
    const first = await put(env, USER, body);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ moved: 2, renamed: 1 });
    expect(await (await put(env, USER, body)).json()).toEqual({ moved: 0, renamed: 0 });

    const libs = await personStore(env, USER).shapeLibraries();
    expect(libs.map((l) => l.name).sort()).toEqual(['Flows', 'Sketches', 'Sketches (2)']);
    expect(libs.find((l) => l.id === 'lib-two')).toMatchObject({ createdAt: 5, updatedAt: 6 });
  });

  it('is a 404 without MIGRATION_KEY, so the index key opens nothing here', async () => {
    const { send } = arrange();
    const res = await send('PUT', `people/${USER}/migration`, {
      v: 1,
      app: 'livediagram',
      personId: USER,
      shapeLibraries: [],
    });
    expect(res.status).toBe(404);
  });
});

// docs/specs/013-workspace/trash.md "Open editors": the index pushes where an item stands after every trash (the api,
// MCP or the Explorer alike), and a trashed document's room tells its editors and closes.
describe('POST /api/internal/items/:id/standing', () => {
  it("tells a trashed document's room, and closes an archived one's sessions", async () => {
    tellTrashed.mockClear();
    closeArchivedSessions.mockClear();
    stoodRooms.length = 0;
    const stand = (id: string, archived: boolean, trashed: boolean) =>
      handleInternalItems(
        new Request(`https://api.test/api/internal/items/${id}/standing`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ archived, trashed, at: 1 }),
        }),
        arrange().env,
      );
    expect((await stand('A', false, true))?.status).toBe(200);
    expect((await stand('B', true, false))?.status).toBe(200);
    expect((await stand('C', false, false))?.status).toBe(200);
    expect(tellTrashed.mock.calls.map(([, id, op]) => [id, op])).toEqual([
      ['A', 'document-trashed'],
    ]);
    // Archived from anywhere (one-explorer.md "Archived from elsewhere while open"): B's room closes every session,
    // and a trashed or restored item's never does.
    expect(closeArchivedSessions.mock.calls.map(([, id]) => id)).toEqual(['B']);
    // An archived item sent to the Trash is trashed: its room hears the trash, not the archive.
    expect((await stand('D', true, true))?.status).toBe(200);
    expect(closeArchivedSessions).toHaveBeenCalledTimes(1);
    // Every standing reaches the room, which keeps it: put away, its rules run nothing; back, they take up again.
    expect(stoodRooms).toEqual(['A:away', 'B:away', 'C:live', 'D:away']);
  });
});

// docs/specs/015-api/public-api-and-tokens.md "Revoking a token": liveworkspace's revoke reaches the index, which calls
// this door with the token; the canvas's room is asked to close exactly that token's sockets (room tests: which close).
describe('POST /api/internal/items/:id/workbench-close with a revoked token', () => {
  const TOKEN = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  function roomEnv(status = 204) {
    const asked: { id: string; path: string; body: unknown }[] = [];
    const env = {
      INDEX_KEY: 'index-key',
      DOCUMENT_ROOM: {
        idFromName: (name: string) => name,
        get: (id: string) => ({
          fetch: async (url: string, init: RequestInit) => {
            asked.push({ id, path: new URL(url).pathname, body: sentJson(init) });
            return new Response(null, { status });
          },
        }),
      },
    };
    return { env: env as unknown as Parameters<typeof handleInternalItems>[1], asked };
  }
  const close = (env: Parameters<typeof handleInternalItems>[1], body: unknown) =>
    handleInternalItems(
      new Request('https://api.test/api/internal/items/A/workbench-close', {
        method: 'POST',
        headers: { Authorization: 'Bearer index-key', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env,
    );

  it("asks the canvas's room to close the token's sockets", async () => {
    const { env, asked } = roomEnv();
    expect((await close(env, { tokenId: TOKEN }))?.status).toBe(200);
    expect(asked).toEqual([
      { id: 'A', path: '/close-sessions', body: { match: 'token', tokenId: TOKEN } },
    ]);
  });

  it('answers 503 when the room cannot be reached, so the index can say so', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { env } = roomEnv(500);
    expect((await close(env, { tokenId: TOKEN }))?.status).toBe(503);
    warn.mockRestore();
  });
});
