import { describe, expect, it, vi } from 'vitest';
import { pagesOf, layOutPages, type Element, type Tab } from '@livedocuments/document';
import { pageEdits } from './page-edits';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/007-editor/pages-mode.md "Page actions": each edit is one tab commit.
const box = (id: string, cx: number) =>
  ({ id, type: 'shape', shape: 'square', x: cx - 10, y: -10, width: 20, height: 20 }) as Element;

function harness(tab: Tab, currentPage: () => string | null = () => null) {
  let tabs = [tab];
  const onGoTo = vi.fn();
  const onLayoutPlaced = vi.fn();
  const toastInfo = vi.fn();
  const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  });
  const edits = () =>
    pageEdits({
      tabId: tab.id,
      tab: tabs[0]!,
      current: pagesOf(tabs[0]),
      elements: tabs[0]!.elements,
      commitTabs,
      onGoTo,
      onLayoutPlaced,
      toastInfo,
      currentPage,
    });
  return { edits, tab: () => tabs[0]!, commitTabs, onGoTo, onLayoutPlaced, toastInfo };
}

const twoPages = (): Tab =>
  ({
    id: 't',
    name: 'T',
    elements: [box('a', 0), box('b', 794 + 96)],
    pages: [
      { id: 'page-1', orientation: 'portrait' },
      { id: 'page-2', orientation: 'portrait' },
    ],
  }) as unknown as Tab;

