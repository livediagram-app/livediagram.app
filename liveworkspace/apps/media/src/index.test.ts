// The Worker over HTTP (liveworkspace/docs/specs/006-media/media.md "The API"): each app behind its own key, uploads and
// what they refuse, the gallery across apps, the bytes, references and owners.
import type {
  MediaImageResponse,
  MediaListResponse,
  MediaMergeResponse,
  MediaUploadResponse,
  MediaUsageResponse,
} from '@liveworkspace/media';
import { unavailableD1 } from '@liveworkspace/api-kit/testing/unavailable-d1';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { UNUSED_SQL } from './images';
import type { Env } from './env';
import { testDb, type TestDb } from './test-sqlite-d1';

const BASE = 'https://liveworkspace.app/api/media';

let db: TestDb;
beforeEach(() => {
  db = testDb();
});

const call = (path: string, init: RequestInit = {}, env: Env = db.env) =>
  worker.fetch(new Request(`${BASE}${path}`, init), env);

const asApp = (path: string, init: RequestInit = {}, app = 'livediagram.app', key = 'ld-key') =>
  call(path, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'X-Media-App': app, ...init.headers },
  });
const asDesign = (path: string, init: RequestInit = {}) =>
  asApp(path, init, 'livedesign.app', 'lds-key');

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (seed: number, size = 32) =>
  new Uint8Array([...PNG_SIGNATURE, ...Array.from({ length: size }, (_, i) => (seed + i) % 256)]);

// A JPEG with an Exif segment (APP1) carrying a marker string the stored copy must not keep.
const segment = (marker: number, payload: number[]) => {
  const len = payload.length + 2;
  return [0xff, marker, (len >> 8) & 0xff, len & 0xff, ...payload];
};
const SECRET = [...new TextEncoder().encode('GPS-SECRET')];
const jpeg = () =>
  new Uint8Array([
    0xff,
    0xd8,
    ...segment(0xe1, SECRET),
    ...segment(0xdb, [0, 1, 2, 3]),
    ...segment(0xda, [0, 1, 2]),
    0x11,
    0x22,
    0xff,
    0xd9,
  ]);

const sha256 = async (bytes: Uint8Array) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

type UploadInit = {
  owner?: string;
  type?: string;
  width?: number;
  height?: number;
  name?: string;
  sha?: string;
  document?: string;
  source?: string;
};
const upload = (bytes: Uint8Array, init: UploadInit = {}, as = asApp) =>
  as(`/app/images?owner=${init.owner ?? 'user_1'}`, {
    method: 'POST',
    headers: {
      'Content-Type': init.type ?? 'image/png',
      'Content-Length': String(bytes.byteLength),
      'X-Image-Width': String(init.width ?? 40),
      'X-Image-Height': String(init.height ?? 30),
      ...(init.name ? { 'X-Image-Original-Name': encodeURIComponent(init.name) } : {}),
      ...(init.sha ? { 'X-Image-Sha256': init.sha } : {}),
      ...(init.document ? { 'X-Media-Document': init.document } : {}),
      ...(init.source ? { 'X-Image-Source': init.source } : {}),
    },
    body: bytes,
  });

const uploaded = async (bytes: Uint8Array, init: UploadInit = {}, as = asApp) => {
  const res = await upload(bytes, init, as);
  expect(res.status).toBe(200);
  return (await res.json()) as MediaUploadResponse;
};

describe('who may call', () => {
  it('turns away a caller without its app key', async () => {
    expect((await call('/app/images?owner=user_1')).status).toBe(401);
    expect((await asApp('/app/images?owner=user_1', {}, 'livediagram.app', 'wrong')).status).toBe(
      401,
    );
    // A key speaks only for its own app.
    expect((await asApp('/app/images?owner=user_1', {}, 'livedesign.app', 'ld-key')).status).toBe(
      401,
    );
    // An app given no key can't use the service at all.
    expect((await asApp('/app/images?owner=user_1', {}, 'liveplanner.app', '')).status).toBe(401);
  });

  it('answers nothing outside its API, or at all when switched off', async () => {
    const res = await worker.fetch(new Request('https://liveworkspace.app/api/other'), db.env);
    expect(res.status).toBe(404);
    const disabled = await call(
      '/app/images?owner=user_1',
      { headers: { Authorization: 'Bearer ld-key', 'X-Media-App': 'livediagram.app' } },
      { ...db.env, MEDIA_ENABLED: 'off' },
    );
    expect(disabled.status).toBe(404);
  });

  it('answers 503 without a bucket', async () => {
    const res = await call(
      '/app/images?owner=user_1',
      { headers: { Authorization: 'Bearer ld-key', 'X-Media-App': 'livediagram.app' } },
      { ...db.env, MEDIA: undefined },
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'media_unavailable' });
  });
});

