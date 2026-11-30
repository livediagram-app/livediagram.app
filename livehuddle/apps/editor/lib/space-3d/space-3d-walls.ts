// The walls the 3D view stands up (docs/specs/008-canvas/3d-view.md "What it shows"; blueprint: 3d-view.md): the same
// lines walking is stopped by (@livehuddle/avatar's collision), each a face on the floor from `a` to `b`, with the
// doorways cut out and a Door standing in each. Built once per board change, never per frame. Pure.

import { SPACE_STAGE_LIFT } from './space-3d-pieces';
import {
  isGlassRoom,
  isGlassWall,
  roomWallPaintOf,
  roomWallPaintHex,
  roomWallpaperOf,
  type Element,
  type RoomWallpaper,
  isOutlinedRoom,
  roomOutlinePoints,
} from '@livehuddle/document';
import { roomWalls, type WallSegment } from '@livehuddle/avatar/office-geometry';
import { cutByDoors, doorLine, doorSpanOnWall } from '@livehuddle/avatar/room-outline';
import { corridorWalls } from '@livehuddle/avatar/corridor';
import { podWalls } from '@livehuddle/avatar/pod';
import { fenceLine } from '@livehuddle/avatar/fence';
import { wallLineWalls } from '@livehuddle/avatar/wall-line';
import { AVATAR_HEIGHT } from '@livehuddle/avatar/walk';

/**
 * A Room or Corridor wall stands as tall as the tallest piece that stands against it (a Toilet Cubicle, 152), so a
 * bookshelf, a fridge or a Screen on it never rises over its top (DEFAULTS.md D137).
 */
export const SPACE_WALL_HEIGHT = 152;
/** An Office Pod is a booth: its walls stand a little over a character, so its furniture shows over them. */
export const SPACE_POD_WALL_HEIGHT = Math.round(AVATAR_HEIGHT * 1.3);
/** A Fence is a low run. */
export const SPACE_FENCE_HEIGHT = 22;
/** A doorway's opening, and so a Door's leaf: a lintel of wall stands over it. */
export const SPACE_DOOR_HEIGHT = 96;

export type SpaceWallKind =
  'wall' | 'glass' | 'fence' | 'picket' | 'doorway' | 'window' | 'grass' | 'stage';

/** How tall a row of grass blades pokes up from a lawn. */
export const SPACE_GRASS_HEIGHT = 7;
/** How far apart the rows of blades stand across a lawn, and how far in from its rounded edge they start. */
export const SPACE_GRASS_ROW = 22;
const GRASS_INSET = 10;

type Point = { x: number; y: number };

export type SpaceWall = {
  id: string;
  a: Point;
  b: Point;
  kind: SpaceWallKind;
  height: number;
  // 0 facing the camera, 1 running straight away from it: how far the face is shaded.
  shade: number;
  // A name over the wall's face. Rooms no longer set it (office.md "The name": a name reads on a Room Sign).
  label?: string;
  // A doorway's Door type (room-builder.md "Door types"), absent for the plain Door: the 3D view builds its model.
  variant?: string;
  // A doorway's Door, by id: a press on its frame or leaf is a press on the door (3d-view.md "Doorways").
  doorId?: string;
  // A window's Window, by id, so it rides a drag with its element (real-3d/wall-drag.ts).
  windowId?: string;
  // A wall another Room's or Corridor's wall lies on too (3d-view.md "Rooms that meet share a wall"): those owners'
  // ids, the wall standing once for all of them.
  shared?: string[];
  // A Door's leaf is hinged where the plan draws it: at the face's `start` (its `a`) or `end`, and swings to the side
  // the plan's arc shows.
  hinge?: 'start' | 'end';
  // A doorway in a glass wall: the panel over its frame is glass, as the wall is (3d-view.md "Doorways").
  glass?: boolean;
  // Each solid room's paint and wallpaper on its side of this wall (office.md "Wall paint and wallpaper"), from `a` to
  // `b` along it, on the face toward `inside` (a point in that room); none, plaster. A wall two rooms share stands
  // once but carries each room's lining on its own side (the owner, 2026-11-30: "I set stripes but don't see any").
  linings?: WallLining[];
};

