// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { layOutPages, pagesOf, type Tab } from '@livedesign/design';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import type { Model } from '@livedesign/model-engine';
import { useModelEditor } from './useModelEditor';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// The kernel never arrives here: edits need none.
vi.mock('@/lib/model-editor/runtime', () => new Promise(() => {}));

const tab = {
  id: 't1',
  name: 'Print',
  elements: [],
  pages: [{ id: 'mp', orientation: 'landscape', kind: 'model', size: 'model' }],
} as unknown as Tab;
const pages = layOutPages(pagesOf(tab));
const page = pages[0]!;
const box = (id: string) => ({
  id,
  shape: 'box' as const,
  size: [10, 10, 10] as [number, number, number],
  at: [0, 0, 0] as [number, number, number],
  colour: '#3b82f6',
});

function setup() {
  // A commit that runs later, as React may run a state update.
  const queued: ((tabs: Tab[]) => Tab[])[] = [];
  const commitTabs = vi.fn((map: (tabs: Tab[]) => Tab[]) => void queued.push(map));
  let rect: { x: number; y: number; width: number; height: number } | null = { ...page.rect };
  const viewport = createViewportStore(1);
  const hook = renderHook(() =>
    useModelEditor({
      pagesModeView: null,
      pages,
      activeTab: tab,
      commitTabs,
      visibleRect: () => rect,
      viewport,
      canEdit: true,
      toast: vi.fn(),
      scope: null,
    }),
  );
  return {
    hook,
    queued,
    hide: () => {
      rect = null;
      viewport.setZoom(2);
    },
  };
}

// docs/specs/032-model/model-pages.md "The viewport", "The 3D tools".
describe('useModelEditor', () => {
  it('focuses the model page on screen', () => {
    const { hook } = setup();
    expect(hook.result.current.model.focusId).toBe('mp');
  });

  it('runs an edit at once, so the caller reads what it made, and builds the next on it', () => {
    const { hook, queued } = setup();
    let made: string | null = null;
    hook.result.current.model.edit((m) => {
      made = 'a';
      return { ...m, parts: [...m.parts, box('a')] };
    });
    expect(made).toBe('a');
    let seen: Model | null = null;
    hook.result.current.model.edit((m) => {
      seen = m;
      return { ...m, parts: [...m.parts, box('b')] };
    });
    expect(seen!.parts.map((p) => p.id)).toEqual(['a']);
    expect(queued).toHaveLength(2);
    const after = queued.reduce((tabs, map) => map(tabs), [tab]);
    expect(after[0]!.models?.mp?.parts.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('commits nothing for a change that changes nothing', () => {
    const { hook, queued } = setup();
    hook.result.current.model.edit(() => null);
    hook.result.current.model.edit((m) => m);
    expect(queued).toHaveLength(0);
  });

  it('keeps its page in focus while the canvas has no visible rect for a moment', () => {
    const { hook, hide } = setup();
    act(() => hide());
    expect(hook.result.current.model.focusId).toBe('mp');
  });
});
