import { describe, expect, it, vi } from 'vitest';
import { READ_ONLY_TOKEN_CODE, READ_ONLY_TOKEN_WORDS } from '@liveworkspace/api-client';

// list_changes and revert_change (docs/specs/024-agents/mcp-export-history-import.md), through a real MCP client.
// The api is the gate: it answers a revert by an Editor, and refuses a Participant's or a Viewer's with 403; these
// tests stand in for the api's answer to each role and check what the model reads.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import { connectTestClient } from './mcp-test-client';
import { NO_SUCH_CHANGE, REVERT_NEEDS_EDITOR, changeOf, revertRefusal } from './history-tools';

const DOC = {
  id: 'd1',
  name: 'Roadmap',
  tabs: [
    { id: 't1', name: 'Flow', orderIndex: 0 },
    { id: 't2', name: 'Detail', orderIndex: 1 },
  ],
};
const SUMMARY = {
  id: 'cs_0000000001',
  tabId: 't1',
  rev: 4,
  author: { name: 'Ana', color: '#000' },
  agent: true,
  tokenId: 'tok1',
  summary: 'add payment service',
  counts: { added: 2, changed: 1, removed: 0 },
  revertOf: null,
  createdAt: Date.UTC(2026, 11, 1, 9, 30),
};
const WRITTEN = {
  changeset: { id: 'cs_0000000002', tabId: 't1', rev: 5, previousRev: 4, rebasedOver: 0 },
  reverted: 2,
  kept: [{ id: 'e3', reason: 'changed' }],
  lint: null,
};

type Role = 'editor' | 'participant' | 'viewer' | 'read-only token';
// What the api answers a revert by each role (apps/api/src/routes/changesets.ts handleRevert, gateEdit).
const revertAnswer = (role: Role): Response =>
  role === 'editor'
    ? Response.json(WRITTEN)
    : role === 'read-only token'
      ? Response.json({ error: READ_ONLY_TOKEN_CODE, message: 'read-only token' }, { status: 403 })
      : Response.json({ error: 'forbidden' }, { status: 403 });

function api(opts: { role?: Role; revert?: Response; changesets?: unknown[] } = {}) {
  const asked: string[] = [];
  const fetch = async (request: Request) => {
    const url = new URL(request.url);
    asked.push(`${request.method} ${url.pathname}${url.search}`);
    if (url.pathname.endsWith('/revert')) return opts.revert ?? revertAnswer(opts.role ?? 'editor');
    if (url.pathname.endsWith('/changesets'))
      return Response.json({ changesets: opts.changesets ?? [SUMMARY] });
    return Response.json({ document: DOC });
  };
  return { fetch, asked };
}

type Answer = {
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
  content: { text: string }[];
};

async function call(tool: string, args: Record<string, unknown>, fetch = api().fetch) {
  const client = await connectTestClient(fetch);
  await client.listTools();
  return (await client.callTool({ name: tool, arguments: args })) as Answer;
}

describe('list_changes', () => {
  it('lists the changes newest first, the tab and author by name, the time as ISO', async () => {
    const { fetch, asked } = api();
    const out = (await call('list_changes', { documentId: 'd1' }, fetch)).structuredContent!;
    expect(out).toEqual({
      documentId: 'd1',
      changes: [
        {
          id: 'cs_0000000001',
          tabId: 't1',
          tab: 'Flow',
          rev: 4,
          author: 'Ana',
          agent: true,
          yours: true,
          summary: 'add payment service',
          counts: { added: 2, changed: 1, removed: 0 },
          revertOf: null,
          createdAt: '2026-12-01T09:30:00.000Z',
        },
      ],
      url: 'https://www.livediagram.app/document/d1',
    });
    expect(asked).toContain('GET /api/documents/d1/changesets?limit=20');
  });

  it('credits an agent’s change as the api does, "Claude for Ana", over the bare author name', () => {
    const names = new Map([['t1', 'Flow']]);
    expect(
      changeOf({ ...SUMMARY, agentName: 'Claude', credit: 'Claude for Ana' }, names).author,
    ).toBe('Claude for Ana');
    expect(changeOf(SUMMARY, names).author).toBe('Ana');
  });

  it('reads one tab’s by its name, at the limit given', async () => {
    const { fetch, asked } = api();
    await call('list_changes', { documentId: 'd1', tabId: 'detail', limit: 5 }, fetch);
    expect(asked).toContain('GET /api/documents/d1/changesets?limit=5&tab=t2');
  });

  it('answers an empty history as an empty list, never an error', async () => {
    const result = await call('list_changes', { documentId: 'd1' }, api({ changesets: [] }).fetch);
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent!.changes).toEqual([]);
  });

  it('names the tabs for a tab the document lacks', async () => {
    const result = await call('list_changes', { documentId: 'd1', tabId: 'Nope' });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Flow (t1), Detail (t2)');
  });

  // Every role with a grant reads the history: the route answers a Participant and a Viewer as it answers an Editor.
  it('lists for an Editor, a Participant and a Viewer alike', async () => {
    for (const role of ['editor', 'participant', 'viewer'] as const) {
      const result = await call('list_changes', { documentId: 'd1' }, api({ role }).fetch);
      expect(result.isError, role).toBeFalsy();
    }
  });
});

