// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LANDING_CHECK_MS,
  LANDING_SETTLE_MS,
  usePagesMode,
  type PagesModeKit,
  type PagesModeMeasure,
  type PagesModeSnapDeps,
} from './usePagesMode';

// Each paged editor's docs/specs/007-editor/pages-mode.md: the shared pages' own branches, with a kit standing in for
// an editor (each editor's usePagesMode.*.test.ts drives them with its real pages, snap and last page).
const glides = vi.hoisted(() => ({
  calls: [] as { to: unknown; landed?: () => void }[],
  cancel: vi.fn(),
}));
vi.mock('../../lib/viewport-glide', () => ({
  glideViewport: (_from: unknown, to: unknown, set: { landed?: () => void }) => {
    glides.calls.push({ to, landed: set.landed });
    return glides.cancel;
  },
}));

type Stored = { id: string };
type Page = { id: string; rect: { x: number; y: number; width: number; height: number } };
type Tab = {
  id: string;
  name?: string;
  locked?: boolean;
  pages?: Stored[];
  pageOrientation?: string;
  pageArrangement?: 'stack' | 'row';
  fits?: boolean;
};
type Stage = { pages: Page[] };

const snap = vi.hoisted(() => ({ deps: null as PagesModeSnapDeps<Page> | null }));
const lastPage = vi.hoisted(() => ({ remembered: null as string | null, arm: vi.fn() }));
const stackCalls = {
  flip: vi.fn<(...args: unknown[]) => void>(),
  picture: vi.fn((): string | null => 'picture'),
};
const measured = { width: 1000, height: 800, inset: 40, sides: { left: 0, right: 0 } };

const KIT: PagesModeKit<Tab, Stored, Page, PagesModeMeasure, Stage, string> = {
  pagesOf: (tab) => tab.pages ?? [],
  layOutPages: (pages) =>
    pages.map((p, i) => ({ id: p.id, rect: { x: i * 200, y: 0, width: 100, height: 100 } })),
  setCurrentPage: vi.fn(),
  measure: () => ({ ...measured, sides: { ...measured.sides } }),
  frameFor: (m, page, read) => ({
    zoom: read ? 2 : 1,
    offset: { x: -(page?.rect.x ?? -1), y: m.inset },
  }),
  sideInsets: () => ({ left: 0, right: 0 }),
  writing: (canvas) => canvas?.dataset.writing === 'yes',
  usePageSnap: (deps) => {
    snap.deps = deps;
  },
  useLastPage: () => ({
    remembered: (pages) => pages.find((p) => p.id === lastPage.remembered),
    arm: lastPage.arm,
  }),
  lastPageKey: (doc, tab) => `${doc}:${tab}`,
  withContentOnAPage: (tab) => (tab.fits ? null : { ...tab, fits: true, pages: [{ id: 'made' }] }),
  putOnAPageSaid: (tab) => `Put ${tab.name ?? 'the tab'} onto a page`,
  trackPutOnAPage: vi.fn(),
};
const STACK_KIT: typeof KIT = {
  ...KIT,
  stack: {
    stacksPages: (_pages, arrangement) => arrangement === 'stack',
    cardInFrontOf: (pages, wanted, frontAt, arrangement) => {
      if (arrangement !== 'stack') return null;
      if (wanted && pages.some((p) => p.id === wanted)) return wanted;
      return (pages[Math.min(frontAt, pages.length - 1)] ?? pages[0])?.id ?? null;
    },
    cardStageOf: (pages, cardId) => {
      const card = pages.find((p) => p.id === cardId);
      return card ? { pages: [card] } : null;
    },
    pictureCard: () => stackCalls.picture(),
    flipCard: (...args) => stackCalls.flip(...args),
  },
};

const pages3: Stored[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
let canvas: HTMLElement;
let view = { zoom: 1, offset: { x: 0, y: 0 } };
const zoom = vi.fn();
const offset = vi.fn();
const toast = vi.fn();
const commit = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  canvas = document.createElement('main');
  view = { zoom: 1, offset: { x: 0, y: 0 } };
  lastPage.remembered = null;
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  glides.calls = [];
  snap.deps = null;
});

