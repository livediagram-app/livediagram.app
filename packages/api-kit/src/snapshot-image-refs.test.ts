import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { sqliteD1 } from './testing/sqlite-d1';
import {
  ELEMENT_IMAGE_FINDER,
  SNAPSHOT_SCAN_CHUNKS,
  candidateImageFinder,
  createSnapshotImageReaders,
  retainedImageIdsAmong,
  snapshotRecordSchema,
  snapshotImagesSchema,
  type SnapshotImageFinder,
} from './snapshot-image-refs';

describe('retainedImageIdsAmong', () => {
  it('answers the asked ids any kept list names, in the asked order', () => {
    expect(retainedImageIdsAmong(['a', 'b', 'c'], ['c'], ['a', 'z'])).toEqual(['a', 'c']);
    expect(retainedImageIdsAmong(['a'], [])).toEqual([]);
  });
});

// The tables the scan reads, as @liveworkspace/snapshots and each product's schema make them, and the scan's own step.
const BASE = `
CREATE TABLE document (id TEXT PRIMARY KEY);
CREATE TABLE snapshots (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, chunks INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0);
CREATE TABLE snapshot_chunks (snapshot_id TEXT NOT NULL REFERENCES snapshots (id) ON DELETE CASCADE,
  seq INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (snapshot_id, seq));
CREATE TABLE outbox (id INTEGER PRIMARY KEY, document_id TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL,
  UNIQUE (document_id, kind, key));
`;
const STEP = snapshotImagesSchema(
  { table: 'outbox', itemColumn: 'document_id' },
  { table: 'document', key: 'id' },
);

type Env = { DB: D1Database; finder: SnapshotImageFinder | null };
let env: Env;
let raw: DatabaseSync;
const readers = createSnapshotImageReaders(
  (e: Env) => e.DB,
  (e) => e.finder,
);

const file = (...imageIds: string[]) =>
  JSON.stringify({
    tabs: [
      {
        id: 't1',
        elements: [
          { id: 'box', type: 'shape', label: 'no picture' },
          ...imageIds.map((imageId, i) => ({ id: `p${i}`, type: 'image', imageId })),
        ],
      },
    ],
  });
const snapshot = (id: string, chunks: string[], item = 'doc', createdAt = 1) => {
  raw
    .prepare('INSERT INTO snapshots (id, item_id, chunks, created_at) VALUES (?, ?, ?, ?)')
    .run(id, item, chunks.length, createdAt);
  chunks.forEach((data, seq) =>
    raw
      .prepare('INSERT INTO snapshot_chunks (snapshot_id, seq, data) VALUES (?, ?, ?)')
      .run(id, seq, data),
  );
};
const cut = (text: string, size: number) =>
  Array.from({ length: Math.ceil(text.length / size) }, (_, i) =>
    text.slice(i * size, (i + 1) * size),
  );
const outboxImages = () =>
  raw.prepare("SELECT document_id FROM outbox WHERE kind = 'images' ORDER BY document_id").all();
const kept = async (doc = 'doc') => {
  await readers.scanSnapshotImages(env, doc);
  return readers.keptSnapshotImageIds(env, doc);
};
const rows = () =>
  raw.prepare('SELECT snapshot_id, image_ids FROM snapshot_images ORDER BY snapshot_id').all();

function open(seed?: (db: DatabaseSync) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'snapshot-image-refs-'));
  writeFileSync(join(dir, '0001_init.sql'), BASE);
  const made = sqliteD1(dir);
  raw = made.raw;
  raw.exec('PRAGMA foreign_keys = ON');
  raw.exec(`INSERT INTO document VALUES ('doc'), ('other')`);
  seed?.(raw);
  raw.exec(STEP);
  env = { DB: made.db, finder: ELEMENT_IMAGE_FINDER };
}

beforeEach(() => open());

