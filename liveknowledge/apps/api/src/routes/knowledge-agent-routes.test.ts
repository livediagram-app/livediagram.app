import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import type {
  CreatePageResponse,
  KnowledgeAgentContextResponse,
  KnowledgeOverviewResponse,
  KnowledgePageReadResponse,
  KnowledgePagesResponse,
  KnowledgeSearchResponse,
  MovePageResponse,
} from '@liveknowledge/api-schema';
import { isKnowledgePageRow } from '@liveknowledge/api-schema';
import { knowledgeKit, TOKEN_ID, type Kit, type Who } from './knowledge-test-kit';
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import { personToken } from '../knowledge/viewer-people';

// The knowledgebase as an agent reads and shapes it (docs/specs/024-agents/knowledgebase-for-agents.md): the page
// tree, a page as Markdown, the context, a new page, a move, and what each scope and share role may do.

let kit: Kit;
beforeEach(async () => {
  kit = await knowledgeKit();
});

const get = async <T>(who: Who, path: string) =>
  await (await kit.call(who, 'GET', `/api/documents/kb/${path}`)).json<T>();
const pagesOf = async (who: Who = 'editor') =>
  // Every knowledgebase here holds pages alone: no connected file (knowledge-connected-rows.test.ts has those).
  (await get<KnowledgePagesResponse>(who, 'pages')).pages.filter(isKnowledgePageRow);
const read = async (tab: string, query = '', who: Who = 'editor') =>
  (await get<KnowledgePageReadResponse>(who, `pages/${tab}${query}`)).page;
const verify = (tab: string) => kit.call('editor', 'POST', `/api/documents/kb/pages/${tab}/verify`);
const write = (who: Who, tab = 'holidays') =>
  kit.call(who, 'POST', `/api/documents/kb/tabs/${tab}/pages`, {
    article: { markdown: 'Everyone takes the first week of January off.' },
  });

describe('GET pages', () => {
  it('lists the tree in order with each page’s trust', async () => {
    await verify('rollbacks');
    const pages = await pagesOf('viewer');
    expect(pages.map((p) => [p.tab, p.title, p.depth, p.subpages])).toEqual([
      ['deploys', 'Deploys', 1, 1],
      ['rollbacks', 'Rollbacks', 2, 0],
      ['holidays', 'Holidays', 1, 0],
    ]);
    expect(pages[0]!.trust).toEqual({ state: 'never-verified', stale: false });
    const rollbacks = pages[1]!;
    expect(rollbacks.parent).toBe('deploys');
    // A Viewer's list holds a stand-in for the owner (share-roles.md "Ids a Viewer sees").
    expect(rollbacks.owner).toBe(personToken('kb', 'user_o'));
    expect(rollbacks.trust).toMatchObject({ state: 'verified', stale: false });
    expect(rollbacks.trust.reviewAt).toBe(rollbacks.trust.verifiedAt! + 90 * 86_400_000);
  });

  it('marks a page whose review is due as stale, and names the pages it conflicts with', async () => {
    await verify('rollbacks');
    kit.db.sql
      .prepare(
        `UPDATE tabs SET data = json_set(data, '$.knowledge.verifiedAt', ?), rev = rev + 1 WHERE id = 'rollbacks'`,
      )
      .run(Date.now() - 91 * 86_400_000);
    kit.db.sql
      .prepare(
        `INSERT INTO conflicts (id, question, a_passage, a_tab, a_hash, b_passage, b_tab, b_hash, found_at, state)
         VALUES ('c1', 'When do we deploy?', 'p1', 'deploys', 'h1', 'p2', 'holidays', 'h2', 1, 'open')`,
      )
      .run();
    const pages = await pagesOf();
    expect(pages[1]!.trust).toMatchObject({ state: 'review-due', stale: true });
    expect(pages[0]!.trust.conflictsWith).toEqual([
      { tab: 'holidays', title: 'Holidays', question: 'When do we deploy?', foundAt: 1 },
    ]);
    expect(pages[2]!.trust.conflictsWith).toEqual([
      { tab: 'deploys', title: 'Deploys', question: 'When do we deploy?', foundAt: 1 },
    ]);
    expect((await read('deploys')).trust.conflictsWith).toEqual([
      { tab: 'holidays', title: 'Holidays', question: 'When do we deploy?', foundAt: 1 },
    ]);
  });

  it('says when each page was saved, and its owners’ names only when asked', async () => {
    await verify('rollbacks');
    clearTestProfiles();
    setTestProfile('user_o', 'Olu Owner');
    const plain = await get<KnowledgePagesResponse>('viewer', 'pages');
    expect(plain.names).toBeUndefined();
    for (const row of plain.pages.filter(isKnowledgePageRow))
      expect(row.updatedAt).toEqual(expect.any(Number));
    const named = await get<KnowledgePagesResponse>('viewer', 'pages?names=1');
    expect(named.names).toEqual({ [personToken('kb', 'user_o')]: 'Olu Owner' });
    clearTestProfiles();
    expect((await get<KnowledgePagesResponse>('viewer', 'pages?names=1')).names).toEqual({});
  });

  it('is closed to a stranger and to a link confined to one page', async () => {
    expect((await kit.call('stranger', 'GET', '/api/documents/kb/pages')).status).toBe(403);
    expect((await kit.call('page-link', 'GET', '/api/documents/kb/pages')).status).toBe(403);
    expect((await kit.call('editor', 'DELETE', '/api/documents/kb/pages')).status).toBe(405);
  });
});

