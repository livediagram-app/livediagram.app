// The Wall (docs/specs/009-elements/room-builder.md "Wall"), as the model sees it: where the Wall tool's start lands on
// an existing wall, where its end goes (square to that wall or on a 45-degree direction, snapped onto another wall),
// and the one element it commits. The line geometry is @livehuddle/avatar's wall-line, shared with the walk.
import { ROOM_WALL } from '@livehuddle/avatar/office-geometry';
import { nearestWall, snap45, type OutlinePoint } from '@livehuddle/avatar/room-outline';
import { wallLineSegment } from '@livehuddle/avatar/wall-line';
import type { Element, ShapeElement } from './index';
import { createShape } from './shape-factory';
import { wallsOf } from './room-builder';
import { GLASS_ROOM_VARIANT, isGlassRoom, mullionsOn } from './glass-walls';
import { pieceVariant } from './piece-variants';

export { wallLineSegment, wallLineWalls } from '@livehuddle/avatar/wall-line';

/** How near (screen px) a press must land to a wall's centre line to start a Wall there, and an end to snap onto one. */
export const WALL_START_REACH_PX = 16;

/** The shortest Wall the tool commits, in canvas px: a wall's own thickness. Shorter is a cancel. */
export const WALL_LINE_MIN = ROOM_WALL;

/** Where a Wall starts: the point on an existing wall's centre line, that wall's ends and the piece it belongs to. */
export type WallStart = {
  at: OutlinePoint;
  wall: { a: OutlinePoint; b: OutlinePoint };
  from: ShapeElement;
};

/** Whether an element is a drawn Wall. */
export function isWallLine(el: Element): el is ShapeElement {
  return el.type === 'shape' && el.shape === 'wall';
}

/**
 * Where a Wall pressed at `p` starts (room-builder.md "The Wall tool": "It starts on a wall"): the nearest point on any
 * Room's, custom room's, Corridor's or drawn Wall's centre line within `reach` canvas px, or null when none is that
 * near (the press does nothing).
 */
export function wallLineStart(
  p: OutlinePoint,
  elements: readonly Element[],
  reach: number,
): WallStart | null {
  const walls = wallsOf(elements);
  const hit = nearestWall(p, walls, reach);
  if (!hit) return null;
  const w = walls[hit.index]!;
  return { at: hit.at, wall: { a: w.a, b: w.b }, from: w.room };
}

// A wall's direction as a unit vector, or null for one with no length.
function unit(w: { a: OutlinePoint; b: OutlinePoint }): OutlinePoint | null {
  const dx = w.b.x - w.a.x;
  const dy = w.b.y - w.a.y;
  const len = Math.hypot(dx, dy);
  return len === 0 ? null : { x: dx / len, y: dy / len };
}

/**
 * The end of a Wall started at `start` as the pointer stands at `raw` (room-builder.md "It runs inwards, square by
 * default"): along the nearest of the eight 45-degree directions or square to the wall it starts on, at the pointer's
 * distance along it; `free` (Cmd / Ctrl) takes the pointer as it is. Within `reach` canvas px of another wall the end
 * lands on it ("Ending on another wall snaps onto it"): where the run's line meets that wall, or, run freely, at the
 * nearest point on it.
 */
export function wallLineEnd(
  start: WallStart,
  raw: OutlinePoint,
  elements: readonly Element[],
  reach: number,
  free = false,
): OutlinePoint {
  const s = start.at;
  const end = free ? raw : squareOrSnapped(start, raw);
  const dx = end.x - s.x;
  const dy = end.y - s.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return end;
  // Another wall near the end: not the one it starts on.
  const others = wallsOf(elements).filter(
    (w) =>
      !(
        w.a.x === start.wall.a.x &&
        w.a.y === start.wall.a.y &&
        w.b.x === start.wall.b.x &&
        w.b.y === start.wall.b.y
      ),
  );
  const hit = nearestWall(end, others, reach);
  if (!hit) return end;
  if (free) return { x: clean(hit.at.x), y: clean(hit.at.y) };
  // Where the run's line meets that wall's line, kept only when it lies on that wall and near the end.
  const w = others[hit.index]!;
  const u = { x: dx / len, y: dy / len };
  const v = unit(w);
  if (!v) return hit.at;
  const denom = u.x * v.y - u.y * v.x;
  if (Math.abs(denom) < 1e-9) return end;
  const t = ((w.a.x - s.x) * v.y - (w.a.y - s.y) * v.x) / denom;
  const meet = { x: s.x + u.x * t, y: s.y + u.y * t };
  const along = (meet.x - w.a.x) * v.x + (meet.y - w.a.y) * v.y;
  const wallLen = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
  if (t <= 0 || along < 0 || along > wallLen) return end;
  if (Math.hypot(meet.x - end.x, meet.y - end.y) > reach) return end;
  return { x: clean(meet.x), y: clean(meet.y) };
}

