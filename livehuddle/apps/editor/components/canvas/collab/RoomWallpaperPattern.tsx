'use client';

import { useId } from 'react';
import { WALLPAPER_TILES, type RoomWallpaper } from '@livehuddle/document';

/**
 * A room's wallpaper over its back wall's face (docs/specs/009-elements/office.md "Wall paint and wallpaper"): the
 * tile room-wall-look.ts describes, as an SVG pattern in the room's own px, laid over the paint; nothing for None.
 * The export draws the same (wallpaperSvg).
 */
export function RoomWallpaperPattern({ paper, d }: { paper: RoomWallpaper; d: string }) {
  const id = useId();
  if (paper === 'none' || !d) return null;
  const t = WALLPAPER_TILES[paper];
  return (
    <>
      <defs>
        <pattern id={id} width={t.w} height={t.h} patternUnits="userSpaceOnUse">
          {t.marks.map((m, i) => (
            <rect
              key={i}
              x={m.x}
              y={m.y}
              width={m.w}
              height={m.h}
              fill={m.light ? '#fff' : '#000'}
              fillOpacity={m.opacity}
            />
          ))}
        </pattern>
      </defs>
      <path d={d} fill={`url(#${id})`} data-room-wallpaper={paper} />
    </>
  );
}