describe('uploads', () => {
  it('stores a picture and lists it in the owner gallery, newest first', async () => {
    const first = await uploaded(png(1), { name: 'Screen shot 1.png' });
    expect(first.deduped).toBe(false);
    expect(first.image).toMatchObject({
      contentType: 'image/png',
      width: 40,
      height: 30,
      originalName: 'Screen shot 1.png',
      app: 'livediagram.app',
    });
    const second = await uploaded(png(2));
    db.sql
      .prepare('UPDATE images SET created_at = created_at - 1000 WHERE id = ?')
      .run(first.image.id);
    const list = (await (await asApp('/app/images?owner=user_1')).json()) as MediaListResponse;
    expect(list.images.map((i) => i.id)).toEqual([second.image.id, first.image.id]);
    expect(db.objects.has(first.image.id)).toBe(true);
    // Another owner sees none of it.
    const other = (await (await asApp('/app/images?owner=user_2')).json()) as MediaListResponse;
    expect(other.images).toEqual([]);
  });

  it('answers the same bytes from the same owner with the one image, in any app', async () => {
    const first = await uploaded(png(1));
    const again = await uploaded(png(1), {}, asDesign);
    expect(again).toEqual({ image: first.image, deduped: true });
    expect(db.objects.size).toBe(1);
    // A different owner with the same bytes gets their own.
    const theirs = await uploaded(png(1), { owner: 'user_2' });
    expect(theirs.image.id).not.toBe(first.image.id);
  });

  it('keeps the tool a new image came from, and never changes a deduped one', async () => {
    const mine = await uploaded(png(1));
    expect(mine.image.source).toBeUndefined();
    // The same bytes again from the MCP: the person's image, still theirs alone.
    expect((await uploaded(png(1), { source: 'mcp' })).image.source).toBeUndefined();
    const made = await uploaded(png(2), { source: 'mcp' });
    expect(made.image.source).toBe('mcp');
    expect((await uploaded(png(3), { source: 'cli' })).image.source).toBe('cli');
    // Anything else is a person's upload.
    expect((await uploaded(png(4), { source: 'ai' })).image.source).toBeUndefined();
    const list = (await (await asApp('/app/images?owner=user_1')).json()) as MediaListResponse;
    expect(list.images.find((i) => i.id === made.image.id)?.source).toBe('mcp');
  });

  it('answers a known hash without reading the body', async () => {
    const first = await uploaded(png(1));
    const res = await upload(png(9), { sha: await sha256(png(1)) });
    expect(await res.json()).toEqual({ image: first.image, deduped: true });
  });

  it('refuses what is not an accepted picture', async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect((await upload(svg, { type: 'image/svg+xml' })).status).toBe(415);
    // A declared PNG that is really an SVG.
    const smuggled = await upload(svg, { type: 'image/png' });
    expect(smuggled.status).toBe(415);
    expect(await smuggled.json()).toMatchObject({ error: 'unsupported_type' });
    // A JPEG declared as a PNG.
    expect((await upload(jpeg(), { type: 'image/png' })).status).toBe(415);
    expect(db.objects.size).toBe(0);
  });

  it('stores a PDF 0 by 0, keeps it out of the gallery, and lists it for the export', async () => {
    const pdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF');
    const picture = await uploaded(png(1));
    const file = await uploaded(pdf, { type: 'application/pdf', name: 'Quote.pdf', width: 9 });
    expect(file.image).toMatchObject({
      contentType: 'application/pdf',
      width: 0,
      height: 0,
      originalName: 'Quote.pdf',
    });
    // No dimensions needed for a PDF.
    const bare = new TextEncoder().encode('%PDF-1.4\nanother');
    expect((await uploaded(bare, { type: 'application/pdf', width: 0, height: 0 })).deduped).toBe(
      false,
    );
    const list = (await (await asApp('/app/images?owner=user_1')).json()) as MediaListResponse;
    expect(list.images.map((i) => i.id)).toEqual([picture.image.id]);
    const exported = await call(
      '/app/images?owner=user_1',
      { headers: { Authorization: 'Bearer export-key', 'X-Media-App': 'export' } },
      { ...db.env, MEDIA_KEY_EXPORT: 'export-key' },
    );
    const all = (await exported.json()) as MediaListResponse;
    expect(all.images.map((i) => i.contentType).sort()).toEqual([
      'application/pdf',
      'application/pdf',
      'image/png',
    ]);
    const bytes = await asApp(`/app/images/${file.image.id}/bytes`);
    expect(bytes.headers.get('Content-Type')).toBe('application/pdf');
    expect(bytes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(bytes.headers.get('Content-Disposition')).toBe('attachment');
    expect(bytes.headers.get('Content-Security-Policy')).toBe('sandbox');
    const pictureBytes = await asApp(`/app/images/${picture.image.id}/bytes`);
    expect(pictureBytes.headers.get('Content-Disposition')).toBeNull();
    expect(pictureBytes.headers.get('Content-Security-Policy')).toBeNull();
  });

  it('refuses a declared PDF that is not one, and a PDF declared as a picture', async () => {
    const pdf = new TextEncoder().encode('%PDF-1.7\nbody');
    const fake = await upload(new TextEncoder().encode('<html>not a pdf</html>'), {
      type: 'application/pdf',
    });
    expect(fake.status).toBe(415);
    expect(await fake.json()).toMatchObject({
      acceptedTypes: expect.arrayContaining(['application/pdf', 'image/png']),
    });
    expect((await upload(pdf, { type: 'image/png' })).status).toBe(415);
    expect((await upload(png(1), { type: 'application/pdf' })).status).toBe(415);
    expect((await upload(pdf, { type: 'application/msword' })).status).toBe(415);
    expect(db.objects.size).toBe(0);
  });

  it('refuses a file over the cap and an upload with no size or dimensions', async () => {
    const big = await asApp('/app/images?owner=user_1', {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(11 * 1024 * 1024),
        'X-Image-Width': '1',
        'X-Image-Height': '1',
      },
      body: png(1),
    });
    expect(big.status).toBe(413);
    expect((await upload(png(1), { width: 0 })).status).toBe(400);
    expect((await upload(png(1), { owner: '' })).status).toBe(400);
  });

  it('strips a JPEG of its metadata before storing it', async () => {
    const { image } = await uploaded(jpeg(), { type: 'image/jpeg' });
    const stored = db.objects.get(image.id)!.bytes;
    expect(new TextDecoder().decode(stored)).not.toContain('GPS-SECRET');
    expect(image.byteSize).toBe(stored.byteLength);
    // Uploading the same file again still dedupes, on the hash of the file as picked.
    expect((await uploaded(jpeg(), { type: 'image/jpeg' })).deduped).toBe(true);
  });

  it('holds each owner to the byte cap across every app, never to a count', async () => {
    // Three 40-byte images fill 120 bytes; how many there are never matters (owner, 2026-12-06).
    const capped = { ...db.env, IMAGE_MAX_BYTES_PER_OWNER: '120' };
    const send = async (seed: number, sha?: boolean) =>
      call(
        '/app/images?owner=user_1',
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ld-key',
            'X-Media-App': 'livediagram.app',
            'Content-Type': 'image/png',
            'Content-Length': String(png(seed).byteLength),
            'X-Image-Width': '1',
            'X-Image-Height': '1',
            ...(sha ? { 'X-Image-Sha256': await sha256(png(seed)) } : {}),
          },
          body: png(seed),
        },
        capped,
      );
    expect((await send(1)).status).toBe(200);
    expect((await send(2)).status).toBe(200);
    expect((await send(3)).status).toBe(200);
    const full = await send(4);
    expect(full.status).toBe(403);
    expect(await full.json()).toEqual({
      error: 'gallery_full',
      reason: 'bytes',
      limit: 120,
      current: 120,
    });
    // A file the owner already has still answers by its hash: it adds nothing.
    expect((await send(1, true)).status).toBe(200);
  });
});

