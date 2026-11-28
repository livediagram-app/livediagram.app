import { describe, expect, it } from 'vitest';
import {
  createShape,
  MODEL_BACK_KINDS,
  modelBackInset,
  turnPiece,
  type ShapeElement,
} from '@livehuddle/document';
import { piecesMesh } from './scene-pieces';

// 3d-engine.md "A model's back is known": the document's table of where each model's back stands, pinned to the
// models, so a model changed without the table fails here (and the wall snap and the templates would set it wrong).
const extent = (el: ShapeElement) => {
  const m = piecesMesh([el]);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < m.positions.length; i += 3) {
    // Above the floor: a shadow or a rug-like base on the floor is no back.
    if (m.positions[i + 2]! < 1) continue;
    x0 = Math.min(x0, m.positions[i]! - el.x);
    x1 = Math.max(x1, m.positions[i]! - el.x);
    y0 = Math.min(y0, m.positions[i + 1]! - el.y);
    y1 = Math.max(y1, m.positions[i + 1]! - el.y);
  }
  return { top: y0, bottom: el.height - y1, left: x0, right: el.width - x1 };
};

describe('modelBackInset', () => {
  for (const kind of MODEL_BACK_KINDS) {
    it(`matches the ${kind} model's back at every facing`, () => {
      for (const facing of ['n', 'e', 's', 'w'] as const) {
        const made: ShapeElement = { ...createShape(kind as never, 0, 0), x: 0, y: 0 };
        const el: ShapeElement = turnPiece(made, facing);
        const inset = modelBackInset(el);
        const at = extent(el);
        const edge = { n: 'top', s: 'bottom', e: 'right', w: 'left' }[facing] as keyof typeof at;
        expect(inset[edge], `${kind} ${facing}`).toBeCloseTo(at[edge], 0);
      }
    });
  }

  it('is zero off its back, and for a kind with no table entry', () => {
    const counter = createShape('kitchen-counter', 0, 0);
    expect(modelBackInset(counter)).toMatchObject({ bottom: 0, left: 0, right: 0 });
    expect(modelBackInset(createShape('sofa', 0, 0))).toEqual({
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
    });
  });
});
