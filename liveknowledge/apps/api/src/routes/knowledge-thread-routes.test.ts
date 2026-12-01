import { afterEach, describe, expect, it, vi } from 'vitest';
import { knowledgeKit, type Kit, type Who } from './knowledge-test-kit';

// docs/specs/030-knowledgebase/page-comments.md: who reads and writes a page's threads, each change, and the room op
// it sends.
vi.mock('../index-service', async (original) => {
  const tests = await import('../test-sqlite-d1');
  return {
    ...(await original<typeof import('../index-service')>()),
    requestGrant: tests.testRequestGrant,
    indexFor: tests.testIndexFor,
  };
});
const relayed = vi.hoisted(() => vi.fn(async () => 1));
vi.mock('../room-client', async (original) => ({
  ...(await original<typeof import('../room-client')>()),
  relayPages: relayed,
}));

afterEach(() => {
  vi.clearAllMocks();
});

type Comment = {
  id: string;
  text: string;
  by: string;
  ai?: true;
  editedAt?: number;
  authorId?: string;
};
type Thread = { id: string; resolved: boolean; resolvedBy?: string; comments: Comment[] };
const PATH = '/api/documents/kb/pages/deploys/threads';
const change = (kit: Kit, who: Who, body: object) => kit.call(who, 'POST', PATH, body);
const threadOf = async (res: Response) => (await res.json<{ thread: Thread }>()).thread;
const list = async (kit: Kit, who: Who = 'viewer') =>
  (await (await kit.call(who, 'GET', PATH)).json<{ threads: Thread[] }>()).threads;