// Rounded so square runs come out exact.
const clean = (v: number) => Math.round(v * 1e6) / 1e6;

// The end along the nearest of the eight 45-degree directions and the two square to the start's wall.
function squareOrSnapped(start: WallStart, raw: OutlinePoint): OutlinePoint {
  const s = start.at;
  const snapped = snap45(s, raw);
  const v = unit(start.wall);
  if (!v) return snapped;
  // Square to the wall: its normal, toward the pointer.
  const dx = raw.x - s.x;
  const dy = raw.y - s.y;
  const across = dx * -v.y + dy * v.x;
  const n = across >= 0 ? { x: -v.y, y: v.x } : { x: v.y, y: -v.x };
  const reachN = Math.abs(across);
  const square = { x: clean(s.x + n.x * reachN), y: clean(s.y + n.y * reachN) };
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x: s.x, y: s.y };
  // The direction nearer the pointer's: the larger cosine with it.
  const cos = (p: OutlinePoint) => {
    const l = Math.hypot(p.x - s.x, p.y - s.y);
    return l === 0 ? -1 : ((p.x - s.x) * dx + (p.y - s.y) * dy) / (l * len);
  };
  return cos(square) >= cos(snapped) - 1e-9 ? square : snapped;
}

/**
 * The Wall the tool commits from `a` (on the wall it started on) to `b`, or null for one shorter than `WALL_LINE_MIN`:
 * its box is the two ends' bounds grown by half a wall, its ends stored as fractions of it, aspect locked when slanted
 * so it keeps its angle. It takes its room's look (room-builder.md "It takes its room's look"): glass from a glass room
 * or a glass Wall, and the floor colour of the piece it starts on.
 */
export function createWallLine(
  a: OutlinePoint,
  b: OutlinePoint,
  from?: ShapeElement,
): ShapeElement | null {
  if (Math.hypot(b.x - a.x, b.y - a.y) < WALL_LINE_MIN) return null;
  const half = ROOM_WALL / 2;
  const x0 = Math.min(a.x, b.x) - half;
  const y0 = Math.min(a.y, b.y) - half;
  const width = Math.max(a.x, b.x) + half - x0;
  const height = Math.max(a.y, b.y) + half - y0;
  const base = createShape('wall', x0, y0);
  const frac = (p: OutlinePoint) => ({
    x: Math.min(1, Math.max(0, (p.x - x0) / width)),
    y: Math.min(1, Math.max(0, (p.y - y0) / height)),
  });
  const slanted = a.x !== b.x && a.y !== b.y;
  const glass = !!from && (isGlassRoom(from) || isGlassWall(from));
  const out: ShapeElement = { ...base, width, height, wallEnds: [frac(a), frac(b)] };
  if (slanted) out.aspectLocked = true;
  if (glass) out.variant = GLASS_ROOM_VARIANT;
  if (from?.fillColor) out.fillColor = from.fillColor;
  return out;
}

/** Whether a drawn Wall is glass (it was drawn from a glass room or a glass Wall). */
export function isGlassWall(el: { shape: string; variant?: unknown }): boolean {
  return el.shape === 'wall' && pieceVariant(el) === GLASS_ROOM_VARIANT;
}

/**
 * A drawn Wall's drawing in its own px (0..width, 0..height): its centre line, the path the canvas and the export
 * stroke `ROOM_WALL` wide (empty for a Wall with no length), and a glass Wall's mullions across it.
 */
export function wallLineArt(el: {
  width: number;
  height: number;
  wallEnds?: readonly OutlinePoint[];
}): { line: string; mullions: string } {
  const seg = wallLineSegment({
    x: 0,
    y: 0,
    width: el.width,
    height: el.height,
    wallEnds: el.wallEnds,
  });
  if (!seg) return { line: '', mullions: '' };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    line: `M${r2(seg.a.x)} ${r2(seg.a.y)}L${r2(seg.b.x)} ${r2(seg.b.y)}`,
    mullions: mullionsOn(seg.a, seg.b),
  };
}