describe('GET pages/<tab>', () => {
  it('answers the page as Markdown with its backlinks, subpages and trust', async () => {
    await verify('deploys');
    const page = await read('deploys');
    expect(page).toMatchObject({ tab: 'deploys', title: 'Deploys', leftOut: 0 });
    expect(page.markdown).toContain('# When we deploy');
    expect(page.markdown).toContain('See [[Rollbacks]] when one fails.');
    expect(page.chars).toBe(page.markdown.length);
    expect(page.headings).toEqual(['When we deploy']);
    expect(page.subpages).toEqual([{ tab: 'rollbacks', title: 'Rollbacks' }]);
    expect(page.trust.state).toBe('verified');
    const linked = await read('rollbacks');
    expect(linked.parent).toBe('deploys');
    expect(linked.backlinks).toEqual([{ tab: 'deploys', title: 'Deploys' }]);
  });

  it('shows a page link by the linked page’s current title', async () => {
    const renamed = await kit.call('editor', 'PUT', '/api/documents/kb/tabs/rollbacks/name', {
      name: 'Rolling Back',
    });
    expect(renamed.status).toBe(200);
    expect((await read('deploys')).markdown).toContain('See [[Rolling Back]] when one fails.');
  });

  it('answers one heading’s section, or a first part, and says what was left out', async () => {
    const whole = await read('deploys');
    const section = await read('deploys', '?heading=when%20we%20deploy');
    expect(section.markdown.startsWith('# When we deploy')).toBe(true);
    expect(section.leftOut).toBe(whole.chars - section.markdown.length);
    const cut = await read('deploys', '?maxChars=40');
    expect(cut.markdown.length).toBeLessThanOrEqual(40);
    expect(cut.leftOut).toBe(whole.chars - cut.markdown.length);
    expect(cut.headings).toEqual(['When we deploy']);
  });

  it('refuses a heading the page lacks by naming the ones it has, and a bad maxChars', async () => {
    const res = await kit.call('editor', 'GET', '/api/documents/kb/pages/deploys?heading=Nope');
    expect(res.status).toBe(400);
    const answer = await res.json<{ error: string; message: string }>();
    expect(answer.error).toBe('heading_unknown');
    expect(answer.message).toContain('"When we deploy"');
    const none = await kit.call('editor', 'GET', '/api/documents/kb/pages/holidays?heading=Nope');
    expect((await none.json<{ message: string }>()).message).toContain('no headings');
    for (const bad of ['0', 'abc', '1.5'])
      expect(
        (await kit.call('editor', 'GET', `/api/documents/kb/pages/deploys?maxChars=${bad}`)).status,
      ).toBe(400);
  });

  it('counts an agent’s read under its name', async () => {
    await read('deploys', '', 'agent-stored');
    await read('deploys', '', 'agent-read-only');
    const overview = await get<KnowledgeOverviewResponse>('editor', 'knowledge');
    expect(overview.agents).toMatchObject([
      { name: 'Coding Agent', readsThisWeek: 2, topPages: [{ tab: 'deploys', title: 'Deploys' }] },
    ]);
    expect(overview.agents).toHaveLength(1);
  });

  it('keeps a link confined to one page on that page', async () => {
    expect((await kit.call('page-link', 'GET', '/api/documents/kb/pages/holidays')).status).toBe(
      200,
    );
    expect((await kit.call('page-link', 'GET', '/api/documents/kb/pages/deploys')).status).toBe(
      404,
    );
    expect((await kit.call('editor', 'GET', '/api/documents/kb/pages/nope')).status).toBe(404);
    expect((await kit.call('editor', 'DELETE', '/api/documents/kb/pages/deploys')).status).toBe(
      405,
    );
  });

  it('takes a page by its title when one page alone has it, and says which pages there are', async () => {
    expect((await read('rollbacks')).tab).toBe('rollbacks');
    expect((await read('%20ROLLBACKS%20')).tab).toBe('rollbacks');
    const missing = await kit.call('editor', 'GET', '/api/documents/kb/pages/Hotfixes');
    expect(missing.status).toBe(404);
    const answer = await missing.json<{ error: string; message: string }>();
    expect(answer.error).toBe('page_unknown');
    expect(answer.message).toContain('"Rollbacks" (rollbacks)');
    await kit.call('editor', 'PUT', '/api/documents/kb/tabs/holidays/name', { name: 'Deploys' });
    const twice = await kit.call('editor', 'GET', '/api/documents/kb/pages/Deploys');
    expect(twice.status).toBe(404);
    expect((await twice.json<{ error: string }>()).error).toBe('page_ambiguous');
    expect((await kit.call('editor', 'GET', '/api/documents/kb/pages/%E0%A4%A')).status).toBe(404);
    // A link confined to one page learns nothing of the others.
    const scoped = await kit.call('page-link', 'GET', '/api/documents/kb/pages/Rollbacks');
    expect(scoped.status).toBe(404);
    expect(await scoped.text()).not.toContain('rollbacks');
  });
});

