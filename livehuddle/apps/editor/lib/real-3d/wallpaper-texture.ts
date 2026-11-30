// A wallpaper's tile as pixels for Real 3D (docs/specs/009-elements/office.md "Wall paint and wallpaper"): the marks
// room-wall-look.ts describes, rasterised at WALLPAPER_PX pixels a canvas px into white and black at their opacity
// over a clear ground, so the texture lays light and shade over whatever paint is under it. Made once per wallpaper
// (wallpaper-materials.ts). Pure: no three.js, no DOM.

import { WALLPAPER_TILES, type RoomWallpaper } from '@livehuddle/document';

/** Texture pixels per canvas px: a 24 px tile is 96 pixels across. */
export const WALLPAPER_PX = 4;

/**
 * How much stronger a mark's light or shade is in 3D than on the plan: lit, shaded and smoothed into the distance, the
 * plan's 12-24% marks vanished into the plaster (the owner, 2026-11-30: "I set stripes but don't see any stripes").
 */
export const WALLPAPER_GAIN_3D = 2.6;

export type WallpaperPixels = { width: number; height: number; data: Uint8Array };

/** The tile's pixels, RGBA, each mark composited over the last at its opacity. */
export function wallpaperPixels(paper: Exclude<RoomWallpaper, 'none'>): WallpaperPixels {
  const tile = WALLPAPER_TILES[paper];
  const width = Math.round(tile.w * WALLPAPER_PX);
  const height = Math.round(tile.h * WALLPAPER_PX);
  // Premultiplied while compositing, so marks over marks add up as the SVG pattern draws them.
  const rgb = new Float32Array(width * height);
  const alpha = new Float32Array(width * height);
  for (const m of tile.marks) {
    const x0 = Math.max(0, Math.round(m.x * WALLPAPER_PX));
    const x1 = Math.min(width, Math.round((m.x + m.w) * WALLPAPER_PX));
    const y0 = Math.max(0, Math.round(m.y * WALLPAPER_PX));
    const y1 = Math.min(height, Math.round((m.y + m.h) * WALLPAPER_PX));
    const c = m.light ? 1 : 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = y * width + x;
        const o = Math.min(0.85, m.opacity * WALLPAPER_GAIN_3D);
        rgb[i] = c * o + rgb[i]! * (1 - o);
        alpha[i] = o + alpha[i]! * (1 - o);
      }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const a = alpha[i]!;
    const v = a > 0 ? Math.round((rgb[i]! / a) * 255) : 0;
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = Math.round(a * 255);
  }
  return { width, height, data };
}
