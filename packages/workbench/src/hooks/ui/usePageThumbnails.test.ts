// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sameList, samePage, usePageThumbnails, type PageThumbnailKit } from './usePageThumbnails';

// Each paged editor's docs/specs/007-editor/pages-mode.md "Contents": the shared pictures' own branches, with a kit
// standing in for an editor (each editor's usePageThumbnails.test.ts drives them with its real pages and renderer).
type Page = {
  id: string;
  size: string;
  rect: { x: number; y: number; width: number; height: number };
};
type Tab = { id: string; pages: Page[]; elements: Record<string, string[]>; look: string };
type Laid = { tab: Tab; byId: Map<string, Page>; imageIds: string[] };
type In = { page: Page; elements: string[] };
type Ctx = { surface: string };

const draw = vi.fn((pageId: string, look: string) =>
  pageId === 'blank' ? null : `${pageId}:${look}`,
);
const passes = vi.fn();
const KIT: PageThumbnailKit<Tab, Laid, string, In, string, Ctx> = {
  shows: (tab) => [tab.pages, tab.elements, tab.look],
  layOut: (tab, pageIds) => ({
    tab,
    byId: new Map(tab.pages.map((p) => [p.id, p])),
    imageIds: pageIds.flatMap((id) => tab.elements[id] ?? []),
  }),
  useImageSources: () => (id) => `url:${id}`,
  shared: ({ tab }, ctx) => [tab.look, ctx.surface],
  pass: ({ tab }) => {
    passes();
    return tab.look;
  },
  inputsOf: ({ tab, byId }, _pass, pageId) => {
    const page = byId.get(pageId);
    return page ? { page, elements: tab.elements[pageId] ?? [] } : null;
  },
  same: (a, b) => samePage(a.page, b.page) && sameList(a.elements, b.elements),
  draw: (_laid, pass, pageId) => draw(pageId, pass),
};

const rect = { x: 0, y: 0, width: 100, height: 50 };
const page = (id: string, over: Partial<Page> = {}): Page => ({ id, size: 'a4', rect, ...over });
const tabOf = (over: Partial<Tab> = {}): Tab => ({
  id: 't1',
  pages: [page('p1'), page('p2'), page('blank')],
  elements: { p1: ['a'], p2: ['b'] },
  look: 'plain',
  ...over,
});
const CTX: Ctx = { surface: 'light' };

afterEach(() => {
  draw.mockClear();
  passes.mockClear();
  vi.useRealTimers();
});

function render(tab: Tab, ids: readonly string[], settleMs = 0, ctx = CTX) {
  return renderHook(
    (p: { tab: Tab; ids: readonly string[]; ctx: Ctx }) =>
      usePageThumbnails(KIT, p.tab, p.ids, settleMs, p.ctx),
    { initialProps: { tab, ids, ctx } },
  );
}

describe('usePageThumbnails', () => {
  it('draws each row in view, skipping a page not in the row and a page with no picture', () => {
    const { result } = render(tabOf(), ['p1', 'p2', 'gone', 'blank']);
    expect([...result.current]).toEqual([
      ['p1', 'p1:plain'],
      ['p2', 'p2:plain'],
    ]);
    expect(draw.mock.calls.map((c) => c[0])).toEqual(['p1', 'p2', 'blank']);
  });

  it('redraws only the page an edit touched, and nothing for a new tab object showing the same', () => {
    const tab = tabOf();
    const { result, rerender } = render(tab, ['p1', 'p2']);
    draw.mockClear();
    rerender({ tab: { ...tab }, ids: ['p1', 'p2'], ctx: CTX });
    expect(draw).not.toHaveBeenCalled();
    const before = result.current;
    rerender({
      tab: { ...tab, elements: { ...tab.elements, p2: ['c'] } },
      ids: ['p1', 'p2'],
      ctx: CTX,
    });
    expect(draw.mock.calls.map((c) => c[0])).toEqual(['p2']);
    expect(result.current.get('p1')).toBe(before.get('p1'));
  });

  it('redraws a page that moved or changed its own fields', () => {
    const tab = tabOf();
    const { rerender } = render(tab, ['p1', 'p2']);
    draw.mockClear();
    rerender({
      tab: {
        ...tab,
        pages: [page('p1', { rect: { ...rect, x: 10 } }), page('p2', { size: 'a3' })],
      },
      ids: ['p1', 'p2'],
      ctx: CTX,
    });
    expect(draw.mock.calls.map((c) => c[0])).toEqual(['p1', 'p2']);
  });

  it('redraws every page when what they share changes', () => {
    const tab = tabOf();
    const { rerender } = render(tab, ['p1', 'p2']);
    draw.mockClear();
    rerender({ tab, ids: ['p1', 'p2'], ctx: { surface: 'dark' } });
    expect(draw.mock.calls.map((c) => c[0])).toEqual(['p1', 'p2']);
  });

  it('with settleMs, holds the last pictures until the tab has rested', () => {
    vi.useFakeTimers();
    const tab = tabOf();
    const { result, rerender } = render(tab, ['p1'], 200);
    expect(result.current.get('p1')).toBe('p1:plain');
    rerender({ tab: { ...tab, look: 'bold' }, ids: ['p1'], ctx: CTX });
    rerender({ tab: { ...tab, look: 'bolder' }, ids: ['p1'], ctx: CTX });
    expect(result.current.get('p1')).toBe('p1:plain');
    act(() => void vi.advanceTimersByTime(200));
    expect(result.current.get('p1')).toBe('p1:bolder');
  });
});

describe('sameList and samePage', () => {
  it('compare value by value, and a page by its fields and its place', () => {
    expect(sameList([1, 'a'], [1, 'a'])).toBe(true);
    expect(sameList([1], [1, 2])).toBe(false);
    expect(samePage(page('p1'), page('p1'))).toBe(true);
    expect(samePage(page('p1'), page('p1', { rect: { ...rect, height: 1 } }))).toBe(false);
    expect(samePage(page('p1'), { ...page('p1'), extra: 1 } as Page)).toBe(false);
  });
});
