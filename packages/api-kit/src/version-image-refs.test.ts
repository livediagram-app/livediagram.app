import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { sqliteD1 } from './testing/sqlite-d1';
import {
  VERSION_SCAN_BATCH,
  createVersionImageReaders,
  versionImagesSchema,
} from './version-image-refs';

// The tables a product with version history has that the scan reads, as each product's schema makes them, and the
// scan's own step over them.
const BASE = `
CREATE TABLE tabs (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE document_tabs (document_id TEXT NOT NULL, tab_id TEXT NOT NULL PRIMARY KEY);
CREATE TABLE tab_versions (
  id TEXT PRIMARY KEY, tab_id TEXT NOT NULL REFERENCES tabs (id) ON DELETE CASCADE, name TEXT NULL,
  data TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX tab_versions_by_tab ON tab_versions (tab_id, created_at);
CREATE TABLE tab_named_versions (
  snapshot_id TEXT PRIMARY KEY, tab_id TEXT NOT NULL REFERENCES tabs (id) ON DELETE CASCADE
);
CREATE TABLE snapshots (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, chunks INTEGER NOT NULL);
CREATE TABLE snapshot_chunks (snapshot_id TEXT NOT NULL, seq INTEGER NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (snapshot_id, seq));
CREATE TABLE outbox (id INTEGER PRIMARY KEY, document_id TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL,
  UNIQUE (document_id, kind, key));
`;
const LINK = { table: 'document_tabs', item: 'document_id' };
const SCHEMA = `${BASE}\n${versionImagesSchema(LINK, { table: 'outbox', itemColumn: 'document_id' })}`;

type Env = { DB: D1Database };
let env: Env;
let raw: DatabaseSync;
const readers = createVersionImageReaders((e: Env) => e.DB, LINK);

const body = (...imageIds: string[]) =>
  JSON.stringify({
    elements: [
      { id: 'box', type: 'shape', label: 'no picture' },
      ...imageIds.map((imageId, i) => ({ id: `p${i}`, type: 'image', imageId })),
    ],
  });
const version = (id: string, tab: string, data: string, createdAt = 1) =>
  raw
    .prepare('INSERT INTO tab_versions (id, tab_id, data, created_at) VALUES (?, ?, ?, ?)')
    .run(id, tab, data, createdAt);
const named = (id: string, tab: string, chunks: string[], total = chunks.length) => {
  raw.prepare('INSERT INTO tab_named_versions (snapshot_id, tab_id) VALUES (?, ?)').run(id, tab);
  raw
    .prepare('INSERT INTO snapshots (id, item_id, chunks) VALUES (?, ?, ?)')
    .run(id, `tab:${tab}`, total);
  chunks.forEach((data, seq) =>
    raw
      .prepare('INSERT INTO snapshot_chunks (snapshot_id, seq, data) VALUES (?, ?, ?)')
      .run(id, seq, data),
  );
};
const outboxImages = () =>
  raw.prepare("SELECT document_id FROM outbox WHERE kind = 'images' ORDER BY document_id").all();
const kept = async (doc = 'doc') => {
  await readers.scanVersionImages(env, doc);
  return readers.keptVersionImageIds(env, doc);
};

beforeEach(() => {
  const dir = mkdtempSync(join(tmpdir(), 'version-image-refs-'));
  writeFileSync(join(dir, '0001_init.sql'), SCHEMA);
  const made = sqliteD1(dir);
  raw = made.raw;
  raw.exec('PRAGMA foreign_keys = ON');
  raw.exec(`INSERT INTO tabs VALUES ('t1', '{}'), ('t2', '{}'), ('t3', '{}')`);
  raw.exec(`INSERT INTO document_tabs VALUES ('doc', 't1'), ('doc', 't2'), ('other', 't3')`);
  env = { DB: made.db };
});

