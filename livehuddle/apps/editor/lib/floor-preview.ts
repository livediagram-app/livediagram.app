// The Floor picker's previews (docs/specs/011-theme/floors.md "The Floor picker"; blueprint:
// docs/specs/011-theme/blueprints/floor-picker.md): each floor as the 3D view draws it, its tile on a plane tilted back
// at the 3D camera's tilt, lit softly from the far edge. Pure: CSS only, no canvas, no WebGL, nothing per frame.
import type { CSSProperties } from 'react';
import {
  isFloorPattern,
  spacePattern,
  type BackgroundPattern,
  type FloorPattern,
} from '@livehuddle/document';
import { svgTileUrl } from '@liveworkspace/workbench/lib/canvas-backgrounds';
import { floorTile } from '@/lib/floor-tiles';
import { SPACE_3D_TILT_DEG } from '@/lib/space-3d/space-3d-camera';

/** How large the floor's tile is drawn in a preview: two or three tiles across a picture tile. */
export const PREVIEW_TILE_SCALE = 0.5;
/** The preview's perspective, the 3D camera's 1100 px scaled down to a picture tile about 150 px wide. */
export const PREVIEW_PERSPECTIVE_PX = 260;

// The scene's light falling off toward the far edge, in each half.
const LIGHT = {
  light: 'linear-gradient(180deg, rgba(255,255,255,0.28), transparent 60%)',
  dark: 'linear-gradient(180deg, rgba(15,23,42,0.35), transparent 60%)',
};

const cache = new Map<string, CSSProperties>();

/** The tilted plane's style for a floor in a half, or null for None (the canvas colour alone). Built once per floor
 *  and half (at most 30). */
export function floorPreviewStyle(
  floor: FloorPattern | 'blank',
  dark: boolean,
): CSSProperties | null {
  if (floor === 'blank') return null;
  const key = `${floor}:${dark ? 'd' : 'l'}`;
  let style = cache.get(key);
  if (!style) {
    const tile = floorTile(floor, dark);
    const w = tile.w * PREVIEW_TILE_SCALE;
    const h = tile.h * PREVIEW_TILE_SCALE;
    style = {
      backgroundImage: `${LIGHT[dark ? 'dark' : 'light']}, ${svgTileUrl(tile)}`,
      backgroundSize: `100% 100%, ${w}px ${h}px`,
      transform: `perspective(${PREVIEW_PERSPECTIVE_PX}px) rotateX(${SPACE_3D_TILT_DEG}deg)`,
      transformOrigin: '50% 100%',
    };
    cache.set(key, style);
  }
  return style;
}

/** Whether picking `next` changes the tab's floor (`current` is what it wears, null for a seasonal motif). */
export function floorPickChanges(
  current: FloorPattern | 'blank' | null,
  next: FloorPattern | 'blank',
): boolean {
  return current !== next;
}

/** The floor a tab's pattern is, for the picker: a floor or None, or null for a seasonal look's motif. */
export function floorChoiceOf(
  pattern: BackgroundPattern | undefined,
): FloorPattern | 'blank' | null {
  const drawn = spacePattern(pattern);
  return drawn === 'blank' || isFloorPattern(drawn) ? drawn : null;
}
