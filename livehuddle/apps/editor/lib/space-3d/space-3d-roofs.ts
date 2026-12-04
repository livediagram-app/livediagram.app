// Roofs (docs/specs/008-canvas/3d-view.md "Rooms on grass have roofs"): a room standing on Grass is a house, so the
// 3D view puts a pitched roof on its walls, its ridge along the room's long side, or one following a shaped room's
// walls. The roof is a ghost like the walls
// in front of you (app/space-3d.css), so it never hides anyone, and it goes while you stand inside that room. A room
// on a floor that is not grass is a room inside a building and has none.
import { isGlassRoom, isRoomOutline, type Element } from '@livehuddle/document';
import { pointInPolygon } from '@livehuddle/avatar/room-outline';
import { SPACE_WALL_HEIGHT } from './space-3d-walls';

/** How steep a roof is: its rise over half its span (about 35 degrees). */
export const SPACE_ROOF_PITCH = 0.7;
/** The highest a ridge rises over the wall tops, in canvas px, so a big hall's roof stays a roof. */
export const SPACE_ROOF_MAX_RISE = 150;

/** One roof, on its room's box. `across` when the ridge runs down the plan (the room is taller than it is wide). */
export type SpaceRoof = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  across: boolean;
  // Flat, lying on the wall tops: a glass room's, of any shape.
  flat?: boolean;
  // Glass, as the room's walls are.
  glass?: boolean;
  // A shaped room's corners, as fractions of its box: its roof follows them (scene-roofs.ts).
  outline?: readonly { x: number; y: number }[];
};

type Box = { x: number; y: number; width: number; height: number };

const inside = (p: { x: number; y: number }, b: Box) =>
  p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;

// What stands over the Space's own floor as a building: a room's middle on one of these is indoors, not on grass.
const BUILDINGS = new Set(['room', 'corridor', 'office-pod']);

/**
 * Every unturned room whose middle stands on grass, in board order: on a Grass lawn, or (with `grassFloor`, the Space's
 * own floor is Grass) on no other room, corridor or pod. Hipped on a box, following a shaped room's outline, flat glass
 * on a glass room.
 */
export function spaceRoofs(
  elements: readonly Element[],
  opts: { grassFloor?: boolean } = {},
): SpaceRoof[] {
  const lawns: Box[] = [];
  const buildings: (Box & { id: string })[] = [];
  for (const el of elements) {
    if (el.type !== 'shape') continue;
    if (el.shape === 'grass') lawns.push(el);
    else if (opts.grassFloor && BUILDINGS.has(el.shape)) buildings.push(el);
  }
  if (lawns.length === 0 && !opts.grassFloor) return [];
  const out: SpaceRoof[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'room' || el.rotation) continue;
    const middle = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    const onLawn = lawns.some((lawn) => inside(middle, lawn));
    const onGrassFloor =
      !!opts.grassFloor && !buildings.some((b) => b.id !== el.id && inside(middle, b));
    if (!onLawn && !onGrassFloor) continue;
    const outline = isRoomOutline(el.roomOutline) ? el.roomOutline : undefined;
    const glass = isGlassRoom(el);
    out.push({
      id: el.id,
      x: el.x,
      y: el.y,
      width: el.width,
      height: el.height,
      across: el.height > el.width,
      ...(glass ? { flat: true, glass: true } : null),
      ...(outline ? { outline } : null),
    });
  }
  return out;
}

/** The roof over `feet`, by id: the one hidden while you stand in its room. */
export function roofOver(
  roofs: readonly SpaceRoof[],
  feet: { x: number; y: number } | null,
): string | null {
  if (!feet) return null;
  const under = (r: SpaceRoof) =>
    inside(feet, r) &&
    (!r.outline ||
      pointInPolygon(
        { x: (feet.x - r.x) / (r.width || 1), y: (feet.y - r.y) / (r.height || 1) },
        r.outline,
      ));
  return roofs.find(under)?.id ?? null;
}

/**
 * A roof's shape, along its ridge: the ridge's `length`, the `span` across it, how high the ridge `rise`s over the wall
 * tops, each slope's `slant` (its length up from the eaves) and `pitch` (degrees), and the wall tops' height `base`.
 */
export function roofShape(roof: SpaceRoof): {
  length: number;
  span: number;
  rise: number;
  slant: number;
  pitch: number;
  base: number;
} {
  const length = roof.across ? roof.height : roof.width;
  const span = roof.across ? roof.width : roof.height;
  const rise = Math.min((span / 2) * SPACE_ROOF_PITCH, SPACE_ROOF_MAX_RISE);
  return {
    length,
    span,
    rise,
    slant: Math.hypot(span / 2, rise),
    pitch: (Math.atan2(rise, span / 2) * 180) / Math.PI,
    base: SPACE_WALL_HEIGHT,
  };
}