describe('search for an agent', () => {
  it('carries the passage whole and when its page’s review is due', async () => {
    await verify('deploys');
    const { results } = await get<KnowledgeSearchResponse>('agent-stored', 'search?q=tuesdays');
    const passage = results.find((r) => !r.isTitle)!;
    expect(passage.text).toContain('Deploys go out on Tuesdays');
    expect(passage.reviewAt).toBe(passage.verifiedAt! + 90 * 86_400_000);
    // A person's results are as they were.
    const mine = await get<KnowledgeSearchResponse>('editor', 'search?q=tuesdays');
    expect(mine.results.find((r) => !r.isTitle)).not.toHaveProperty('text');
  });

  it('names the pages a passage conflicts with', async () => {
    const { results } = await get<KnowledgeSearchResponse>('agent-stored', 'search?q=tuesdays');
    const passage = results.find((r) => !r.isTitle)!;
    kit.db.sql
      .prepare(
        `INSERT INTO conflicts (id, question, a_passage, a_tab, a_hash, b_passage, b_tab, b_hash, found_at, state)
         VALUES ('c1', 'When?', ?, 'deploys', 'h1', 'p2', 'holidays', 'h2', 1, 'open')`,
      )
      .run(passage.id);
    const again = await get<KnowledgeSearchResponse>('agent-stored', 'search?q=tuesdays');
    expect(again.results.find((r) => r.id === passage.id)!.conflictsWith).toEqual([
      { tab: 'holidays', title: 'Holidays', question: 'When?', foundAt: 1 },
    ]);
  });
});

// Conflicts for agents (knowledgebase-for-agents.md): each open conflict's question beside the other page, one entry
// a conflict, and only where the caller reads both pages.
describe('conflict questions', () => {
  const conflict = (id: string, question: string, a: string, b: string, foundAt: number) =>
    kit.db.sql
      .prepare(
        `INSERT INTO conflicts (id, question, a_passage, a_tab, a_hash, b_passage, b_tab, b_hash, found_at, state)
         VALUES (?, ?, ?, ?, 'h1', ?, ?, 'h2', ?, 'open')`,
      )
      .run(id, question, `${id}a`, a, `${id}b`, b, foundAt);

  it('carries none for a page with no conflict, one, and several, newest first', async () => {
    conflict('c1', 'When do we deploy?', 'deploys', 'holidays', 1);
    conflict('c2', 'Who approves a rollback?', 'rollbacks', 'deploys', 2);
    conflict('c3', 'Is the office open?', 'holidays', 'deploys', 3);
    // A dismissed conflict is no conflict.
    kit.db.sql
      .prepare(
        `INSERT INTO conflicts (id, question, a_passage, a_tab, a_hash, b_passage, b_tab, b_hash, found_at, state)
         VALUES ('c4', 'Old?', 'x', 'rollbacks', 'h', 'y', 'holidays', 'h', 4, 'dismissed')`,
      )
      .run();
    const pages = await pagesOf();
    const of = (tab: string) => pages.find((p) => p.tab === tab)!.trust.conflictsWith;
    expect(of('deploys')).toEqual([
      { tab: 'holidays', title: 'Holidays', question: 'Is the office open?', foundAt: 3 },
      { tab: 'rollbacks', title: 'Rollbacks', question: 'Who approves a rollback?', foundAt: 2 },
      { tab: 'holidays', title: 'Holidays', question: 'When do we deploy?', foundAt: 1 },
    ]);
    expect(of('rollbacks')).toEqual([
      { tab: 'deploys', title: 'Deploys', question: 'Who approves a rollback?', foundAt: 2 },
    ]);
    // read_page says the same.
    expect((await read('rollbacks', '', 'agent-stored')).trust.conflictsWith).toEqual(
      of('rollbacks'),
    );
  });

  it('answers a page with no conflict without the field', async () => {
    conflict('c1', 'When do we deploy?', 'deploys', 'holidays', 1);
    expect((await pagesOf()).find((p) => p.tab === 'rollbacks')!.trust).not.toHaveProperty(
      'conflictsWith',
    );
    expect((await read('rollbacks')).trust).not.toHaveProperty('conflictsWith');
  });

  it('hands get_context each context page’s conflicts', async () => {
    await kit.call('editor', 'PUT', '/api/documents/kb/pages/holidays/knowledge', {
      context: true,
    });
    await kit.call('editor', 'PUT', '/api/documents/kb/pages/rollbacks/knowledge', {
      context: true,
    });
    conflict('c1', 'When do we deploy?', 'deploys', 'holidays', 1);
    const context = await get<KnowledgeAgentContextResponse>('agent-stored', 'context');
    const of = (tab: string) => context.pages.find((p) => p.tab === tab)!.trust;
    expect(of('holidays').conflictsWith).toEqual([
      { tab: 'deploys', title: 'Deploys', question: 'When do we deploy?', foundAt: 1 },
    ]);
    expect(of('rollbacks')).not.toHaveProperty('conflictsWith');
  });

  it('hides a conflict, and its question, from a link that cannot read the other page', async () => {
    conflict('c1', 'When do we deploy?', 'deploys', 'holidays', 1);
    const page = await (
      await kit.call('page-link', 'GET', '/api/documents/kb/pages/holidays')
    ).json<KnowledgePageReadResponse>();
    expect(page.page.trust).not.toHaveProperty('conflictsWith');
    expect(JSON.stringify(page)).not.toContain('When do we deploy?');
  });
});