describe('changeOf', () => {
  it('marks a change written through another person’s token as not yours, and a missing tab by id', () => {
    const { tokenId: _t, ...theirs } = SUMMARY;
    expect(changeOf({ ...theirs, tabId: 'gone' }, new Map()).yours).toBe(false);
    expect(changeOf({ ...theirs, tabId: 'gone' }, new Map()).tab).toBe('gone');
  });
});

describe('revert_change', () => {
  it('reverts as an Editor: what was put back, what was kept, the new revision', async () => {
    const { fetch, asked } = api({ role: 'editor' });
    const result = await call(
      'revert_change',
      { documentId: 'd1', changesetId: 'cs_0000000001' },
      fetch,
    );
    expect(result.structuredContent).toEqual({
      documentId: 'd1',
      tabId: 't1',
      reverted: 2,
      kept: [{ id: 'e3', reason: 'changed' }],
      changesetId: 'cs_0000000002',
      rev: 5,
      url: 'https://www.livediagram.app/document/d1',
      lint: expect.any(String),
    });
    expect(asked).toEqual(['POST /api/documents/d1/changesets/cs_0000000001/revert']);
  });

  it('says nothing was written when every element changed since', async () => {
    const revert = Response.json({
      changeset: null,
      reverted: 0,
      kept: [{ id: 'e1', reason: 'present' }],
      lint: null,
    });
    const out = (
      await call('revert_change', { documentId: 'd1', changesetId: 'cs_1' }, api({ revert }).fetch)
    ).structuredContent!;
    expect(out).toMatchObject({ changesetId: null, rev: null, tabId: null, reverted: 0 });
  });

  it('refuses a Participant and a Viewer, saying only an Editor may', async () => {
    for (const role of ['participant', 'viewer'] as const) {
      const result = await call(
        'revert_change',
        { documentId: 'd1', changesetId: 'cs_0000000001' },
        api({ role }).fetch,
      );
      expect(result.isError, role).toBe(true);
      expect(result.content[0]!.text, role).toBe(REVERT_NEEDS_EDITOR);
    }
  });

  it('gives a read-only token its own words', async () => {
    const result = await call(
      'revert_change',
      { documentId: 'd1', changesetId: 'cs_0000000001' },
      api({ role: 'read-only token' }).fetch,
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain(READ_ONLY_TOKEN_WORDS);
  });

  it('names list_changes for a change that is not there', async () => {
    const revert = Response.json({ error: 'not_found' }, { status: 404 });
    const result = await call(
      'revert_change',
      { documentId: 'd1', changesetId: 'cs_gone' },
      api({ revert }).fetch,
    );
    expect(result.content[0]!.text).toBe(NO_SUCH_CHANGE);
    expect(NO_SUCH_CHANGE).toContain('list_changes');
  });

  it('leaves any other failure to the shared error path', async () => {
    const revert = new Response('boom', { status: 500 });
    const result = await call(
      'revert_change',
      { documentId: 'd1', changesetId: 'cs_1' },
      api({ revert }).fetch,
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).not.toBe(REVERT_NEEDS_EDITOR);
    expect(revertRefusal(new Error('x'))).toBeNull();
  });
});
