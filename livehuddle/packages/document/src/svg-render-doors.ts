// The export's Doors, Windows, Corridors and glass rooms (docs/specs/009-elements/room-builder.md "Door types",
// "Window", corridor.md "Export and agents", office.md "Glass walls"), drawn as the canvas draws them: a door's type shut
// or open, a window with its light, a corridor's floor and walls, a room's glass walls. Its own module beside
// svg-render-faces.ts, which routes to it.

import { roomFloorOf, roomFloorSvg } from './room-floors';
import { doorArt, doorPoseTransform, type DoorArtPart } from './door-art';
import { corridorPaths } from './piece-variants';
import { GLASS_WALL, glassRoomArt } from './glass-walls';
import { wallEdgeOf } from './room-wall-look';
import { SEE_THROUGH_OPACITY, WINDOW_LIGHT, windowArt, windowPaneLook } from './window-art';
import type { CanvasSurface } from './colors';
import { FURNITURE_PANEL_STROKE, FURNITURE_RAIL_OPACITY, FURNITURE_RAIL_STROKE } from './seating';
import { ROOM_TONES, ROOM_WALL, WALL_EDGE } from './office';
import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import type { Face } from './svg-render-face-kit';
import type { BackWallDoor } from './back-wall-doors';
import { isGlassWall, wallLineArt } from './wall-line';

// A glass pane's wash of the stroke.
const GLASS_OPACITY = 0.16;

function geometry(p: DoorArtPart): string {
  switch (p.tag) {
    case 'rect':
      return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}"${p.rx ? ` rx="${p.rx}"` : ''}`;
    case 'circle':
      return `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}"`;
    case 'path':
      return `<path d="${p.d}"`;
  }
}

/** A door part's paint as SVG attributes, `floor` and `line` already escaped. */
export function doorPaintAttrs(p: DoorArtPart, floor: string, line: string): string {
  switch (p.paint) {
    case 'floor':
      return `fill="${floor}"`;
    case 'jamb':
      return p.tag === 'path'
        ? `fill="none" stroke="${line}" stroke-width="${FURNITURE_PANEL_STROKE}"`
        : `fill="${floor}" stroke="${line}" stroke-width="${FURNITURE_PANEL_STROKE}"`;
    case 'leaf':
      return `fill="${floor}" stroke="${line}" stroke-width="${FURNITURE_PANEL_STROKE}"`;
    case 'glass':
      return `fill="${line}" fill-opacity="${GLASS_OPACITY}" stroke="${line}" stroke-width="${FURNITURE_RAIL_STROKE}"`;
    case 'pane':
      return `fill="${line}" fill-opacity="${GLASS_OPACITY}"`;
    case 'wing':
      return `fill="none" stroke="${line}" stroke-width="3" stroke-linecap="round"`;
    case 'swing':
      return `fill="none" stroke="${line}" stroke-width="${FURNITURE_RAIL_STROKE}" opacity="${FURNITURE_RAIL_OPACITY}" stroke-dasharray="4 4"`;
    case 'track':
      return `fill="none" stroke="${line}" stroke-width="1" opacity="${FURNITURE_RAIL_OPACITY}"`;
    case 'ink':
      return `fill="${line}"`;
  }
}

/**
 * A Door as the canvas draws it, the plan's open pose (room-builder.md "Opening on their own"). On a room's back wall
 * (back-wall-doors.ts) the room draws the doorway, so the Door draws only its leaf and swing.
 */
export function doorSvg(el: Face, floor: string, stroke: string, onBackWall = false): string {
  const f = xmlEscape(floor);
  const l = xmlEscape(stroke);
  const body = doorArt(el.width, el.height, el.variant)
    .filter((p) => !onBackWall || (p.paint !== 'floor' && p.paint !== 'jamb'))
    .map((p) => {
      const pose = p.motion ? doorPoseTransform(p.motion.open, p.motion.origin) : '';
      const at = pose ? ` transform="${pose}"` : '';
      return `${geometry(p)}${at} ${doorPaintAttrs(p, f, l)}/>`;
    })
    .join('');
  return `<g transform="translate(${r2(el.x)} ${r2(el.y)})">${body}</g>`;
}

/** A Corridor: its floor in the fill and its walls stroked as a room's, butt at the open ends. */
export function corridorSvg(el: Face, floor: string): string {
  const { floor: area, walls: runs } = corridorPaths(el.width, el.height, el.variant);
  const f = xmlEscape(floor);
  return (
    `<g transform="translate(${r2(el.x)} ${r2(el.y)})">` +
    `<path d="${area}" fill="${f}"/>` +
    plasterWallsSvg(runs) +
    `</g>`
  );
}

