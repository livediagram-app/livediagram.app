import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mediaGuestOwner } from '@liveworkspace/media';
import { makeTestRouteContext } from './test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor, type TestMediaService } from '../test-media-service';
import { mediaImages, tabWith } from '../db/test-image-fixtures';
import { upsertTab } from '../db/tabs';
import type { Env } from '../types';

// handleImages over the real media service (liveworkspace/docs/specs/006-media/media.md), in this process: the gallery,
// uploads and deletes go to it, and the byte read keeps this api's own policy (docs/specs/009-elements/images.md):
// the image's owner, OR a reader of a design (the index's grant) that places the image and may serve it, as the
// design's own store answers.

const { resolveDesignGrant } = vi.hoisted(() => ({ resolveDesignGrant: vi.fn() }));
vi.mock('./design-grant', () => ({ resolveDesignGrant }));

// The index as the caller reaches it, for the Gallery's usage names.
const { clientFor } = vi.hoisted(() => ({ clientFor: vi.fn() }));
vi.mock('./index-adapters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./index-adapters')>()),
  clientFor,
}));

// The index's grant to read a design, the whole design or one tab of it.
const viewGrant = (tab: string | null = null) => ({ level: 'view', tab });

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
  resolveDesignGrant.mockReset();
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

const mirror = () =>
  db.sql.prepare('SELECT image_id, owner_id FROM image_owners ORDER BY image_id').all() as {
    image_id: string;
    owner_id: string;
  }[];

function start(id: string, owner: string) {
  db.sql
    .prepare(
      'INSERT INTO test_designs (id, owner_id, name, saved_at, created_at) VALUES (?, ?, ?, 1, 1)',
    )
    .run(id, owner, id);
}

