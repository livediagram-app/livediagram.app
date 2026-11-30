// A solid room's paint and wallpaper in Real 3D (docs/specs/009-elements/office.md "Wall paint and wallpaper";
// 3d-engine.md "The scene"): the paint is the colour of the wall's inside face (the side toward the room), carrying the
// scene's tint of the plaster (the evening light, dark paper), the outside staying plaster; the wallpaper a quad just
// proud of that face, its texture repeating in canvas px, drawn with the wallpaper's one shared material
// (wallpaper-materials.ts). Pure: no three.js, no DOM.

import { ROOM_TONES, WALLPAPER_TILES } from '@livehuddle/document';
import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';

type Point = { x: number; y: number };
import { parseColour, type MeshBuilder, type Rgb } from './mesh-builder';
import { WALL_RISE } from './models/kit';

const PLASTER = parseColour(ROOM_TONES.wallFace);
/** How far the wallpaper stands proud of the face, in canvas px: clear of it in the depth, never seen apart from it. */
export const PAPER_PROUD = 0.35;

/** How far the paint stands proud of the face, canvas px: a sheet clear of the plaster in the depth. */
const PAINT_PROUD = 0.15;

/** Whether `inside` lies on the line a to b's +normal side (its left as you go from a to b). */
function insideIsPos(a: Point, b: Point, inside: Point): boolean {
  // The slab's +normal is (-dy, dx) (mesh-builder.ts slab).
  return -(b.y - a.y) * (inside.x - a.x) + (b.x - a.x) * (inside.y - a.y) > 0;
}

/** The paint carried through the scene's tint: each channel scaled as the plaster's was. */
export function tintedPaint(paint: Rgb, wall: Rgb): Rgb {
  const ch = (s: number) => {
    const base = (PLASTER >> s) & 255;
    const k = base ? ((wall >> s) & 255) / base : 1;
    return Math.max(0, Math.min(255, Math.round(((paint >> s) & 255) * k)));
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * Lays each room's lining on its side of the wall, from z0 up to z1: its paint a sheet just proud of the face, its
 * wallpaper over that. A wall two rooms share carries both, one on each face (the owner, 2026-11-30).
 */
export function liningsOnWall(
  m: MeshBuilder,
  wall: SpaceWall,
  thickness: number,
  z0: number,
  z1: number,
  plaster: Rgb,
): void {
  if (!wall.linings || z1 <= z0) return;
  for (const l of wall.linings) {
    const len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
    if (len < 0.01) continue;
    // The wall's own direction, so the face is the wall's whichever way the lining's ends were given.
    const wl = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y) || 1;
    const side = insideIsPos(wall.a, wall.b, l.inside) ? 1 : -1;
    const nx = (-(wall.b.y - wall.a.y) / wl) * side;
    const ny = ((wall.b.x - wall.a.x) / wl) * side;
    const at = (p: Point, off: number, z: number) =>
      [p.x + nx * (thickness / 2 + off), p.y + ny * (thickness / 2 + off), z] as const;
    if (l.paint) {
      const c = tintedPaint(parseColour(l.paint), plaster);
      m.panel(
        [
          at(l.a, PAINT_PROUD, z0),
          at(l.b, PAINT_PROUD, z0),
          at(l.b, PAINT_PROUD, z1),
          at(l.a, PAINT_PROUD, z1),
        ],
        [nx, ny, 0],
        c,
      );
    }
    if (!l.paper || l.paper === 'none') continue;
    const tile = WALLPAPER_TILES[l.paper];
    // Along the wall from where it starts on the board, so walls that meet carry the pattern on; up the wall as it
    // stands risen (the builder's rise stretches heights, not the pattern).
    const start = Math.min(Math.abs(l.a.x) + Math.abs(l.a.y), Math.abs(l.b.x) + Math.abs(l.b.y));
    const u0 = start / tile.w;
    m.paper(
      l.paper,
      [
        at(l.a, PAPER_PROUD, z0),
        at(l.b, PAPER_PROUD, z0),
        at(l.b, PAPER_PROUD, z1),
        at(l.a, PAPER_PROUD, z1),
      ],
      [u0, (z0 * WALL_RISE) / tile.h, u0 + len / tile.w, (z1 * WALL_RISE) / tile.h],
      [nx, ny, 0],
    );
  }
}