describe('Page edits', () => {
  it('renames, trimming, and clears an empty name', () => {
    const h = harness(twoPages());
    h.edits().rename('page-1', '  Intro  ');
    expect(pagesOf(h.tab())[0]!.name).toBe('Intro');
    h.edits().rename('page-1', '');
    expect(pagesOf(h.tab())[0]!.name).toBeUndefined();
  });

  it('stores A4 as no size, and skips a no-op', () => {
    const h = harness(twoPages());
    h.edits().setSize('page-1', 'a4');
    expect(h.commitTabs).not.toHaveBeenCalled();
    h.edits().setSize('page-1', 'square');
    expect(pagesOf(h.tab())[0]!.size).toBe('square');
    h.edits().setSize('page-1', 'a4');
    expect('size' in pagesOf(h.tab())[0]!).toBe(false);
  });

  it('moves a page with its content', () => {
    const h = harness(twoPages());
    h.edits().movePage('page-1', 1);
    expect(pagesOf(h.tab()).map((p) => p.id)).toEqual(['page-2', 'page-1']);
    const a = h.tab().elements.find((e) => e.id === 'a') as Element & { x: number };
    expect(a.x + 10).toBe(794 + 96);
  });

  // docs/specs/007-editor/pages-mode.md "Page actions": a delete never leaves nothing in view.
  it('goes to the page before a deleted one, or the next when the first goes', () => {
    const last = harness(twoPages());
    last.edits().removePage!('page-2');
    expect(last.onGoTo).toHaveBeenLastCalledWith('page-1');
    const first = harness(twoPages());
    first.edits().removePage!('page-1');
    expect(first.onGoTo).toHaveBeenLastCalledWith('page-2');
  });

  // docs/specs/007-editor/start-diagramming.md "Start Making Pages": the last page can go too.
  it('deletes the last page with everything on the tab, and brings Start Making Pages back', async () => {
    const { dismissEmptyCard, emptyCardDismissed } =
      await import('@liveworkspace/workbench/components/canvas/empty-card-dismissed');
    dismissEmptyCard('t:pages');
    const h = harness({
      id: 't',
      name: 'T',
      elements: [box('a', 0)],
      pages: [{ id: 'page-1', orientation: 'portrait', kind: 'infographic' }],
    } as unknown as Tab);
    h.edits().removePage!('page-1');
    expect(h.tab().elements).toEqual([]);
    expect(pagesOf(h.tab())).toHaveLength(1);
    expect(pagesOf(h.tab())[0]!.kind).toBeUndefined();
    expect(emptyCardDismissed('t:pages')).toBe(false);
  });

  // The tab is read again as the last page's delete lands (as livedesign's, #1498).
  it("deleting the last page keeps a peer's page, lock or delete that landed since", () => {
    const one = (): Tab =>
      ({
        id: 't',
        name: 'T',
        elements: [box('a', 0)],
        pages: [{ id: 'page-1', orientation: 'portrait' }],
      }) as unknown as Tab;
    const run = (peer: Tab) => {
      let tabs = [one()];
      const edits = pageEdits({
        tabId: 't',
        tab: tabs[0]!,
        current: pagesOf(tabs[0]),
        elements: tabs[0]!.elements,
        commitTabs: (map) => {
          tabs = map([peer]);
        },
        onGoTo: vi.fn(),
        onLayoutPlaced: vi.fn(),
        toastInfo: vi.fn(),
        currentPage: () => null,
      });
      edits.removePage!('page-1');
      return tabs[0]!;
    };
    const added = run(twoPages());
    expect(pagesOf(added).map((p) => p.id)).toEqual(['page-2']);
    expect(added.elements.map((e) => e.id)).toEqual(['b']);
    const locked = {
      ...one(),
      pages: [{ id: 'page-1', orientation: 'portrait', locked: true }],
    } as unknown as Tab;
    expect(run(locked)).toBe(locked);
    const replaced = {
      ...one(),
      pages: [{ id: 'page-9', orientation: 'portrait' }],
    } as unknown as Tab;
    expect(run(replaced)).toBe(replaced);
  });

  it('deletes a page with its content, and the next page closes the gap', () => {
    const h = harness(twoPages());
    h.edits().removePage!('page-1');
    expect(h.tab().elements.map((e) => e.id)).toEqual(['b']);
    const b = h.tab().elements[0] as Element & { x: number };
    expect(b.x + 10).toBe(0);
  });

  it('duplicates a page, announcing the copy', () => {
    const h = harness(twoPages());
    h.edits().duplicatePage!('page-1');
    const ids = pagesOf(h.tab()).map((p) => p.id);
    expect(ids).toHaveLength(3);
    expect([ids[0], ids[2]]).toEqual(['page-1', 'page-2']);
    expect(h.tab().elements).toHaveLength(3);
    expect(h.onGoTo).toHaveBeenCalledWith(ids[1]);
  });

  it('paints and clears a background', () => {
    const h = harness(twoPages());
    h.edits().setBackground('page-2', {
      fill: { kind: 'solid', color: '#0f172a' },
      pattern: 'dots',
    });
    expect(pagesOf(h.tab())[1]!.background?.pattern).toBe('dots');
    const commits = h.commitTabs.mock.calls.length;
    // The same again is no edit.
    h.edits().setBackground('page-2', { pattern: 'dots' });
    expect(h.commitTabs.mock.calls.length).toBe(commits);
    h.edits().setBackground('page-2', { fill: undefined, pattern: undefined });
    expect(pagesOf(h.tab())[1]!.background).toBeUndefined();
  });

  it('replaces a page with a layout inside its margins, leaving other pages alone', async () => {
    const h = harness(twoPages());
    expect(h.edits().contentCount('page-1')).toBe(1);
    await h.edits().applyLayout('page-1', 'key-stats');
    const els = h.tab().elements;
    expect(els.some((e) => e.id === 'a')).toBe(false);
    expect(els.some((e) => e.id === 'b')).toBe(true);
    expect(h.edits().contentCount('page-1')).toBe(els.length - 1);
    expect(h.onLayoutPlaced).toHaveBeenCalled();
  });

  it('carries what was written on the page into the new layout', async () => {
    const h = harness(twoPages());
    await h.edits().applyLayout('page-1', 'title');
    const written = h
      .tab()
      .elements.map((e) =>
        e.type === 'text' && e.label === 'Your big headline' ? { ...e, label: 'Q3 Results' } : e,
      );
    h.commitTabs((ts) => [{ ...ts[0]!, elements: written }]);
    await h.edits().applyLayout('page-1', 'poster');
    const labels = h.tab().elements.flatMap((e) => (e.type === 'text' ? [e.label] : []));
    expect(labels).toContain('Q3 Results');
    // The poster's own placeholder headline gave its place up.
    expect(labels).not.toContain('Make it bold');
    // The other page's content stays where it is.
    expect(h.tab().elements.some((e) => e.id === 'b')).toBe(true);
  });

  it('frames a turned or resized page again, as the view frames the page itself', () => {
    const h = harness(twoPages());
    h.edits().setOrientation('page-1', 'landscape');
    expect(h.onGoTo).toHaveBeenLastCalledWith('page-1');
    h.onGoTo.mockClear();
    h.edits().setSize('page-1', 'a3');
    expect(h.onGoTo).toHaveBeenLastCalledWith('page-1');
  });

  it('re-fits a full page into the page when it turns, text scaling with it', async () => {
    const h = harness(twoPages());
    await h.edits().applyLayout('page-1', 'top-tips');
    h.edits().setOrientation('page-1', 'landscape');
    const [page] = layOutPages(pagesOf(h.tab()));
    const r = page!.rect;
    const onPage = h.tab().elements.filter((e) => e.id !== 'b' && e.type !== 'arrow');
    for (const e of onPage as (Element & {
      x: number;
      y: number;
      width: number;
      height: number;
    })[]) {
      expect(e.x).toBeGreaterThanOrEqual(r.x - 1);
      expect(e.y).toBeGreaterThanOrEqual(r.y - 1);
      expect(e.x + e.width).toBeLessThanOrEqual(r.x + r.width + 1);
      expect(e.y + e.height).toBeLessThanOrEqual(r.y + r.height + 1);
    }
    const title = onPage.find((e) => e.type === 'text') as { textScale?: number };
    expect(title.textScale).toBeLessThan(2);
  });

  // pages-mode.md "Sizes".
  it("scales a labelled shape's words with it when a turn shrinks it", () => {
    const tall = { ...box('a', 60), label: 'Continue', textSize: 16, height: 1000 } as Element;
    const h = harness({ ...twoPages(), elements: [tall] });
    h.edits().setOrientation('page-1', 'landscape');
    const [button] = h.tab().elements as { textScale?: number; height: number }[];
    expect(button!.height).toBeLessThan(1000);
    expect(button!.textScale).toBeCloseTo(button!.height / 1000, 2);
  });
});

