// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// The search panel's command palette (docs/specs/007-editor/command-palette.md): the catalogue follows
// the editor's state, and a command runs the editor's action as it is when it runs.

let ctx: Record<string, unknown> = {};
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx }));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({ useIsOfflineDocument: () => false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const { useEditorCommands } = await import('./useEditorCommands');
const { resolveEditorCapabilities } = await import('@/lib/editor-capabilities');
const { createSelectionStore } = await import('@liveworkspace/workbench/lib/selection-store');
const { SelectionStoreProvider } =
  await import('@liveworkspace/workbench/hooks/canvas/useSelectionStore');

// The commands read the selection from the store while search is open.
let store = createSelectionStore();
const wrapper = ({ children }: { children: ReactNode }) => (
  <SelectionStoreProvider store={store}>{children}</SelectionStoreProvider>
);
const run = (open = true) => {
  store = createSelectionStore();
  return renderHook(() => useEditorCommands(open), { wrapper });
};

function editor(over: Record<string, unknown> = {}) {
  return {
    isReadOnly: false,
    canShareDocument: true,
    canCombine: () => false,
    combineSelected: vi.fn(),
    documentId: 'd1',
    activeTab: { id: 't1', elements: [] },
    canUndo: true,
    canRedo: false,
    canvasTool: 'select',
    can: resolveEditorCapabilities({ level: 'edit', adderKey: null }),
    undo: vi.fn(),
    redo: vi.fn(),
    ...over,
  };
}

const ids = (items: { id: string }[] | undefined) => (items ?? []).map((i) => i.id);

describe('useEditorCommands', () => {
  // docs/specs/008-canvas/avatar-mode.md: a Participant and a Viewer are always walking, with no way out, so Search
  // offers them neither side of the Edit | Walk toggle; an Editor gets the side not in force.
  it.each([
    ['edit', 'select', ['tool:avatar']],
    ['edit', 'avatar', ['tool:select']],
    ['participate', 'avatar', []],
    ['view', 'avatar', []],
  ] as const)('a %s session walking with %s gets %j', (level, canvasTool, tools) => {
    ctx = editor({
      isReadOnly: level !== 'edit',
      canvasTool,
      can: resolveEditorCapabilities({ level, adderKey: null }),
    });
    const { result } = run();
    expect(ids(result.current.commandItems).filter((id) => id.startsWith('tool:'))).toEqual(tools);
  });

  it('offers the selection commands once something is selected, while search is open', () => {
    ctx = editor();
    const { result } = run();
    expect(ids(result.current.commandItems)).not.toContain('delete');
    act(() => store.setMultiSelectedIds(new Set(['a', 'b'])));
    expect(ids(result.current.commandItems)).toContain('delete');
  });

  it('does not follow the selection while search is closed', () => {
    ctx = editor();
    let renders = 0;
    store = createSelectionStore();
    renderHook(
      () => {
        renders += 1;
        return useEditorCommands(false);
      },
      { wrapper },
    );
    const before = renders;
    act(() => store.setSelectedId('a'));
    expect(renders).toBe(before);
  });

  it('offers Undo only while there is something to undo', () => {
    ctx = editor();
    const { result, rerender } = run();
    expect(ids(result.current.commandItems)).toContain('undo');
    ctx = editor({ canUndo: false });
    rerender();
    expect(ids(result.current.commandItems)).not.toContain('undo');
  });

  it('keeps the catalogue while only the handlers change', () => {
    ctx = editor();
    const { result, rerender } = run();
    const first = result.current.commandItems;
    ctx = editor({ undo: vi.fn() });
    rerender();
    expect(result.current.commandItems).toBe(first);
  });

  it('runs the editor action as it is now', () => {
    const first = vi.fn();
    const second = vi.fn();
    ctx = editor({ undo: first });
    const { result, rerender } = run();
    ctx = editor({ undo: second });
    rerender();
    result.current.runCommand('undo');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  // docs/specs/002-project-scope/not-in-livehuddle.md "Format Painter and Clear Styles": Search has no Format Painter
  // entry, even on a tab with content to paint.
  it('offers no format painter, even with content to paint', () => {
    const shape = {
      id: 's',
      type: 'shape',
      shape: 'focus-button',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    };
    ctx = editor({ activeTab: { id: 't1', elements: [shape] } });
    expect(ids(run().result.current.commandItems)).not.toContain('tool:format');
  });
});