describe('pictures kept snapshots name', () => {
  it("answers every kept snapshot's pictures, and only the item's own", async () => {
    snapshot('s_a', [file('img-a', 'img-b')]);
    snapshot('s_b', [file('img-b', 'img-c')]);
    snapshot('s_none', [file()]);
    snapshot('s_other', [file('img-z')], 'other');
    // A named version (a scoped save point) is counted as a version, never here.
    snapshot('s_named', [file('img-named')], 'tab:t1');
    expect(await kept()).toEqual(['img-a', 'img-b', 'img-c']);
    expect(await kept('other')).toEqual(['img-z']);
    expect(rows()).toEqual([
      { snapshot_id: 's_a', image_ids: '["img-a","img-b"]' },
      { snapshot_id: 's_b', image_ids: '["img-b","img-c"]' },
      { snapshot_id: 's_none', image_ids: '[]' },
      { snapshot_id: 's_other', image_ids: '["img-z"]' },
    ]);
  });

  it('reads each snapshot once: a second scan reads nothing', async () => {
    snapshot('s_a', [file('img-a')]);
    snapshot('s_none', [file()]);
    expect(await readers.scanSnapshotImages(env, 'doc')).toBe(2);
    expect(await readers.scanSnapshotImages(env, 'doc')).toBe(0);
    snapshot('s_new', [file('img-n')], 'doc', 2);
    expect(await readers.scanSnapshotImages(env, 'doc')).toBe(1);
    expect(await readers.keptSnapshotImageIds(env, 'doc')).toEqual(['img-a', 'img-n']);
  });

  it('frees a picture once its last snapshot goes, and keys the push when one named a picture', async () => {
    snapshot('s_a', [file('img-a')]);
    snapshot('s_b', [file('img-a', 'img-b')]);
    snapshot('s_none', [file()]);
    expect(await kept()).toEqual(['img-a', 'img-b']);

    // A snapshot naming no picture going owes nothing.
    raw.exec("DELETE FROM snapshots WHERE id = 's_none'");
    expect(outboxImages()).toEqual([]);

    raw.exec("DELETE FROM snapshots WHERE id = 's_b'");
    expect(outboxImages()).toEqual([{ document_id: 'doc' }]);
    expect(await kept()).toEqual(['img-a']);

    raw.exec("DELETE FROM snapshots WHERE id = 's_a'");
    expect(await kept()).toEqual([]);
    expect(rows()).toEqual([]);
  });

  it('finds an id a chunk boundary cuts, whatever the cut', async () => {
    const text = file('img-cut-across');
    const at = text.indexOf('img-cut-across');
    // Cut inside the id, inside the "imageId" key, and between them.
    snapshot('s_id', [text.slice(0, at + 4), text.slice(at + 4)]);
    snapshot('s_key', [text.slice(0, at - 10), text.slice(at - 10)]);
    snapshot('s_needle', [text.slice(0, at - 6), text.slice(at - 6)]);
    expect(await kept()).toEqual(['img-cut-across']);
    expect(rows().map((r) => r.image_ids)).toEqual(Array(3).fill('["img-cut-across"]'));
  });

  it('reads a snapshot past one batch of chunks', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `img-${i}`);
    snapshot('s_long', cut(file(...ids), 40));
    expect(
      (raw.prepare('SELECT chunks FROM snapshots').get() as { chunks: number }).chunks,
    ).toBeGreaterThan(SNAPSHOT_SCAN_CHUNKS * 2);
    expect(await kept()).toEqual([...ids].sort());
  });

  it('records every snapshot unread when nothing in the item can be a picture', async () => {
    env.finder = null;
    snapshot('s_a', [file('img-a')]);
    expect(await kept()).toEqual([]);
    expect(rows()).toEqual([{ snapshot_id: 's_a', image_ids: '[]' }]);
  });

  it('counts only the candidates a bare-id file names (liveplanner)', async () => {
    env.finder = candidateImageFinder(['img-a', 'img-c', 'img-gone']);
    const plan = JSON.stringify({
      items: [
        { id: 'card-1', fields: { attachments: [{ id: 'img-a', name: 'a.png' }], photo: 'img-c' } },
        { id: 'card-2', fields: { title: 'img-b is not granted' } },
      ],
    });
    snapshot('s_plan', cut(plan, 37));
    expect(await kept()).toEqual(['img-a', 'img-c']);
    expect(candidateImageFinder([])).toBeNull();
  });

  it('keys one push on its first run for an item already holding a snapshot', () => {
    open((db) => {
      db.exec(`INSERT INTO snapshots (id, item_id, chunks) VALUES ('s_old', 'doc', 0)`);
    });
    expect(outboxImages()).toEqual([{ document_id: 'doc' }]);
    // Run again (an idempotent step): still one key.
    raw.exec(STEP);
    expect(outboxImages()).toEqual([{ document_id: 'doc' }]);
  });

  // Measured on node:sqlite (2026-12-01): five snapshots of a large document, each 13 MB in 22 chunks, a picture in
  // every tab. The first push reads every chunk once (about 50 ms of CPU for the five); a later push reads none (about
  // 0.1 ms), and five such snapshots naming no picture take about the same as the first.
  it('scans five snapshots of a large document once, and later pushes read no chunk', async () => {
    const tab = (n: number) =>
      JSON.stringify({
        id: `t${n}`,
        elements: [
          ...Array.from({ length: 200 }, (_, i) => ({
            id: `e${i}`,
            type: 'shape',
            label: 'x'.repeat(280),
          })),
          { id: 'pic', type: 'image', imageId: `img-${n % 40}` },
        ],
      });
    const big = `{"tabs":[${Array.from({ length: 200 }, (_, n) => tab(n)).join(',')}]}`;
    const chunks = cut(big, 600_000);
    for (let i = 0; i < 5; i++) snapshot(`s_${i}`, chunks, 'doc', i);
    let ids: string[] = [];
    const first = await cpuMsOfAsync(async () => void (ids = await kept()));
    expect(ids).toHaveLength(40);
    const later = await cpuMsOfAsync(async () => void (ids = await kept()));
    expect(ids).toHaveLength(40);

    const plain = big.replaceAll('"imageId"', '"caption"');
    for (let i = 0; i < 5; i++) snapshot(`s_plain_${i}`, cut(plain, 600_000), 'other', i);
    const none = await cpuMsOfAsync(async () => void (ids = await kept('other')));
    expect(ids).toEqual([]);
    console.info('[snapshot-image-refs] measured', {
      megabytes: Math.round(big.length / 1e6),
      chunks: chunks.length,
      firstMs: Math.round(first),
      laterMs: Math.round(later * 100) / 100,
      noPictureMs: Math.round(none),
    });
    expect(first).toBeLessThan(cpuBudgetMs(2000));
    expect(later).toBeLessThan(cpuBudgetMs(20));
    expect(none).toBeLessThan(cpuBudgetMs(1000));
  });

  // Another store's record (livedesign's photo blobs): its own table, the same scan, gone with its snapshot, and no
  // outbox key, since nothing reports it. Measured on node:sqlite (2026-12-01): five 17 MB snapshots of photo tile
  // maps, 10,000 held blob ids as candidates, every token checked; about 0.8 s of CPU for the first read of all five,
  // once per snapshot, in a daily upkeep.
  it('records another store in its own table, read once against its candidates', async () => {
    raw.exec(snapshotRecordSchema('snapshot_photo_blobs'));
    const photo = createSnapshotImageReaders(
      (e: Env) => e.DB,
      (e) => e.finder,
      'snapshot_photo_blobs',
    );
    const blobId = (n: number) => `${String(n).padStart(6, '0')}${'b'.repeat(16)}`;
    const held = Array.from({ length: 10_000 }, (_, n) => blobId(n));
    env.finder = candidateImageFinder(held);
    // A tile map entry per place, escaped as a tab body inside the file is.
    const tiles = Array.from(
      { length: 400_000 },
      (_, n) => `\\"${n % 400}.${n}\\":\\"${blobId(n % 20_000)}\\"`,
    );
    const big = `{"tabs":[{"data":"{\\"photos\\":{${tiles.join(',')}}}"}]}`;
    for (let i = 0; i < 5; i++) snapshot(`s_${i}`, cut(big, 600_000), 'doc', i);
    let ids: string[] = [];
    const first = await cpuMsOfAsync(async () => {
      await photo.scanSnapshotImages(env, 'doc');
      ids = await photo.keptSnapshotImageIds(env, 'doc');
    });
    expect(ids).toHaveLength(10_000);
    expect(rows()).toEqual([]);
    expect(outboxImages()).toEqual([]);
    raw.exec("DELETE FROM snapshots WHERE id = 's_0'");
    expect(raw.prepare('SELECT COUNT(*) AS n FROM snapshot_photo_blobs').get()!.n).toBe(4);
    expect(outboxImages()).toEqual([]);
    console.info('[snapshot-image-refs] photo record measured', {
      megabytes: Math.round(big.length / 1e6),
      firstMs: Math.round(first),
    });
    expect(first).toBeLessThan(cpuBudgetMs(6000));
  });
});
