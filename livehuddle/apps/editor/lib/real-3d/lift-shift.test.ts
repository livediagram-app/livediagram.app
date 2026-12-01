import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { restoreLiftedBounds, sharedShift, shiftBounds, shiftCorners } from './lift-shift';
import type { PieceBounds } from './piece-pick';

// docs/specs/008-canvas/3d-view.md "Dragging is smooth": pieces only moved slide, never rebuilt per move.
const desk = { ...createShape('desk', 0, 0), id: 'd', x: 100, y: 50 } as Element;
const chair = { ...createShape('chair', 0, 0), id: 'c', x: 160, y: 90 } as Element;
const before = new Map([
  ['d', desk],
  ['c', chair],
]);
const moved = (el: Element, dx: number, dy: number) =>
  ({ ...el, x: (el as { x: number }).x + dx, y: (el as { y: number }).y + dy }) as Element;

describe('sharedShift', () => {
  it('is the one move every changed piece made', () => {
    expect(sharedShift([moved(desk, 30, -5), moved(chair, 30, -5)], before)).toEqual({
      dx: 30,
      dy: -5,
    });
  });

  it('is null when two moved differently, one was resized or restyled, or one is new', () => {
    expect(sharedShift([moved(desk, 30, 0), moved(chair, 31, 0)], before)).toBeNull();
    expect(sharedShift([{ ...moved(desk, 1, 0), width: 999 } as Element], before)).toBeNull();
    expect(sharedShift([{ ...desk, fillColor: '#f00' } as Element], before)).toBeNull();
    expect(sharedShift([{ ...desk, id: 'new' }], before)).toBeNull();
  });
});

describe('shifting what was built', () => {
  it('moves corners in x and y only, and a pick box with its frame', () => {
    const corners = new Map([['p', [1, 2, 3, 4, 5, 6]]]);
    expect(shiftCorners(corners, { dx: 10, dy: 20 }).get('p')).toEqual([11, 22, 3, 14, 25, 6]);
    const b: PieceBounds = {
      id: 'd',
      box: { x: 0, y: 0, width: 10, height: 10 },
      f: { cx: 5, cy: 5, yaw: 0 },
      x0: -5,
      x1: 5,
      y0: -5,
      y1: 5,
      z1: 3,
    };
    const s = shiftBounds(b, { dx: 10, dy: 20 });
    expect(s.box).toEqual({ x: 10, y: 20, width: 10, height: 10 });
    expect(s.f).toEqual({ cx: 15, cy: 25, yaw: 0 });
    expect([s.x0, s.x1, s.y0, s.y1]).toEqual([-5, 5, -5, 5]);
  });
});

// A dragged piece's selection box stayed where it started (owner, 2026-11-29): the gesture's end put the frozen bounds
// back over the ones the rebuild had just made from the board.
describe('restoreLiftedBounds', () => {
  const at = (x: number): PieceBounds => ({
    id: 'd',
    box: { x, y: 0, width: 10, height: 10 },
    f: { cx: x + 5, cy: 5, yaw: 0 },
    x0: -5,
    x1: 5,
    y0: -5,
    y1: 5,
    z1: 3,
  });

  it('puts the frozen bounds back where the gesture left its own', () => {
    const start = at(0);
    const slid = at(40);
    const bounds = new Map([['d', slid]]);
    restoreLiftedBounds(bounds, bounds, new Map([['d', start]]), new Map([['d', slid]]));
    expect(bounds.get('d')).toBe(start);
  });

  it('keeps bounds the rebuild made from the board since', () => {
    const rebuilt = at(40);
    const bounds = new Map([['d', rebuilt]]);
    restoreLiftedBounds(bounds, bounds, new Map([['d', at(0)]]), new Map([['d', at(40)]]));
    expect(bounds.get('d')).toBe(rebuilt);
  });

  // A Large Screen dragged in 3D kept its outline where it started (2026-12-01): the rebuild reused the bounds object
  // the gesture placed, so only the new map told it apart.
  it('keeps a rebuilt map even where it holds the very bounds the gesture placed', () => {
    const lifted = new Map([['d', at(0)]]);
    const slid = at(40);
    const rebuilt = new Map([['d', slid]]);
    restoreLiftedBounds(rebuilt, lifted, new Map([['d', at(0)]]), new Map([['d', slid]]));
    expect(rebuilt.get('d')).toBe(slid);
  });

  it('skips a piece the frozen geometry had no bounds for', () => {
    const slid = at(40);
    const bounds = new Map([['d', slid]]);
    restoreLiftedBounds(bounds, bounds, new Map([['d', undefined]]), new Map([['d', slid]]));
    expect(bounds.get('d')).toBe(slid);
  });
});