describe('Page edits: documents', () => {
  const withDocument = (): Tab =>
    ({
      id: 't',
      name: 'T',
      elements: [],
      pages: [
        { id: 'page-1', orientation: 'portrait', size: 'square' },
        { id: 'd1', orientation: 'portrait', kind: 'article', flow: 'f' },
        { id: 'd2', orientation: 'portrait', kind: 'article', flow: 'f' },
      ],
      articles: { f: { blocks: [{ id: 'b', type: 'paragraph', runs: [{ text: 'Hi' }] }] } },
    }) as unknown as Tab;

  // A tab stored before one kind a tab (docs/specs/007-editor/pages-mode.md): its first page's
  // kind is the one it takes.
  it('adds an infographic page like the last infographic, never another article', () => {
    const h = harness(withDocument());
    h.edits().addPage!('infographic');
    expect(pagesOf(h.tab()).at(-1)).toMatchObject({ size: 'square' });
    h.edits().addPage!('article');
    expect(pagesOf(h.tab())).toHaveLength(4);
    expect(Object.keys(h.tab().articles!)).toHaveLength(1);
  });

  it('turns, sizes and paints every page of a document together', () => {
    const h = harness(withDocument());
    h.edits().setOrientation('d2', 'landscape');
    h.edits().setSize('d1', 'letter');
    h.edits().setBackground('d1', { pattern: 'lines' });
    const [, a, b] = pagesOf(h.tab());
    for (const p of [a!, b!]) {
      expect(p).toMatchObject({
        orientation: 'landscape',
        size: 'letter',
        background: { pattern: 'lines' },
      });
    }
  });

  it('moves, duplicates and deletes the whole document', () => {
    const h = harness(withDocument());
    expect(h.edits().canMove('d2', 1)).toBe(false);
    h.edits().movePage('d2', -1);
    expect(pagesOf(h.tab()).map((p) => p.id)).toEqual(['d1', 'd2', 'page-1']);
    h.edits().duplicatePage!('d1');
    expect(pagesOf(h.tab())).toHaveLength(5);
    expect(Object.keys(h.tab().articles!)).toHaveLength(2);
    h.edits().removePage!('d2');
    expect(pagesOf(h.tab())).toHaveLength(3);
    expect(Object.keys(h.tab().articles!)).toHaveLength(1);
  });
});

