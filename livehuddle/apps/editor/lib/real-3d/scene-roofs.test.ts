import { describe, expect, it } from 'vitest';
import { applyShapeVariant, createShape, type Element } from '@livehuddle/document';
import { spaceRoofs } from '@/lib/space-3d/space-3d-roofs';
import { SPACE_WALL_HEIGHT } from '@/lib/space-3d/space-3d-walls';
import { clockwise, isConvex, isRectilinear, roofMesh, triangulate, wingsOf } from './scene-roofs';
import { wallPalette } from './scene-walls';

// 3d-view.md "Rooms on grass have roofs": every room shape on grass gets a tiled roof that follows its walls.
const palette = wallPalette(() => '');
const lawn = { ...createShape('grass', 0, 0), width: 4000, height: 4000 } as Element;
const preset = (v: string) =>
  ({ ...applyShapeVariant(createShape('room', 300, 300), v), x: 300, y: 300 }) as Element;

// Every vertex of a mesh, as [x, y, z].
const vertices = (pos: number[]) => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < pos.length; i += 3) out.push([pos[i]!, pos[i + 1]!, pos[i + 2]!]);
  return out;
};

describe('shaped rooms on grass get a roof that follows their walls', () => {
  for (const v of ['cut-corner', 'hexagon', 'octagon', 'l-shape']) {
    it(`a ${v} room: tiled, rising over the wall tops, within its box and overhang`, () => {
      const room = preset(v) as Element & { width: number; height: number };
      const [roof] = spaceRoofs([lawn, room]);
      expect(roof).toBeDefined();
      expect(roof!.flat).toBeUndefined();
      const m = roofMesh(roof!, palette);
      const vs = vertices(m.positions);
      expect(vs.length).toBeGreaterThan(100);
      expect(Math.max(...vs.map((p) => p[2]))).toBeGreaterThan(SPACE_WALL_HEIGHT + 20);
      for (const [x, y] of vs) {
        expect(x).toBeGreaterThan(300 - 20);
        expect(x).toBeLessThan(300 + room.width + 20);
        expect(y).toBeGreaterThan(300 - 20);
        expect(y).toBeLessThan(300 + room.height + 20);
      }
    });
  }

  it("roofs the L's two wings, never over the floor its inward corner leaves out", () => {
    const room = preset('l-shape') as Element & { width: number; height: number };
    const [roof] = spaceRoofs([lawn, room]);
    const m = roofMesh(roof!, palette);
    // The cut-out corner (bottom right of the L): no roof stands there.
    const inNotch = vertices(m.positions).filter(
      ([x, y, z]) => x > 300 + 420 && y > 300 + 380 && z > SPACE_WALL_HEIGHT - 10,
    );
    expect(inNotch).toEqual([]);
  });

  it('keeps a glass room flat glass, of any shape', () => {
    const glass = preset('glass');
    const [roof] = spaceRoofs([lawn, glass]);
    expect(roof).toMatchObject({ flat: true, glass: true });
    expect(roofMesh(roof!, palette).glassPositions.length).toBeGreaterThan(0);
  });
});

describe('outline geometry', () => {
  const L = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 4 },
    { x: 4, y: 4 },
    { x: 4, y: 10 },
    { x: 0, y: 10 },
  ];
  it('tells convex, rectilinear and wings apart', () => {
    expect(isConvex(clockwise(L))).toBe(false);
    expect(isRectilinear(clockwise(L))).toBe(true);
    expect(wingsOf(clockwise(L))).toEqual([
      { x: 0, y: 0, width: 10, height: 4 },
      { x: 0, y: 4, width: 4, height: 6 },
    ]);
    expect(isConvex(clockwise([...L].reverse().slice(0, 3)))).toBe(true);
  });
  it('triangulates a concave ring to exactly its area', () => {
    const tris = triangulate(L);
    const area = tris.reduce(
      (s, [a, b, c]) => s + Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2,
      0,
    );
    expect(tris).toHaveLength(4);
    expect(area).toBeCloseTo(64);
  });
});