describe('reading', () => {
  it('serves the bytes to any app, naming the owner for the app to apply its own rule', async () => {
    const { image } = await uploaded(png(1));
    const res = await asDesign(`/app/images/${image.id}/bytes`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(res.headers.get('X-Media-Owner')).toBe('user_1');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(png(1));
    expect((await asDesign('/app/images/nope/bytes')).status).toBe(404);
  });

  it('answers one image with its owner', async () => {
    const { image } = await uploaded(png(1));
    const res = (await (await asApp(`/app/images/${image.id}`)).json()) as MediaImageResponse;
    expect(res).toEqual({ image, owner: 'user_1' });
    expect((await asApp('/app/images/nope')).status).toBe(404);
  });
});

describe('deleting', () => {
  it('lets only its owner delete an image, row and bytes', async () => {
    const { image } = await uploaded(png(1));
    const del = (owner: string) =>
      asApp(`/app/images/${image.id}?owner=${owner}`, { method: 'DELETE' });
    expect((await del('user_2')).status).toBe(403);
    expect(db.objects.has(image.id)).toBe(true);
    expect((await del('user_1')).status).toBe(200);
    expect(db.objects.has(image.id)).toBe(false);
    expect((await asApp(`/app/images/${image.id}`)).status).toBe(404);
    // Already gone is fine.
    expect((await del('user_1')).status).toBe(200);
  });

  it('deletes everything an account uploaded, in every app', async () => {
    await uploaded(png(1));
    await uploaded(png(2), {}, asDesign);
    const keep = await uploaded(png(3), { owner: 'user_2' });
    const res = await asApp('/app/owners/user_1', { method: 'DELETE' });
    expect(await res.json()).toEqual({ deleted: 2 });
    expect([...db.objects.keys()]).toEqual([keep.image.id]);
  });
});

describe('references and usage', () => {
  const sync = (body: unknown, as = asApp) =>
    as('/app/refs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('keeps each document to what it places now, per app, and maps the owner usage', async () => {
    const a = await uploaded(png(1));
    const b = await uploaded(png(2));
    expect(
      (await sync({ documents: [{ document: 'd1', images: [a.image.id, b.image.id] }] })).status,
    ).toBe(200);
    expect(
      (await sync({ documents: [{ document: 'p1', images: [a.image.id] }] }, asDesign)).status,
    ).toBe(200);
    // d1 drops b.
    await sync({ documents: [{ document: 'd1', images: [a.image.id] }] });
    const usage = (await (await asApp('/app/usage?owner=user_1')).json()) as MediaUsageResponse;
    expect(usage.usage).toEqual({
      [a.image.id]: [
        { app: 'livedesign.app', document: 'p1' },
        { app: 'livediagram.app', document: 'd1' },
      ],
    });
    // An empty list clears a document.
    await sync({ documents: [{ document: 'p1', images: [] }] }, asDesign);
    const after = (await (await asApp('/app/usage?owner=user_1')).json()) as MediaUsageResponse;
    expect(after.usage[a.image.id]).toEqual([{ app: 'livediagram.app', document: 'd1' }]);
  });

  it('places an image uploaded for a document at once, deduped or new, and claims only a new one', async () => {
    const first = await uploaded(png(1), { document: 'plan-1' });
    const again = await uploaded(png(1), { document: 'plan-2' });
    const shortcut = await uploaded(png(9), { document: 'plan-3', sha: await sha256(png(1)) });
    const plain = await uploaded(png(2));
    expect(again.image.id).toBe(first.image.id);
    expect(shortcut.image.id).toBe(first.image.id);
    const usage = (await (await asApp('/app/usage?owner=user_1')).json()) as MediaUsageResponse;
    expect(usage.usage).toEqual({
      [first.image.id]: [
        { app: 'livediagram.app', document: 'plan-1' },
        { app: 'livediagram.app', document: 'plan-2' },
        { app: 'livediagram.app', document: 'plan-3' },
      ],
    });
    const claims = db.sql
      .prepare('SELECT id, document FROM images ORDER BY document')
      .all()
      .map((r) => [r.id, r.document]);
    expect(claims).toEqual([
      [plain.image.id, null],
      [first.image.id, 'plan-1'],
    ]);
    // Only the document's own report takes its reference away.
    await sync({ documents: [{ document: 'plan-1', images: [] }] });
    const after = (await (await asApp('/app/usage?owner=user_1')).json()) as MediaUsageResponse;
    expect(after.usage[first.image.id]).toHaveLength(2);
  });

  it('refuses a document longer than an id', async () => {
    const res = await upload(png(1), { document: 'd'.repeat(201) });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_document' });
  });

  it('refuses a malformed sync', async () => {
    expect((await sync({ documents: 'no' })).status).toBe(400);
    expect((await sync({ documents: [{ document: '', images: [] }] })).status).toBe(400);
    expect((await sync({ documents: [{ document: 'd', images: [1] }] })).status).toBe(400);
    const many = Array.from({ length: 501 }, (_, i) => ({ document: `d${i}`, images: [] }));
    expect((await sync({ documents: many })).status).toBe(400);
    // A chunked body declares no length: it is read only as far as the cap (2 MiB), never held whole.
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        if (pulled > 256) controller.close();
        else controller.enqueue(new Uint8Array(64 * 1024).fill(0x20));
      },
    });
    const chunked = await asApp('/app/refs', {
      method: 'POST',
      body: endless,
      duplex: 'half',
    } as RequestInit);
    expect(chunked.status).toBe(400);
    expect(pulled).toBeLessThan(40);
  });
});