describe('pictures kept versions hold', () => {
  it("answers every retained version's pictures across both stores, and only the document's own", async () => {
    version('v_a', 't1', body('img-a', 'img-b'));
    version('v_b', 't2', body('img-b'));
    version('v_none', 't1', body());
    version('v_other', 't3', body('img-z'));
    named('s_a', 't1', [body('img-c').slice(0, 20), body('img-c').slice(20)]);
    expect(await kept()).toEqual(['img-a', 'img-b', 'img-c']);
    expect(await kept('other')).toEqual(['img-z']);
    expect(
      raw.prepare("SELECT image_ids FROM version_images WHERE version_id = 'v_none'").get(),
    ).toEqual({
      image_ids: '[]',
    });
  });

  it('reads each version once: a second scan reads nothing', async () => {
    version('v_a', 't1', body('img-a'));
    named('s_a', 't1', [body('img-c')]);
    expect(await readers.scanVersionImages(env, 'doc')).toBe(2);
    expect(await readers.scanVersionImages(env, 'doc')).toBe(0);
  });

  it('frees a picture once its last version goes, and keys the push when one held a picture', async () => {
    version('v_a', 't1', body('img-a'));
    version('v_b', 't1', body('img-a', 'img-b'));
    version('v_none', 't1', body());
    expect(await kept()).toEqual(['img-a', 'img-b']);

    // A version with no picture going owes nothing.
    raw.exec("DELETE FROM tab_versions WHERE id = 'v_none'");
    expect(outboxImages()).toEqual([]);

    raw.exec("DELETE FROM tab_versions WHERE id = 'v_b'");
    expect(outboxImages()).toEqual([{ document_id: 'doc' }]);
    expect(await kept()).toEqual(['img-a']);

    raw.exec("DELETE FROM tab_versions WHERE id = 'v_a'");
    expect(await kept()).toEqual([]);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM version_images').get()).toEqual({ n: 0 });
  });

  it('frees a named version’s pictures when the version goes, and every version’s with its tab', async () => {
    named('s_a', 't1', [body('img-c')]);
    version('v_a', 't2', body('img-d'));
    expect(await kept()).toEqual(['img-c', 'img-d']);
    raw.exec("DELETE FROM tab_named_versions WHERE snapshot_id = 's_a'");
    expect(await kept()).toEqual(['img-d']);
    raw.exec("DELETE FROM document_tabs WHERE tab_id = 't2'");
    raw.exec("DELETE FROM tabs WHERE id = 't2'");
    expect(raw.prepare('SELECT COUNT(*) AS n FROM version_images').get()).toEqual({ n: 0 });
  });

  it('counts every id a named version names when its chunks are short, and records a version with none', async () => {
    const whole = body('img-c', 'img-e');
    named('s_short', 't1', [whole.slice(0, whole.indexOf('img-e') - 3)], 2);
    raw
      .prepare('INSERT INTO tab_named_versions (snapshot_id, tab_id) VALUES (?, ?)')
      .run('s_lost', 't1');
    expect(await kept()).toEqual(['img-c']);
    expect(await readers.scanVersionImages(env, 'doc')).toBe(0);
  });

  it('scans past one batch, and a broken body by its text', async () => {
    for (let i = 0; i < VERSION_SCAN_BATCH * 2 + 3; i++) version(`v_${i}`, 't1', body(`img-${i}`));
    version('v_broken', 't1', `{"elements":[{"type":"image","imageId":"img-broken"}`);
    const ids = await kept();
    expect(ids).toHaveLength(VERSION_SCAN_BATCH * 2 + 4);
    expect(ids).toContain('img-broken');
  });

  // Measured on node:sqlite (2026-12-01): 500 versions of a typical 25 KB tab, a picture on each. The first push
  // reads every body once (about 60 ms of CPU); a later push with every version scanned reads no body (under 1 ms),
  // and one with a new version reads only that one.
  it('scans 500 versions of a typical tab once, and later pushes read no body', async () => {
    const filler = Array.from({ length: 120 }, (_, i) => ({
      id: `e${i}`,
      type: 'shape',
      label: 'x'.repeat(180),
    }));
    const withPicture = (imageId: string) =>
      JSON.stringify({ elements: [...filler, { id: 'pic', type: 'image', imageId }] });
    for (let i = 0; i < 500; i++)
      version(`v_${i}`, i % 2 === 0 ? 't1' : 't2', withPicture(`img-${i % 40}`), i);
    const push = async () => {
      await readers.scanVersionImages(env, 'doc');
      return readers.keptVersionImageIds(env, 'doc');
    };
    let ids: string[] = [];
    const first = await cpuMsOfAsync(async () => void (ids = await push()));
    expect(ids).toHaveLength(40);
    const later = await cpuMsOfAsync(async () => void (ids = await push()));
    expect(ids).toHaveLength(40);
    version('v_new', 't1', withPicture('img-new'), 501);
    const oneNew = await cpuMsOfAsync(async () => void (ids = await push()));
    expect(ids).toHaveLength(41);
    expect(first).toBeLessThan(cpuBudgetMs(1000));
    expect(later).toBeLessThan(cpuBudgetMs(20));
    expect(oneNew).toBeLessThan(cpuBudgetMs(20));
  });
});