/** One room's paint and wallpaper along a stretch of a wall, on the face toward `inside`. */
export type WallLining = {
  a: Point;
  b: Point;
  paint?: string;
  paper?: RoomWallpaper;
  inside: Point;
};

const HEIGHT: Record<SpaceWallKind, number> = {
  wall: SPACE_WALL_HEIGHT,
  glass: SPACE_WALL_HEIGHT,
  fence: SPACE_FENCE_HEIGHT,
  picket: SPACE_FENCE_HEIGHT,
  grass: SPACE_GRASS_HEIGHT,
  doorway: SPACE_WALL_HEIGHT,
  window: SPACE_WALL_HEIGHT,
  stage: SPACE_STAGE_LIFT,
};

type Shape = Extract<Element, { type: 'shape' }>;

const isShape = (el: Element): el is Shape => el.type === 'shape';

/** Every wall the 3D view stands up, in board order. */
export function spaceWalls(elements: readonly Element[]): SpaceWall[] {
  const shapes = elements.filter(isShape);
  const doors = shapes.filter((el) => el.shape === 'door');
  const doorLines = doors.map((el) => doorLine(el));
  // A Window is a box on a wall as a Door is: its line across the wall (room-builder.md "Window").
  const windows = shapes.filter((el) => el.shape === 'window');
  const windowLines = windows.map((el) => doorLine(el));
  const out: SpaceWall[] = [];
  // What lies over a lawn: no blade pokes up through a room's floor, a path, a rug or water.
  const covers = shapes.filter((el) => COVERS_GRASS.has(el.shape));
  // Every wall a door can stand on, so a shut door is drawn only where it really closes a gap.
  const doorable: WallSegment[] = [];
  // The plaster walls a window can stand in (a glass room's walls are glass throughout).
  const plaster: WallSegment[] = [];
  // The glass walls a Door can stand in: its doorway's panel over the frame is glass too.
  const glassy: WallSegment[] = [];
  // A room's name is no longer drawn on its walls: it shows on the Room Signs its Editor hangs (office.md "The name").
  // The level and upright Room and Corridor walls so far, by line, so a wall another stands on stands once.
  const lines: SharedLines = new Map();
  // The painted and papered rooms and the walls they stand, so a Door's lintel and a Window's sill and head take the
  // look of each room they open on (review 2026-11-30: plaster bands under every window of a painted room).
  const looked: { look: RoomLook; walls: WallSegment[] }[] = [];
  const lineLinings = (line: WallSegment, a: Point, b: Point): WallLining[] | undefined => {
    const out = looked
      .filter((r) => r.walls.some((w) => doorSpanOnWall(w, line)))
      .map((r) => liningOf(r.look, a, b));
    return out.length ? out : undefined;
  };
  for (const el of shapes) {
    const push = (
      segs: readonly WallSegment[],
      kind: SpaceWallKind,
      shareable = false,
      look: RoomLook | null = null,
    ) => {
      segs.forEach((s, i) => {
        const wall = facingCamera(`${el.id}:${i}`, s, kind);
        if (!wall) return;
        if (shareable) out.push(...unshared(lines, wall, el.id, look));
        else out.push(wall);
      });
    };
    // A Stage stands up (3d-view.md "A stage stands up"): its top rises (app/space-3d.css) on four wooden sides.
    if (el.shape === 'stage') {
      const { x, y, width: w, height: h } = el;
      push(
        [
          { a: { x, y }, b: { x: x + w, y } },
          { a: { x: x + w, y }, b: { x: x + w, y: y + h } },
          { a: { x: x + w, y: y + h }, b: { x, y: y + h } },
          { a: { x, y: y + h }, b: { x, y } },
        ],
        'stage',
      );
      continue;
    }
    if (el.shape === 'room') {
      const walls = roomWalls(el);
      doorable.push(...walls);
      const look = roomWallLook(el);
      if (look) looked.push({ look, walls });
      if (!isGlassRoom(el)) plaster.push(...walls);
      else glassy.push(...walls);
      const glass = isGlassRoom(el);
      // A plaster wall's windows are cut out of it and stand as windows; a glass wall is all window already.
      const open = cutByDoors(sidesToCorners(walls), doorLines);
      // Its paint and wallpaper on the inside of every wall it has, its own or one a neighbour stands
      // (office.md "Wall paint and wallpaper").
      push(glass ? open : cutByDoors(open, windowLines), glass ? 'glass' : 'wall', true, look);
    } else if (el.shape === 'corridor') {
      const walls = corridorWalls(el);
      doorable.push(...walls);
      plaster.push(...walls);
      push(cutByDoors(cutByDoors(walls, doorLines), windowLines), 'wall', true);
    } else if (el.shape === 'wall') {
      // A drawn Wall (room-builder.md "Wall"): a room's wall, plaster or glass, cut by its Doors (and a plaster one by
      // its Windows), standing once where it lies on another's line.
      const walls = wallLineWalls(el);
      const glass = isGlassWall(el);
      doorable.push(...walls);
      if (glass) glassy.push(...walls);
      else plaster.push(...walls);
      const open = cutByDoors(walls, doorLines);
      push(glass ? open : cutByDoors(open, windowLines), glass ? 'glass' : 'wall', true);
    } else if (el.shape === 'office-pod') {
      const start = out.length;
      // Glass, so you see who meets inside (3d-view.md "Heights").
      push(podWalls(el), 'glass');
      for (let i = start; i < out.length; i++)
        out[i] = { ...out[i]!, height: SPACE_POD_WALL_HEIGHT };
    } else if (el.shape === 'fence') push([fenceLine(el)], 'fence');
    else if (el.shape === 'garden-fence') push([fenceLine(el)], 'picket');
    else if (el.shape === 'grass') push(grassRows(el, covers), 'grass');
  }
  // Every Door on a wall stands as a doorway: a wooden frame with a lintel of wall over it and its type's model in it.
  doors.forEach((el, i) => {
    const line = doorLines[i]!;
    const on = doorable.findIndex((w) => doorSpanOnWall(w, line));
    if (on < 0) return;
    const wall = facingCamera(`door:${i}`, line, 'doorway');
    if (!wall) return;
    wall.doorId = el.id;
    if (el.variant) wall.variant = el.variant;
    // Its leaf is hinged at the door's first jamb, swung to the side the plan draws (doorParts): the face keeps the
    // door's own way unless facingCamera turned it round, and then the hinge and the swing both swap.
    wall.hinge = wall.a.x === line.a.x && wall.a.y === line.a.y ? 'start' : 'end';
    if (glassy.some((w) => doorSpanOnWall(w, line))) wall.glass = true;
    const linings = lineLinings(line, wall.a, wall.b);
    if (linings) wall.linings = linings;
    out.push(wall);
  });
  // Every Window on a plaster wall stands in it: sill, glazing and the wall over it.
  windowLines.forEach((line, i) => {
    if (!plaster.some((w) => doorSpanOnWall(w, line))) return;
    const wall = facingCamera(`window:${i}`, line, 'window');
    if (!wall) return;
    const linings = lineLinings(line, wall.a, wall.b);
    out.push({ ...wall, windowId: windows[i]!.id, ...(linings ? { linings } : {}) });
  });
  return out;
}