describe('a guest signing up', () => {
  it('moves the guest images to the account, keeping those whose bytes the account has', async () => {
    const shared = await uploaded(png(1), { owner: 'user_1' });
    const dup = await uploaded(png(1), { owner: 'guest:abc' });
    const fresh = await uploaded(png(2), { owner: 'guest:abc' });
    const res = await asApp('/app/owners/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'guest:abc', to: 'user_1' }),
    });
    expect((await res.json()) as MediaMergeResponse).toEqual({
      moved: [fresh.image.id],
      kept: [dup.image.id],
    });
    const list = (await (await asApp('/app/images?owner=user_1')).json()) as MediaListResponse;
    expect(list.images.map((i) => i.id).sort()).toEqual([shared.image.id, fresh.image.id].sort());
  });
});

// A D1 outage (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails").
describe('when D1 is unavailable', () => {
  it('answers 503 storage_unavailable, naming the route by its words only', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await call(
      '/app/images/img_123/bytes',
      { headers: { Authorization: 'Bearer ld-key', 'X-Media-App': 'livediagram.app' } },
      { ...db.env, MEDIA_DB: unavailableD1() },
    );

    expect(res.status).toBe(503);
    expect(res.headers.get('Retry-After')).toBe('5');
    expect(await res.json()).toEqual({ error: 'storage_unavailable' });
    expect(error).toHaveBeenCalledWith(
      '[d1] unavailable route=Get.Media.App.Images.Bytes',
      expect.any(Error),
    );
    error.mockRestore();
  });
});