describe('GET context', () => {
  const mark = (tab: string) =>
    kit.call('editor', 'PUT', `/api/documents/kb/pages/${tab}/knowledge`, { context: true });

  it('hands over the Always in Context pages in tree order, with what the caller may do', async () => {
    await mark('holidays');
    await mark('rollbacks');
    const context = await get<KnowledgeAgentContextResponse>('agent-stored', 'context');
    expect(context).toMatchObject({
      name: 'Handbook',
      // The owner's full token: an Editor's, with nothing granted.
      role: 'edit',
      scopes: ['read', 'suggest', 'write'],
      budget: 8000,
      pageCount: 3,
      leftOut: [],
    });
    expect(context.pages.map((p) => p.tab)).toEqual(['rollbacks', 'holidays']);
    expect(context.pages[1]!.markdown).toContain('last week of December');
    expect(context.pages[0]!.trust.state).toBe('never-verified');
    expect(context.tokens).toBe(context.pages.reduce((sum, p) => sum + p.tokens, 0));
    // Handing a page to an agent is a read of it.
    const overview = await get<KnowledgeOverviewResponse>('editor', 'knowledge');
    expect(overview.agents[0]).toMatchObject({ name: 'Coding Agent', readsThisWeek: 2 });
  });

  it.each<[Who, string, string[]]>([
    ['editor', 'edit', ['read', 'suggest', 'write']],
    ['participant', 'participate', ['read', 'suggest']],
    ['viewer', 'view', ['read']],
    ['agent', 'edit', ['read', 'suggest', 'write']],
    ['agent-read-only', 'view', ['read']],
    ['participant-agent', 'participate', ['read', 'suggest']],
    ['viewer-agent', 'view', ['read']],
  ])('tells %s it acts as %s', async (who, role, scopes) => {
    const context = await get<KnowledgeAgentContextResponse>(who, 'context');
    expect(context.role).toBe(role);
    expect(context.scopes).toEqual(scopes);
    expect(context.pages).toEqual([]);
  });
});

describe('POST pages', () => {
  const create = (
    who: Who,
    body: unknown = { title: 'Hotfixes', markdown: 'Any day. See [[Deploys]].' },
  ) => kit.call(who, 'POST', '/api/documents/kb/pages', body);

  it('makes a page from Markdown under a parent, never verified', async () => {
    const res = await create('agent-stored', {
      title: 'Hotfixes',
      markdown: 'Any day. See [[Deploys]].',
      parent: 'deploys',
    });
    expect(res.status).toBe(201);
    const { page } = await res.json<CreatePageResponse>();
    expect(page).toMatchObject({ title: 'Hotfixes', parent: 'deploys' });
    const rows = await pagesOf();
    expect(rows.map((p) => p.title)).toEqual(['Deploys', 'Rollbacks', 'Hotfixes', 'Holidays']);
    expect(rows.find((p) => p.tab === page.tab)).toMatchObject({
      depth: 2,
      trust: { state: 'never-verified', stale: false },
    });
    const made = await read(page.tab);
    expect(made.markdown).toContain('title: Hotfixes');
    expect(made.markdown).toContain('Any day. See [[Deploys]].');
    expect((await read('deploys')).backlinks.map((b) => b.tab)).toContain(page.tab);
  });

  it('takes an import’s own ids, so a page links to one not written yet', async () => {
    const first = '11111111-1111-4111-8111-111111111111';
    const second = '22222222-2222-4222-8222-222222222222';
    const pageIds = { Second: second, ' first ': first };
    const made = await create('agent-stored', {
      id: first,
      title: 'First',
      markdown: 'See [[Second]] and [[Deploys]].',
      pageIds,
    });
    expect(made.status).toBe(201);
    expect((await made.json<CreatePageResponse>()).page.tab).toBe(first);
    // Until the page it links to is written, the link reads as a page that is gone.
    expect((await read(first)).markdown).toContain('See [[Deleted Page]] and [[Deploys]].');
    expect(
      (await create('agent-stored', { id: second, title: 'Second', markdown: 'x', pageIds }))
        .status,
    ).toBe(201);
    expect((await read(first)).markdown).toContain('See [[Second]] and [[Deploys]].');
    expect((await read(second)).backlinks.map((b) => b.tab)).toEqual([first]);
    // The same id twice, an id that is none, and a map that is none are refused.
    const again = await create('editor', { id: first, title: 'Again' });
    expect(again.status).toBe(409);
    expect((await again.json<{ error: string }>()).error).toBe('page_exists');
    for (const bad of [
      { id: 'deploys' },
      { id: 7 },
      { pageIds: [] },
      { pageIds: { A: 'nope' } },
      { pageIds: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`t${i}`, first])) },
    ])
      expect((await create('editor', { title: 'T', ...bad })).status).toBe(400);
  });

  it('makes a page holding only its title when no Markdown is sent', async () => {
    const res = await create('editor', { title: 'Later' });
    expect(res.status).toBe(201);
    const { page } = await res.json<CreatePageResponse>();
    expect((await read(page.tab)).markdown.trim()).toBe('---\ntitle: Later\n---');
  });

  it.each<[Who, number]>([
    ['editor', 201],
    ['agent', 201],
    ['agent-stored', 201],
    ['participant', 201],
    ['participant-agent', 403],
    ['viewer', 403],
    ['viewer-agent', 403],
    ['agent-read-only', 403],
    ['stranger', 403],
  ])('as %s answers %i', async (who, status) => {
    expect((await create(who)).status).toBe(status);
  });

  it('refuses a page with no title, a parent that is no page, and one too deep', async () => {
    expect(
      (await (await create('editor', { markdown: 'x' })).json<{ error: string }>()).error,
    ).toBe('no_title');
    expect((await create('editor', { title: 'A', markdown: 7 })).status).toBe(400);
    expect((await create('editor', { title: 'A', parent: 7 })).status).toBe(400);
    const res = await create('editor', { title: 'A', parent: 'nope' });
    expect(res.status).toBe(409);
    const answer = await res.json<{ error: string; message: string }>();
    expect(answer.error).toBe('page_unknown');
    expect(answer.message).toContain('"Deploys" (deploys)');
  });
});

