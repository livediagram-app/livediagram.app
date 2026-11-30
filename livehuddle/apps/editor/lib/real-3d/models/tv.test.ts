// docs/specs/009-elements/screen-and-room-sign.md "TV", 3d-engine.md "The TV stands free": a cabinet on the floor in
// its box, a 16 by 9 panel above it, its glass (the picture place a share or the idle logo lies on) on its front,
// turned to its facing.
import { describe, expect, it } from 'vitest';
import { applyShapeVariant, createShape, turnPiece, type ShapeElement } from '@livehuddle/document';
import { buildModel } from '.';
import { pieceFrame } from '../piece-frame';
import { pieceTones } from '../piece-tones';
import { piecesMesh } from '../scene-pieces';
import { tvParts } from './tv';

const tv = (extra: Partial<ShapeElement> = {}) =>
  ({ ...applyShapeVariant(createShape('screen', 0, 0), 'tv'), id: 'tv', ...extra }) as ShapeElement;
const build = (el: ShapeElement) => {
  const f = pieceFrame(el);
  return {
    f,
    m: buildModel('screen', {
      f,
      t: pieceTones(null, '#e6e9ee', '#334155'),
      seats: [],
      variant: 'tv',
    }),
  };
};

function bounds(p: readonly number[]) {
  const b = {
    x0: Infinity,
    x1: -Infinity,
    y0: Infinity,
    y1: -Infinity,
    z0: Infinity,
    z1: -Infinity,
  };
  for (let i = 0; i < p.length; i += 3) {
    b.x0 = Math.min(b.x0, p[i]!);
    b.x1 = Math.max(b.x1, p[i]!);
    b.y0 = Math.min(b.y0, p[i + 1]!);
    b.y1 = Math.max(b.y1, p[i + 1]!);
    b.z0 = Math.min(b.z0, p[i + 2]!);
    b.z1 = Math.max(b.z1, p[i + 2]!);
  }
  return b;
}

describe('the 3D TV', () => {
  it('stands on the floor inside its box, its panel 16 by 9 above its cabinet', () => {
    for (const scale of [0.8, 1, 2]) {
      const base = tv();
      const { f, m } = build({ ...base, width: base.width * scale, height: base.height * scale });
      const b = bounds(m.positions);
      expect(b.z0).toBeCloseTo(0, 6);
      expect(b.x0).toBeGreaterThanOrEqual(f.foot.x0 - 0.01);
      expect(b.x1).toBeLessThanOrEqual(f.foot.x1 + 0.01);
      expect(b.y0).toBeGreaterThanOrEqual(f.foot.y0 - 0.01);
      expect(b.y1).toBeLessThanOrEqual(f.foot.y1 + 0.01);
      const { cabinet, panel } = tvParts(f);
      expect(panel.z0).toBeGreaterThan(cabinet.z1);
      expect((panel.x1 - panel.x0) / (panel.z1 - panel.z0)).toBeCloseTo(16 / 9);
      expect(b.z1).toBeCloseTo(panel.z1, 6);
    }
    // The default TV's top is a little above a character's head (56), under a room's wall.
    const { f } = build(tv());
    expect(tvParts(f).panel.z1).toBeCloseTo(80);
  });

  it("marks its glass on its front, a Screen's picture place, never a wall bracket", () => {
    const { f, m } = build(tv());
    expect(m.pictures).toHaveLength(12);
    const { panel } = tvParts(f);
    // Every corner on the front of the panel (+y), facing the TV's way.
    for (let i = 1; i < 12; i += 3) expect(m.pictures[i]!).toBeGreaterThan(panel.y1);
    // Bounded: eight boxes (plinth, cabinet, doors' line, foot plate, neck, panel, glass, light), a few hundred
    // triangles whatever its size.
    expect(m.positions.length / 9).toBeLessThanOrEqual(240);
  });

  it('faces its facing: its frame turns with it, its width kept along its front', () => {
    const down = pieceFrame(tv());
    const right = pieceFrame(turnPiece(tv(), 'e'));
    expect(down.yaw).toBe(0);
    expect(right.yaw).toBeCloseTo(Math.PI / 2);
    expect(right.W).toBe(down.W);
    expect(right.D).toBe(down.D);
  });

  it('builds a wall Screen as before for every other size', () => {
    const wall = { ...createShape('screen', 0, 0), id: 's' } as ShapeElement;
    const f = pieceFrame(wall);
    const m = buildModel('screen', { f, t: pieceTones(null, '#e6e9ee', '#334155'), seats: [] });
    // Hung: nothing of it stands on the floor.
    expect(bounds(m.positions).z0).toBeGreaterThan(0);
  });

  it('stands where it is put in the scene, its glass facing its way, even beside a wall', () => {
    const room = { ...createShape('room', 0, 0), id: 'r', width: 400, height: 300 } as ShapeElement;
    // Just under the back wall, where a wall Screen would be hung on it.
    const down = tv({ x: 140, y: 40 });
    const c = piecesMesh([room, down]).screenFaces.get('tv')!;
    expect(c).toHaveLength(12);
    const mid = down.y + down.height / 2;
    // Its glass on the plane just in front of its middle, toward the camera (+y on the canvas).
    for (let i = 1; i < 12; i += 3) {
      expect(c[i]!).toBeGreaterThan(mid);
      expect(c[i]!).toBeLessThan(mid + 4);
    }
    // Turned a quarter (Rotate Right: Down to Left, `e`), its glass is left of its middle instead.
    const left = turnPiece(tv({ x: 140, y: 120 }), 'e');
    const r = piecesMesh([room, left]).screenFaces.get('tv')!;
    const midX = left.x + left.width / 2;
    for (let i = 0; i < 12; i += 3) expect(r[i]!).toBeLessThan(midX);
  });
});