// docs/specs/007-editor/pages-mode.md "Page kinds", "Sizes": a slide is added landscape in a
// slide size, keeps to the slide sizes and never turns.
describe('slide page edits', () => {
  const slideTab = (): Tab =>
    ({
      id: 't',
      name: 'T',
      elements: [],
      pages: [
        { id: 'page-1', orientation: 'portrait', size: 'social', kind: 'infographic' },
        { id: 's1', orientation: 'landscape', size: 'slide-classic', kind: 'slide' },
      ],
    }) as unknown as Tab;

  const deck = (): Tab =>
    ({
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 's1', orientation: 'landscape', size: 'slide-classic', kind: 'slide' }],
    }) as unknown as Tab;

  it('adds a slide in the last slide size, and no page of another kind', async () => {
    const { track } = await import('@/lib/telemetry');
    const h = harness(deck());
    h.edits().addPage!('slide');
    expect(track).toHaveBeenLastCalledWith('Tab', 'Changed', 'SlidePageAdded');
    h.edits().addPage!('infographic');
    h.edits().addPage!('article');
    const pages = pagesOf(h.tab());
    expect(pages).toHaveLength(2);
    expect(pages[1]).toMatchObject({
      orientation: 'landscape',
      size: 'slide-classic',
      kind: 'slide',
    });
  });

  // pages-mode.md "Adding a page": right after the page someone is on, or after the page whose + was pressed.
  it('adds right after the page someone is on, and goes to it', () => {
    const h = harness(twoPages(), () => 'page-1');
    h.edits().addPage!('infographic');
    const ids = pagesOf(h.tab()).map((p) => p.id);
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe('page-1');
    expect(ids[2]).toBe('page-2');
    expect(h.onGoTo).toHaveBeenLastCalledWith(ids[1]);
    // page-2's box moved along with page-2, now the third page.
    const b = h.tab().elements.find((e) => e.id === 'b') as Element & { x: number };
    expect(b.x).toBeGreaterThan(794 + 96);
  });

  it('adds after the last page with no current page, and after the page whose + was pressed', () => {
    const last = harness(twoPages());
    last.edits().addPage!('infographic');
    const ids = pagesOf(last.tab()).map((p) => p.id);
    expect(ids.slice(0, 2)).toEqual(['page-1', 'page-2']);
    const beside = harness(twoPages(), () => 'page-2');
    beside.edits().addPageLike!('page-1');
    expect(pagesOf(beside.tab())[0]!.id).toBe('page-1');
    expect(pagesOf(beside.tab())[2]!.id).toBe('page-2');
  });

  it('adds no slide to an infographic tab (one kind a tab)', () => {
    const h = harness(twoPages());
    h.edits().addPage!('slide');
    expect(h.commitTabs).not.toHaveBeenCalled();
    expect(pagesOf(h.tab())).toHaveLength(2);
  });

  it('never turns a slide, nor gives it a size that is not a slide size', () => {
    const h = harness(slideTab());
    h.edits().setOrientation('s1', 'portrait');
    h.edits().setSize('s1', 'a4');
    expect(h.commitTabs).not.toHaveBeenCalled();
    h.edits().setSize('s1', 'slide');
    expect(pagesOf(h.tab())[1]).toMatchObject({
      orientation: 'landscape',
      size: 'slide',
    });
  });

  it('never gives an infographic page a slide size, nor turns one still on it', () => {
    const h = harness(slideTab());
    h.edits().setSize('page-1', 'slide');
    expect(pagesOf(h.tab())[0]).toMatchObject({ size: 'social' });
    const old = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 'page-1', orientation: 'portrait', size: 'slide', kind: 'infographic' }],
    } as unknown as Tab);
    old.edits().setOrientation('page-1', 'landscape');
    expect(old.commitTabs).not.toHaveBeenCalled();
  });

  it('chooses Slide for the only, empty page', async () => {
    const { track } = await import('@/lib/telemetry');
    const h = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 'page-1', orientation: 'portrait' }],
    } as unknown as Tab);
    h.edits().choosePageKind('page-1', 'slide');
    expect(track).toHaveBeenLastCalledWith('Tab', 'Changed', 'PageKindSlide');
    expect(pagesOf(h.tab())[0]).toMatchObject({ kind: 'slide', size: 'slide' });
  });
});

