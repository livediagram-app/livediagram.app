// A room's storage for the storage modules' tests: D1 over an in-memory SQLite (testing/sqlite-d1.ts) with `schema`
// run on it. Not a `.test.ts` file, so vitest doesn't collect it as a suite.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { sqliteD1 } from '@liveworkspace/api-kit/testing/sqlite-d1';

export function roomTestDb(schema: string): { db: D1Database; raw: DatabaseSync } {
  const made = sqliteD1(mkdtempSync(join(tmpdir(), 'room-storage-')));
  made.raw.exec(schema);
  return made;
}

/** The tables every room keeps its item and tabs in, as `document` and `document_tabs`. */
export const ROOM_TABLES = `
CREATE TABLE document (id TEXT PRIMARY KEY, saved_at INTEGER, owner_id TEXT);
CREATE TABLE tabs (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0, element_count INTEGER);
CREATE TABLE document_tabs (document_id TEXT NOT NULL, tab_id TEXT NOT NULL, order_index INTEGER NOT NULL);
CREATE TABLE community_post (hidden_at INTEGER, sent_state TEXT);
`;
