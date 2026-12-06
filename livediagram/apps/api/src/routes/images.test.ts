import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mediaGuestOwner } from '@liveworkspace/media';
import { makeTestRouteContext } from './test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor, type TestMediaService } from '../test-media-service';
import { liveDoc, mediaImages, tabWith } from '../db/test-image-fixtures';
import { upsertTab } from '../db/tabs';
import { clearMediaOwnersForTests } from '../media';
import { clearImageGrantCachesForTests } from '../db/image-grants';
import type { Env } from '../types';

// handleImages over the real media service (liveworkspace/docs/specs/006-media/media.md), in this process: the gallery,
// uploads and deletes go to it, and the byte read keeps this api's own policy (docs/specs/009-elements/images.md):
// the image's owner, OR a reader of a document that places the image and may serve it. The index's grant on that
// document and its items are stood in for.

const { resolveDocumentGrant, indexFor } = vi.hoisted(() => ({
  resolveDocumentGrant: vi.fn(),
  indexFor: vi.fn(),
}));
vi.mock('./document-grant', () => ({ resolveDocumentGrant }));
vi.mock('../index-service', async (original) => ({
  ...(await original<typeof import('../index-service')>()),
  indexFor,
}));

import { handleImages, originalNameOf } from './images';
import { ORIGINAL_NAME_MAX } from '@liveworkspace/media';

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4,
]);
const OTHER_PNG = new Uint8Array([...PNG, 9]);

let db: SqliteD1;
let media: TestMediaService;

beforeEach(() => {
  db = sqliteD1();
  media = mediaServiceFor(db.env);
  resolveDocumentGrant.mockReset();
  indexFor.mockReset();
  clearMediaOwnersForTests();
  clearImageGrantCachesForTests();
});
afterEach(() => vi.unstubAllGlobals());

type Opts = {
  owner?: string | null;
  accountUserId?: string | null;
  workbench?: unknown;
  token?: { id: string };
  env?: Env;
};

const call = (method: string, path: string, opts: Opts = {}, request?: RequestInit) => {
  const ctx = makeTestRouteContext(method, path, {
    owner: opts.owner === undefined ? 'user_ada' : opts.owner,
    env: opts.env ?? db.env,
    ...(opts.accountUserId !== undefined ? { accountUserId: opts.accountUserId } : {}),
    ...(opts.workbench ? { workbench: opts.workbench as never } : {}),
    ...(opts.token ? { token: opts.token } : {}),
  });
  if (!request) return handleImages(ctx);
  return handleImages({
    ...ctx,
    request: new Request(`https://api.test${path}`, { method, ...request }),
  });
};

const upload = (bytes: Uint8Array, opts: Opts = {}, headers: Record<string, string> = {}) =>
  call('POST', '/api/images', opts, {
    headers: {
      'Content-Type': 'image/png',
      'Content-Length': String(bytes.byteLength),
      'X-Image-Width': '4',
      'X-Image-Height': '3',
      ...headers,
    },
    body: bytes,
  });

async function uploaded(bytes = PNG, opts: Opts = {}): Promise<string> {
  const res = await upload(bytes, opts);
  expect(res.status).toBe(200);
  return (await res.json<{ image: { id: string } }>()).image.id;
}

const VIEW = { item: 'd1', level: 'view', tab: null };

