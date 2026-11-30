// A solid room's paint and wallpaper in Real 3D (docs/specs/009-elements/office.md "Wall paint and wallpaper";
// 3d-engine.md "The scene"): the paint is the colour of the wall's inside face (the side toward the room), carrying the
// scene's tint of the plaster (the evening light, dark paper), the outside staying plaster; the wallpaper a quad just
// proud of that face, its texture repeating in canvas px, drawn with the wallpaper's one shared material
// (wallpaper-materials.ts). Pure: no three.js, no DOM.

import { ROOM_TONES, WALLPAPER_TILES } from '@livehuddle/document';
import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { parseColour, type MeshBuilder, type Rgb } from './mesh-builder';
import { WALL_RISE } from './models/kit';

const PLASTER = parseColour(ROOM_TONES.wallFace);
/** How far the wallpaper stands proud of the face, in canvas px: clear of it in the depth, never seen apart from it. */
export const PAPER_PROUD = 0.3;

/** Whether the room's inside lies on the wall's +normal side (its left as you go from a to b). */
function insideIsPos(wall: SpaceWall): boolean {
  const { a, b, inside } = wall;
  if (!inside) return true;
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

/** The colours of a wall's two long faces: its inside face in the room's paint; none for plaster. */
export function paintedFaces(wall: SpaceWall, plaster: Rgb): { pos?: Rgb; neg?: Rgb } | undefined {
  if (!wall.paint) return undefined;
  const c = tintedPaint(parseColour(wall.paint), plaster);
  return insideIsPos(wall) ? { pos: c } : { neg: c };
}

/** Lays a papered room's wallpaper on the wall's inside face, from z0 up to z1 (nothing when it has none). */
export function paperOnWall(
  m: MeshBuilder,
  wall: SpaceWall,
  thickness: number,
  z0: number,
  z1: number,
): void {
  if (!wall.paper || wall.paper === 'none' || z1 <= z0) return;
  const { a, b } = wall;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 0.01) return;
  const side = insideIsPos(wall) ? 1 : -1;
  const nx = (-(b.y - a.y) / len) * side;
  const ny = ((b.x - a.x) / len) * side;
  const off = thickness / 2 + PAPER_PROUD;
  const at = (p: { x: number; y: number }, z: number) =>
    [p.x + nx * off, p.y + ny * off, z] as const;
  const tile = WALLPAPER_TILES[wall.paper];
  // Along the wall from where it starts on the board, so walls that meet carry the pattern on; up the wall as it stands
  // risen (the builder's rise stretches heights, not the pattern).
  const u0 = (Math.abs(a.x) + Math.abs(a.y)) / tile.w;
  m.paper(
    wall.paper,
    [at(a, z0), at(b, z0), at(b, z1), at(a, z1)],
    [u0, (z0 * WALL_RISE) / tile.h, u0 + len / tile.w, (z1 * WALL_RISE) / tile.h],
    [nx, ny, 0],
  );
}
