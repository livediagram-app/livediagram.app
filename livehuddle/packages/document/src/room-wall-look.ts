// A solid room's wall paint and wallpaper (docs/specs/009-elements/office.md "Wall paint and wallpaper"): the paints
// and wallpapers a room's Walls section offers, the field checks, and each wallpaper's repeating tile as rectangles of
// light and shade over the paint, so every wallpaper works in every paint. One description, which the canvas
// (RoomWallpaperPattern), the export (wallpaperSvg) and the 3D view (wallpaper-texture.ts) all paint, its repeats
// fixed in canvas px whatever the room's size. A glass room keeps both fields but draws neither. Pure: no React, no DOM.

import { xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { tone } from '@livehuddle/avatar/furniture-shading';
import { ROOM_TONES } from './office';
import type { FurniturePart } from './seating';
import { isGlassRoom } from './glass-walls';

/** The paints' ids, in the Walls section's order: Default (the plaster every room had, never stored) first. */
export const ROOM_WALL_PAINT_IDS = [
  'default',
  'chalk',
  'sage',
  'sky',
  'blush',
  'ochre',
  'slate',
  'navy',
] as const;
export type RoomWallPaint = (typeof ROOM_WALL_PAINT_IDS)[number];

/** Each paint's name and colour, in that order. */
export const ROOM_WALL_PAINTS: readonly { id: RoomWallPaint; name: string; hex: string }[] = [
  { id: 'default', name: 'Default', hex: ROOM_TONES.wallFace },
  { id: 'chalk', name: 'Chalk', hex: '#f3efe6' },
  { id: 'sage', name: 'Sage', hex: '#b8c6a9' },
  { id: 'sky', name: 'Sky', hex: '#bcd0e2' },
  { id: 'blush', name: 'Blush', hex: '#e8c7bf' },
  { id: 'ochre', name: 'Ochre', hex: '#e3c37f' },
  { id: 'slate', name: 'Slate', hex: '#7f8c9b' },
  { id: 'navy', name: 'Navy', hex: '#3f5373' },
];

export const ROOM_WALLPAPERS = ['none', 'stripes', 'damask', 'panel', 'brick'] as const;
export type RoomWallpaper = (typeof ROOM_WALLPAPERS)[number];
export const ROOM_WALLPAPER_LABELS: Record<RoomWallpaper, string> = {
  none: 'None',
  stripes: 'Stripes',
  damask: 'Damask',
  panel: 'Wood Panel',
  brick: 'Brick',
};

/** Whether a value is a paint a room takes. */
export function isRoomWallPaint(v: unknown): v is RoomWallPaint {
  return typeof v === 'string' && (ROOM_WALL_PAINT_IDS as readonly string[]).includes(v);
}

/** Whether a value is a wallpaper a room takes. */
export function isRoomWallpaper(v: unknown): v is RoomWallpaper {
  return typeof v === 'string' && (ROOM_WALLPAPERS as readonly string[]).includes(v);
}

type WallLookEl = { shape: string; variant?: unknown; wallPaint?: unknown; wallpaper?: unknown };

/** A room's paint as drawn: what it stores, else Default; a glass room's is always Default. */
export function roomWallPaintOf(el: WallLookEl): RoomWallPaint {
  return !isGlassRoom(el) && isRoomWallPaint(el.wallPaint) ? el.wallPaint : 'default';
}

/** A room's wallpaper as drawn: what it stores, else None; a glass room's is always None. */
export function roomWallpaperOf(el: WallLookEl): RoomWallpaper {
  return !isGlassRoom(el) && isRoomWallpaper(el.wallpaper) ? el.wallpaper : 'none';
}

/** A paint's colour. */
export function wallPaintHex(paint: RoomWallPaint): string {
  return ROOM_WALL_PAINTS.find((p) => p.id === paint)!.hex;
}

/** A room's wall colour as drawn: its paint's, or the plaster's. */
export function roomWallPaintHex(el: WallLookEl): string {
  return wallPaintHex(roomWallPaintOf(el));
}

/**
 * A wall run's edge line (a Room Builder room's, which has no face in the plan): the plaster's own edge, or a deeper
 * shade of the room's paint.
 */
export function wallEdgeOf(paint: string): string {
  return paint === ROOM_TONES.wallFace ? ROOM_TONES.wallEdge : tone(paint, -0.3);
}

/** The patch a Walls section pick stores: Default and None clear their field. */
export type RoomWallLookPick = { wallPaint: RoomWallPaint } | { wallpaper: RoomWallpaper };
export function roomWallLookPatch(pick: RoomWallLookPick): {
  wallPaint?: RoomWallPaint;
  wallpaper?: RoomWallpaper;
} {
  if ('wallPaint' in pick)
    return { wallPaint: pick.wallPaint === 'default' ? undefined : pick.wallPaint };
  return { wallpaper: pick.wallpaper === 'none' ? undefined : pick.wallpaper };
}

/** One mark of a wallpaper's tile: a rectangle in light (white) or shade (black) at an opacity, in canvas px. */
export type WallpaperMark = {
  x: number;
  y: number;
  w: number;
  h: number;
  light: boolean;
  opacity: number;
};
/** A wallpaper's repeating tile, in canvas px. */
export type WallpaperTile = { w: number; h: number; marks: readonly WallpaperMark[] };

const m = (x: number, y: number, w: number, h: number, light: boolean, opacity: number) => ({
  x,
  y,
  w,
  h,
  light,
  opacity,
});

// The damask's lozenge: rows two px tall, each centred on the tile's middle, widening then narrowing.
const LOZENGE = [2, 6, 10, 12, 10, 6, 2];

/** The tile each wallpaper repeats; None has none. */
export const WALLPAPER_TILES: Record<Exclude<RoomWallpaper, 'none'>, WallpaperTile> = {
  // Soft vertical bands: a pale band, a fine line either side of the plain one.
  stripes: {
    w: 24,
    h: 24,
    marks: [
      m(0, 0, 10, 24, true, 0.24),
      m(10, 0, 1, 24, false, 0.12),
      m(23, 0, 1, 24, false, 0.08),
    ],
  },
  // A small lozenge on every tile, a dot at its corners, so the motif reads as a lattice.
  damask: {
    w: 24,
    h: 24,
    marks: [
      ...LOZENGE.map((w, i) => m(12 - w / 2, 5 + i * 2, w, 2, true, 0.28)),
      m(11, 11, 2, 2, false, 0.14),
      m(0, 0, 2, 2, false, 0.16),
    ],
  },
  // Tall planks 16 px wide: a dark seam and a light catch beside it, a fine grain line down each.
  panel: {
    w: 32,
    h: 32,
    marks: [
      m(15, 0, 1.2, 32, false, 0.24),
      m(16.2, 0, 1, 32, true, 0.16),
      m(31, 0, 1.2, 32, false, 0.24),
      m(0, 0, 1, 32, true, 0.16),
      m(6, 0, 0.6, 32, false, 0.07),
      m(23, 0, 0.6, 32, false, 0.07),
    ],
  },
  // Bricks 16 by 8 in offset rows, pale mortar, each brick a touch darker at its foot.
  brick: {
    w: 32,
    h: 16,
    marks: [
      m(0, 0, 32, 1.5, true, 0.5),
      m(0, 8, 32, 1.5, true, 0.5),
      m(0, 0, 1.5, 8, true, 0.5),
      m(16, 0, 1.5, 8, true, 0.5),
      m(8, 8, 1.5, 8, true, 0.5),
      m(24, 8, 1.5, 8, true, 0.5),
      m(0, 6.5, 32, 1.5, false, 0.1),
      m(0, 14.5, 32, 1.5, false, 0.1),
    ],
  },
};

/** A tile's marks as SVG rects (the canvas's pattern and the export's). */
export function wallpaperMarksSvg(tile: WallpaperTile): string {
  return tile.marks
    .map(
      (k) =>
        `<rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" fill="${k.light ? '#fff' : '#000'}" fill-opacity="${k.opacity}"/>`,
    )
    .join('');
}

/** The skirting along the foot of the back wall's face, which the wallpaper stops above (roomBackParts' mark). */
const SKIRTING = 4;

/**
 * The back wall's faces among a room's parts as one path, less the skirting at their foot: where the canvas and the
 * export lay the wallpaper.
 */
export function backFacePath(parts: readonly FurniturePart[]): string {
  let d = '';
  for (const p of parts) {
    if (p.tag !== 'rect' || p.role !== 'face' || p.fill !== ROOM_TONES.wallFace) continue;
    const h = p.h - SKIRTING;
    if (p.w > 0 && h > 0) d += `M${p.x} ${p.y}h${p.w}v${h}h${-p.w}Z`;
  }
  return d;
}

/** A room's parts with its back wall's faces in its paint (unchanged for the plaster). */
export function paintBackFaces(
  parts: readonly FurniturePart[],
  hex: string,
): readonly FurniturePart[] {
  if (hex === ROOM_TONES.wallFace) return parts;
  return parts.map((p) =>
    p.role === 'face' && p.fill === ROOM_TONES.wallFace ? { ...p, fill: hex } : p,
  );
}

/** The export's wallpaper over `d` (the back wall's faces, in the room's own px), or '' for None. */
export function wallpaperSvg(id: string, paper: RoomWallpaper, d: string): string {
  if (paper === 'none' || !d) return '';
  const t = WALLPAPER_TILES[paper];
  const pid = `wallpaper-${xmlEscape(id)}`;
  return (
    `<defs><pattern id="${pid}" width="${t.w}" height="${t.h}" patternUnits="userSpaceOnUse">${wallpaperMarksSvg(t)}</pattern></defs>` +
    `<path d="${d}" fill="url(#${pid})"/>`
  );
}
