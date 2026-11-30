// A room's paint and wallpaper in Real 3D (docs/specs/009-elements/office.md "Wall paint and wallpaper"; 3d-engine.md
// "The scene"): the inside face in the paint, the outside plaster, the wallpaper one quad per wall keyed by its
// wallpaper (one shared material each), the texture's pixels from the same tile the plan draws.

import { describe, expect, it } from 'vitest';
import { createShape, WALLPAPER_TILES, type Element } from '@livehuddle/document';
import { spaceWalls, type SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { MeshBuilder, parseColour, shade } from './mesh-builder';
import { wallMesh, type WallPalette } from './scene-walls';
import { liningsOnWall, tintedPaint } from './wall-paint-3d';
import { WALLPAPER_GAIN_3D, WALLPAPER_PX, wallpaperPixels } from './wallpaper-texture';

const PALETTE: WallPalette = {
  wall: 0xddd3c3,
  wallTop: 0xf2ede5,
  skirting: 0xa87548,
  door: 0x9a6a3f,
  doorFrame: 0x5e3b1f,
  glass: 0xcfe6f3,
  fence: 0x8a5a33,
  picket: 0xffffff,
  roof: 0xb4533a,
  grass: 0x3f6212,
};

const room = (over: Record<string, unknown> = {}) =>
  ({ ...createShape('room', 0, 0), id: 'r', width: 400, height: 300, ...over }) as Element;

// The colours in a builder, as 0xrrggbb, one per corner.
const coloursOf = (m: MeshBuilder) => {
  const out = new Set<number>();
  for (let i = 0; i < m.colours.length; i += 3) {
    const [r, g, b] = [m.colours[i]!, m.colours[i + 1]!, m.colours[i + 2]!].map((v) =>
      Math.round(v * 255),
    );
    out.add((r! << 16) | (g! << 8) | b!);
  }
  return out;
};
const rgbOf = (c: number) => {
  const [r, g, b] = shade(c, 1).map((v) => Math.round(v * 255));
  return (r! << 16) | (g! << 8) | b!;
};

describe('wallpaperPixels', () => {
  it('rasterises each wallpaper’s tile, light and shade over a clear ground', () => {
    for (const paper of ['stripes', 'damask', 'panel', 'brick'] as const) {
      const px = wallpaperPixels(paper);
      expect(px.width).toBe(WALLPAPER_TILES[paper].w * WALLPAPER_PX);
      expect(px.data.length).toBe(px.width * px.height * 4);
      let marked = 0;
      for (let i = 3; i < px.data.length; i += 4) if (px.data[i]! > 0) marked++;
      expect(marked, paper).toBeGreaterThan(0);
      expect(marked, paper).toBeLessThan(px.width * px.height);
    }
    // Stripes: the pale band is white at its opacity (stronger in 3D, where light and distance soften it), the plain
    // band clear.
    const s = wallpaperPixels('stripes');
    expect([...s.data.slice(0, 4)]).toEqual([
      255,
      255,
      255,
      Math.round(Math.min(0.85, 0.24 * WALLPAPER_GAIN_3D) * 255),
    ]);
    const plain = (2 * s.width + 15 * WALLPAPER_PX) * 4;
    expect(s.data[plain + 3]).toBe(0);
  });
});

describe('a painted, papered room in 3D', () => {
  it('lines its walls with the paint, the wallpaper and its inside; plaster rooms and glass ones not', () => {
    const walls = spaceWalls([room({ wallPaint: 'navy', wallpaper: 'brick' })]);
    expect(walls.length).toBeGreaterThan(0);
    for (const w of walls) {
      expect(w.linings).toHaveLength(1);
      const l = w.linings![0]!;
      expect([l.paint, l.paper, l.inside]).toEqual(['#3f5373', 'brick', { x: 200, y: 150 }]);
      expect([l.a, l.b]).toEqual([w.a, w.b]);
    }
    expect(spaceWalls([room()]).some((w) => w.linings)).toBe(false);
    expect(
      spaceWalls([room({ variant: 'glass', wallPaint: 'navy', wallpaper: 'brick' })]).some(
        (w) => w.linings,
      ),
    ).toBe(false);
  });

  // The owner, 2026-11-30: "I set stripes but don't see any stripes". A wall two rooms share stands once, owned by the
  // first; the second room's look went nowhere.
  it('lines a shared wall on both sides, each room its own look on the stretch it shares', () => {
    const a = room({ id: 'a', wallpaper: 'stripes' });
    // A's bottom wall stands on y = 295 (a room's walls sit inside its box), B's top wall on that line too.
    const b = room({ id: 'b', y: 264, width: 200, wallPaint: 'sage' });
    const shared = spaceWalls([a, b]).filter(
      (w) =>
        w.a.y === 295 &&
        w.b.y === 295 &&
        w.linings?.some((l) => l.paint) &&
        w.linings.some((l) => l.paper),
    );
    expect(shared.length).toBeGreaterThan(0);
    for (const w of shared) {
      expect(w.id.startsWith('a:'), 'stands once, A’s').toBe(true);
      const linings = w.linings!;
      expect(linings.find((l) => l.paper === 'stripes')?.inside).toEqual({ x: 200, y: 150 });
      const sage = linings.find((l) => l.paint)!;
      expect(sage.inside).toEqual({ x: 100, y: 414 });
      // Only along B's side of the line, never past B's 200 px.
      expect(Math.max(sage.a.x, sage.b.x)).toBeLessThanOrEqual(200);
      // Built: the stripes on A's side (y < 295), the sage sheet on B's (y > 295).
      const m = wallMesh(w, PALETTE);
      for (const y of m.papers.get('stripes')!.positions.filter((_, i) => i % 3 === 1))
        expect(y).toBeLessThan(295);
      const sageRgb = rgbOf(tintedPaint(parseColour(sage.paint!), PALETTE.wall));
      expect(coloursOf(m).has(sageRgb)).toBe(true);
    }
  });

  // Review 2026-11-30: an L-shaped Room Builder room's box centre lies in its notch, outside the room, so the notch's
  // walls were painted on their outside.
  it('lines an L-shaped room’s every wall on the side inside the room', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 0.3 },
      { x: 0.3, y: 0.3 },
      { x: 0.3, y: 1 },
      { x: 0, y: 1 },
    ];
    const l = room({ width: 400, height: 400, roomOutline: outline, wallPaint: 'navy' });
    const poly = outline.map((p) => ({ x: p.x * 400, y: p.y * 400 }));
    const inL = (p: { x: number; y: number }) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i]!;
        const b = poly[j]!;
        if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
          inside = !inside;
      }
      return inside;
    };
    // The box centre is in the notch.
    expect(inL({ x: 200, y: 200 })).toBe(false);
    const linings = spaceWalls([l]).flatMap((w) => w.linings ?? []);
    expect(linings.length).toBeGreaterThan(5);
    for (const lining of linings) expect(inL(lining.inside), JSON.stringify(lining)).toBe(true);
  });

  // Review 2026-11-30: a painted room showed plaster bands under each window and over each door.
  it('lines a window’s sill and head and a door’s lintel in the room’s look', () => {
    const r = room({ wallPaint: 'navy', wallpaper: 'stripes' });
    const win = createShape('window', 0, 0);
    const door = createShape('door', 0, 0);
    const walls = spaceWalls([
      r,
      { ...win, id: 'win', x: 100 - win.width / 2, y: 31 - win.height / 2 },
      { ...door, id: 'door', x: 300 - door.width / 2, y: 31 - door.height / 2 },
    ]);
    for (const kind of ['window', 'doorway'] as const) {
      const w = walls.find((s) => s.kind === kind)!;
      expect(w, kind).toBeTruthy();
      expect(
        w.linings?.map((l) => [l.paint, l.paper]),
        kind,
      ).toEqual([['#3f5373', 'stripes']]);
      const m = wallMesh(w, PALETTE);
      expect(m.papers.get('stripes')?.positions.length, kind).toBeGreaterThan(0);
      expect(coloursOf(m).has(rgbOf(0x3f5373)), kind).toBe(true);
    }
  });

  it('paints the inside face only, carrying the scene’s tint', () => {
    const wall: SpaceWall = {
      id: 'w',
      a: { x: 0, y: 0 },
      b: { x: 100, y: 0 },
      kind: 'wall',
      height: 152,
      shade: 0,
      linings: [
        { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, paint: '#3f5373', inside: { x: 50, y: 80 } },
      ],
    };
    // Evening: the plaster at half, the paint at half too.
    expect(tintedPaint(0x806040, 0x6f6a62)).toBe(
      (Math.round(0x80 * (0x6f / 0xdd)) << 16) |
        (Math.round(0x60 * (0x6a / 0xd3)) << 8) |
        Math.round(0x40 * (0x62 / 0xc3)),
    );
    const m = wallMesh(wall, PALETTE);
    const colours = coloursOf(m);
    expect(colours.has(rgbOf(0x3f5373))).toBe(true);
    // The outside face stays plaster.
    expect(colours.has(rgbOf(PALETTE.wall))).toBe(true);
    expect(coloursOf(wallMesh({ ...wall, linings: undefined }, PALETTE)).has(rgbOf(0x3f5373))).toBe(
      false,
    );
    // The sheet stands on the room's side (+y), proud of the face.
    const navy = new MeshBuilder();
    liningsOnWall(navy, wall, 8, 7, 149, PALETTE.wall);
    for (let i = 1; i < navy.positions.length; i += 3) expect(navy.positions[i]).toBeGreaterThan(4);
  });

  it('papers the inside face with one quad keyed by its wallpaper, cut down with the wall', () => {
    const wall: SpaceWall = {
      id: 'w',
      a: { x: 0, y: 0 },
      b: { x: 96, y: 0 },
      kind: 'wall',
      height: 152,
      shade: 0,
      linings: [
        { a: { x: 0, y: 0 }, b: { x: 96, y: 0 }, paper: 'stripes', inside: { x: 50, y: 80 } },
      ],
    };
    const m = wallMesh(wall, PALETTE);
    const q = m.papers.get('stripes')!;
    expect(q.positions).toHaveLength(18);
    // Just proud of the inside face (y > half the wall's thickness), facing into the room.
    for (let i = 1; i < q.positions.length; i += 3) expect(q.positions[i]).toBeGreaterThan(4);
    for (let i = 1; i < q.normals.length; i += 3) expect(q.normals[i]).toBe(1);
    // Four repeats of a 24 px tile along 96 px.
    const us = q.uvs.filter((_, i) => i % 2 === 0);
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(96 / 24);
    // Cut down below the skirting: no paper.
    expect(wallMesh(wall, PALETTE, 5).papers.size).toBe(0);
    // Risen, the paper rises with the wall.
    const risen = wallMesh(wall, PALETTE).rise(2).papers.get('stripes')!;
    expect(Math.max(...risen.positions.filter((_, i) => i % 3 === 2))).toBeCloseTo(
      2 * Math.max(...q.positions.filter((_, i) => i % 3 === 2)),
    );
    const none = new MeshBuilder();
    liningsOnWall(none, { ...wall, linings: undefined }, 8, 7, 149, PALETTE.wall);
    expect(none.papers.size).toBe(0);
  });

  it('builds a 20-room Space’s walls about as fast painted and papered as plaster', () => {
    const rooms = (look: Record<string, unknown>) =>
      Array.from({ length: 20 }, (_, i) =>
        room({ id: `r${i}`, x: (i % 5) * 420, y: Math.floor(i / 5) * 320, ...look }),
      );
    const build = (els: Element[]) => {
      const t0 = performance.now();
      for (let k = 0; k < 20; k++) for (const w of spaceWalls(els)) wallMesh(w, PALETTE);
      return (performance.now() - t0) / 20;
    };
    build(rooms({}));
    const plain = build(rooms({}));
    const dressed = build(rooms({ wallPaint: 'sage', wallpaper: 'brick' }));
    const texture = (() => {
      const t0 = performance.now();
      wallpaperPixels('brick');
      return performance.now() - t0;
    })();
    console.info(
      `[wall-look perf] 20 rooms, walls built: plaster ${plain.toFixed(2)} ms, painted+papered ${dressed.toFixed(2)} ms; brick texture ${texture.toFixed(2)} ms once`,
    );
    expect(dressed).toBeLessThan(plain * 3 + 5);
    expect(parseColour('#3f5373')).toBe(0x3f5373);
  });
});
