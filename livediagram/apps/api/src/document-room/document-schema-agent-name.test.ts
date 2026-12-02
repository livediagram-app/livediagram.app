// Document schema step 21 (docs/specs/024-agents/blueprints/agent-changesets.md, CS49): the agent's name on a
// changeset, added to a room that predates it, and safe to run again.
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { nodeItemSql } from '@liveworkspace/index-app/testing';
import { DOCUMENT_SCHEMA_VERSION, migrateDocumentSchema } from './document-schema';

const columns = (raw: DatabaseSync) =>
  raw
    .prepare('PRAGMA table_info(agent_changesets)')
    .all()
    .map((c) => String(c.name));

describe('the agent name schema step (V21)', () => {
  it('adds agent_name to a room at the step before, and a rerun changes nothing', () => {
    const raw = new DatabaseSync(':memory:');
    const exec = (q: string) => nodeItemSql(raw).exec(q);
    migrateDocumentSchema(exec);
    expect(columns(raw)).toContain('agent_name');
    raw.exec('ALTER TABLE agent_changesets DROP COLUMN agent_name');
    raw.exec(`UPDATE _document_schema SET version = ${DOCUMENT_SCHEMA_VERSION - 1}`);
    migrateDocumentSchema(exec);
    expect(columns(raw)).toContain('agent_name');
    raw.exec(`UPDATE _document_schema SET version = ${DOCUMENT_SCHEMA_VERSION - 1}`);
    expect(() => migrateDocumentSchema(exec)).not.toThrow();
    expect(columns(raw).filter((c) => c === 'agent_name')).toHaveLength(1);
  });
});
