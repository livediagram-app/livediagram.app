// The pure parts of Home's added widgets (liveworkspace/docs/specs/004-index/one-explorer.md "Widgets you add"):
// their layout moves, which a page shows, Ask Knowledge's reads and words, a folder's order and the picker's order.
import { describe, expect, it, vi } from 'vitest';
import { makeItem } from '../../test/fakeClient';
import { askHref } from './AskKnowledgeWidget';
import { knowledgebasesInOrder } from './AddWidgetDialog';
import { addWidget, removeWidget, replaceWidget } from './dashboard';
import { folderShown } from './FolderWidget';
import { widgetName, widgetShown, withHidden } from './HomeDashboard';
import {
  isKnowledgeGone,
  knowledgeHost,
  markedRuns,
  MATCH_END,
  MATCH_START,
  onePerPage,
  startingPages,
  type KnowledgeHit,
} from './knowledge-host';
import { cardsCount, myCards, overdueCount } from './my-cards';

const BASE = {
  main: ['recent' as const],
  side: ['inbox' as const, 'live' as const, 'used' as const],
};

describe('layout moves', () => {
  it('adds at the top of a column, once', () => {
    const one = addWidget(BASE, 'cards', false);
    expect(one.side[0]).toBe('cards');
    expect(addWidget(one, 'cards', true)).toBe(one);
    expect(addWidget(BASE, 'folder:f1', true).main).toEqual(['folder:f1', 'recent']);
  });

  it('removes, and swaps one in place, or drops it where the new one is there already', () => {
    const with2 = {
      main: ['recent', 'folder:a'],
      side: ['folder:b', 'inbox', 'live', 'used'],
    } as const;
    const l = { main: [...with2.main], side: [...with2.side] };
    expect(removeWidget(l, 'folder:a').main).toEqual(['recent']);
    expect(replaceWidget(l, 'folder:a', 'folder:c').main).toEqual(['recent', 'folder:c']);
    expect(replaceWidget(l, 'folder:a', 'folder:b')).toEqual({
      main: ['recent'],
      side: ['folder:b', 'inbox', 'live', 'used'],
    });
  });
});

describe('what a page shows', () => {
  const all = { inbox: true, cards: true, knowledge: true };
  it('shows a folder anywhere, My Cards and Ask Knowledge only where the page can', () => {
    expect(widgetShown('folder:x', { inbox: false, cards: false, knowledge: false })).toBe(true);
    expect(widgetShown('cards', { ...all, cards: false })).toBe(false);
    expect(widgetShown('knowledge:k', { ...all, knowledge: false })).toBe(false);
    expect(widgetShown('inbox', { ...all, inbox: false })).toBe(false);
  });

  it('keeps what it hides where the saved layout had it', () => {
    const saved = { main: ['recent'], side: ['cards', 'inbox', 'live', 'used'] } as const;
    const can = { inbox: false, cards: false, knowledge: true };
    const edited = { main: ['used', 'recent'], side: ['live'] } as const;
    expect(
      withHidden(
        { main: [...edited.main], side: [...edited.side] },
        { main: [...saved.main], side: [...saved.side] },
        can,
      ),
    ).toEqual({ main: ['used', 'recent'], side: ['cards', 'inbox', 'live'] });
  });

  it('names a folder widget by its folder', () => {
    expect(widgetName('folder:f1', (id) => (id === 'f1' ? 'Launch' : null))).toBe('Launch');
    expect(widgetName('folder:f2', () => null)).toBe('Folder');
    expect(widgetName('knowledge:k')).toBe('Ask Knowledge');
    expect(widgetName('used')).toBe('Most Used');
  });
});