describe('locking a page (docs/specs/007-editor/pages-mode.md "Locking a page")', () => {
  it('locks and unlocks a page, one edit each', () => {
    const h = harness(twoPages());
    h.edits().setLocked('page-1', true);
    expect(pagesOf(h.tab())[0]!.locked).toBe(true);
    expect(h.edits().isLocked('page-1')).toBe(true);
    h.edits().setLocked('page-1', false);
    expect(pagesOf(h.tab())[0]!.locked).toBeUndefined();
  });

  it('refuses every edit of a locked page, and duplicates it unlocked', async () => {
    const h = harness(twoPages());
    h.edits().setLocked('page-1', true);
    const before = h.tab();
    h.edits().rename('page-1', 'New');
    h.edits().setOrientation('page-1', 'landscape');
    h.edits().setSize('page-1', 'a3');
    h.edits().setBackground('page-1', { fill: { kind: 'solid', color: '#000000' } });
    await h.edits().applyLayout('page-1', 'top-tips');
    h.edits().removePage?.('page-1');
    expect(h.tab()).toBe(before);
    h.edits().duplicatePage?.('page-1');
    const copy = pagesOf(h.tab())[1]!;
    expect(copy.id).not.toBe('page-1');
    expect(copy.locked).toBeUndefined();
  });

  it("refuses the edits an article's pages share when any of them is locked", () => {
    const h = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [
        { id: 'd1', orientation: 'portrait', kind: 'article', flow: 'f' },
        { id: 'd2', orientation: 'portrait', kind: 'article', flow: 'f', locked: true },
      ],
      articles: { f: { blocks: [] } },
    } as unknown as Tab);
    const before = h.tab();
    h.edits().setOrientation('d1', 'landscape');
    h.edits().removePage?.('d1');
    expect(h.tab()).toBe(before);
  });

  it("renames an unlocked page of an article another of whose pages is locked: a name is a page's own", () => {
    const h = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [
        { id: 'd1', orientation: 'portrait', kind: 'article', flow: 'f', locked: true },
        { id: 'd2', orientation: 'portrait', kind: 'article', flow: 'f' },
      ],
      articles: { f: { blocks: [] } },
    } as unknown as Tab);
    h.edits().rename('d2', 'Part two');
    expect(pagesOf(h.tab())[1]!.name).toBe('Part two');
    h.edits().rename('d1', 'Part one');
    expect(pagesOf(h.tab())[0]!.name).toBeUndefined();
  });

  it('gives a page only the sizes its kind offers', () => {
    const h = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 'd1', orientation: 'portrait', kind: 'article', flow: 'f' }],
      articles: { f: { blocks: [] } },
    } as unknown as Tab);
    h.edits().setSize('d1', 'slide');
    h.edits().setSize('d1', 'slide-classic');
    expect(h.commitTabs).not.toHaveBeenCalled();
  });
});