// A room's look for its walls: its paint and wallpaper, and the outline a Room Builder room is drawn round (absent for
// a box room, whose inside is its box), from which each wall's inside side is found.
type RoomLook = Omit<WallLining, 'a' | 'b' | 'inside'> & { centre: Point; outline?: Point[] };

/** Whether `p` lies inside the polygon `poly` (even-odd). */
function inPolygon(p: Point, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

/**
 * The lining of a room's look along a to b: its inside a point just off the stretch's middle on the room's side. A box
 * room's centre will do; an L-shaped outline's centre can lie outside it, in the notch, which painted the notch's
 * walls on their outside (review 2026-11-30), so an outlined room tests a point each side.
 */
function liningOf(look: RoomLook, a: Point, b: Point): WallLining {
  const { centre, outline, ...rest } = look;
  let inside = centre;
  if (outline) {
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const off = { x: (-(b.y - a.y) / len) * 6, y: ((b.x - a.x) / len) * 6 };
    const pos = { x: mid.x + off.x, y: mid.y + off.y };
    inside = inPolygon(pos, outline) ? pos : { x: mid.x - off.x, y: mid.y - off.y };
  }
  return { ...rest, inside, a, b };
}

/** A painted or papered room's look for its walls, or null for plaster (and for every glass room). */
function roomWallLook(el: Shape): RoomLook | null {
  const paint = roomWallPaintOf(el);
  const paper = roomWallpaperOf(el);
  if (paint === 'default' && paper === 'none') return null;
  return {
    ...(paint === 'default' ? {} : { paint: roomWallPaintHex(el) }),
    ...(paper === 'none' ? {} : { paper }),
    centre: { x: el.x + el.width / 2, y: el.y + el.height / 2 },
    ...(isOutlinedRoom(el) ? { outline: roomOutlinePoints(el) } : {}),
  };
}

type SharedLines = Map<string, { lo: number; hi: number; wall: SpaceWall; owner: string }[]>;

// Within this (canvas px) two walls stand on one line.
const SAME_LINE = 0.5;

/**
 * A Room's or Corridor's wall less the stretches an earlier one of another owner already stands on (3d-view.md "Rooms
 * that meet share a wall"): each such stretch stands once, its wall listing this owner in `shared`. A level or upright
 * wall only; a slanted one stands as it is. Ids stay unique: a wall split in two takes `.0`, `.1` after its own.
 */
function unshared(
  lines: SharedLines,
  wall: SpaceWall,
  owner: string,
  look: RoomLook | null,
): SpaceWall[] {
  const level = Math.abs(wall.a.y - wall.b.y) < SAME_LINE;
  const upright = Math.abs(wall.a.x - wall.b.x) < SAME_LINE;
  const lined = (w: SpaceWall): SpaceWall =>
    look ? { ...w, linings: [...(w.linings ?? []), liningOf(look, w.a, w.b)] } : w;
  if (!level && !upright) return [lined(wall)];
  const at = level ? wall.a.y : wall.a.x;
  const key = `${level ? 'y' : 'x'}:${Math.round(at / SAME_LINE)}`;
  const lo = level ? Math.min(wall.a.x, wall.b.x) : Math.min(wall.a.y, wall.b.y);
  const hi = level ? Math.max(wall.a.x, wall.b.x) : Math.max(wall.a.y, wall.b.y);
  const onLine = lines.get(key) ?? [];
  let spans: [number, number][] = [[lo, hi]];
  for (const o of onLine) {
    if (o.owner === owner || o.hi <= lo || o.lo >= hi) continue;
    if (!o.wall.shared?.includes(owner)) (o.wall.shared ??= []).push(owner);
    // This room's look on its side of the stretch the earlier wall stands for it.
    if (look) {
      const p = (t: number) => (level ? { x: t, y: o.wall.a.y } : { x: o.wall.a.x, y: t });
      (o.wall.linings ??= []).push(liningOf(look, p(Math.max(lo, o.lo)), p(Math.min(hi, o.hi))));
    }
    spans = spans.flatMap(([a, b]): [number, number][] =>
      o.hi <= a || o.lo >= b
        ? [[a, b]]
        : [
            ...(o.lo > a ? [[a, o.lo] as [number, number]] : []),
            ...(o.hi < b ? [[o.hi, b] as [number, number]] : []),
          ],
    );
  }
  const kept = spans.filter(([a, b]) => b - a >= 1);
  const out = kept.map(([a, b], k): SpaceWall => {
    if (kept.length === 1 && a === lo && b === hi) return lined(wall);
    const p = (t: number) => (level ? { x: t, y: wall.a.y } : { x: wall.a.x, y: t });
    return lined({
      ...wall,
      id: kept.length === 1 ? `${wall.id}.0` : `${wall.id}.${k}`,
      a: p(a),
      b: p(b),
    });
  });
  for (const w of out) {
    const wl = level ? Math.min(w.a.x, w.b.x) : Math.min(w.a.y, w.b.y);
    const wh = level ? Math.max(w.a.x, w.b.x) : Math.max(w.a.y, w.b.y);
    onLine.push({ lo: wl, hi: wh, wall: w, owner });
  }
  lines.set(key, onLine);
  return out;
}

// A lawn's blades poking up: level rows across it, inside its rounded edge (3d-view.md "Grass pokes up"). A turned
// lawn keeps its rows level across its box; a lawn too small for a row has none.
function grassRows(el: Shape, covers: readonly Shape[]): WallSegment[] {
  const left = el.x + GRASS_INSET;
  const right = el.x + el.width - GRASS_INSET;
  if (right - left < 1) return [];
  const rows: WallSegment[] = [];
  for (let y = el.y + GRASS_INSET; y <= el.y + el.height - GRASS_INSET; y += SPACE_GRASS_ROW) {
    // The row, less every covering piece it runs under.
    let spans: [number, number][] = [[left, right]];
    for (const c of covers) {
      if (c === el || y < c.y || y > c.y + c.height) continue;
      const cl = c.x;
      const cr = c.x + c.width;
      spans = spans.flatMap(([a, b]): [number, number][] =>
        cr <= a || cl >= b
          ? [[a, b]]
          : [
              ...(cl > a ? [[a, cl] as [number, number]] : []),
              ...(cr < b ? [[cr, b] as [number, number]] : []),
            ],
      );
    }
    for (const [a, b] of spans) if (b - a >= 1) rows.push({ a: { x: a, y }, b: { x: b, y } });
  }
  return rows;
}

// The floor pieces a lawn's blades never poke up through (3d-view.md "Grass pokes up").
const COVERS_GRASS = new Set<string>([
  'room',
  'corridor',
  'office-pod',
  'garden-path',
  'road',
  'river',
  'bridge',
  'train-line',
  'rug',
  'stage',
  'pond',
  'swimming-pool',
  'car-park',
  'stairs',
  'avatar-pad',
]);

// One wall, its ends ordered so its face fronts the camera (left to right; top to bottom when upright), or null when
// it has no length.
function facingCamera(id: string, s: WallSegment, kind: SpaceWallKind): SpaceWall | null {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return null;
  const flip = dx < 0 || (dx === 0 && dy < 0);
  const a = flip ? s.b : s.a;
  const b = flip ? s.a : s.b;
  return { id, a, b, kind, height: HEIGHT[kind], shade: Math.abs(dy) / length };
}

/**
 * A room's walls with its side walls ending at the back and front walls' lines (3d-view.md "The plan's walls give
 * way"): the walking lines run the side walls up into the back wall's deep face, which in 3D poked up behind the back
 * wall (the owner, 2026-11-18: "the sides are going further than the back wall").
 */
export function sidesToCorners(walls: readonly WallSegment[]): WallSegment[] {
  const level = walls.filter((w) => w.a.y === w.b.y).map((w) => w.a.y);
  if (level.length === 0) return [...walls];
  const back = Math.min(...level);
  const front = Math.max(...level);
  const out: WallSegment[] = [];
  for (const w of walls) {
    if (w.a.x !== w.b.x) {
      out.push(w);
      continue;
    }
    const a = Math.max(back, Math.min(front, w.a.y));
    const b = Math.max(back, Math.min(front, w.b.y));
    if (Math.abs(b - a) > 0) out.push({ a: { x: w.a.x, y: a }, b: { x: w.b.x, y: b } });
  }
  return out;
}
