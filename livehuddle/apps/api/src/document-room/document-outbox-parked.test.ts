import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OUTBOX_MAX_ATTEMPTS,
  outboxDueAt,
  PARKED_RETRY_MS,
  recordItemEditor,
  RETRY_MAX_MS,
} from '@liveworkspace/index-app';
import { nodeItemSql, nodeSql } from '@liveworkspace/index-app/testing';
import { IndexError, type IndexAppClient, type ItemSummary } from '@liveworkspace/index-client';
import { upsertTab } from '../db/tabs';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { DOCUMENT_OUTBOX, drainOutbox } from './document-outbox';
import { DOCUMENT_SCHEMA_VERSION, migrateDocumentSchema } from './document-schema';

// The outbox's parked keys in a document's room (@liveworkspace/index-app outbox-parked.ts;
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "When a push fails"): let back in after a healthy
// drain, and added to an old room by the parking step (V21). Real SQLite (test-sqlite-d1.ts); the index is a
// recording fake.

const T0 = 1_700_000_000_000;

function item(): SqliteD1 {
  const db = sqliteD1();
  db.sql.exec(`INSERT INTO test_documents (id, owner_id, name, saved_at, created_at)
               VALUES ('P', 'owner', 'P', ${T0}, ${T0})`);
  return db;
}

const stored = (db: SqliteD1) =>
  db.sql
    .prepare(
      "SELECT kind || ':' || key AS k, attempts FROM outbox WHERE document_id = 'P' ORDER BY id",
    )
    .all()
    .map((r) => ({ k: String(r.k), attempts: Number(r.attempts) }));

function fakeIndex(fail: () => Error | null) {
  const collab: string[] = [];
  const summaries: ItemSummary[] = [];
  const client = {
    pushEvents: async () => {
      const err = fail();
      if (err) throw err;
    },
    pushCollab: async (_id: string, tab: string) => {
      const err = fail();
      if (err) throw err;
      collab.push(tab);
    },
    pushSummary: async (_id: string, summary: ItemSummary) => {
      const err = fail();
      if (err) throw err;
      summaries.push(summary);
    },
  } as unknown as IndexAppClient;
  return { client, collab, summaries };
}

describe("a document's parked outbox keys", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('delivers keys parked during an outage once the index is healthy, without a write to the tab', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0);
    const db = item();
    await upsertTab(db.env, 'P', { id: 't1', name: 'A', elements: [] }, 0);
    let down = true;
    const index = fakeIndex(() => (down ? new IndexError(503, 'unavailable') : null));
    for (let i = 0; i < OUTBOX_MAX_ATTEMPTS; i++) {
      await drainOutbox(db.env, 'P', index.client);
      vi.setSystemTime(Date.now() + RETRY_MAX_MS);
    }
    expect(stored(db).every((r) => r.attempts === OUTBOX_MAX_ATTEMPTS)).toBe(true);
    expect(stored(db).map((r) => r.k)).toContain('summary:');
    expect(outboxDueAt(nodeSql(db.sql))).toBeNull();

    // The index is back, a day on. Someone's write elsewhere drains in full, which lets the parked keys back in.
    down = false;
    vi.setSystemTime(Date.now() + PARKED_RETRY_MS);
    recordItemEditor(
      (q, ...b) => db.sql.prepare(q).run(...b),
      DOCUMENT_OUTBOX,
      'P',
      'user_b',
      Date.now(),
    );
    await drainOutbox(db.env, 'P', index.client);
    expect(stored(db).every((r) => r.attempts === OUTBOX_MAX_ATTEMPTS - 1)).toBe(true);
    await drainOutbox(db.env, 'P', index.client);
    expect(index.summaries.length).toBeGreaterThan(0);
    expect(stored(db)).toEqual([]);
  });

  it('adds parked_at to an old room and parks the rows already at the attempt cap', () => {
    const raw = new DatabaseSync(':memory:');
    const sql = nodeItemSql(raw);
    const exec = (q: string) => sql.exec(q);
    migrateDocumentSchema(exec);
    // A room one step behind: no parked_at, its due index on the older columns.
    raw.exec('DROP INDEX outbox_due');
    raw.exec('ALTER TABLE outbox DROP COLUMN parked_at');
    raw.exec('CREATE INDEX outbox_due ON outbox (retry_at)');
    raw.exec(`UPDATE _document_schema SET version = ${DOCUMENT_SCHEMA_VERSION - 1}`);
    raw.exec(`INSERT INTO outbox (document_id, kind, key, attempts)
              VALUES ('P', 'summary', '', ${OUTBOX_MAX_ATTEMPTS}), ('P', 'tab', 't1', 2)`);
    expect(() => raw.prepare('SELECT parked_at FROM outbox').all()).toThrow();

    migrateDocumentSchema(exec);

    const rows = raw
      .prepare('SELECT kind, parked_at FROM outbox ORDER BY id')
      .all()
      .map((r) => ({ kind: String(r.kind), parked: Number(r.parked_at) > 0 }));
    expect(rows).toEqual([
      { kind: 'summary', parked: true },
      { kind: 'tab', parked: false },
    ]);
    expect(Number(raw.prepare('SELECT version FROM _document_schema').get()!.version)).toBe(
      DOCUMENT_SCHEMA_VERSION,
    );
  });
});