describe('pages/:tab/threads', () => {
  it('names the page by its id however the path named it, with no threads yet', async () => {
    const kit = await knowledgeKit();
    const res = await kit.call('viewer', 'GET', '/api/documents/kb/pages/Deploys/threads');
    expect(await res.json()).toEqual({ page: 'deploys', threads: [] });
  });

  it('starts a thread, replies, resolves and reopens, and tells the room each time', async () => {
    const kit = await knowledgeKit();
    const started = await change(kit, 'editor', { op: 'start', text: '  Is this still true? ' });
    expect(started.status).toBe(201);
    const thread = await threadOf(started);
    expect(thread.comments).toHaveLength(1);
    expect(thread.comments[0]).toMatchObject({ text: 'Is this still true?' });
    // No account id reaches the wire: the author is their collab key.
    expect(thread.comments[0]!.authorId).toBeUndefined();
    expect(thread.comments[0]!.by).toMatch(/^[0-9a-f]+$/);
    expect(relayed).toHaveBeenLastCalledWith(
      expect.anything(),
      'kb',
      [{ kind: 'page-thread', tabId: 'deploys', thread }],
      '[page-threads]',
    );
    const resolved = await threadOf(
      await change(kit, 'participant', { op: 'resolve', thread: thread.id }),
    );
    expect(resolved.resolved).toBe(true);
    const replied = await threadOf(
      await change(kit, 'participant', { op: 'reply', thread: thread.id, text: 'Yes, checked.' }),
    );
    // A reply reopens it.
    expect(replied.resolved).toBe(false);
    expect(replied.comments.map((c) => c.text)).toEqual(['Is this still true?', 'Yes, checked.']);
    await change(kit, 'editor', { op: 'resolve', thread: thread.id });
    expect(
      (await threadOf(await change(kit, 'editor', { op: 'reopen', thread: thread.id }))).resolved,
    ).toBe(false);
    // Every role reads them; a comment is no edit of the page, so its revision does not move.
    for (const who of ['viewer', 'link', 'participant'] as const)
      expect((await list(kit, who)).map((t) => t.comments.length)).toEqual([2]);
  });

  it('edits and deletes only your own comment; the last one going takes the thread', async () => {
    const kit = await knowledgeKit();
    const thread = await threadOf(await change(kit, 'editor', { op: 'start', text: 'First' }));
    const mine = thread.comments[0]!.id;
    const theirs = (
      await threadOf(
        await change(kit, 'participant', { op: 'reply', thread: thread.id, text: 'Second' }),
      )
    ).comments[1]!.id;
    const notOwn = await change(kit, 'editor', {
      op: 'edit',
      thread: thread.id,
      comment: theirs,
      text: 'x',
    });
    expect(notOwn.status).toBe(403);
    expect(
      (await change(kit, 'editor', { op: 'delete', thread: thread.id, comment: theirs })).status,
    ).toBe(403);
    const edited = await threadOf(
      await change(kit, 'editor', {
        op: 'edit',
        thread: thread.id,
        comment: mine,
        text: 'First, fixed',
      }),
    );
    expect(edited.comments[0]).toMatchObject({
      text: 'First, fixed',
      editedAt: expect.any(Number),
    });
    await change(kit, 'participant', { op: 'delete', thread: thread.id, comment: theirs });
    const gone = await change(kit, 'editor', { op: 'delete', thread: thread.id, comment: mine });
    expect(await gone.json()).toEqual({ removed: thread.id });
    expect(relayed).toHaveBeenLastCalledWith(
      expect.anything(),
      'kb',
      [{ kind: 'page-thread', tabId: 'deploys', threadId: thread.id, removed: true }],
      '[page-threads]',
    );
    expect(await list(kit)).toEqual([]);
  });

  it("lets an edit link's guest comment under the name they gave", async () => {
    const kit = await knowledgeKit();
    const res = await change(kit, 'edit-link', { op: 'start', text: 'From a guest', name: 'Sam' });
    expect(res.status).toBe(201);
    expect((await threadOf(res)).comments[0]).toMatchObject({ authorName: 'Sam (Guest)' });
  });

  it.each(['viewer', 'link', 'page-link', 'viewer-agent', 'agent-read-only', 'stranger'] as const)(
    'refuses %s every change',
    async (who) => {
      const kit = await knowledgeKit();
      const thread = await threadOf(await change(kit, 'editor', { op: 'start', text: 'Hello' }));
      for (const body of [
        { op: 'start', text: 'x' },
        { op: 'reply', thread: thread.id, text: 'x' },
        { op: 'resolve', thread: thread.id },
      ]) {
        const res = await change(kit, who, body);
        expect([401, 403, 404]).toContain(res.status);
      }
      expect((await list(kit)).map((t) => t.comments.length)).toEqual([1]);
    },
  );

  it("marks an agent's comment as AI with its assistant's name, and takes no ask", async () => {
    const kit = await knowledgeKit();
    const thread = await threadOf(
      await change(kit, 'agent-stored', { op: 'start', text: 'A note', needsResponse: true }),
    );
    // A page thread has no Inbox row, so an ask has nowhere to go (inbox-reading.md "AI comments").
    expect(thread.comments[0]).toMatchObject({ ai: true, agent: 'Coding Agent' });
    expect(thread.comments[0]).not.toHaveProperty('needsResponse');
    const own = await threadOf(await change(kit, 'editor', { op: 'start', text: 'Mine' }));
    expect(own.comments[0]).not.toHaveProperty('agent');
  });

  // agent-presence.md "Edit and delete own": an assistant never rewrites or removes a person's words, even its own
  // person's; it changes only the comments it wrote.
  it("refuses an agent editing or deleting its person's own words, and takes its own", async () => {
    const kit = await knowledgeKit();
    const thread = await threadOf(await change(kit, 'editor', { op: 'start', text: 'By hand' }));
    const byHand = thread.comments[0]!.id;
    for (const body of [
      { op: 'edit', thread: thread.id, comment: byHand, text: 'Rewritten' },
      { op: 'delete', thread: thread.id, comment: byHand },
    ]) {
      const res = await change(kit, 'agent-stored', body);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: 'not_ai_comment' });
    }
    expect((await list(kit))[0]!.comments[0]).toMatchObject({ text: 'By hand' });
    const replied = await threadOf(
      await change(kit, 'agent-stored', { op: 'reply', thread: thread.id, text: 'From AI' }),
    );
    const ai = replied.comments[1]!.id;
    const edited = await change(kit, 'agent-stored', {
      op: 'edit',
      thread: thread.id,
      comment: ai,
      text: 'From AI, fixed',
    });
    expect((await threadOf(edited)).comments[1]).toMatchObject({
      text: 'From AI, fixed',
      ai: true,
    });
    expect(
      (await change(kit, 'agent-stored', { op: 'delete', thread: thread.id, comment: ai })).status,
    ).toBe(200);
  });

  it('refuses what is not a change, empty or long words, and unknown threads', async () => {
    const kit = await knowledgeKit();
    expect((await change(kit, 'editor', { op: 'start' })).status).toBe(400);
    expect((await change(kit, 'editor', { op: 'start', text: '   ' })).status).toBe(400);
    expect((await change(kit, 'editor', { op: 'start', text: 'x'.repeat(2001) })).status).toBe(400);
    expect((await change(kit, 'editor', { op: 'reply', thread: 'nope', text: 'x' })).status).toBe(
      404,
    );
    expect((await kit.call('editor', 'DELETE', PATH)).status).toBe(405);
  });

  it('goes with its page, and is in the data export', async () => {
    const kit = await knowledgeKit();
    await change(kit, 'editor', { op: 'start', text: 'Exported' });
    const { exportDocumentComments } = await import('../document-room/document-comments');
    const result = await exportDocumentComments(kit.db.env, 'kb');
    expect(result).toMatchObject({
      status: 'ok',
      threads: [
        { tabId: 'deploys', on: null, comments: [{ text: 'Exported', authorId: 'user_o' }] },
      ],
    });
    kit.db.sql.exec("DELETE FROM tabs WHERE id = 'deploys'");
    expect(kit.db.sql.prepare('SELECT COUNT(*) AS n FROM page_threads').get()).toEqual({ n: 0 });
  });

  // A closed account's name leaves what they wrote (one-explorer-contracts.md "Closing an account"), page threads too,
  // as a plan's card threads do: their comments read Deleted account and carry no id of theirs.
  it("takes a closed account's name and id off its page comments, and leaves everyone else's", async () => {
    const kit = await knowledgeKit();
    const thread = await threadOf(
      await change(kit, 'participant', { op: 'start', text: 'From Priya' }),
    );
    await change(kit, 'editor', { op: 'reply', thread: thread.id, text: 'From the owner' });
    const { anonymiseDocument } = await import('../document-room/document-anonymise');
    await anonymiseDocument(kit.db.env, 'kb', 'user_p');
    const [after] = await list(kit);
    expect(after!.comments.map((c) => [c.text, (c as { authorName?: string }).authorName])).toEqual(
      [
        ['From Priya', 'Deleted account'],
        ['From the owner', expect.not.stringMatching(/^Deleted account$/)],
      ],
    );
    const row = kit.db.sql
      .prepare('SELECT created_by, comments FROM page_threads WHERE id = ?')
      .get(thread.id) as { created_by: string; comments: string };
    expect(row.created_by).not.toBe('user_p');
    expect(row.comments).not.toContain('user_p');
  });
});
