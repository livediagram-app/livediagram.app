import { describe, expect, it } from 'vitest';
import { createShape, turnPiece, type Element, type ShapeElement } from '@livehuddle/document';
import { freeHungSpots, keepInRooms, modelExtent, settleReleased } from './room-clamp';
import { wallSnap } from './wall-snap';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/009-elements/office.md "Furniture stays inside its room", wall-pieces.md "Never over another".
const at = (kind: string, id: string, x: number, y: number, more: Partial<ShapeElement> = {}) =>
  ({ ...createShape(kind as ShapeElement['shape'], x, y), id, x, y, ...more }) as ShapeElement;

// Inner faces: x 10 to 590, y 36 to 390.
const room = at('room', 'room', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
const only = (id: string) => new Set([id]);
const find = (els: Element[], id: string) => els.find((e) => e.id === id) as ShapeElement;

describe('keepInRooms', () => {
  it('moves a piece pushed into a side wall back in, flush with the inner face', () => {
    const desk = at('desk', 'desk', 500, 200);
    const out = keepInRooms([room, desk], only('desk'));
    expect(modelExtent(find(out, 'desk')).x1).toBeCloseTo(590, 5);
    expect(find(out, 'desk').y).toBe(200);
  });

  it('moves a piece pushed into the back wall down to its face, and one in the front wall up', () => {
    const back = keepInRooms([room, at('desk', 'd', 200, 10)], only('d'));
    expect(modelExtent(find(back, 'd')).y0).toBeCloseTo(36, 5);
    const front = keepInRooms([room, at('desk', 'f', 200, 300)], only('f'));
    expect(modelExtent(find(front, 'f')).y1).toBeCloseTo(390, 5);
  });

  it('keeps a wall-backed piece the wall snap set flush exactly where it is', () => {
    for (const facing of ['n', 'e', 'w'] as const) {
      const made = turnPiece(at('kitchen-counter', 'k', 0, 0), facing);
      const near = { ...made, x: facing === 'e' ? 590 - made.width + 6 : 14, y: 120 };
      const snap = wallSnap(near, [room], new Set(['k']), undefined, null, { piece: near });
      const flush = { ...near, x: near.x + (snap.dx ?? 0), y: near.y + (snap.dy ?? 0) };
      const els = [room, flush];
      expect(keepInRooms(els, only('k')), facing).toBe(els);
    }
  });

  it('measures a wall-backed piece by its model back, which may sit inside its box', () => {
    const counter = turnPiece(at('kitchen-counter', 'k', 0, 0), 'n');
    const out = keepInRooms([room, { ...counter, x: 200, y: -10 }], only('k'));
    expect(modelExtent(find(out, 'k')).y0).toBeCloseTo(36, 5);
    // Its box's back edge stands past the face, as its model's back is in from it.
    expect(find(out, 'k').y).toBeLessThan(36);
  });

  it('leaves a piece outside every room, a locked one, and one not picked', () => {
    const outside = at('desk', 'o', 700, 100);
    const locked = at('desk', 'l', 500, 200, { locked: true });
    const free = at('desk', 'n', 500, 100);
    const els = [room, outside, locked, free];
    expect(keepInRooms(els, new Set(['o', 'l']))).toBe(els);
    expect(keepInRooms(els, new Set())).toBe(els);
  });

  it('leaves a piece in a turned room or a Room Builder room, and one wider than the floor on that axis', () => {
    const turned = { ...room, id: 'turned', rotation: 180 };
    const desk = at('desk', 'desk', 500, 200);
    const els = [turned, desk];
    expect(keepInRooms(els, only('desk'))).toBe(els);
    const narrow = at('room', 'narrow', 0, 0, { width: 120, height: 400, roomDoor: 'none' });
    const wide = at('sofa', 'wide', 0, 200, { width: 200 });
    const out = keepInRooms([narrow, wide], only('wide'));
    expect(find(out, 'wide').x).toBe(0);
  });

  it('keeps to the innermost room, a glass room by its thinner wall', () => {
    const glass = at('room', 'glass', 100, 100, {
      width: 300,
      height: 200,
      roomDoor: 'none',
      variant: 'glass',
    });
    const desk = at('desk', 'desk', 330, 200);
    const out = keepInRooms([room, glass, desk], only('desk'));
    expect(modelExtent(find(out, 'desk')).x1).toBeCloseTo(400 - 5 - 2, 5);
  });

  it('runs well inside a frame for 5,000 pieces', () => {
    const els: Element[] = [room];
    for (let i = 0; i < 5000; i++) els.push(at('desk', `d${i}`, 560, (i % 30) * 10 + 40));
    const ids = new Set(els.map((e) => e.id));
    const ms = cpuMsOf(() => {
      keepInRooms(els, ids);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(100));
  });
});

describe('settleReleased', () => {
  it('keeps furniture in and slides a wall piece off another on its wall', () => {
    const a = at('poster', 'a', 100, 4, { width: 80, height: 28 });
    const b = at('poster', 'b', 120, 4, { width: 80, height: 28 });
    const desk = at('desk', 'desk', 500, 200);
    const out = settleReleased([room, a, desk, b], new Set(['b', 'desk']));
    const p = find(out, 'b');
    expect(p.x).toBe(192);
    expect(modelExtent(find(out, 'desk')).x1).toBeCloseTo(590, 5);
    expect(find(out, 'a')).toBe(a);
  });

  it('returns the same array when nothing moves', () => {
    const els = [room, at('desk', 'desk', 200, 200)];
    expect(settleReleased(els, new Set(['desk']))).toBe(els);
  });
});

// A drag tick (useEditorDrag): only the dragged wall pieces slide off another, and furniture is left where it is
// (the owner, 2026-11-30: a dragged Clock hid inside a Room Sign until it was let go).
describe('freeHungSpots', () => {
  it('slides a dragged wall piece off another on its wall, leaving the rest alone', () => {
    const a = at('poster', 'a', 100, 4, { width: 80, height: 28 });
    const b = at('poster', 'b', 120, 4, { width: 80, height: 28 });
    const desk = at('desk', 'desk', 560, 200);
    const out = freeHungSpots([room, a, desk, b], new Set(['b', 'desk']));
    expect(find(out, 'b').x).toBe(192);
    expect(find(out, 'a')).toBe(a);
    // Furniture is not its to keep in: the desk past the wall stays where the drag put it.
    expect(find(out, 'desk')).toBe(desk);
  });

  it('returns the same array when no dragged wall piece overlaps another', () => {
    const els = [room, at('poster', 'a', 100, 4, { width: 80, height: 28 })];
    expect(freeHungSpots(els, new Set(['a']))).toBe(els);
    expect(freeHungSpots(els, new Set())).toBe(els);
  });
});