describe('the data export', () => {
  const asExport = (path: string, init: RequestInit = {}, key = 'export-key', env?: Env) =>
    call(
      path,
      {
        ...init,
        headers: { Authorization: `Bearer ${key}`, 'X-Media-App': 'export', ...init.headers },
      },
      env ?? { ...db.env, MEDIA_KEY_EXPORT: 'export-key' },
    );

  it('reads an owner’s gallery and an image’s bytes', async () => {
    const image = await uploaded(png(7));
    const list = (await (await asExport('/app/images?owner=user_1')).json()) as MediaListResponse;
    expect(list.images.map((i) => i.id)).toEqual([image.image.id]);
    const bytes = await asExport(`/app/images/${image.image.id}/bytes`);
    expect(bytes.status).toBe(200);
    expect(new Uint8Array(await bytes.arrayBuffer())).toEqual(png(7));
    expect((await asExport('/app/images/missing/bytes')).status).toBe(404);
    expect((await asExport('/app/images')).status).toBe(400);
  });

  it('reaches nothing else', async () => {
    const image = await uploaded(png(8));
    expect((await asExport(`/app/images/${image.image.id}`)).status).toBe(404);
    expect(
      (await asExport(`/app/images/${image.image.id}?owner=user_1`, { method: 'DELETE' })).status,
    ).toBe(404);
    expect((await asExport('/app/usage?owner=user_1')).status).toBe(404);
    expect((await asExport('/app/owners/user_1', { method: 'DELETE' })).status).toBe(404);
    expect((await asExport('/app/images/%E0%A4%A/bytes')).status).toBe(404);
    expect((await asExport(`/app/images/${image.image.id}/other`)).status).toBe(404);
  });

  it('is refused with a wrong key or none set, and answers 503 without the bucket', async () => {
    expect((await asExport('/app/images?owner=user_1', {}, 'wrong')).status).toBe(401);
    expect((await asExport('/app/images?owner=user_1', {}, 'export-key', db.env)).status).toBe(401);
    expect(
      (
        await asExport('/app/images?owner=user_1', {}, 'export-key', {
          ...db.env,
          MEDIA_KEY_EXPORT: 'export-key',
          MEDIA: undefined,
        })
      ).status,
    ).toBe(503);
  });
});