describe('handleImages', () => {
  it('503 without the media service (a deployment without MEDIA_KEY)', async () => {
    const env = { ...db.env, MEDIA_KEY: undefined } as Env;
    expect((await call('GET', '/api/images', { env })).status).toBe(503);
  });

  it('400 listing the gallery with no owner', async () => {
    expect((await call('GET', '/api/images', { owner: null })).status).toBe(400);
  });

  it('uploads to the service and dedupes the same bytes', async () => {
    const first = await upload(PNG);
    expect(first.status).toBe(200);
    const body = await first.json<{
      image: Record<string, unknown> & { id: string };
      deduped: boolean;
    }>();
    expect(body.deduped).toBe(false);
    expect(body.image).toMatchObject({ contentType: 'image/png', width: 4, height: 3 });
    expect(body.image).not.toHaveProperty('app');
    const again = await (await upload(PNG)).json<{ image: { id: string }; deduped: boolean }>();
    expect(again).toMatchObject({ image: { id: body.image.id }, deduped: true });
    // Whose it is was remembered: the owner's own read asks the service for nothing more.
    const before = media.calls.length;
    expect((await call('GET', `/api/images/${body.image.id}`)).status).toBe(200);
    expect(media.calls.slice(before)).toEqual([`GET /app/images/${body.image.id}/bytes`]);
  });

  it("keeps a guest's id in this api: the service holds the guest's images under a hash", async () => {
    await uploaded(PNG, { owner: 'guest-1' });
    const owners = media.sql.prepare('SELECT owner FROM images').all() as { owner: string }[];
    expect(owners).toEqual([{ owner: await mediaGuestOwner('livediagram.app', 'guest-1') }]);
  });

  it('lists the gallery from every app, remembering each image as the owner’s', async () => {
    const id = await uploaded();
    media.sql
      .prepare(
        `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES ('from-docs', 'user_ada', 'livedocuments.app', 'image/png', 1, 1, 1, 'x', 1)`,
      )
      .run();
    clearMediaOwnersForTests();
    const res = await call('GET', '/api/images');
    const { images } = await res.json<{ images: { id: string }[] }>();
    expect(images.map((i) => i.id).sort()).toEqual(['from-docs', id].sort());
    expect(images[0]).not.toHaveProperty('app');
    const before = media.calls.length;
    expect((await call('GET', '/api/images/from-docs')).status).not.toBe(200);
    expect(media.calls.slice(before)).toEqual(['GET /app/images/from-docs/bytes']);
  });

  it('refuses an unsupported type or an oversize file without calling the service', async () => {
    const svg = await upload(PNG, {}, { 'Content-Type': 'image/svg+xml' });
    expect(svg.status).toBe(415);
    const big = await call(
      'POST',
      '/api/images',
      {},
      {
        headers: { 'Content-Type': 'image/png', 'Content-Length': String(11 * 1024 * 1024) },
        body: PNG,
      },
    );
    expect(big.status).toBe(413);
    expect(media.calls).toEqual([]);
  });

  it("passes the service's refusals on: a full gallery, bytes that aren't the declared type", async () => {
    await uploaded();
    media.env.IMAGE_MAX_BYTES_PER_OWNER = '1';
    const full = await upload(OTHER_PNG);
    expect(full.status).toBe(403);
    expect(await full.json()).toMatchObject({ error: 'gallery_full', reason: 'bytes', limit: 1 });
    delete media.env.IMAGE_MAX_BYTES_PER_OWNER;
    const fake = await upload(new Uint8Array([1, 2, 3, 4]), { owner: 'user_bob' });
    expect(fake.status).toBe(415);
  });

  it('keeps the tool an API token names for its upload, and never an editor’s', async () => {
    const res = await upload(PNG, { token: { id: 'tok-1' } }, { 'X-Image-Source': 'mcp' });
    const made: { image: { source?: string } } = await res.json();
    expect(made.image.source).toBe('mcp');
    const editor = await upload(OTHER_PNG, {}, { 'X-Image-Source': 'mcp' });
    const edited: { image: { source?: string } } = await editor.json();
    expect(edited.image.source).toBeUndefined();
    const listed = await (
      await call('GET', '/api/images')
    ).json<{
      images: { source?: string }[];
    }>();
    expect(listed.images.map((i) => i.source ?? null).sort()).toEqual(['mcp', null]);
  });

  describe('the hash-only dedupe shortcut', () => {
    const probe = (opts: Opts) => upload(new Uint8Array([0]), opts, { 'X-Image-Sha256': sha });
    let sha = '';
    beforeEach(async () => {
      const digest = await crypto.subtle.digest('SHA-256', PNG);
      sha = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    });

    it("answers the owner's own editor from the hash alone", async () => {
      const id = await uploaded();
      const res = await probe({});
      expect(await res.json()).toMatchObject({ image: { id }, deduped: true });
    });

    it.each([
      [
        'a workbench session',
        { workbench: { documentId: 'd1', ownerId: 'user_ada', sessionId: 's1' } },
      ],
      ['an API token', { token: { id: 'tok-1' } }],
    ])('never answers %s from the hash alone', async (_label, opts) => {
      const id = await uploaded();
      const res = await probe(opts);
      expect(res.status).toBe(415);
      expect(JSON.stringify(await res.json())).not.toContain(id);
    });
  });

  describe('the byte read', () => {
    it('serves the owner, privately and with the stored type', async () => {
      const id = await uploaded();
      const res = await call('GET', `/api/images/${id}`);
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('image/png');
      expect(res.headers.get('Cache-Control')).toBe('private, max-age=31536000, immutable');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
    });

    it('404s an unknown image, and remembers so without asking again', async () => {
      expect((await call('GET', '/api/images/nope')).status).toBe(404);
      expect((await call('GET', '/api/images/nope')).status).toBe(404);
      expect(media.calls).toEqual(['GET /app/images/nope']);
    });

    it('404s a non-owner with no document to read it through', async () => {
      const id = await uploaded();
      expect((await call('GET', `/api/images/${id}`, { owner: 'user_bob' })).status).toBe(404);
    });

    it('serves a reader of a document that places the image and may serve it', async () => {
      const id = await uploaded();
      liveDoc(db.sql, 'd1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
      resolveDocumentGrant.mockResolvedValue(VIEW);
      const res = await call('GET', `/api/images/${id}?d=d1`, { owner: 'visitor' });
      expect(res.status).toBe(200);
    });

    it('serves an image uploaded in another app, asking the service whose it is', async () => {
      media.sql
        .prepare(
          `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
           VALUES ('from-docs', 'user_ada', 'livedocuments.app', 'image/png', 16, 4, 3, 'x', 1)`,
        )
        .run();
      media.objects.set('from-docs', { bytes: PNG, contentType: 'image/png' });
      liveDoc(db.sql, 'd1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', 'from-docs'), 0);
      resolveDocumentGrant.mockResolvedValue(VIEW);
      const res = await call('GET', '/api/images/from-docs?d=d1', { owner: 'visitor' });
      expect(res.status).toBe(200);
    });

    it('404s a readable document that places the image but may not serve it', async () => {
      const id = await uploaded();
      liveDoc(db.sql, 'd2', 'user_mallory');
      await upsertTab(db.env, 'd2', tabWith('t2', id), 0);
      resolveDocumentGrant.mockResolvedValue(VIEW);
      const res = await call('GET', `/api/images/${id}?d=d2`, { owner: 'visitor' });
      expect(res.status).toBe(404);
    });

    // docs/specs/015-api/api.md: a Community post's link hidden or off the Community opens nothing, its images too.
    it("404s through a Community post's link once the post no longer opens the canvas", async () => {
      const id = await uploaded();
      const post = { code: 'POST', open: true };
      const asked: string[] = [];
      const env = {
        ...db.env,
        DOCUMENT_ROOM: {
          idFromName: (name: string) => name,
          get: () => ({
            servesImage: async () => true,
            community: async () => {
              asked.push('community');
              return post;
            },
          }),
        },
      } as unknown as Env;
      const read = (shareCode: string | null) => {
        resolveDocumentGrant.mockResolvedValue({ ...VIEW, shareCode });
        return call('GET', `/api/images/${id}?d=d1`, { owner: 'visitor', env });
      };
      expect((await read('POST')).status).toBe(200);
      post.open = false;
      expect((await read('POST')).status).toBe(404);
      // Another link of the canvas still reads; a read with no link never asks about the post.
      expect((await read('OTHER')).status).toBe(200);
      asked.length = 0;
      expect((await read(null)).status).toBe(200);
      expect(asked).toEqual([]);
    });

    // docs/specs/013-workspace/workbench-embeds.md: a workbench session reads images through its own document
    // only, never by owning them, so it cannot walk its owner's gallery by id.
    describe('under a workbench session', () => {
      const workbench = { scope: 'document', documentId: 'd1', ownerId: 'user_ada' };

      it('skips the owner shortcut and refuses any document but its own', async () => {
        const id = await uploaded();
        expect((await call('GET', `/api/images/${id}`, { workbench })).status).toBe(404);
        resolveDocumentGrant.mockResolvedValue(VIEW);
        expect((await call('GET', `/api/images/${id}?d=d2`, { workbench })).status).toBe(404);
        expect(resolveDocumentGrant).not.toHaveBeenCalled();
      });

      it('serves an image its own document serves', async () => {
        const id = await uploaded();
        liveDoc(db.sql, 'd1', 'user_ada');
        await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
        resolveDocumentGrant.mockResolvedValue(VIEW);
        expect((await call('GET', `/api/images/${id}?d=d1`, { workbench })).status).toBe(200);
      });
    });
  });

  // docs/specs/009-elements/images.md "Placement grants": a Participant's placement goes through the room, which
  // knows no person, so their editor claims the images it places; the canvas grants the caller's own.
  describe("a Participant's placement claim", () => {
    const PARTICIPATE = { item: 'd1', level: 'participate', tab: null };
    const EDIT = { item: 'd1', level: 'edit', tab: null };
    const claim = (ids: unknown, opts: Opts = {}, d = 'd1') =>
      call('POST', `/api/images/grants${d ? `?d=${d}` : ''}`, opts, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
    const read = (id: string, owner: string | null, d = 'd1') =>
      call('GET', `/api/images/${id}?d=${d}`, { owner });

    // Ada owns d1; Bob joined it as a Participant and placed his own picture.
    async function bobsPlacement(): Promise<string> {
      const id = await uploaded(PNG, { owner: 'user_bob' });
      liveDoc(db.sql, 'd1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
      return id;
    }

    it("shows a Participant's image to an Editor, a Viewer and a link guest once claimed", async () => {
      const id = await bobsPlacement();
      resolveDocumentGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(404);
      resolveDocumentGrant.mockResolvedValue(PARTICIPATE);
      const res = await claim([id], { owner: 'user_bob' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ granted: 1 });
      resolveDocumentGrant.mockResolvedValue(EDIT);
      expect((await read(id, 'user_ada')).status).toBe(200);
      resolveDocumentGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(200);
      expect((await read(id, null)).status).toBe(200);
    });

    it("claims a guest Participant's image, named as the service names guests", async () => {
      const id = await uploaded(PNG, { owner: 'guest-1' });
      liveDoc(db.sql, 'd1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
      resolveDocumentGrant.mockResolvedValue(PARTICIPATE);
      expect(await (await claim([id], { owner: 'guest-1' })).json()).toEqual({ granted: 1 });
      resolveDocumentGrant.mockResolvedValue(VIEW);
      expect((await read(id, null)).status).toBe(200);
    });

    it('refuses a Viewer, and grants nothing', async () => {
      const id = await bobsPlacement();
      resolveDocumentGrant.mockResolvedValue(VIEW);
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(403);
      expect((await read(id, 'user_cy')).status).toBe(404);
    });

    it('refuses a canvas in the Trash, and a caller the index lets in to nothing', async () => {
      const id = await bobsPlacement();
      resolveDocumentGrant.mockResolvedValue({ ...PARTICIPATE, trashed: true });
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(403);
      resolveDocumentGrant.mockResolvedValue(null);
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(404);
      resolveDocumentGrant.mockResolvedValue(new Response(null, { status: 401 }));
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(401);
      resolveDocumentGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(404);
    });

    it("grants only the caller's own images: never another person's, nor an unknown id", async () => {
      const others = await uploaded(PNG, { owner: 'user_mallory' });
      liveDoc(db.sql, 'd1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', others), 0);
      resolveDocumentGrant.mockResolvedValue(PARTICIPATE);
      expect(await (await claim([others, 'nope'], { owner: 'user_bob' })).json()).toEqual({
        granted: 0,
      });
      resolveDocumentGrant.mockResolvedValue(VIEW);
      expect((await read(others, 'user_cy')).status).toBe(404);
    });

    // Each canvas's grants live in its own object (one SQLite per Durable Object, which this test's single database
    // stands in for), so a claim reaches only the canvas it names, judged by Bob's level there.
    it('claims on the canvas it names only, at the level Bob holds there', async () => {
      const id = await uploaded(PNG, { owner: 'user_bob' });
      liveDoc(db.sql, 'd2', 'user_mallory');
      await upsertTab(db.env, 'd2', tabWith('t2', id), 0);
      resolveDocumentGrant.mockImplementation(async (_ctx: unknown, d: string) =>
        d === 'd1' ? PARTICIPATE : { ...VIEW, item: d },
      );
      expect((await claim([id], { owner: 'user_bob' }, 'd2')).status).toBe(403);
      expect(resolveDocumentGrant).toHaveBeenLastCalledWith(expect.anything(), 'd2');
      expect((await read(id, 'user_cy', 'd2')).status).toBe(404);
    });

    it('refuses a bad claim before asking the index', async () => {
      expect((await claim(['a'], { owner: null })).status).toBe(400);
      expect((await claim(['a'], { owner: 'user_bob' }, '')).status).toBe(400);
      expect((await claim([], { owner: 'user_bob' })).status).toBe(400);
      expect((await claim('a', { owner: 'user_bob' })).status).toBe(400);
      const workbench = { scope: 'document', documentId: 'd1', ownerId: 'user_bob' };
      expect((await claim(['a'], { workbench })).status).toBe(404);
      expect(resolveDocumentGrant).not.toHaveBeenCalled();
    });
  });

  describe('usage', () => {
    const item = (
      id: string,
      title: string,
      ownerId = 'user_ada',
      trashedAt: number | null = null,
      app = 'livediagram',
    ) => ({
      id,
      title,
      ownerId,
      trashedAt,
      app,
    });
    const index = (items: Record<string, ReturnType<typeof item>>) =>
      indexFor.mockReturnValue({
        // One lookup for every document; the index leaves out the ones it has not.
        lookupItems: async (ids: string[]) => ({ items: ids.flatMap((id) => items[id] ?? []) }),
      });

    it("maps each image to the owner's documents that place it, once each, by name", async () => {
      mediaImages(media, 'user_ada', ['a', 'b']);
      const { createMediaClient } = await import('@liveworkspace/media');
      const client = createMediaClient({
        app: 'livediagram.app',
        key: db.env.MEDIA_KEY!,
        url: db.env.MEDIA_URL,
      });
      await client.syncRefs({
        documents: [
          { document: 'Z', images: ['a'] },
          { document: 'A', images: ['a', 'b'] },
          { document: 'theirs', images: ['a'] },
          { document: 'trashed', images: ['b'] },
        ],
      });
      index({
        Z: item('Z', 'Zebra'),
        A: item('A', 'Apple'),
        theirs: item('theirs', 'Theirs', 'user_bob'),
        trashed: item('trashed', 'Gone', 'user_ada', 1),
      });
      const res = await call('GET', '/api/images/usage');
      expect(await res.json()).toEqual({
        usage: {
          a: [
            { id: 'A', name: 'Apple', app: 'livediagram' },
            { id: 'Z', name: 'Zebra', app: 'livediagram' },
          ],
          // In the Trash: still a use, marked, since a restore would bring the picture back.
          b: [
            { id: 'A', name: 'Apple', app: 'livediagram' },
            { id: 'trashed', name: 'Gone', app: 'livediagram', trashed: true },
          ],
        },
        unchecked: [],
        library: [],
      });
    });

    // The owner's report: an image placed in a livedocuments document read "Not used" in this gallery, which lists
    // every app's images but counted only canvases.
    it("counts another app's items: the gallery lists every app's images", async () => {
      mediaImages(media, 'user_ada', ['a', 'b']);
      media.sql
        .prepare(
          `INSERT INTO refs (app, document, image_id) VALUES
             ('livedocuments.app', 'D', 'a'), ('livedesign.app', 'P', 'b'), ('livediagram.app', 'C', 'b')`,
        )
        .run();
      index({
        D: item('D', 'Brief', 'user_ada', null, 'livedocuments'),
        P: item('P', 'Poster', 'user_ada', null, 'livedesign'),
        C: item('C', 'Board'),
      });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {
          a: [{ id: 'D', name: 'Brief', app: 'livedocuments' }],
          b: [
            { id: 'C', name: 'Board', app: 'livediagram' },
            { id: 'P', name: 'Poster', app: 'livedesign' },
          ],
        },
        unchecked: [],
        library: [],
      });
    });

    // Work Tracker 1128: a picture only a Library item holds read "Not used", inviting its deletion.
    it('lists a picture only a Library item holds as held, apart from the documents', async () => {
      mediaImages(media, 'user_ada', ['a', 'b']);
      media.sql
        .prepare(
          `INSERT INTO refs (app, document, image_id) VALUES ('library', 'item1', 'a'), ('livediagram.app', 'C', 'b')`,
        )
        .run();
      index({ C: item('C', 'Board') });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: { b: [{ id: 'C', name: 'Board', app: 'livediagram' }] },
        unchecked: [],
        library: ['a'],
      });
    });

    it('marks an image unchecked, never unused, when the index lookup fails', async () => {
      mediaImages(media, 'user_ada', ['a']);
      media.sql
        .prepare(`INSERT INTO refs (app, document, image_id) VALUES ('livediagram.app', 'X', 'a')`)
        .run();
      indexFor.mockReturnValue({ lookupItems: vi.fn().mockRejectedValue(new Error('down')) });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: ['a'],
        library: [],
      });
    });

    it('answers unknown when the index cannot be reached at all', async () => {
      mediaImages(media, 'user_ada', ['a']);
      media.sql
        .prepare(`INSERT INTO refs (app, document, image_id) VALUES ('livediagram.app', 'X', 'a')`)
        .run();
      indexFor.mockReturnValue(null);
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: [],
        library: [],
        unknown: true,
      });
    });

    it('answers an empty map when nothing places them', async () => {
      indexFor.mockReturnValue({ lookupItems: vi.fn() });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: [],
        library: [],
      });
    });
  });

  // docs/specs/009-elements/images.md "Deleting an unused picture".
  describe('GET /api/images/unused', () => {
    const signedIn = { accountUserId: 'user_ada' };
    const unused = (query: string, opts: Opts = signedIn) =>
      call('GET', `/api/images/unused?${query}`, opts);

    // A picture only a kept snapshot names is used: the document's own report counts it, which the service leaves out,
    // and the editor reads only the live tabs, so a revert would bring it back broken (media.md "Unused after a
    // delete").
    it('keeps a picture only a kept snapshot of the document names', async () => {
      mediaImages(media, 'user_ada', ['free', 'kept']);
      db.sql
        .prepare(
          `INSERT INTO snapshots (id, item_id, kind, bytes, chunks, created_at)
           VALUES ('s1', 'd1', 'manual', 1, 1, 1)`,
        )
        .run();
      db.sql
        .prepare(`INSERT INTO snapshot_chunks (snapshot_id, seq, data) VALUES ('s1', 0, ?)`)
        .run(JSON.stringify({ tabs: [{ elements: [{ type: 'image', imageId: 'kept' }] }] }));
      const res = await unused('d=d1&ids=free,kept');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ unused: ['free'] });
    });

    it('makes no offer when the document cannot say what it keeps', async () => {
      mediaImages(media, 'user_ada', ['free']);
      const room = { retainedImages: () => Promise.reject(new Error('room down')) };
      const env = {
        ...db.env,
        DOCUMENT_ROOM: { idFromName: (id: string) => id, get: () => room },
      } as unknown as Env;
      expect((await unused('d=d1&ids=free', { ...signedIn, env })).status).toBe(503);
    });

    it("answers the caller's own pictures nothing but the asking document uses, in any app", async () => {
      mediaImages(media, 'user_ada', ['own', 'free', 'elsewhere', 'held']);
      mediaImages(media, 'user_bob', ['theirs']);
      const refs = media.sql.prepare('INSERT INTO refs (app, document, image_id) VALUES (?, ?, ?)');
      refs.run('livediagram.app', 'd1', 'own');
      refs.run('livedesign.app', 'p1', 'elsewhere');
      refs.run('library', 'item-1', 'held');
      const res = await unused('d=d1&ids=own,free,elsewhere,held,theirs,missing');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ unused: ['free', 'own'] });
    });

    it('refuses a guest, an API token, a workbench session and no caller', async () => {
      mediaImages(media, 'user_ada', ['a']);
      expect((await unused('d=d1&ids=a', { accountUserId: null })).status).toBe(403);
      expect((await unused('d=d1&ids=a', { ...signedIn, token: { id: 't1' } })).status).toBe(403);
      const workbench = { scope: 'workspace', ownerId: 'user_ada' };
      expect((await unused('d=d1&ids=a', { ...signedIn, workbench })).status).toBe(403);
      expect((await unused('d=d1&ids=a', { owner: null, accountUserId: null })).status).toBe(400);
    });

    it('refuses a missing document or a malformed list', async () => {
      expect((await unused('ids=a')).status).toBe(400);
      expect((await unused(`d=${'d'.repeat(201)}&ids=a`)).status).toBe(400);
      expect((await unused('d=d1')).status).toBe(400);
      expect((await unused('d=d1&ids=a,,b')).status).toBe(400);
    });

    it('passes on a service that cannot answer', async () => {
      const env = { ...db.env, MEDIA_KEY: 'wrong' } as Env;
      expect((await unused('d=d1&ids=a', { ...signedIn, env })).status).toBe(503);
    });
  });

  describe('DELETE', () => {
    it("refuses another owner's image", async () => {
      const id = await uploaded();
      expect((await call('DELETE', `/api/images/${id}`, { owner: 'user_bob' })).status).toBe(403);
      expect(media.objects.has(id)).toBe(true);
    });

    it("deletes the owner's image from the service and forgets it here", async () => {
      const id = await uploaded();
      const res = await call('DELETE', `/api/images/${id}`);
      expect(await res.json()).toEqual({ ok: true });
      expect(media.objects.has(id)).toBe(false);
      expect((await call('GET', `/api/images/${id}`)).status).toBe(404);
    });

    it('is idempotent: ok when the image is already gone', async () => {
      expect(await (await call('DELETE', '/api/images/gone')).json()).toEqual({ ok: true });
    });
  });
});

// A file's own name rides a header, percent-encoded by the editor: a header is Latin-1 only.
describe('originalNameOf', () => {
  it('decodes an encoded name, keeps an older raw one, and caps the length', () => {
    const screenshot = 'Screenshot 2026-10-10 at 9.41.02 AM.png';
    expect(originalNameOf(encodeURIComponent(screenshot))).toBe(screenshot);
    expect(originalNameOf(encodeURIComponent('diagram 図 😀.png'))).toBe('diagram 図 😀.png');
    expect(originalNameOf('100% done.png')).toBe('100% done.png');
    expect(originalNameOf(null)).toBeNull();
    expect(Array.from(originalNameOf(encodeURIComponent('😀'.repeat(500)))!)).toHaveLength(
      ORIGINAL_NAME_MAX,
    );
  });
});
