// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetCanvasGesturesForTests } from '@liveworkspace/workbench/lib/canvas-gesture';
import { createShape, type Element, type ShapeElement, type Tab } from '@livehuddle/document';
import { useEditorDrag } from './useEditorDrag';
import { modelExtent } from '@/lib/space-3d/room-clamp';
import type { EditorDragDeps } from './useEditorDrag.types';

// The flat plan: no 3D aim.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/real-3d/wall-aim', () => ({ aimWallPiece: () => null }));

// What a drag's release settles: docs/specs/009-elements/office.md "Furniture stays inside its room" and
// wall-pieces.md "Never over another". Once, on release, in the gesture's one change.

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
  const drag = (id: string, dx: number, dy: number, keys: MouseEventInit = {}) => {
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
        window.dispatchEvent(new MouseEvent(type, { clientX: dx, clientY: dy, ...keys }));
      });
  };
  const where = (id: string) => {
    const el = board.find((e) => e.id === id) as ShapeElement;
    return { x: el.x, y: el.y };
  };
  return { drag, where, tick };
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

describe('letting go of furniture in a room', () => {
  // Inner faces: x 10 to 590, y 36 to 390.
  const room = at('room', 'room', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
  const plant = at('plant', 'plant', 400, 200, { width: 60, height: 60 });

  it('keeps it clear of the wall it was dragged into, flush with the inner face', () => {
    const h = harness([room, plant]);
    h.drag('plant', 150, 0);
    const p = h.where('plant');
    // Its centre stayed on the floor, so it settles inside: nothing of its model past the right wall's inner face,
    // and flush on it (its pot stands inside its box, so the box may reach a little past).
    const model = modelExtent({ ...plant, ...p });
    expect(model.x1).toBeCloseTo(590, 5);
    expect(p.y).toBe(200);
  });

  it('settles in the same one change as the drag (one write)', () => {
    const h = harness([room, plant]);
    h.drag('plant', 150, 0);
    expect(h.tick).toHaveBeenCalledTimes(1);
  });

  it('leaves a piece dragged out of every room where it lands', () => {
    const h = harness([room, plant]);
    h.drag('plant', 400, 0);
    expect(h.where('plant')).toEqual({ x: 800, y: 200 });
  });

  it('leaves it where it lands with Cmd held (placed freely)', () => {
    const h = harness([room, plant]);
    h.drag('plant', 150, 0, { metaKey: true });
    expect(h.where('plant')).toEqual({ x: 550, y: 200 });
  });
});

describe('letting go of a wall piece over another', () => {
  const room = at('room', 'room', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
  // Two posters hung on the back wall's standing face.
  const a = at('poster', 'a', 100, 4, { width: 80, height: 28 });
  const b = at('poster', 'b', 300, 4, { width: 80, height: 28 });

  it('slides it along the wall to the nearest free spot', () => {
    const h = harness([room, a, b]);
    h.drag('b', -190, 0);
    const p = h.where('b');
    expect(p.y).toBe(4);
    // Clear of the poster already there, with the gap.
    expect(p.x >= 180 + 12 - 0.01 || p.x + 80 <= 100 - 12 + 0.01).toBe(true);
  });
});
