'use client';

// A solid room's Paint and Wallpaper rows (docs/specs/009-elements/office.md "Wall paint and wallpaper"), under the
// Walls section's Solid and Glass tiles: the paints as the colour swatches every colour picker draws (the avatar's
// Hair Colour row's), and the wallpapers as the Walls tiles' own large picture tiles, each a corner of a room papered
// in the room's paint. Shown only while Solid is chosen: glass draws neither.

import { useId, type ReactNode } from 'react';
import {
  ROOM_FLOOR_COLOURS,
  ROOM_WALL_PAINTS,
  ROOM_WALLPAPER_LABELS,
  ROOM_WALLPAPERS,
  ROOM_TONES,
  WALLPAPER_TILES,
  wallPaintHex,
  type RoomWallLookPick,
  type RoomWallPaint,
  type RoomWallpaper,
} from '@livehuddle/document';
import { tone } from '@livehuddle/avatar/furniture-shading';
import { ColourSwatch } from '@liveworkspace/workbench/components/colour/ColourSwatch';
import { LookTile } from './RoomLookTiles';

const W = 120;
const H = 90;
// The canvas draws its marks faint over a whole wall; at this size they need a little more to read.
const MARK_BOOST = 1.5;

/** A corner of a room, its back and side walls in the paint with the wallpaper's tile over them. */
export function WallpaperPicture({
  paper,
  paint,
  fill,
}: {
  paper: RoomWallpaper;
  paint: string;
  fill: string;
}) {
  const id = useId();
  const tile = paper === 'none' ? null : WALLPAPER_TILES[paper];
  const walls = `M22 10 H${W} V52 H22 Z M0 22 L22 10 L22 52 L0 68 Z`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      data-wallpaper-picture={paper}
    >
      <path d={`M0 ${H} L0 72 L22 56 L${W} 56 L${W} ${H} Z`} fill={fill} />
      <path d={`M22 10 H${W} V56 H22 Z`} fill={paint} />
      <path d="M0 22 L22 10 L22 56 L0 72 Z" fill={tone(paint, -0.1)} />
      {tile ? (
        <>
          <defs>
            <pattern id={id} width={tile.w} height={tile.h} patternUnits="userSpaceOnUse">
              {tile.marks.map((m, i) => (
                <rect
                  key={i}
                  x={m.x}
                  y={m.y}
                  width={m.w}
                  height={m.h}
                  fill={m.light ? '#fff' : '#000'}
                  fillOpacity={Math.min(1, m.opacity * MARK_BOOST)}
                />
              ))}
            </pattern>
          </defs>
          <path d={walls} fill={`url(#${id})`} />
        </>
      ) : null}
      {/* The skirting along the foot of both walls, and the ceiling's line. */}
      <path d={`M22 52 H${W} V56 H22 Z`} fill={ROOM_TONES.skirting} />
      <path d="M0 68 L22 52 L22 56 L0 72 Z" fill={tone(ROOM_TONES.skirting, -0.15)} />
      <path d="M22 10 V56" stroke={tone(paint, -0.25)} strokeWidth={1} />
    </svg>
  );
}

// A heading inside the Walls section, over the paints and over the wallpapers.
function SubHeading({ children }: { children: ReactNode }) {
  return (
    <span className="select-none text-[10px] font-medium text-slate-500 dark:text-slate-400">
      {children}
    </span>
  );
}

export function RoomWallLookRows({
  paint,
  paper,
  fill,
  onPick,
}: {
  paint: RoomWallPaint;
  paper: RoomWallpaper;
  // The room's floor colour, for the pictures' floor.
  fill: string | undefined;
  onPick: (pick: RoomWallLookPick) => void;
}) {
  const picked = ROOM_WALL_PAINTS.find((p) => p.id === paint)!;
  const hex = wallPaintHex(paint);
  const floor = fill ?? ROOM_FLOOR_COLOURS[0]!.hex;
  return (
    <div data-room-wall-look="">
      <div className="px-3 pb-2 pt-1" role="group" aria-label="Paint">
        <SubHeading>
          Paint
          <span className="ml-1.5 font-normal text-slate-500 dark:text-slate-400">
            {picked.name}
          </span>
        </SubHeading>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {ROOM_WALL_PAINTS.map((p) => (
            <ColourSwatch
              key={p.id}
              label={p.name}
              title={p.name}
              colour={p.hex}
              picked={paint === p.id}
              onClick={() => onPick({ wallPaint: p.id })}
            />
          ))}
        </div>
      </div>
      <div role="group" aria-label="Wallpaper">
        <div className="px-3 pt-1">
          <SubHeading>Wallpaper</SubHeading>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 px-2" data-room-wallpaper-tiles="">
          {ROOM_WALLPAPERS.map((w) => (
            <LookTile
              key={w}
              label={ROOM_WALLPAPER_LABELS[w]}
              active={paper === w}
              onClick={() => onPick({ wallpaper: w })}
            >
              <WallpaperPicture paper={w} paint={hex} fill={floor} />
            </LookTile>
          ))}
        </div>
      </div>
    </div>
  );
}
