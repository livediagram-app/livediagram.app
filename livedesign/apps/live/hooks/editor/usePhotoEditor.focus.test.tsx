// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, newPhotoPage, type Tab } from '@livedesign/design';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import type { PagesModeView } from './usePagesMode';
import { usePhotoEditor } from './usePhotoEditor';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// The pixel engine is not needed to say which page is in focus (the session, and so New Layer, follows it).
vi.mock('@/lib/photo-editor/runtime', () => ({}));

// docs/specs/031-photo/photo-pages.md "Working on a photo page": a photo page is in focus when it is the page you
// went to, pressed on, or is in view on opening, so going to a page through Contents wins over an earlier press.
afterEach(cleanup);

const made = [
  { id: 'post', name: 'Instagram Post', photo: { width: 1080, height: 1350, layers: [] } },
  { id: 'story', name: 'Instagram Story', photo: { width: 1080, height: 1920, layers: [] } },
];

type Rect = { x: number; y: number; width: number; height: number };

function setup() {
  let tabs: Tab[] = [
    {
      id: 't',
      elements: [],
      pages: [newPhotoPage('src')],
      photos: { src: { width: 1600, height: 1200, layers: [] } },
    } as unknown as Tab,
  ];
  const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  });
  // Pages mode's chosen page and go-to, as the editor's usePagesMode gives them (a Contents row is focusPage).
  const chosenPage = createStateStore<string | null>(null);
  const view = {
    focusPage: (id: string) => chosenPage.set(id),
    chosenPage,
    edit: { addPhotoPage: vi.fn() },
  } as unknown as PagesModeView;
  const viewport = createViewportStore(1);
  let shown: Rect | null = null;
  const laidOut = (tab: Tab) =>
    layOutPages(tab.pages as never).map((p) => ({ ...p, kind: 'photo' as const }));
  const hook = renderHook(
    ({ tab }: { tab: Tab }) =>
      usePhotoEditor({
        pagesModeView: view,
        pages: laidOut(tab),
        activeTab: tab,
        commitTabs,
        tickTabs: vi.fn(),
        markCheckpoint: vi.fn(),
        cancelToCheckpoint: vi.fn(),
        undo: vi.fn(),
        redo: vi.fn(),
        depth: 0,
        branch: 0,
        visibleRect: () => shown,
        viewport,
        scope: null,
        canEdit: true,
        canInspect: true,
        presence: { publish: vi.fn(), on: () => [] },
        toast: { warning: vi.fn(), action: vi.fn() } as never,
        requestFit: vi.fn(),
      }),
    { initialProps: { tab: tabs[0]! } },
  );
  // The view centred on a page, wide enough to show its neighbours too (moved, so the store tells).
  let moves = 0;
  const showAround = (pageId: string) => {
    const page = laidOut(tabs[0]!).find((p) => p.id === pageId)!.rect;
    const width = page.width * 3;
    shown = { x: page.x + page.width / 2 - width / 2, y: page.y, width, height: page.height };
    act(() => viewport.setOffset({ x: ++moves, y: 0 }));
  };
  return { hook, tabs: () => tabs, showAround };
}

describe('the photo page in focus', () => {
  it('after Make Sizes, going to the Story through Contents takes the Story into focus', () => {
    const { hook, tabs, showAround } = setup();
    act(() => void hook.result.current.photo.addSizes!('src', made));
    hook.rerender({ tab: tabs()[0]! });
    // Make Sizes goes to its first new page, the Post.
    showAround('post');
    expect(hook.result.current.photo.focusId).toBe('post');
    // A Contents row to the Story: the Post still shows beside it, but the Story is the page gone to.
    act(() => hook.result.current.view!.focusPage('story'));
    showAround('story');
    expect(hook.result.current.photo.focusId).toBe('story');
    // A press on the Post while it shows takes it back.
    act(() => hook.result.current.photo.press('post'));
    expect(hook.result.current.photo.focusId).toBe('post');
  });
});
