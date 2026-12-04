// A live wall screen's quad and transform (docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page").
import { describe, expect, it } from 'vitest';
import {
  layoutHeight,
  PLAN_BOARD_LIVE_INSET,
  projectQuad,
  quadAspect,
  quadTransform,
  WALL_SCREEN_LIFT,
  wallScreenCorners,
} from './wall-screen-quad';

// A place 100 wide and 50 tall at y = 10, facing +y (bottom left, bottom right, top right, top left).
const PLACE = [0, 10, 0, 100, 10, 0, 100, 10, 50, 0, 10, 50];
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// Where a matrix3d string sends a page point (u, v), as the browser maps it.
function apply(css: string, u: number, v: number): [number, number] {
  const m = css.slice('matrix3d('.length, -1).split(',').map(Number);
  const x = m[0]! * u + m[4]! * v + m[12]!;
  const y = m[1]! * u + m[5]! * v + m[13]!;
  const w = m[3]! * u + m[7]! * v + m[15]!;
  return [x / w, y / w];
}

describe('wallScreenCorners', () => {
  it('lifts a Screen glass out along its normal into the room', () => {
    const q = wallScreenCorners('screen', PLACE)!;
    expect(q).toHaveLength(12);
    for (let i = 1; i < 12; i += 3) expect(q[i]).toBeCloseTo(10 + WALL_SCREEN_LIFT.screen);
    expect(q.slice(0, 1)).toEqual([0]);
    expect(q[2]).toBe(0);
    expect(q[8]).toBe(50);
  });

  it('keeps an app board page to its whole face, an even margin in fixed units whatever its size', () => {
    const q = wallScreenCorners('board', PLACE)!;
    for (let i = 1; i < 12; i += 3) expect(q[i]).toBeCloseTo(10 + WALL_SCREEN_LIFT.board);
    expect(q[2]).toBeCloseTo(PLAN_BOARD_LIVE_INSET.bottom);
    expect(q[11]).toBeCloseTo(50 - PLAN_BOARD_LIVE_INSET.top);
    expect(q[0]).toBeCloseTo(PLAN_BOARD_LIVE_INSET.side);
    expect(q[3]).toBeCloseTo(100 - PLAN_BOARD_LIVE_INSET.side);
    // A taller place keeps the same strip, so its area is the rest.
    const tall = [0, 10, 0, 100, 10, 0, 100, 10, 120, 0, 10, 120];
    expect(wallScreenCorners('board', tall)![11]).toBeCloseTo(120 - PLAN_BOARD_LIVE_INSET.top);
  });

  it('gives a board too small for its margins no live area', () => {
    const tiny = [0, 10, 0, 100, 10, 0, 100, 10, 5, 0, 10, 5];
    expect(wallScreenCorners('board', tiny)).toBeNull();
  });

  it('follows a turned piece: the normal turns with it', () => {
    // The same place turned a quarter: along y, facing -x.
    const turned = [10, 0, 0, 10, 100, 0, 10, 100, 50, 10, 0, 50];
    const q = wallScreenCorners('screen', turned)!;
    expect(q[0]).toBeCloseTo(10 - WALL_SCREEN_LIFT.screen);
  });

  it('refuses a place that is not four corners or has no area', () => {
    expect(wallScreenCorners('screen', [1, 2, 3])).toBeNull();
    expect(wallScreenCorners('screen', new Array(12).fill(0))).toBeNull();
  });
});

describe('quadAspect and layoutHeight', () => {
  it('reads the proportions on the wall', () => {
    expect(quadAspect(PLACE)).toBeCloseTo(0.5);
    expect(layoutHeight(1280, 0.5625)).toBe(720);
  });

  it('never gives a page no height, nor a quad of no width an aspect', () => {
    expect(quadAspect(new Array(12).fill(0))).toBe(0);
    expect(layoutHeight(800, 0)).toBe(1);
  });
});

describe('projectQuad', () => {
  it('maps clip space to the view in px, top left first', () => {
    // A place at z = 0 in clip space: x, y already in -1..1.
    const q = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
    expect(projectQuad(IDENTITY, q, 200, 100)).toEqual([0, 0, 200, 0, 200, 100, 0, 100]);
  });

  it('gives nothing for a corner behind the camera', () => {
    const behind = [...IDENTITY];
    behind[15] = -1;
    expect(projectQuad(behind, PLACE, 200, 100)).toBeNull();
  });
});

describe('quadTransform', () => {
  it('lays a page on a parallelogram with an affine matrix', () => {
    const css = quadTransform([10, 20, 110, 20, 110, 70, 10, 70], 1000, 500)!;
    expect(apply(css, 0, 0)).toEqual([10, 20]);
    const [x, y] = apply(css, 1000, 500);
    expect(x).toBeCloseTo(110);
    expect(y).toBeCloseTo(70);
  });

  it('lays a page on a quad seen in perspective, every corner in place', () => {
    const pts = [30, 10, 170, 30, 160, 90, 40, 120];
    const css = quadTransform(pts, 800, 200)!;
    const corners: [number, number][] = [
      [0, 0],
      [800, 0],
      [800, 200],
      [0, 200],
    ];
    corners.forEach(([u, v], i) => {
      const [x, y] = apply(css, u, v);
      expect(x).toBeCloseTo(pts[i * 2]!, 6);
      expect(y).toBeCloseTo(pts[i * 2 + 1]!, 6);
    });
  });

  it('refuses a quad seen from behind, folded or with nothing to lay', () => {
    expect(quadTransform([110, 20, 10, 20, 10, 70, 110, 70], 100, 50)).toBeNull();
    expect(quadTransform([0, 0, 10, 0, 0, 0, 10, 0], 100, 50)).toBeNull();
    expect(quadTransform([0, 0, 1, 0, 1, 1], 100, 50)).toBeNull();
    expect(quadTransform([0, 0, 1, 0, 1, 1, 0, 1], 0, 50)).toBeNull();
  });
});
