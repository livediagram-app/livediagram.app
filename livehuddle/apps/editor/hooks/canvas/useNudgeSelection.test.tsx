// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createShape,
  doorOnRoom,
  withDoorPiece,
  type Element,
  type ShapeElement,
  type Tab,
} from '@livehuddle/document';
import { useNudgeSelection } from './useNudgeSelection';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// Arrow-key nudge (docs/specs/008-canvas/canvas-and-palette.md Move).

function shape(id: string, x: number, y: number): Element {
  return { id, type: 'shape', shape: 'focus-button', x, y, width: 100, height: 100 };
}

function harness(opts: { elements: Element[]; selected?: string; multi?: string[] }) {
  let elements = opts.elements;
  const nudge = renderHook(() =>
    useNudgeSelection({
      isReadOnly: false,
      readSelection: () => ({
        selectedId: opts.selected ?? null,
        multiSelectedIds: new Set(opts.multi ?? []),
      }),
      get activeTab() {
        return { id: 't', name: 'T', elements } as Tab;
      },
      markCheckpoint: () => 1,
      tick: (m) => {
        elements = m(elements);
      },
    }),
  ).result;
  return {
    press: (dx: number, dy: number) => nudge.current(dx, dy),
    at: (id: string) => elements.find((e) => e.id === id) as Element & { x: number; y: number },
  };
}

afterEach(cleanup);

describe('useNudgeSelection', () => {
  it('nudges a selection by pixels', () => {
    const h = harness({ elements: [shape('s', 0, 57), shape('t', 300, 0)], multi: ['s', 't'] });
    h.press(0, 10);
    expect(h.at('s').y).toBe(67);
    expect(h.at('t').y).toBe(10);
    h.press(-5, 0);
    expect(h.at('s').x).toBe(-5);
  });
});

// A nudge moves what is selected. A locked element never reaches a selection (docs/specs/008-canvas/
// element-locking.md, usePickBlocked), so this only pins that the nudge itself reads no lock.
describe('nudging an element saved locked', () => {
  it('moves it with the rest of the selection, and alone', () => {
    const locked = { ...shape('l', 0, 0), locked: true } as unknown as Element;
    const h = harness({
      elements: [locked, shape('s', 200, 0)],
      multi: ['l', 's'],
    });
    h.press(10, 0);
    expect(h.at('l').x).toBe(10);
    expect(h.at('s').x).toBe(210);
    const alone = harness({ elements: [locked], selected: 'l' });
    alone.press(10, 0);
    expect(alone.at('l').x).toBe(10);
  });
});

// docs/specs/009-elements/room-builder.md "It rides its room": a nudge carries a room's Doors, as a drag does.
describe('nudging a room', () => {
  it('carries the Door on its wall, and the door still cuts it', () => {
    const [room, door] = withDoorPiece({
      ...createShape('room', 0, 0),
      width: 400,
      height: 300,
    }) as [ShapeElement, ShapeElement];
    const h = harness({ elements: [room, door], selected: room.id });
    h.press(10, 0);
    h.press(0, 10);
    expect(h.at(door.id).x).toBe(door.x + 10);
    expect(h.at(door.id).y).toBe(door.y + 10);
    expect(doorOnRoom(h.at(door.id) as ShapeElement, h.at(room.id) as ShapeElement)).toBe(true);
  });

  // docs/specs/009-elements/office.md "A Room carries what is in it".
  it('carries what stands in it, never a locked piece', () => {
    const room = { ...createShape('room', 0, 0), x: 0, y: 0, width: 400, height: 300 };
    const desk = { ...createShape('desk', 0, 0), x: 150, y: 120 };
    const locked = { ...createShape('plant', 0, 0), x: 60, y: 120, locked: true };
    const h = harness({ elements: [room, desk, locked] as Element[], selected: room.id });
    h.press(10, 0);
    expect(h.at(desk.id).x).toBe(160);
    expect(h.at(locked.id).x).toBe(60);
  });
});

// docs/specs/009-elements/office.md "Furniture stays inside its room": a piece nudged into its room's wall stops flush.
describe('nudging furniture into a wall', () => {
  it('stops it at the inner face, however many presses', () => {
    const room = {
      ...createShape('room', 0, 0),
      id: 'room',
      x: 0,
      y: 0,
      width: 600,
      height: 400,
      roomDoor: 'none',
    };
    const desk = { ...createShape('desk', 0, 0), id: 'desk', x: 400, y: 200 } as ShapeElement;
    const h = harness({ elements: [room as Element, desk], selected: 'desk' });
    for (let i = 0; i < 20; i++) h.press(10, 0);
    const stopped = h.at('desk').x;
    h.press(10, 0);
    expect(h.at('desk').x).toBe(stopped);
    expect(stopped).toBeLessThan(600 - desk.width);
    // It still comes away from the wall.
    h.press(-10, 0);
    expect(h.at('desk').x).toBe(stopped - 10);
  });
});
