import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  createShape,
  MODEL_FIXED_SIZE_KINDS,
  MODEL_FLOOR_KINDS,
  modelFloor,
  modelFrame,
  TURNING_SHAPES,
  turnPiece,
  type ShapeElement,
} from '@livehuddle/document';
import { seatsACharacter } from '@livehuddle/avatar/office-geometry';
import { piecesMesh } from './scene-pieces';

// 3d-engine.md "A turned piece is the same piece, turned" (the owner, 2026-11-30): on its side a model keeps its
// front-on size and proportions, shrunk only as far as it must to stand inside its box. The document's MODEL_FLOOR and
// fixed-size kinds are pinned to the models here.

const made = (kind: string): ShapeElement => ({
  ...createShape(kind as never, 0, 0),
  x: 0,
  y: 0,
  chairFacing: 'n',
});

// The model's extent above the floor (a shadow or a base on the floor aside), on the canvas.
const extent = (el: ShapeElement) => {
  const m = piecesMesh([el]);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < m.positions.length; i += 3) {
    if (m.positions[i + 2]! < 1) continue;
    x0 = Math.min(x0, m.positions[i]!);
    x1 = Math.max(x1, m.positions[i]!);
    y0 = Math.min(y0, m.positions[i + 1]!);
    y1 = Math.max(y1, m.positions[i + 1]!);
  }
  return { x0, y0, x1, y1 };
};

describe('modelFloor', () => {
  for (const kind of MODEL_FLOOR_KINDS)
    it(`matches where the ${kind} model stands facing front`, () => {
      const el = made(kind);
      const at = extent(el);
      const g = modelFloor(kind);
      expect(at.x0, 'x0').toBeCloseTo(g.x0 * el.width, 0);
      expect(at.x1, 'x1').toBeCloseTo(g.x1 * el.width, 0);
      expect(at.y0, 'y0').toBeCloseTo(g.y0 * el.height, 0);
      expect(at.y1, 'y1').toBeCloseTo(g.y1 * el.height, 0);
    });

  it('names every fixed-size model, and only those', () => {
    for (const kind of MODEL_FLOOR_KINDS) {
      const el = made(kind);
      const a = extent(el);
      const b = extent({ ...el, width: el.width * 0.8, height: el.height * 0.8 });
      const fixed =
        Math.abs(b.x1 - b.x0 - (a.x1 - a.x0)) < 0.5 && Math.abs(b.y1 - b.y0 - (a.y1 - a.y0)) < 0.5;
      expect(fixed, kind).toBe(MODEL_FIXED_SIZE_KINDS.includes(kind));
    }
  });
});

describe('a turned model', () => {
  // A seat's model is laid out about its seats, which follow its side drawing (furniture-facing.md "Its seats turn
  // with it"), so only pieces not made to be sat on are held to their frame here.
  const turning = TURNING_SHAPES.filter(
    (k) => MODEL_FLOOR_KINDS.includes(k) && !seatsACharacter(k),
  );

  for (const kind of turning)
    it(`${kind} keeps its front-on proportions on its side, inside its box`, () => {
      const front = made(kind);
      const f = extent(front);
      // Which of its sides follow its frame (some models keep a side at one size whatever their box).
      const small = extent({ ...front, width: front.width * 0.8, height: front.height * 0.8 });
      const scalesX = Math.abs(small.x1 - small.x0 - (f.x1 - f.x0)) > 0.5;
      const scalesY = Math.abs(small.y1 - small.y0 - (f.y1 - f.y0)) > 0.5;
      for (const facing of ['e', 'w'] as const) {
        const el = turnPiece(front, facing);
        const at = extent(el);
        // On its side its length runs down the canvas and its depth across it.
        const len = at.y1 - at.y0;
        const depth = at.x1 - at.x0;
        const s = modelFrame(el).W / front.width;
        expect(s, `${kind} ${facing} never grows`).toBeLessThanOrEqual(1 + 1e-9);
        expect(len, `${kind} ${facing} length`).toBeCloseTo((f.x1 - f.x0) * (scalesX ? s : 1), 0);
        expect(depth, `${kind} ${facing} depth`).toBeCloseTo((f.y1 - f.y0) * (scalesY ? s : 1), 0);
        // Never past its box, but for a side kept at one size that is longer than its box, which overhangs it evenly.
        if (scalesY || depth <= el.width) {
          expect(at.x0, `${kind} ${facing} left`).toBeGreaterThan(el.x - 1);
          expect(at.x1, `${kind} ${facing} right`).toBeLessThan(el.x + el.width + 1);
        }
        if (scalesX || len <= el.height) {
          expect(at.y0, `${kind} ${facing} top`).toBeGreaterThan(el.y - 1);
          expect(at.y1, `${kind} ${facing} bottom`).toBeLessThan(el.y + el.height + 1);
        } else {
          expect(at.y0 - el.y + (at.y1 - el.y - el.height), `${kind} ${facing} even`).toBeCloseTo(
            0,
            0,
          );
        }
      }
    });

  it("stands a Fish Tank on its side at its front's size, its back on the box's back edge", () => {
    const front = made('fish-tank');
    const f = extent(front);
    const el = turnPiece(front, 'e');
    const at = extent(el);
    expect(at.y1 - at.y0).toBeCloseTo(f.x1 - f.x0, 0);
    expect(at.x1 - at.x0).toBeCloseTo(f.y1 - f.y0, 0);
    // Facing left, its back is its box's right.
    expect(at.x1).toBeCloseTo(el.x + el.width, 0);
  });

  it('fills its box facing front or back, and as a Rug or a Road on its side', () => {
    const counter = made('kitchen-counter');
    expect(modelFrame(counter)).toEqual({ facing: 'n', W: 112, D: 88, ox: 0, oy: 0 });
    expect(modelFrame(turnPiece(counter, 's'))).toEqual({
      facing: 's',
      W: 112,
      D: 88,
      ox: 0,
      oy: 0,
    });
    const road = turnPiece(made('road'), 'e');
    expect(modelFrame(road)).toEqual({ facing: 'e', W: road.height, D: road.width, ox: 0, oy: 0 });
  });

  it('is cheap: every turning kind framed at every facing well inside its budget', () => {
    const els = TURNING_SHAPES.flatMap((k) =>
      (['n', 'e', 's', 'w'] as const).map((f) => turnPiece(made(k), f)),
    );
    // About 46,000 frames (measured about 55 ms): 200 builds of a board holding every turning kind at every facing.
    // The scene and the walk's fences frame each piece once per change to the board, never per frame.
    const spent = cpuMsOf(() => {
      for (let i = 0; i < 200; i++) for (const el of els) modelFrame(el);
    });
    expect(spent).toBeLessThan(cpuBudgetMs(250));
  });
});