describe('PUT pages/<tab>', () => {
  const put = (who: Who, body: unknown, page = 'Holidays') =>
    kit.call(who, 'PUT', `/api/documents/kb/pages/${page}`, body);

  it('replaces the page’s writing, or adds to it', async () => {
    const res = await put('agent', { markdown: 'Offices close on 24 December.' });
    expect(res.status).toBe(200);
    expect((await res.json<{ tab: { id: string } }>()).tab.id).toBe('holidays');
    // The body alone keeps the page's title.
    expect((await read('holidays')).markdown.trim()).toBe(
      '---\ntitle: Holidays\n---\n\nOffices close on 24 December.',
    );
    expect(
      (await put('editor', { markdown: 'And reopen in January.', mode: 'append' })).status,
    ).toBe(200);
    const text = (await read('holidays')).markdown;
    expect(text).toContain('24 December');
    expect(text).toContain('reopen in January');
  });

  // docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Name": the Title is the page's name.
  it('renames the page when the write retitles it, and keeps the name when it does not', async () => {
    expect(
      (await put('agent', { markdown: 'Run the rollback command.' }, 'rollbacks')).status,
    ).toBe(200);
    expect((await pagesOf()).find((p) => p.tab === 'rollbacks')?.title).toBe('Rollbacks');
    const retitled = await put(
      'agent',
      { markdown: '---\ntitle: Rolling Back\n---\n\nRun the rollback command.' },
      'rollbacks',
    );
    expect(retitled.status).toBe(200);
    expect((await pagesOf()).find((p) => p.tab === 'rollbacks')?.title).toBe('Rolling Back');
    expect((await read('rollbacks')).title).toBe('Rolling Back');
  });

  it('refuses no Markdown and an unknown mode in words', async () => {
    expect((await (await put('editor', {})).json<{ error: string }>()).error).toBe('no_markdown');
    expect(
      (await (await put('editor', { markdown: 'x', mode: 'merge' })).json<{ error: string }>())
        .error,
    ).toBe('invalid_mode');
  });

  it.each<[Who, number]>([
    ['editor', 200],
    ['agent', 200],
    ['agent-stored', 200],
    ['participant', 200],
    ['participant-agent', 403],
    ['viewer-agent', 403],
    ['agent-read-only', 403],
  ])('as %s answers %i', async (who, status) => {
    expect((await put(who, { markdown: 'Changed.' })).status).toBe(status);
  });

  it('still refuses an agent on a page verified before verification was turned off, saying so', async () => {
    await verify('holidays');
    expect(
      (
        await kit.call('editor', 'PUT', '/api/documents/kb/knowledge-settings', {
          reviewEvery: 'never',
        })
      ).status,
    ).toBe(200);
    const res = await put('agent', { markdown: 'Changed.' });
    expect(res.status).toBe(409);
    const answer = await res.json<{ error: string; message: string }>();
    expect(answer.error).toBe('page_verified');
    expect(answer.message).toContain('before verification was turned off');
  });

  it('refuses an agent on a verified page', async () => {
    await verify('holidays');
    const res = await put('agent', { markdown: 'Changed.' });
    expect(res.status).toBe(409);
    expect((await res.json<{ error: string }>()).error).toBe('page_verified');
    // A person may: verification is theirs to keep or renew.
    expect((await put('editor', { markdown: 'Changed.' })).status).toBe(200);
  });
});

