// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetCanvasGesturesForTests } from '@liveworkspace/workbench/lib/canvas-gesture';
import { createShape, type Element, type Tab } from '@livehuddle/document';
import { useEditorDrag } from './useEditorDrag';
import type { EditorDragDeps } from './useEditorDrag.types';

// docs/specs/008-canvas/element-locking.md "What a lock does on the canvas": nothing picks up a locked element, so a
// drag that starts on it neither selects, moves nor resizes it.

function harness(locked: boolean) {
  const grass = { ...createShape('grass', 0, 0), ...(locked ? { locked: true } : {}) } as Element;
  const setSelectedId = vi.fn();
  const tick = vi.fn();
  const deps = {
    activeTab: { id: 't', name: 'Tab', elements: [grass] } as Tab,
    zoomRef: { current: 1 },
    setSelectedId,
    readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
    setMultiSelectedIds: vi.fn(),
    editingId: null,
    isReadOnly: false,
    connectSourceId: null,
    connectArrowTo: vi.fn(),
    tick,
    commit: vi.fn(),
    markCheckpoint: () => 1,
    cancelToCheckpoint: vi.fn(),
    autoRebindArrowsRef: { current: false },
    alignmentGuidesRef: { current: false },
    isPinchingRef: { current: false },
  } as unknown as EditorDragDeps;
  const view = renderHook(() => useEditorDrag(deps));
  const drag = (mode: 'move' | 'resize-se') =>
    act(() => {
      view.result.current.beginDrag(grass.id, mode, {
        clientX: 0,
        clientY: 0,
        button: 0,
        stopPropagation: () => {},
        preventDefault: () => {},
      } as unknown as Parameters<typeof view.result.current.beginDrag>[2]);
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 80, clientY: 40 }));
      window.dispatchEvent(new MouseEvent('pointerup', { clientX: 80, clientY: 40 }));
    });
  return { drag, setSelectedId, tick };
}

afterEach(() => {
  cleanup();
  resetCanvasGesturesForTests();
});

describe('a drag on a locked element', () => {
  it.each(['move', 'resize-se'] as const)('%s selects and changes nothing', (mode) => {
    const h = harness(true);
    h.drag(mode);
    expect(h.setSelectedId).not.toHaveBeenCalled();
    expect(h.tick).not.toHaveBeenCalled();
  });

  it('is unlike one on an unlocked element, which selects it', () => {
    const h = harness(false);
    h.drag('move');
    expect(h.setSelectedId).toHaveBeenCalled();
  });
});