describe('handleImages', () => {
  it('503 without the media service (deployment without MEDIA_KEY)', async () => {
    const env = { ...db.env, MEDIA_KEY: undefined } as Env;
    expect((await call('GET', '/api/images', { env })).status).toBe(503);
  });

  it('400 listing the gallery with no owner', async () => {
    expect((await call('GET', '/api/images', { owner: null })).status).toBe(400);
  });

  it('uploads to the service and dedupes the same bytes', async () => {
    const first = await upload(PNG);
    expect(first.status).toBe(200);
    const body = await first.json<{ image: Record<string, unknown>; deduped: boolean }>();
    expect(body.deduped).toBe(false);
    expect(body.image).toMatchObject({ contentType: 'image/png', width: 4, height: 3 });
    expect(body.image).not.toHaveProperty('app');
    const again = await (await upload(PNG)).json<{ image: { id: string }; deduped: boolean }>();
    expect(again).toMatchObject({ image: { id: body.image.id }, deduped: true });
  });

  it("keeps a guest's id in this api: the service holds the guest's images under a hash", async () => {
    const id = await uploaded(PNG, { owner: 'guest-1' });
    const owners = media.sql.prepare('SELECT owner FROM images').all() as { owner: string }[];
    expect(owners).toEqual([{ owner: await mediaGuestOwner('livedesign.app', 'guest-1') }]);
    // The guest reads their own image back by their own id.
    expect((await call('GET', `/api/images/${id}`, { owner: 'guest-1' })).status).toBe(200);
  });

  it('lists the gallery from every app', async () => {
    const id = await uploaded();
    media.sql
      .prepare(
        `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES ('from-docs', 'user_ada', 'livedesigns.app', 'image/png', 1, 1, 1, 'x', 1)`,
      )
      .run();
    const res = await call('GET', '/api/images');
    const { images } = await res.json<{ images: { id: string }[] }>();
    expect(images.map((i) => i.id).sort()).toEqual(['from-docs', id].sort());
    expect(images[0]).not.toHaveProperty('app');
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
        { workbench: { designId: 'd1', ownerId: 'user_ada', sessionId: 's1' } },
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

    it('404s a non-owner with no design to read it through', async () => {
      const id = await uploaded();
      expect((await call('GET', `/api/images/${id}`, { owner: 'user_bob' })).status).toBe(404);
    });

    it('serves a reader of a design that places the image and may serve it', async () => {
      const id = await uploaded();
      start('d1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
      resolveDesignGrant.mockResolvedValue(viewGrant());
      const res = await call('GET', `/api/images/${id}?d=d1`, { owner: 'visitor' });
      expect(res.status).toBe(200);
    });

    it('serves an image uploaded in another app, asking the service whose it is', async () => {
      media.sql
        .prepare(
          `INSERT INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
           VALUES ('from-docs', 'user_ada', 'livedesigns.app', 'image/png', 16, 4, 3, 'x', 1)`,
        )
        .run();
      media.objects.set('from-docs', { bytes: PNG, contentType: 'image/png' });
      start('d1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', 'from-docs'), 0);
      resolveDesignGrant.mockResolvedValue(viewGrant());
      const res = await call('GET', '/api/images/from-docs?d=d1', { owner: 'visitor' });
      expect(res.status).toBe(200);
      // The design learnt whose it is the first time it judged it.
      expect(mirror()).toEqual([{ image_id: 'from-docs', owner_id: 'user_ada' }]);
    });

    it('404s a readable design that places the image but may not serve it', async () => {
      const id = await uploaded();
      start('d2', 'user_mallory');
      await upsertTab(db.env, 'd2', tabWith('t2', id), 0);
      resolveDesignGrant.mockResolvedValue(viewGrant());
      const res = await call('GET', `/api/images/${id}?d=d2`, { owner: 'visitor' });
      expect(res.status).toBe(404);
    });

    // docs/specs/009-elements/images.md "Readers": a Community post's link hidden or off the Community opens nothing,
    // its images too.
    it("404s through a Community post's link once the post no longer opens the design", async () => {
      const id = await uploaded();
      const post = { code: 'POST', open: true };
      const asked: string[] = [];
      const env = {
        ...db.env,
        DESIGN_ROOM: {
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
        resolveDesignGrant.mockResolvedValue({
          ...{ item: 'd1', level: 'view', tab: null },
          shareCode,
        });
        return call('GET', `/api/images/${id}?d=d1`, { owner: 'visitor', env });
      };
      expect((await read('POST')).status).toBe(200);
      post.open = false;
      expect((await read('POST')).status).toBe(404);
      // Another link of the design still reads; a read with no link never asks about the post.
      expect((await read('OTHER')).status).toBe(200);
      asked.length = 0;
      expect((await read(null)).status).toBe(200);
      expect(asked).toEqual([]);
    });

    // docs/specs/013-workspace/workbench-embeds.md: a workbench session reads images through its own design
    // only, never by owning them, so it cannot walk its owner's gallery by id.
    describe('under a workbench session', () => {
      const workbench = { scope: 'design', designId: 'd1', ownerId: 'user_ada' };

      it('skips the owner shortcut and refuses any design but its own', async () => {
        const id = await uploaded();
        expect((await call('GET', `/api/images/${id}`, { workbench })).status).toBe(404);
        resolveDesignGrant.mockResolvedValue(viewGrant());
        expect((await call('GET', `/api/images/${id}?d=d2`, { workbench })).status).toBe(404);
        expect(resolveDesignGrant).not.toHaveBeenCalled();
      });

      it('serves an image its own design serves', async () => {
        const id = await uploaded();
        start('d1', 'user_ada');
        await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
        resolveDesignGrant.mockResolvedValue(viewGrant());
        expect((await call('GET', `/api/images/${id}?d=d1`, { workbench })).status).toBe(200);
      });
    });
  });

  // docs/specs/009-elements/images.md "Placement grants": a Participant's placement goes through the room, which
  // knows no person, so their editor claims the images it places; the design grants the caller's own.
  describe("a Participant's placement claim", () => {
    const VIEW = { item: 'd1', level: 'view', tab: null };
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
      start('d1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
      return id;
    }

    it("shows a Participant's image to an Editor, a Viewer and a link guest once claimed", async () => {
      const id = await bobsPlacement();
      resolveDesignGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(404);
      resolveDesignGrant.mockResolvedValue(PARTICIPATE);
      const res = await claim([id], { owner: 'user_bob' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ granted: 1 });
      resolveDesignGrant.mockResolvedValue(EDIT);
      expect((await read(id, 'user_ada')).status).toBe(200);
      resolveDesignGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(200);
      expect((await read(id, null)).status).toBe(200);
    });

    it("claims a guest Participant's image, named as the service names guests", async () => {
      const id = await uploaded(PNG, { owner: 'guest-1' });
      start('d1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', id), 0);
      resolveDesignGrant.mockResolvedValue(PARTICIPATE);
      expect(await (await claim([id], { owner: 'guest-1' })).json()).toEqual({ granted: 1 });
      resolveDesignGrant.mockResolvedValue(VIEW);
      expect((await read(id, null)).status).toBe(200);
    });

    it('refuses a Viewer, and grants nothing', async () => {
      const id = await bobsPlacement();
      resolveDesignGrant.mockResolvedValue(VIEW);
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(403);
      expect((await read(id, 'user_cy')).status).toBe(404);
    });

    it('refuses a design in the Trash, and a caller the index lets in to nothing', async () => {
      const id = await bobsPlacement();
      resolveDesignGrant.mockResolvedValue({ ...PARTICIPATE, trashed: true });
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(403);
      resolveDesignGrant.mockResolvedValue(null);
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(404);
      resolveDesignGrant.mockResolvedValue(new Response(null, { status: 401 }));
      expect((await claim([id], { owner: 'user_bob' })).status).toBe(401);
      resolveDesignGrant.mockResolvedValue(VIEW);
      expect((await read(id, 'user_cy')).status).toBe(404);
    });

    it("grants only the caller's own images: never another person's, nor an unknown id", async () => {
      const others = await uploaded(PNG, { owner: 'user_mallory' });
      start('d1', 'user_ada');
      await upsertTab(db.env, 'd1', tabWith('t1', others), 0);
      resolveDesignGrant.mockResolvedValue(PARTICIPATE);
      expect(await (await claim([others, 'nope'], { owner: 'user_bob' })).json()).toEqual({
        granted: 0,
      });
      resolveDesignGrant.mockResolvedValue(VIEW);
      expect((await read(others, 'user_cy')).status).toBe(404);
    });

    // Each design's grants live in its own object (one SQLite per Durable Object, which this test's single database
    // stands in for), so a claim reaches only the design it names, judged by Bob's level there.
    it('claims on the design it names only, at the level Bob holds there', async () => {
      const id = await uploaded(PNG, { owner: 'user_bob' });
      start('d2', 'user_mallory');
      await upsertTab(db.env, 'd2', tabWith('t2', id), 0);
      resolveDesignGrant.mockImplementation(async (_ctx: unknown, d: string) =>
        d === 'd1' ? PARTICIPATE : { ...VIEW, item: d },
      );
      expect((await claim([id], { owner: 'user_bob' }, 'd2')).status).toBe(403);
      expect(resolveDesignGrant).toHaveBeenLastCalledWith(expect.anything(), 'd2');
      expect((await read(id, 'user_cy', 'd2')).status).toBe(404);
    });

    it('refuses a bad claim before asking the index', async () => {
      expect((await claim(['a'], { owner: null })).status).toBe(400);
      expect((await claim(['a'], { owner: 'user_bob' }, '')).status).toBe(400);
      expect((await claim([], { owner: 'user_bob' })).status).toBe(400);
      expect((await claim('a', { owner: 'user_bob' })).status).toBe(400);
      const workbench = { scope: 'design', designId: 'd1', ownerId: 'user_bob' };
      expect((await claim(['a'], { workbench })).status).toBe(404);
      expect(resolveDesignGrant).not.toHaveBeenCalled();
    });
  });

  describe('usage', () => {
    // Images the owner keeps in the service, and the items, in any app, that place them.
    const placed = (refs: [app: string, document: string, image: string][]) => {
      const image = media.sql.prepare(
        `INSERT OR IGNORE INTO images (id, owner, app, content_type, byte_size, width, height, sha256, created_at)
         VALUES (?, 'user_ada', 'livedesign.app', 'image/png', 4, 1, 1, ?, 1)`,
      );
      const ref = media.sql.prepare('INSERT INTO refs VALUES (?, ?, ?)');
      for (const [app, document, id] of refs) {
        image.run(id, `sha-${id}`);
        ref.run(app, document, id);
      }
    };
    const index = (items: Record<string, { title: string; app: string; trashedAt?: number }>) =>
      clientFor.mockReturnValue({
        // One lookup for every design; the index leaves out the ones it has not.
        lookupItems: async (ids: string[]) => ({
          items: ids.flatMap((id) => {
            const found = items[id];
            return found ? [{ id, trashedAt: null, ...found }] : [];
          }),
        }),
      });

    // An image placed only in a livedocuments document read "Not used": the gallery lists every app's images but
    // counted only designs.
    it("names each image's items in every app, by name", async () => {
      placed([
        ['livedesign.app', 'P', 'a'],
        ['livedocuments.app', 'D', 'a'],
        ['livedocuments.app', 'gone', 'b'],
        ['livediagram.app', 'T', 'b'],
      ]);
      index({
        P: { title: 'Poster', app: 'livedesign' },
        D: { title: 'Brief', app: 'livedocuments' },
        T: { title: 'Board', app: 'livediagram', trashedAt: 1 },
      });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {
          a: [
            { id: 'D', name: 'Brief', app: 'livedocuments' },
            { id: 'P', name: 'Poster', app: 'livedesign' },
          ],
          // In the Trash: still a use, marked, since a restore would bring the picture back.
          b: [{ id: 'T', name: 'Board', app: 'livediagram', trashed: true }],
        },
        unchecked: [],
        library: [],
      });
    });

    it('marks an image unchecked, never unused, when the index lookup fails', async () => {
      placed([['livedesign.app', 'P', 'a']]);
      clientFor.mockReturnValue({ lookupItems: vi.fn().mockRejectedValue(new Error('down')) });
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: ['a'],
        library: [],
      });
    });

    it('answers an empty map, without the index, when nothing places them', async () => {
      expect(await (await call('GET', '/api/images/usage')).json()).toEqual({
        usage: {},
        unchecked: [],
        library: [],
      });
      expect(clientFor).not.toHaveBeenCalled();
    });
  });

  // docs/specs/009-elements/images.md "Deleting an unused picture".
  describe('GET /api/images/unused', () => {
    const signedIn = { accountUserId: 'user_ada' };
    const unused = (query: string, opts: Opts = signedIn) =>
      call('GET', `/api/images/unused?${query}`, opts);

    // A picture only a kept snapshot names is used: the design's own report counts it, which the service leaves out,
    // and the editor reads only the live tabs, so a revert would bring it back broken (media.md "Unused after a
    // delete").
    it('keeps a picture only a kept snapshot of the design names', async () => {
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

    it('makes no offer when the design cannot say what it keeps', async () => {
      mediaImages(media, 'user_ada', ['free']);
      const room = { retainedImages: () => Promise.reject(new Error('room down')) };
      const env = {
        ...db.env,
        DESIGN_ROOM: { idFromName: (id: string) => id, get: () => room },
      } as unknown as Env;
      expect((await unused('d=d1&ids=free', { ...signedIn, env })).status).toBe(503);
    });

    it("answers the caller's own pictures nothing but the asking design uses, in any app", async () => {
      mediaImages(media, 'user_ada', ['own', 'free', 'elsewhere', 'held']);
      mediaImages(media, 'user_bob', ['theirs']);
      const refs = media.sql.prepare('INSERT INTO refs VALUES (?, ?, ?)');
      refs.run('livedesign.app', 'd1', 'own');
      refs.run('livediagram.app', 'p1', 'elsewhere');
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

    it('refuses a missing design or a malformed list', async () => {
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