describe('POST pages/<tab>/move', () => {
  const move = (who: Who, tab: string, body: unknown) =>
    kit.call(who, 'POST', `/api/documents/kb/pages/${tab}/move`, body);

  it('moves a page under another, and to the top in front of a page', async () => {
    // A page and its new parent by their titles.
    const res = await move('editor', 'Holidays', { parent: 'Rollbacks' });
    expect(res.status).toBe(200);
    expect((await res.json<MovePageResponse>()).page).toEqual({
      tab: 'holidays',
      title: 'Holidays',
      parent: 'rollbacks',
      depth: 3,
    });
    expect((await pagesOf()).map((p) => [p.tab, p.depth])).toEqual([
      ['deploys', 1],
      ['rollbacks', 2],
      ['holidays', 3],
    ]);
    expect((await move('editor', 'holidays', { parent: null, before: 'deploys' })).status).toBe(
      200,
    );
    expect((await pagesOf()).map((p) => [p.tab, p.depth])).toEqual([
      ['holidays', 1],
      ['deploys', 1],
      ['rollbacks', 2],
    ]);
    // In front of a page, with no parent named: under that page's own parent.
    expect((await move('editor', 'holidays', { before: 'rollbacks' })).status).toBe(200);
    expect((await pagesOf()).map((p) => [p.tab, p.depth])).toEqual([
      ['deploys', 1],
      ['holidays', 2],
      ['rollbacks', 2],
    ]);
    expect((await move('editor', 'holidays', { parent: null, before: 'deploys' })).status).toBe(
      200,
    );
    // Already there: answered, nothing written.
    expect((await move('editor', 'holidays', { parent: null, before: 'deploys' })).status).toBe(
      200,
    );
  });

  it('refuses a page under its own subpage, an unknown parent and a bad body', async () => {
    const own = await move('editor', 'deploys', { parent: 'rollbacks' });
    expect(own.status).toBe(409);
    expect((await own.json<{ error: string }>()).error).toBe('own_subtree');
    expect((await move('editor', 'deploys', { parent: 'nope' })).status).toBe(409);
    expect((await move('editor', 'deploys', { parent: 7 })).status).toBe(400);
    expect((await move('editor', 'deploys', { before: 7 })).status).toBe(400);
    expect((await move('editor', 'holidays', { parent: null, before: 'rollbacks' })).status).toBe(
      400,
    );
    expect((await move('editor', 'deploys', [])).status).toBe(400);
    expect((await move('editor', 'nope', { parent: null })).status).toBe(404);
    expect((await kit.call('editor', 'GET', '/api/documents/kb/pages/deploys/move')).status).toBe(
      405,
    );
  });

  // A never-verified page moves with `suggest` (knowledgebase-for-agents.md "Moving pages with the suggest scope").
  it.each<[Who, number]>([
    ['editor', 200],
    ['agent', 200],
    ['agent-stored', 200],
    ['participant', 200],
    ['participant-agent', 200],
    ['viewer-agent', 403],
    ['agent-read-only', 403],
    ['viewer', 403],
  ])('a never-verified page, as %s, answers %i', async (who, status) => {
    expect((await move(who, 'holidays', { parent: 'deploys' })).status).toBe(status);
  });

  it('lets a Participant’s connection place a draft subtree by parent and position, under any AI Editing', async () => {
    const strict = await knowledgeKit({}, undefined, { aiEditing: 'suggest' });
    const res = await strict.call(
      'participant-agent',
      'POST',
      '/api/documents/kb/pages/deploys/move',
      {
        parent: 'holidays',
      },
    );
    expect(res.status).toBe(200);
    expect((await res.json<MovePageResponse>()).page).toMatchObject({
      parent: 'holidays',
      depth: 2,
    });
    // Back to the top, in front of Holidays: a reorder alone.
    const back = await strict.call(
      'participant-agent',
      'POST',
      '/api/documents/kb/pages/deploys/move',
      {
        parent: null,
        before: 'holidays',
      },
    );
    expect(back.status).toBe(200);
  });

  it.each<[string, string, 'verified' | 'review-due']>([
    ['the page itself verified', 'rollbacks', 'verified'],
    ['a verified page under it', 'deploys', 'verified'],
    ['the page itself due for review', 'rollbacks', 'review-due'],
  ])('keeps %s an Editor’s to move, and says which page holds it back', async (_, tab, state) => {
    await verify('rollbacks');
    if (state === 'review-due')
      kit.db.sql
        .prepare(
          `UPDATE tabs SET data = json_set(data, '$.knowledge.verifiedAt', ?), rev = rev + 1 WHERE id = 'rollbacks'`,
        )
        .run(Date.now() - 91 * 86_400_000);
    const res = await move('participant-agent', tab, { parent: 'holidays' });
    expect(res.status).toBe(403);
    const body = await res.json<{ error: string; needs: string; page: unknown; message: string }>();
    expect(body).toMatchObject({
      error: 'scope_needed',
      needs: 'write',
      page: { tab: 'rollbacks', title: 'Rollbacks', state },
    });
    expect(body.message).toContain(
      'acts for a Participant here, so it moves only never-verified pages',
    );
    // The words name who it acts for, never a scope or a per-agent permission (Work Tracker 1542).
    expect(body.message).not.toMatch(/scope|Allow Writing|grant/i);
    expect(body.message).toContain(
      `"Rollbacks"${tab === 'deploys' ? ', under the page you are moving,' : ''} ${state === 'verified' ? 'is verified' : 'is due for review'}`,
    );
    // An Editor's connection moves it, with nothing granted.
    expect((await move('agent-stored', tab, { parent: 'holidays' })).status).toBe(200);
  });

  it('keeps a page verified before verification was turned off verified for a move', async () => {
    await verify('rollbacks');
    const off = await kit.call('editor', 'PUT', '/api/documents/kb/knowledge-settings', {
      reviewEvery: 'never',
    });
    expect(off.status).toBe(200);
    expect((await pagesOf()).find((p) => p.tab === 'rollbacks')!.trust.state).toBe('off');
    expect((await move('participant-agent', 'rollbacks', { parent: null })).status).toBe(403);
    // A draft still moves.
    expect((await move('participant-agent', 'holidays', { parent: 'deploys' })).status).toBe(200);
  });

  it('lets a draft move under a verified page: the verified page’s writing does not change', async () => {
    await verify('deploys');
    expect((await move('participant-agent', 'holidays', { parent: 'deploys' })).status).toBe(200);
  });
});