type Props = {
  tab: Tab;
  canEdit?: boolean;
  tabLoaded?: boolean;
  kit?: typeof KIT;
  noCanvas?: boolean;
  bare?: boolean;
};
function mount(initial: Props) {
  const frameFirstPageRef = { current: null as (() => void) | null };
  const canvasMainRef = { current: null as HTMLElement | null };
  const hook = renderHook(
    (p: Props) => {
      canvasMainRef.current = p.noCanvas ? null : canvas;
      return usePagesMode(p.kit ?? KIT, {
        activeTab: p.tab,
        canEdit: p.canEdit ?? true,
        tabLoaded: p.tabLoaded ?? true,
        commitTabs: commit,
        canvasMainRef,
        setViewportZoom: zoom,
        setViewportOffset: offset,
        getViewport: () => view,
        toastInfo: toast,
        // `bare`: an editor that hands in neither the tab-entry fit's ref nor the document's id.
        ...(p.bare ? {} : { frameFirstPageRef, documentId: 'doc' }),
        snapSuspended: undefined,
      });
    },
    { initialProps: initial },
  );
  return { ...hook, frameFirstPageRef };
}
const frame = () => act(() => void vi.advanceTimersByTime(20));

describe('usePagesMode', () => {
  it('lands on the page you were last on a frame after the tab loads, and marks the view at rest', () => {
    lastPage.remembered = 'b';
    const { result, frameFirstPageRef } = mount({ tab: { id: 't', pages: pages3, fits: true } });
    expect(result.current.pages.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    frame();
    expect(offset).toHaveBeenLastCalledWith({ x: -200, y: 40 });
    expect(lastPage.arm).toHaveBeenCalled();
    expect(canvas.hasAttribute('data-view-at-rest')).toBe(true);
    expect(frameFirstPageRef.current).toBeTypeOf('function');
    expect(KIT.trackPutOnAPage).not.toHaveBeenCalled();
  });

  it('puts a board onto a page as the mode opens, said in a toast; never for a viewer or a locked tab', () => {
    mount({ tab: { id: 't', name: 'Plan', pages: [] } });
    expect(commit).toHaveBeenCalledTimes(1);
    const map = commit.mock.calls[0]![0] as (ts: Tab[]) => Tab[];
    expect(map([{ id: 't' }, { id: 'u', fits: true }]).map((t) => t.fits)).toEqual([true, true]);
    expect(map([{ id: 't', fits: true }])[0]!.pages).toBeUndefined();
    expect(toast).toHaveBeenCalledWith('Put Plan onto a page');
    expect(KIT.trackPutOnAPage).toHaveBeenCalled();
    commit.mockClear();
    mount({ tab: { id: 't', pages: [], locked: true } });
    mount({ tab: { id: 't', pages: [] }, canEdit: false });
    mount({ tab: { id: 't', pages: [] }, tabLoaded: false });
    mount({ tab: { id: 't', pages: [], fits: true }, bare: true });
    expect(commit).not.toHaveBeenCalled();
  });

  it('glides to a page asked for, to its column when read, and frames the page in the middle of the view', () => {
    const { result } = mount({ tab: { id: 't', pages: pages3, fits: true } });
    frame();
    act(() => result.current.focusPage('c'));
    expect(KIT.setCurrentPage).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }));
    expect(glides.calls.at(-1)!.to).toEqual({ zoom: 1, offset: { x: -400, y: 40 } });
    expect(result.current.framing()).toBe(true);
    expect(canvas.hasAttribute('data-view-at-rest')).toBe(false);
    act(() => glides.calls.at(-1)!.landed!());
    expect(result.current.framing()).toBe(false);
    act(() => result.current.focusPage('nowhere'));
    act(() => result.current.readPage('a'));
    expect(glides.calls.at(-1)!.to).toEqual({ zoom: 2, offset: { x: -0, y: 40 } });
    view = { zoom: 1, offset: { x: -200, y: 0 } };
    act(() => result.current.fitPageInView());
    expect(glides.calls.at(-1)!.to).toEqual({ zoom: 1, offset: { x: -200, y: 40 } });
    // A finger's pan stops the glide and moves the view by the drag, at its zoom.
    view = { zoom: 2, offset: { x: 10, y: 10 } };
    const pan = result.current.panFrom();
    expect(glides.cancel).toHaveBeenCalled();
    pan(20, 40);
    expect(offset).toHaveBeenLastCalledWith({ x: 20, y: 30 });
  });

  it('does nothing without the canvas', () => {
    const { result } = mount({ tab: { id: 't', pages: pages3, fits: true }, noCanvas: true });
    frame();
    act(() => result.current.fitPageInView());
    act(() => result.current.focusPage('a'));
    expect(zoom).not.toHaveBeenCalled();
    expect(snap.deps!.measure()).toBeNull();
    expect(snap.deps!.fitOf({ id: 'a', rect: { x: 0, y: 0, width: 1, height: 1 } })).toBe(view);
  });

  it('frames a page just added once it is in the row', () => {
    const { result, rerender } = mount({ tab: { id: 't', pages: pages3, fits: true } });
    frame();
    act(() => result.current.goToPage('d'));
    expect(result.current.framing()).toBe(true);
    frame();
    expect(glides.calls).toHaveLength(0);
    rerender({ tab: { id: 't', pages: [...pages3, { id: 'd' }], fits: true } });
    frame();
    expect(glides.calls.at(-1)!.to).toEqual({ zoom: 1, offset: { x: -600, y: 40 } });
  });

  it('hands the rest snap its measure, fit and glide, which gives way to a frame gliding', () => {
    const { result } = mount({ tab: { id: 't', pages: pages3, fits: true } });
    const deps = snap.deps!;
    expect(deps.on).toBe(true);
    expect(deps.measure()).toEqual({
      screen: { width: 1000, height: 800 },
      band: { left: 0, right: 1000, top: 40, bottom: 800 },
    });
    expect(deps.fitOf(result.current.pages[1]!)).toEqual({ zoom: 1, offset: { x: -200, y: 40 } });
    act(() => deps.glideTo({ zoom: 1, offset: { x: 1, y: 1 } }, 'a'));
    expect(glides.calls).toHaveLength(1);
    act(() => deps.glideTo({ zoom: 1, offset: { x: 2, y: 2 } }, 'b'));
    expect(glides.calls).toHaveLength(1);
    act(() => deps.cancelGlide());
    act(() => deps.cancelGlide());
    act(() => deps.onRestPending(true));
    expect(deps.suspended()).toBe(false);
    canvas.dataset.writing = 'yes';
    expect(deps.writing()).toBe(true);
    expect(mount({ tab: { id: 't' }, kit: { ...KIT, snapOn: () => false } }) && snap.deps!.on).toBe(
      false,
    );
  });

  it('keeps edit rights at their newest for a commit made later', () => {
    const { result, rerender } = mount({ tab: { id: 't', pages: pages3, fits: true } });
    const mayEdit = result.current.mayEdit;
    expect(mayEdit()).toBe(true);
    rerender({ tab: { id: 't', pages: pages3, fits: true, locked: true } });
    expect(result.current.mayEdit).toBe(mayEdit);
    expect(mayEdit()).toBe(false);
  });

  it('follows the chrome loading in after a landing, until a key, a glide or its time ends it', () => {
    let lane = 0;
    const kit: typeof KIT = {
      ...KIT,
      measure: () => ({ ...measured, inset: 40 + lane }),
      landingKey: (m) => String(m.inset),
    };
    const { result, unmount } = mount({ tab: { id: 't', pages: pages3, fits: true }, kit });
    frame();
    offset.mockClear();
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
    expect(offset).not.toHaveBeenCalled();
    lane = 10;
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
    expect(offset).toHaveBeenLastCalledWith({ x: -0, y: 50 });
    // A glide under way: the landing waits.
    act(() => snap.deps!.glideTo({ zoom: 1, offset: { x: 0, y: 0 } }, 'a'));
    offset.mockClear();
    lane = 20;
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
    expect(offset).not.toHaveBeenCalled();
    act(() => glides.calls.at(-1)!.landed!());
    act(() => void vi.advanceTimersByTime(LANDING_SETTLE_MS));
    lane = 30;
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
    expect(offset).toHaveBeenCalledTimes(1);
    // A second landing, ended by a key, and one ended by a frame asked for.
    act(() => result.current.focusPage('a'));
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
    unmount();
    const again = mount({ tab: { id: 't', pages: pages3, fits: true }, kit });
    frame();
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown')));
    offset.mockClear();
    lane = 40;
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
    expect(offset).not.toHaveBeenCalled();
    act(() => again.frameFirstPageRef.current!());
    again.unmount();
    const lost = mount({ tab: { id: 't', pages: pages3, fits: true }, kit });
    frame();
    lost.rerender({ tab: { id: 't', pages: pages3, fits: true }, kit, noCanvas: true });
    act(() => void vi.advanceTimersByTime(LANDING_CHECK_MS));
  });

  describe('a stack', () => {
    const stacked: Tab = { id: 't', pages: pages3, fits: true, pageArrangement: 'stack' };

    it('shows the first card, flips to a card asked for, and lands without a flip', () => {
      const { result } = mount({ tab: stacked, kit: STACK_KIT });
      expect(result.current.cardId).toBe('a');
      expect(result.current.cardStage!.pages.map((p) => p.id)).toEqual(['a']);
      frame();
      expect(stackCalls.flip).not.toHaveBeenCalled();
      act(() => result.current.focusPage('c'));
      expect(result.current.cardId).toBe('c');
      expect(stackCalls.flip).toHaveBeenCalledWith(
        'picture',
        expect.objectContaining({ id: 'c' }),
        true,
      );
      expect(glides.calls).toHaveLength(0);
      act(() => result.current.focusPage('c'));
      // A snap let go toward another card flips to it; toward the card in front it glides.
      act(() => snap.deps!.glideTo({ zoom: 1, offset: { x: 0, y: 0 } }, 'b'));
      expect(result.current.cardId).toBe('b');
      expect(stackCalls.flip).toHaveBeenLastCalledWith(
        'picture',
        expect.objectContaining({ id: 'b' }),
        false,
      );
      act(() => snap.deps!.glideTo({ zoom: 1, offset: { x: 0, y: 0 } }, 'b'));
      expect(glides.calls).toHaveLength(1);
    });

    it('lands on the card you were last on without a flip', () => {
      lastPage.remembered = 'b';
      const { result } = mount({ tab: stacked, kit: STACK_KIT });
      frame();
      expect(result.current.cardId).toBe('b');
      expect(stackCalls.flip).not.toHaveBeenCalled();
    });

    it('stands as a row once its last card goes, with no card to hand on', () => {
      const { result, rerender } = mount({ tab: stacked, kit: STACK_KIT });
      rerender({ tab: { ...stacked, pages: [] }, kit: STACK_KIT });
      expect(result.current.cardStage).toBeNull();
      expect(KIT.setCurrentPage).not.toHaveBeenCalled();
    });

    it('hands the front to the card before one taken away', () => {
      const { result, rerender } = mount({ tab: stacked, kit: STACK_KIT });
      act(() => result.current.focusPage('c'));
      rerender({ tab: { ...stacked, pages: [{ id: 'a' }, { id: 'b' }] }, kit: STACK_KIT });
      expect(result.current.cardId).toBe('b');
    });

    it('brings the page in view to the front as the tab comes to stand as a stack, and back to the row', () => {
      const row: Tab = { ...stacked, pageArrangement: 'row' };
      const { result, rerender } = mount({ tab: row, kit: STACK_KIT });
      expect(result.current.cardId).toBeNull();
      view = { zoom: 1, offset: { x: -900, y: 0 } };
      rerender({ tab: stacked, kit: STACK_KIT });
      expect(result.current.cardId).toBe('c');
      rerender({ tab: row, kit: STACK_KIT });
      expect(KIT.setCurrentPage).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c' }));
      // Stacked again with the view on the card already in front, or with no canvas: nothing to bring.
      rerender({ tab: stacked, kit: STACK_KIT });
      rerender({ tab: row, kit: STACK_KIT, noCanvas: true });
      rerender({ tab: stacked, kit: STACK_KIT, noCanvas: true });
      expect(result.current.cardId).toBe('c');
      // Another tab's arrangement is not a change of this one's; an empty row has no card to hand on.
      rerender({ tab: { ...row, id: 'u' }, kit: STACK_KIT });
      rerender({ tab: { ...row, id: 'u', pages: [] }, kit: STACK_KIT });
      rerender({ tab: { ...stacked, id: 'u', pages: [] }, kit: STACK_KIT });
    });
  });
});
