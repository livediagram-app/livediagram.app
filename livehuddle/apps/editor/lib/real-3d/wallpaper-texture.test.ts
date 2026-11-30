// A room's paint and wallpaper in Real 3D (docs/specs/009-elements/office.md "Wall paint and wallpaper"; 3d-engine.md
// "The scene"): the inside face in the paint, the outside plaster, the wallpaper one quad per wall keyed by its
// wallpaper (one shared material each), the texture's pixels from the same tile the plan draws.

import { describe, expect, it } from 'vitest';
import { createShape, WALLPAPER_TILES, type Element } from '@livehuddle/document';
import { spaceWalls, type SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { MeshBuilder, parseColour, shade } from './mesh-builder';
import { wallMesh, type WallPalette } from './scene-walls';
import { paintedFaces, paperOnWall, tintedPaint } from './wall-paint-3d';
import { WALLPAPER_PX, wallpaperPixels } from './wallpaper-texture';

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
    // Stripes: the pale band is white at its opacity, the plain band clear.
    const s = wallpaperPixels('stripes');
    expect([...s.data.slice(0, 4)]).toEqual([255, 255, 255, Math.round(0.24 * 255)]);
    const plain = (2 * s.width + 15 * WALLPAPER_PX) * 4;
    expect(s.data[plain + 3]).toBe(0);
  });
});

describe('a painted, papered room in 3D', () => {
  it('marks its walls with the paint, the wallpaper and its inside; plaster rooms and glass ones not', () => {
    const walls = spaceWalls([room({ wallPaint: 'navy', wallpaper: 'brick' })]);
    expect(walls.length).toBeGreaterThan(0);
    for (const w of walls) {
      expect(w.paint).toBe('#3f5373');
      expect(w.paper).toBe('brick');
      expect(w.inside).toEqual({ x: 200, y: 150 });
    }
    expect(spaceWalls([room()]).some((w) => w.paint || w.paper)).toBe(false);
    expect(
      spaceWalls([room({ variant: 'glass', wallPaint: 'navy', wallpaper: 'brick' })]).some(
        (w) => w.paint || w.paper,
      ),
    ).toBe(false);
  });

  it('paints the inside face only, carrying the scene’s tint', () => {
    const wall: SpaceWall = {
      id: 'w',
      a: { x: 0, y: 0 },
      b: { x: 100, y: 0 },
      kind: 'wall',
      height: 152,
      shade: 0,
      paint: '#3f5373',
      inside: { x: 50, y: 80 },
    };
    // +normal of a to b along +x is +y, where the room lies.
    expect(paintedFaces(wall, PALETTE.wall)).toEqual({ pos: 0x3f5373 });
    expect(paintedFaces({ ...wall, inside: { x: 50, y: -80 } }, PALETTE.wall)).toEqual({
      neg: 0x3f5373,
    });
    expect(paintedFaces({ ...wall, paint: undefined }, PALETTE.wall)).toBeUndefined();
    // Evening: the plaster at half, the paint at half too.
    expect(tintedPaint(0x806040, 0x6f6a62)).toBe(
      (Math.round(0x80 * (0x6f / 0xdd)) << 16) |
        (Math.round(0x60 * (0x6a / 0xd3)) << 8) |
        Math.round(0x40 * (0x62 / 0xc3)),
    );
    const colours = coloursOf(wallMesh(wall, PALETTE));
    expect(colours.has(rgbOf(0x3f5373))).toBe(true);
    // The outside face stays plaster.
    expect(colours.has(rgbOf(PALETTE.wall))).toBe(true);
    expect(coloursOf(wallMesh({ ...wall, paint: undefined }, PALETTE)).has(rgbOf(0x3f5373))).toBe(
      false,
    );
  });

  it('papers the inside face with one quad keyed by its wallpaper, cut down with the wall', () => {
    const wall: SpaceWall = {
      id: 'w',
      a: { x: 0, y: 0 },
      b: { x: 96, y: 0 },
      kind: 'wall',
      height: 152,
      shade: 0,
      paper: 'stripes',
      inside: { x: 50, y: 80 },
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
    paperOnWall(none, { ...wall, paper: undefined }, 8, 7, 149);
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