// docs/specs/007-editor/pages-mode.md "Sizes", "Split Into Pages".
describe('Fit to Content page edits', () => {
  const fitTab = (elements: Element[]): Tab =>
    ({
      id: 't',
      name: 'T',
      elements,
      pages: [
        {
          id: 'f',
          orientation: 'landscape',
          size: 'fit',
          fit: { width: 3000, height: 1000 },
          kind: 'infographic',
        },
      ],
    }) as unknown as Tab;

  it('never gives a page Fit to Content, and leaves its sides behind when sized away', () => {
    const plain = harness(twoPages());
    plain.edits().setSize('page-1', 'fit');
    expect(plain.commitTabs).not.toHaveBeenCalled();
    const h = harness(fitTab([box('a', 0)]));
    h.edits().setSize('f', 'a3');
    const page = pagesOf(h.tab())[0]!;
    expect(page.size).toBe('a3');
    expect('fit' in page).toBe(false);
  });

  it('splits a page into a page per group, says so and goes to the first', () => {
    const h = harness(fitTab([box('a', -1200), box('b', 1200)]));
    h.edits().splitPage('f');
    const pages = pagesOf(h.tab());
    expect(pages).toHaveLength(2);
    expect(h.toastInfo).toHaveBeenCalledWith('Split Page 1 into 2 pages. Undo puts it back.');
    expect(h.onGoTo).toHaveBeenLastCalledWith(pages[0]!.id);
  });

  it('says what a split did and goes to its first page even when the commit runs later', () => {
    const tab = fitTab([box('a', -1200), box('b', 1200)]);
    const later: ((ts: Tab[]) => Tab[])[] = [];
    const toastInfo = vi.fn();
    const onGoTo = vi.fn();
    const edits = pageEdits({
      tabId: tab.id,
      tab,
      current: pagesOf(tab),
      elements: tab.elements,
      commitTabs: (map) => void later.push(map),
      onGoTo,
      onLayoutPlaced: vi.fn(),
      toastInfo,
    });
    edits.splitPage('f');
    expect(toastInfo).toHaveBeenCalledWith('Split Page 1 into 2 pages. Undo puts it back.');
    const [after] = later[0]!([tab]);
    expect(onGoTo).toHaveBeenLastCalledWith(pagesOf(after)[0]!.id);
  });

  // docs/specs/003-system-architecture/react-state-and-effects.md "A handler decides before it commits": an edit that
  // cannot land (no longer editing, or the tab locked) says nothing and goes nowhere.
  it('neither tells nor glides for a split or duplicate that cannot land', () => {
    for (const blocked of [
      { tab: fitTab([box('a', -1200), box('b', 1200)]), mayEdit: () => false },
      {
        tab: { ...fitTab([box('a', -1200), box('b', 1200)]), locked: true } as Tab,
        mayEdit: () => true,
      },
    ]) {
      const toastInfo = vi.fn();
      const onGoTo = vi.fn();
      const commitTabs = vi.fn();
      const edits = pageEdits({
        tabId: blocked.tab.id,
        tab: blocked.tab,
        current: pagesOf(blocked.tab),
        elements: blocked.tab.elements,
        commitTabs,
        onGoTo,
        onLayoutPlaced: vi.fn(),
        toastInfo,
        mayEdit: blocked.mayEdit,
      });
      edits.splitPage('f');
      edits.duplicatePage?.('f');
      edits.addPage?.('infographic');
      expect(toastInfo).not.toHaveBeenCalled();
      expect(onGoTo).not.toHaveBeenCalled();
      expect(commitTabs).not.toHaveBeenCalled();
    }
  });

  it('says there is nothing to split on a page that is one group', () => {
    const h = harness(fitTab([box('a', 0), box('b', 40)]));
    h.edits().splitPage('f');
    expect(pagesOf(h.tab())).toHaveLength(1);
    expect(h.toastInfo).toHaveBeenCalledWith('Page 1 is one group: nothing to split.');
    expect(h.onGoTo).not.toHaveBeenCalled();
  });

  it('adds an A4 page after a Fit to Content page, its sides being that page alone', () => {
    const h = harness(fitTab([box('a', 0)]));
    h.edits().addPage!('infographic');
    const added = pagesOf(h.tab())[1]!;
    expect(added.size).toBeUndefined();
    expect('fit' in added).toBe(false);
  });

  it('says so at the page limit rather than splitting into one page', () => {
    const tab = fitTab([box('a', -1200), box('b', 1200)]);
    const rest = Array.from({ length: 99 }, (_, i) => ({ id: `p${i}`, orientation: 'portrait' }));
    const h = harness({ ...tab, pages: [...tab.pages!, ...rest] } as unknown as Tab);
    h.edits().splitPage('f');
    expect(h.commitTabs).not.toHaveBeenCalled();
    expect(h.toastInfo).toHaveBeenCalledWith(
      'A tab holds at most 100 pages: delete one to split this page.',
    );
  });

  it('refuses to split a locked page', () => {
    const tab = fitTab([box('a', -1200), box('b', 1200)]);
    const locked = {
      ...tab,
      pages: [{ ...(tab.pages![0] as object), locked: true }],
    } as unknown as Tab;
    const h = harness(locked);
    h.edits().splitPage('f');
    expect(h.commitTabs).not.toHaveBeenCalled();
    expect(h.toastInfo).not.toHaveBeenCalled();
  });
});