/** A Window (room-builder.md "Window"): its light on the floor inside, then its frame, pane, mullion and sill. */
export function windowSvg(
  el: Face,
  floor: string,
  stroke: string,
  surface: CanvasSurface = 'light',
): string {
  const art = windowArt(el.width, el.height);
  const f = xmlEscape(floor);
  const l = xmlEscape(stroke);
  const light = WINDOW_LIGHT[surface === 'dark' ? 'dark' : 'light'];
  const id = `window-light-${xmlEscape(el.id)}`;
  // Its View (room-builder.md "Its View"): today's glass on Auto, a scene's sky and land, or clearer glass.
  const look = windowPaneLook(art.pane, el.windowView);
  const rect = (b: { x: number; y: number; w: number; h: number }, attrs: string) =>
    `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" ${attrs}/>`;
  // Turned onto its wall by the caller, as every element's rotation is.
  return (
    `<g transform="translate(${r2(el.x)} ${r2(el.y)})">` +
    `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${art.fade.from}" x2="0" y2="${art.fade.to}">` +
    `<stop offset="0" stop-color="${light.colour}" stop-opacity="${light.opacity}"/>` +
    `<stop offset="1" stop-color="${light.colour}" stop-opacity="0"/></linearGradient></defs>` +
    `<path d="${art.light}" fill="url(#${id})"/>` +
    rect(art.frame, `fill="${f}" stroke="${l}" stroke-width="${FURNITURE_PANEL_STROKE}"`) +
    rect(
      art.pane,
      `fill="${l}" fill-opacity="${look.kind === 'clear' ? SEE_THROUGH_OPACITY : GLASS_OPACITY}" stroke="${l}" stroke-width="${FURNITURE_RAIL_STROKE}"`,
    ) +
    (look.kind === 'scene'
      ? rect(look.sky, `fill="${look.sky.fill}"`) + rect(look.land, `fill="${look.land.fill}"`)
      : '') +
    (look.kind === 'clear'
      ? `<path d="${look.glint}" stroke="#ffffff" stroke-opacity="0.8" stroke-width="${FURNITURE_RAIL_STROKE}" stroke-linecap="round"/>`
      : '') +
    `<path d="${art.mullion}" stroke="${l}" stroke-width="${FURNITURE_RAIL_STROKE}"/>` +
    rect(art.sill, `fill="${f}" stroke="${l}" stroke-width="${FURNITURE_RAIL_STROKE}"`) +
    `</g>`
  );
}

/** A Room with glass walls (office.md "Glass walls"): its floor, the walls' see-through band, pane line and mullions, and a
 *  rectangle's back wall face with its glints. */
export function glassRoomSvg(
  el: Face,
  floor: string,
  stroke: string,
  surface: CanvasSurface = 'light',
  // The Doors on its back wall (back-wall-doors.ts).
  backDoors: readonly BackWallDoor[] = [],
): string {
  const art = glassRoomArt(el, backDoors);
  const f = xmlEscape(floor);
  const l = xmlEscape(stroke);
  const glint = surface === 'dark' ? GLASS_WALL.glintDark : GLASS_WALL.glint;
  const faces = art.faces
    .map(
      (b) =>
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="2" fill="${l}" fill-opacity="${GLASS_WALL.face}" stroke="${l}" stroke-opacity="${GLASS_WALL.pane}" stroke-width="1"/>`,
    )
    .join('');
  return (
    `<g transform="translate(${r2(el.x)} ${r2(el.y)})">` +
    `<path d="${art.floor}" fill="${f}"/>` +
    roomFloorSvg(el.id, roomFloorOf(el), art.floor) +
    faces +
    (art.glints
      ? `<path d="${art.glints}" fill="none" stroke="#ffffff" stroke-opacity="${glint}" stroke-width="2" stroke-linecap="round"/>`
      : '') +
    `<path d="${art.walls}" fill="none" stroke="${l}" stroke-opacity="${GLASS_WALL.band}" stroke-width="${ROOM_WALL + 2 * FURNITURE_PANEL_STROKE}" stroke-linejoin="miter"/>` +
    `<path d="${art.walls}" fill="none" stroke="${l}" stroke-opacity="${GLASS_WALL.pane}" stroke-width="1" stroke-linejoin="miter"/>` +
    (art.mullions
      ? `<path d="${art.mullions}" fill="none" stroke="${l}" stroke-opacity="${GLASS_WALL.mullion}" stroke-width="${GLASS_WALL.mullionWidth}"/>`
      : '') +
    `</g>`
  );
}

/**
 * A drawn Wall (room-builder.md "Wall"): its run of plaster, or a glass Wall's faint band, pane line and mullions, as the
 * canvas's WallLineView draws it.
 */
export function wallLineSvg(el: Face, stroke: string): string {
  const { line, mullions } = wallLineArt(el);
  if (!line) return '';
  const l = xmlEscape(stroke);
  const body = isGlassWall(el)
    ? `<path d="${line}" fill="none" stroke="${l}" stroke-opacity="${GLASS_WALL.band}" stroke-width="${ROOM_WALL + 2 * FURNITURE_PANEL_STROKE}"/>` +
      `<path d="${line}" fill="none" stroke="${l}" stroke-opacity="${GLASS_WALL.pane}" stroke-width="1"/>` +
      (mullions
        ? `<path d="${mullions}" fill="none" stroke="${l}" stroke-opacity="${GLASS_WALL.mullion}" stroke-width="${GLASS_WALL.mullionWidth}"/>`
        : '')
    : plasterWallsSvg(line);
  return `<g transform="translate(${r2(el.x)} ${r2(el.y)})">${body}</g>`;
}

/** A run of plaster wall, as the canvas draws a Corridor's and a drawn room's (furniture-art-style.md "Rooms"). */
export function plasterWallsSvg(d: string, paint: string = ROOM_TONES.wallFace): string {
  // A painted room's edge lines take its paint (office.md "Wall paint and wallpaper"); the plaster keeps its own edge.
  const edge = xmlEscape(wallEdgeOf(paint));
  return (
    `<path d="${d}" fill="none" stroke="${edge}" stroke-width="${ROOM_WALL + WALL_EDGE}" stroke-linejoin="miter"/>` +
    `<path d="${d}" fill="none" stroke="${ROOM_TONES.wallTop}" stroke-width="${ROOM_WALL}" stroke-linejoin="miter"/>`
  );
}