// AI Editing alone decides what an Editor's agent changes; the person's role is the only other bound (ai-editing.md,
// knowledgebase-for-agents.md "Share roles", Work Tracker 1542). Nothing is granted per agent.
describe('scopes from the role alone', () => {
  it('lets an Editor’s connection write with nothing granted, and has no grant route', async () => {
    expect((await write('agent-stored')).status).toBe(200);
    expect((await read('holidays')).markdown).toContain('January');
    const context = await get<KnowledgeAgentContextResponse>('agent-stored', 'context');
    expect(context.scopes).toEqual(['read', 'suggest', 'write']);
    expect(context.aiEditing).toBe('unverified');
    const gone = await kit.call('editor', 'PUT', `/api/documents/kb/agents/${TOKEN_ID}/scopes`, {
      scopes: ['read'],
    });
    expect(gone.status).toBe(404);
  });

  it('never lets a Participant’s, a Viewer’s or a read-only agent write, whatever AI Editing allows', async () => {
    const open = await knowledgeKit({}, undefined, { aiEditing: 'any' });
    for (const who of ['participant-agent', 'viewer-agent', 'agent-read-only'] as const) {
      const res = await open.call(who, 'POST', '/api/documents/kb/tabs/holidays/pages', {
        article: { markdown: 'Everyone takes the first week of January off.' },
      });
      expect(res.status, who).toBe(403);
      const words = JSON.stringify(await res.json());
      expect(words, who).not.toMatch(/Allow Writing|grant/i);
    }
    const context = await get<KnowledgeAgentContextResponse>('participant-agent', 'context');
    expect(context.scopes).toEqual(['read', 'suggest']);
    expect((await get<KnowledgeAgentContextResponse>('viewer-agent', 'context')).scopes).toEqual([
      'read',
    ]);
  });

  it('says a read-only token reads alone, in words about the token, never a scope', async () => {
    const res = await kit.call(
      'agent-read-only',
      'POST',
      '/api/documents/kb/pages/deploys/suggestions',
      {
        reason: 'Why.',
        after: 'More.',
      },
    );
    expect(res.status).toBe(403);
    const body = await res.json<{ error: string; needs: string; message: string }>();
    expect(body).toMatchObject({ error: 'scope_needed', needs: 'write' });
    expect(body.message).toContain('read-only');
    expect(body.message).not.toMatch(/scope|Allow Writing/i);
  });

  it.each<['suggest' | 'unverified' | 'any', number, number]>([
    // Suggest Edits Only refuses every write, with the setting's own words.
    ['suggest', 409, 409],
    // Edit Unverified Pages rewrites a Never Verified page, never a verified one.
    ['unverified', 200, 409],
    // Edit Any Page rewrites a verified page too.
    ['any', 200, 200],
  ])(
    'under %s an Editor’s connection writes a never-verified page %i, a verified one %i',
    async (level, fresh, held) => {
      const k = await knowledgeKit({}, undefined, { aiEditing: level });
      expect(
        (await k.call('editor', 'POST', '/api/documents/kb/pages/rollbacks/verify')).status,
      ).toBe(200);
      const put = (tab: string) =>
        k.call('agent-stored', 'PUT', `/api/documents/kb/pages/${tab}`, { markdown: 'Rewritten.' });
      const draft = await put('holidays');
      expect(draft.status).toBe(fresh);
      const verified = await put('rollbacks');
      expect(verified.status).toBe(held);
      if (level === 'suggest')
        expect(await verified.json()).toMatchObject({ error: 'ai_editing_suggest_only' });
      if (level === 'unverified')
        expect(await verified.json()).toMatchObject({ error: 'page_verified' });
    },
  );

  it('refuses an agent’s write to a verified page, and takes it on one never verified', async () => {
    await verify('holidays');
    const res = await write('agent');
    expect(res.status).toBe(409);
    const answer = await res.json<{ error: string; message: string }>();
    expect(answer.error).toBe('page_verified');
    expect(answer.message).toContain('suggest_edit');
    expect((await read('holidays')).markdown).toContain('December');
    expect((await write('agent', 'rollbacks')).status).toBe(200);
  });

  it('refuses an agent’s write to a page whose review is due, and still takes its suggestion', async () => {
    await verify('holidays');
    // 90 days is the default interval: a day past it the review is due.
    const later = Date.now() + 91 * 86_400_000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later);
    try {
      expect((await read('holidays')).trust.state).toBe('review-due');
      const res = await write('agent');
      expect(res.status).toBe(409);
      const answer = await res.json<{ error: string; message: string }>();
      expect(answer.error).toBe('page_review_due');
      expect(answer.message).toContain('suggest_edit');
      expect((await read('holidays')).markdown).toContain('December');
      const suggested = await kit.call(
        'agent',
        'POST',
        '/api/documents/kb/pages/holidays/suggestions',
        { reason: 'The dates moved.', after: 'The office also closes on 2 January.' },
      );
      expect(suggested.status).toBe(201);
      // A person may write it: the review is theirs.
      expect(
        (await kit.call('editor', 'PUT', '/api/documents/kb/pages/holidays', { markdown: 'New.' }))
          .status,
      ).toBe(200);
    } finally {
      clock.mockRestore();
    }
  });
});

