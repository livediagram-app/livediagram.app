// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetCanvasGesturesForTests } from '@liveworkspace/workbench/lib/canvas-gesture';
import { createShape, type Element, type ShapeElement, type Tab } from '@livehuddle/document';
import { useEditorDrag } from './useEditorDrag';
import type { EditorDragDeps } from './useEditorDrag.types';

// A dragged wall piece aimed at a wall far away (wall-pieces.md "Aimed at a wall in 3D"): a carried one must ignore it.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/real-3d/wall-aim', () => ({
  aimWallPiece: () => ({ at: { x: 5000, y: 5000 }, toward: { x: 5000, y: 4000 } }),
}));

// docs/specs/009-elements/office.md "A Room carries what is in it": dragging a room moves what stands in it and hangs
// on its walls, as one gesture, and leaves a locked piece and one only overlapping its edge where they are.

const at = (kind: string, id: string, x: number, y: number, more: Partial<ShapeElement> = {}) =>
  ({ ...createShape(kind as ShapeElement['shape'], x, y), id, x, y, ...more }) as ShapeElement;

function harness(elements: Element[]) {
  let board = elements;
  const tick = vi.fn((map: (els: Element[]) => Element[]) => {
    board = map(board);
  });
  const deps = {
    get activeTab() {
      return { id: 't', name: 'Tab', elements: board } as Tab;
    },
    zoomRef: { current: 1 },
    setSelectedId: vi.fn(),
    readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
    setMultiSelectedIds: vi.fn(),
    editingId: null,
    isReadOnly: false,
    connectSourceId: null,
    connectArrowTo: vi.fn(),
    tick,
    commit: vi.fn((map: (els: Element[]) => Element[]) => {
      board = map(board);
    }),
    markCheckpoint: () => 1,
    cancelToCheckpoint: vi.fn(),
    autoRebindArrowsRef: { current: false },
    alignmentGuidesRef: { current: false },
    isPinchingRef: { current: false },
  } as unknown as EditorDragDeps;
  const view = renderHook(() => useEditorDrag(deps));
  const drag = (id: string, dx: number, dy: number) => {
    act(() => {
      view.result.current.beginDrag(id, 'move', {
        clientX: 0,
        clientY: 0,
        button: 0,
        stopPropagation: () => {},
        preventDefault: () => {},
      } as unknown as Parameters<typeof view.result.current.beginDrag>[2]);
    });
    for (const type of ['pointermove', 'pointerup'])
      act(() => {
        window.dispatchEvent(new MouseEvent(type, { clientX: dx, clientY: dy }));
      });
  };
  const where = (id: string) => {
    const el = board.find((e) => e.id === id) as ShapeElement;
    return { x: el.x, y: el.y };
  };
  return { drag, where };
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  resetCanvasGesturesForTests();
});

describe('dragging a room', () => {
  const room = at('room', 'room', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
  const desk = at('desk', 'desk', 200, 150);
  const locked = at('plant', 'locked', 100, 150, { locked: true });
  const edge = at('plant', 'edge', 580, 200, { width: 60, height: 60 });
  // A clock hung on the outside of the right wall (its line x 595).
  const clock = at('world-clock', 'clock', 600, 150, { width: 40, height: 40 });

  it('carries what is in it and on its walls, and leaves a locked or edge piece', () => {
    const h = harness([room, desk, locked, edge, clock]);
    const clockAt = h.where('clock');
    h.drag('room', 80, 40);
    // However the room snapped, what it carries moved exactly as it did.
    const { x: dx, y: dy } = h.where('room');
    expect(Math.hypot(dx - 80, dy - 40)).toBeLessThan(8);
    expect(h.where('desk')).toEqual({ x: 200 + dx, y: 150 + dy });
    // Moved with its wall, never sent to the wall the pointer aims at.
    expect(h.where('clock')).toEqual({ x: clockAt.x + dx, y: clockAt.y + dy });
    expect(h.where('locked')).toEqual({ x: 100, y: 150 });
    expect(h.where('edge')).toEqual({ x: 580, y: 200 });
  });

  it('is unlike dragging a piece, which carries nothing', () => {
    const h = harness([room, desk, locked, edge, clock]);
    h.drag('edge', 80, 40);
    expect(h.where('desk')).toEqual({ x: 200, y: 150 });
    expect(h.where('room')).toEqual({ x: 0, y: 0 });
  });
});