describe('Ask Knowledge', () => {
  it('reads the search and the pages through the caller, one result a page', async () => {
    const api = vi.fn(async (path: string) => {
      if (path.includes('/search'))
        return Response.json({
          results: [
            {
              id: 'p1:b1',
              tab: 'p1',
              isTitle: false,
              title: 'Deploys',
              titleMarked: 'Deploys',
              snippet: 'run it',
              trust: 'verified',
            },
            {
              id: 'p1',
              tab: 'p1',
              isTitle: true,
              title: 'Deploys',
              titleMarked: `${MATCH_START}Deploys${MATCH_END}`,
              snippet: '',
              trust: 'verified',
            },
            { tab: 'p2', isTitle: false, title: 'Rollbacks', snippet: 'undo', trust: 'nonsense' },
            { nope: true },
          ],
        });
      return Response.json({
        pages: [
          {
            tab: 'p1',
            title: 'Old',
            trust: { state: 'never-verified', stale: false },
            updatedAt: 1,
          },
          { tab: 'c1', title: 'A diagram', kind: 'connected', app: 'livediagram' },
          { tab: 'p2', title: 'Trusted', trust: { state: 'verified', stale: false }, updatedAt: 0 },
          { tab: 'p3', title: '  ', trust: { state: 'verified', stale: false } },
        ],
      });
    });
    const host = knowledgeHost(api);
    expect(knowledgeHost(api)).toBe(host);
    const hits = onePerPage(await host.search('kb 1', 'deploy'.repeat(50)));
    expect(api.mock.calls[0]![0]).toMatch(/^\/documents\/kb%201\/search\?q=/);
    // The query is capped at liveknowledge's limit.
    expect(decodeURIComponent(api.mock.calls[0]![0].split('q=')[1]!)).toHaveLength(200);
    expect(hits.map((h: KnowledgeHit) => [h.tab, h.isTitle, h.snippet, h.trust])).toEqual([
      ['p1', true, 'run it', 'verified'],
      ['p2', false, 'undo', 'off'],
    ]);
    const pages = await host.pages('kb 1');
    expect(startingPages(pages, 5).map((p) => p.tab)).toEqual(['p2', 'p1']);
  });

  it('calls a 404 or 403 gone, a 500 not', async () => {
    const answer = (status: number) => knowledgeHost(async () => new Response('', { status }));
    await expect(answer(404).pages('k')).rejects.toSatisfy(isKnowledgeGone);
    await expect(answer(403).pages('k')).rejects.toSatisfy(isKnowledgeGone);
    await expect(answer(500).pages('k')).rejects.not.toSatisfy(isKnowledgeGone);
  });

  it('marks the matched words', () => {
    expect(markedRuns(`a ${MATCH_START}b${MATCH_END} c`)).toEqual([
      { text: 'a ', marked: false },
      { text: 'b', marked: true },
      { text: ' c', marked: false },
    ]);
  });

  it('opens Ask with the question, keeping the page and the address', () => {
    expect(askHref('/k/kb1#t=p1', 'How do I deploy?')).toBe(
      '/k/kb1?view=ask&ask=How+do+I+deploy%3F#t=p1',
    );
    expect(askHref('https://www.liveknowledge.app/k/kb1?x=1', 'a')).toBe(
      'https://www.liveknowledge.app/k/kb1?x=1&view=ask&ask=a',
    );
  });

  it('lists knowledgebases most recently opened first, never trashed or another app’s', () => {
    const kb = (n: number, over = {}) => makeItem(n, { app: 'liveknowledge', ...over });
    const order = knowledgebasesInOrder([
      kb(1, { lastOpenedAt: 5 }),
      kb(2, { lastOpenedAt: 9 }),
      kb(3, { lastOpenedAt: null }),
      kb(4, { trashedAt: 1 }),
      makeItem(5),
    ]);
    expect(order.map((i) => i.id)).toEqual(['item-2', 'item-1', 'item-3']);
  });
});

describe('My Cards and a folder', () => {
  it('counts the overdue and says so in the heading', () => {
    expect(cardsCount(0, 0)).toBeNull();
    expect(cardsCount(4, 0)).toBe('4');
    expect(cardsCount(4, 2)).toBe('4 · 2 overdue');
    expect(myCards(null, 'me')).toEqual([]);
    expect(overdueCount([], Date.now())).toBe(0);
  });

  it('orders a folder last changed first', () => {
    const items = [
      makeItem(1, { updatedAt: 5 }),
      makeItem(2, { updatedAt: 9 }),
      makeItem(3, { updatedAt: 1 }),
    ];
    expect(folderShown(items, 2).map((i) => i.id)).toEqual(['item-2', 'item-1']);
  });
});