describe('Connected Agents in GET knowledge', () => {
  const agentsFor = async (who: Who) =>
    (await get<KnowledgeOverviewResponse>(who, 'knowledge')).agents;

  it('lists a connection with its door, its scopes from its role and when it was seen', async () => {
    await get('agent-stored', 'pages');
    const [agent, ...rest] = await agentsFor('editor');
    expect(rest).toEqual([]);
    expect(agent).toMatchObject({
      name: 'Coding Agent',
      door: 'mcp',
      scopes: ['read', 'suggest', 'write'],
      readsThisWeek: 0,
      topPages: [],
    });
    expect(agent!.id).not.toContain(TOKEN_ID);
    expect(agent!.lastSeenAt).toBeGreaterThan(0);
    expect(agent).not.toHaveProperty('tokenId');
    expect(agent).not.toHaveProperty('canHoldWrite');
  });

  it.each<[Who]>([['editor'], ['participant'], ['viewer'], ['agent-stored']])(
    'sends %s the scopes without the token’s id',
    async (who) => {
      await get('agent-stored', 'pages');
      const [agent] = await agentsFor(who);
      expect(agent!.scopes).toEqual(['read', 'suggest', 'write']);
      expect(agent).not.toHaveProperty('tokenId');
      expect(JSON.stringify(agent)).not.toContain(TOKEN_ID);
    },
  );

  it('shows a read-only token reading and a Participant’s agent suggesting, never writing', async () => {
    await get('agent-read-only', 'pages');
    expect((await agentsFor('editor'))[0]).toMatchObject({ scopes: ['read'] });
    await get('participant-agent', 'pages');
    expect((await agentsFor('editor'))[0]).toMatchObject({ scopes: ['read', 'suggest'] });
  });

  it('joins the reads counted under the connection’s name, and keeps an agent known only by its reads', async () => {
    await read('deploys', '', 'agent-stored');
    kit.db.sql.exec(
      `INSERT INTO page_reads (day, tab, reader_kind, agent, reads)
         VALUES ('${new Date().toISOString().slice(0, 10)}', 'holidays', 'agent', 'CLI', 2)`,
    );
    const agents = await agentsFor('editor');
    expect(agents.map((a) => [a.name, a.readsThisWeek, a.scopes ?? null])).toEqual([
      ['Coding Agent', 1, ['read', 'suggest', 'write']],
      ['CLI', 2, null],
    ]);
    expect(agents[0]!.topPages).toEqual([{ tab: 'deploys', title: 'Deploys' }]);
    expect(agents[1]).not.toHaveProperty('tokenId');
  });

  it('writes the row once an hour, and again when what it says changes', async () => {
    const rows = () =>
      kit.db.sql.prepare('SELECT last_seen AS at, read_only AS ro FROM agent_seen').all();
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    try {
      await get('agent-stored', 'pages');
      clock.mockReturnValue(start + 60_000);
      await get('agent-stored', 'pages');
      expect(rows()).toEqual([{ at: start, ro: 0 }]);
      clock.mockReturnValue(start + 3_600_000);
      await get('agent-stored', 'pages');
      expect(rows()).toEqual([{ at: start + 3_600_000, ro: 0 }]);
      clock.mockReturnValue(start + 3_600_001);
      await get('agent-read-only', 'pages');
      expect(rows()).toEqual([{ at: start + 3_600_001, ro: 1 }]);
    } finally {
      clock.mockRestore();
    }
  });
});