describe('unused after a delete', () => {
  const sync = (body: unknown, as = asApp) =>
    as('/app/refs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  const unused = async (ids: string[], document = 'd1', owner = 'user_1', as = asApp) => {
    const res = await as(
      `/app/unused?owner=${owner}&document=${document}&ids=${encodeURIComponent(ids.join(','))}`,
    );
    return ((await res.json()) as { unused: string[] }).unused;
  };

  it('answers the owner’s pictures nothing but the asking document places', async () => {
    const own = await uploaded(png(1));
    const free = await uploaded(png(2));
    const elsewhere = await uploaded(png(3));
    const theirs = await uploaded(png(4), { owner: 'user_2' });
    await sync({ documents: [{ document: 'd1', images: [own.image.id, elsewhere.image.id] }] });
    // Another document in another app places one: used.
    await sync({ documents: [{ document: 'p1', images: [elsewhere.image.id] }] }, asDesign);
    const ids = [own.image.id, free.image.id, elsewhere.image.id, theirs.image.id, 'missing'];
    expect(await unused(ids)).toEqual([own.image.id, free.image.id].sort());
    // The same id in another app is another document: d1's own reference still counts for it.
    expect(await unused([own.image.id], 'd1', 'user_1', asDesign)).toEqual([]);
    expect(await unused([elsewhere.image.id], 'p1', 'user_1', asDesign)).toEqual([]);
  });

  it('keeps a picture a Library item holds, or an unconfirmed reference names, but the asker’s own', async () => {
    const held = await uploaded(png(1));
    const vouched = await uploaded(png(2));
    const own = await uploaded(png(3));
    db.sql
      .prepare('INSERT INTO refs (app, document, image_id) VALUES (?, ?, ?)')
      .run('library', 'item-1', held.image.id);
    await sync({
      documents: [],
      pending: [
        { document: 'copy-1', images: [vouched.image.id] },
        { document: 'd1', images: [own.image.id] },
      ],
    });
    expect(await unused([held.image.id, vouched.image.id, own.image.id])).toEqual([own.image.id]);
  });

  it('refuses a missing owner or document and a malformed list', async () => {
    const status = async (query: string) => (await asApp(`/app/unused?${query}`)).status;
    expect(await status('document=d1&ids=a')).toBe(400);
    expect(await status('owner=user_1&ids=a')).toBe(400);
    expect(await status('owner=user_1&document=d1')).toBe(400);
    expect(await status('owner=user_1&document=d1&ids=a,,b')).toBe(400);
  });

  it('probes each asked id by its key, never the owner’s whole index', () => {
    const plan = db.sql
      .prepare(`EXPLAIN QUERY PLAN ${UNUSED_SQL}`)
      .all('user_1', 'livediagram.app', 'd1', '["a"]')
      .map((r) => String((r as { detail: string }).detail));
    expect(plan[0]).toMatch(/SCAN j/);
    expect(
      plan.some((d) =>
        /SEARCH i USING (INDEX sqlite_autoindex_images_1|INTEGER PRIMARY KEY) \(id=\?\)/.test(d),
      ),
    ).toBe(true);
    expect(plan.some((d) => /images_owner/.test(d))).toBe(false);
  });
});
