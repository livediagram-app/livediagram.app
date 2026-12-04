import { describe, expect, it, vi } from 'vitest';
import { ANONYMISED_NAME, ANONYMISED_PERSON } from '@liveworkspace/index-app';
import { knowledgeKit } from '../routes/knowledge-test-kit';
import { anonymiseDocument } from './document-anonymise';

// A closed account (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an account"; docs/specs/
// 015-api/api.md "Owner-keyed data"): the knowledgebase's own rows about its pages keep no id or name of theirs,
// and a published page that named them as a writer is drawn again.
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});

const CLOSED = 'user_p';
const GUEST = 'guest_p';
const OTHER = 'user_o';

describe('anonymiseDocument, the knowledgebase rows', () => {
  it("takes a closed account's id and name off every page row, and leaves everyone else's", async () => {
    const kit = await knowledgeKit();
    const { sql } = kit.db;
    sql.exec(`
      DELETE FROM page_authors; DELETE FROM page_editors; DELETE FROM page_approvals;
      DELETE FROM knowledge_email_marks; DELETE FROM published_dirty;
      INSERT INTO page_authors (tab, created_by, created_at, updated_by, updated_at)
        VALUES ('deploys', '${CLOSED}', 1, '${OTHER}', 2), ('rollbacks', '${OTHER}', 1, '${GUEST}', 2),
               ('holidays', '${OTHER}', 1, '${OTHER}', 2);
      INSERT INTO page_editors (tab, who, by, kind, agent, first_at, last_at) VALUES
        ('deploys', '${CLOSED}', '${CLOSED}', 'human', NULL, 1, 1),
        ('deploys', '${GUEST}', '${GUEST}', 'human', NULL, 2, 2),
        ('deploys', 'ai:Coding Agent', '${CLOSED}', 'ai', 'Coding Agent', 3, 3),
        ('deploys', '${OTHER}', '${OTHER}', 'human', NULL, 4, 4),
        ('holidays', '${OTHER}', '${OTHER}', 'human', NULL, 1, 1);
      INSERT INTO page_approvals (tab, state, requested_by, requested_at, decided_by, decided_at) VALUES
        ('deploys', 'pending', '${CLOSED}', 1, NULL, NULL),
        ('rollbacks', 'approved', '${OTHER}', 1, '${GUEST}', 2);
      INSERT INTO page_trash (tab_id, document_id, parent, order_index, trashed_at, trashed_by, trashed_by_name)
        VALUES ('holidays', 'kb', NULL, 0, 1, '${CLOSED}', 'Priya'), ('rollbacks', 'kb', NULL, 0, 1, '${OTHER}', 'Olu');
      INSERT INTO page_required_reading (tab, audience, people, set_by, set_at, asked_at)
        VALUES ('deploys', 'everyone', '[]', '${CLOSED}', 1, 1);
      INSERT INTO published_site (id, address, root, noindex, show_writers, published_by, published_at)
        VALUES (1, 'handbook', NULL, 0, 1, '${CLOSED}', 1);
      INSERT INTO published_pages (tab, address, parent, position, title, icon, description, html, text, writers, saved_at)
        VALUES ('deploys', 'deploys', NULL, 0, 'Deploys', NULL, '', '', 'x', '["Priya","Olu"]', 1),
               ('holidays', 'holidays', NULL, 1, 'Holidays', NULL, '', '', 'x', '["Olu"]', 1);
      DELETE FROM published_dirty;
      INSERT INTO knowledge_email_marks (kind, key, at) VALUES
        ('review-owner', '${CLOSED}', 1), ('review-owner', '${OTHER}', 1),
        ('watch-digest', '${GUEST}', 1), ('watch-reach', '${CLOSED}', 1),
        ('reading-remind', 'deploys ${CLOSED}', 1), ('reading-remind', 'deploys ${OTHER}', 1),
        ('review-page', 'deploys', 1);
    `);

    await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST]);

    const rows = (query: string) => sql.prepare(query).all();
    expect(rows('SELECT tab, created_by, updated_by FROM page_authors ORDER BY tab')).toEqual([
      { tab: 'deploys', created_by: ANONYMISED_PERSON, updated_by: OTHER },
      { tab: 'holidays', created_by: OTHER, updated_by: OTHER },
      { tab: 'rollbacks', created_by: OTHER, updated_by: ANONYMISED_PERSON },
    ]);
    // The account and its guest on one page become one anonymised writer; an agent they ran keeps its row.
    expect(
      rows("SELECT who, by, kind FROM page_editors WHERE tab = 'deploys' ORDER BY who"),
    ).toEqual([
      { who: 'ai:Coding Agent', by: ANONYMISED_PERSON, kind: 'ai' },
      { who: ANONYMISED_PERSON, by: ANONYMISED_PERSON, kind: 'human' },
      { who: OTHER, by: OTHER, kind: 'human' },
    ]);
    expect(rows('SELECT tab, requested_by, decided_by FROM page_approvals ORDER BY tab')).toEqual([
      { tab: 'deploys', requested_by: ANONYMISED_PERSON, decided_by: null },
      { tab: 'rollbacks', requested_by: OTHER, decided_by: ANONYMISED_PERSON },
    ]);
    expect(
      rows('SELECT tab_id, trashed_by, trashed_by_name FROM page_trash ORDER BY tab_id'),
    ).toEqual([
      { tab_id: 'holidays', trashed_by: ANONYMISED_PERSON, trashed_by_name: ANONYMISED_NAME },
      { tab_id: 'rollbacks', trashed_by: OTHER, trashed_by_name: 'Olu' },
    ]);
    expect(rows('SELECT set_by FROM page_required_reading')).toEqual([
      { set_by: ANONYMISED_PERSON },
    ]);
    expect(rows('SELECT published_by FROM published_site')).toEqual([
      { published_by: ANONYMISED_PERSON },
    ]);
    // Only the published page they wrote is drawn again.
    expect(rows('SELECT tab FROM published_dirty')).toEqual([{ tab: 'deploys' }]);
    expect(rows('SELECT kind, key FROM knowledge_email_marks ORDER BY kind, key')).toEqual([
      { kind: 'reading-remind', key: `deploys ${OTHER}` },
      { kind: 'review-owner', key: OTHER },
      { kind: 'review-page', key: 'deploys' },
    ]);

    // Running it again changes nothing.
    expect(await anonymiseDocument(kit.db.env, 'kb', CLOSED, [GUEST])).toBe(0);
  });
});
