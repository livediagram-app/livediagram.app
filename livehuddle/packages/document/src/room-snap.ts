// Rooms snap wall to wall (docs/specs/009-elements/office.md "Rooms line up"): two rectangular Rooms (or a Room, a
// Corridor and an Office Pod) side by side share one wall line rather than standing their walls back to back, so the ordinary edge snap (box edge to box edge, which
// leaves a double wall) is joined by a shared-wall snap. Pure, and linear in the elements: it runs per pointer frame.
import { roomWalls } from '@livehuddle/avatar/office-geometry';
import { corridorWalls } from '@livehuddle/avatar/corridor';
import { podWalls } from '@livehuddle/avatar/pod';
import type { AlignmentGuide } from '@liveworkspace/element-model/geometry-guides';
import type { Element, ElementId, ShapeElement } from './index';

type Box = { x: number; y: number; width: number; height: number };

// A rectangular, upright Room another room can share a wall with (a custom room's walls are not on its box, nor a
// turned room's: office.md "A Room turns").
export function sharesWallsByBox(el: Element): el is ShapeElement {
  return (
    el.type === 'shape' &&
    el.shape === 'room' &&
    !(Array.isArray(el.roomOutline) && el.roomOutline.length >= 3) &&
    (el.rotation ?? 0) % 360 === 0
  );
}

/**
 * Whether an element stands walls another can share by its box (office.md "Corridors and pods too"): an upright box
 * Room, Corridor or Office Pod.
 */
export function sharesWallLines(el: Element): el is ShapeElement {
  if (el.type !== 'shape') return false;
  if (el.shape === 'corridor' || el.shape === 'office-pod') return (el.rotation ?? 0) % 360 === 0;
  return sharesWallsByBox(el);
}

// A piece's outermost wall lines on each side (canvas px), where it has one: its left and right upright walls, its back
// and front level walls. A corridor's open ends have none.
type Lines = { left?: number; right?: number; top?: number; bottom?: number };

const linesCache = new WeakMap<object, Lines>();

function wallLines(el: ShapeElement): Lines {
  const hit = linesCache.get(el);
  if (hit) return hit;
  const walls =
    el.shape === 'corridor'
      ? corridorWalls(el)
      : el.shape === 'office-pod'
        ? podWalls(el)
        : roomWalls(el);
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const out: Lines = {};
  for (const w of walls) {
    if (Math.abs(w.a.x - w.b.x) < 0.5) {
      const x = w.a.x;
      if (x < cx && (out.left === undefined || x < out.left)) out.left = x;
      if (x > cx && (out.right === undefined || x > out.right)) out.right = x;
    } else if (Math.abs(w.a.y - w.b.y) < 0.5) {
      const y = w.a.y;
      if (y < cy && (out.top === undefined || y < out.top)) out.top = y;
      if (y > cy && (out.bottom === undefined || y > out.bottom)) out.bottom = y;
    }
  }
  linesCache.set(el, out);
  return out;
}

// The candidate's wall lines at its box: the piece it is (a plain Room when none is given) laid on that box.
const PLAIN_ROOM = {
  type: 'shape',
  shape: 'room',
  id: '',
  roomDoor: 'none',
} as unknown as ShapeElement;
function candidateLines(candidate: Box, piece: Element | undefined): Lines {
  const kind = piece && sharesWallLines(piece) ? piece : PLAIN_ROOM;
  return wallLines({ ...kind, ...candidate, rotation: 0 });
}

/**
 * How near (canvas px) a room's wall has to come to a neighbouring room's wall line to share it. Far wider than the
 * edge snap's 6 px: rooms are hundreds of px across, and a room dropped roughly beside another (box edge to box edge,
 * a little apart, or a little over) is meant to share its wall, never to stand a second wall beside it (the owner,
 * 2026-11-27). In the tilted 3D view, at the 60 % or so a Space is edited at, 6 px was 4 screen px, too fine to hit by
 * eye with the walls standing up; this is about 50 there. Canvas px, so it is the same share of a room at every zoom,
 * and still narrower than a Corridor (120), so a gap left for one is kept.
 */
export const ROOM_WALL_SNAP_THRESHOLD = 80;

// Whether two spans overlap: a room shares a wall only with a neighbour actually beside it on the other axis, never
// with one far above or below whose wall line merely passes near.
const overlaps = (a0: number, a1: number, b: [number, number]) => a0 < b[1] && a1 > b[0];

type Best = { delta: number; line: number; span: [number, number] } | null;
const closer = (best: Best, delta: number, threshold: number) =>
  Math.abs(delta) <= threshold && (best === null || Math.abs(delta) < Math.abs(best.delta));

/**
 * The shared-wall snap for a room being moved: the nearest delta per axis (within `threshold`) that puts one of its
 * walls on a neighbouring room's wall line, and the guide along that line. `snappedX/Y` false when none is in range.
 * Only a room beside it on the other axis (their spans overlapping) counts.
 */
export function snapRoomWalls(
  candidate: Box,
  elements: readonly Element[],
  excludeIds: ReadonlySet<ElementId>,
  threshold: number,
  // The piece being moved (a Room, a Corridor, an Office Pod), for its own wall lines; a plain Room when absent.
  piece?: Element,
): { dx: number; dy: number; snappedX: boolean; snappedY: boolean; guides: AlignmentGuide[] } {
  let bx: Best = null;
  let by: Best = null;
  const c = candidateLines(candidate, piece);
  for (const el of elements) {
    if (!sharesWallLines(el) || excludeIds.has(el.id)) continue;
    const t = wallLines(el);
    const spanY: [number, number] = [el.y, el.y + el.height];
    const spanX: [number, number] = [el.x, el.x + el.width];
    if (overlaps(candidate.y, candidate.y + candidate.height, spanY)) {
      // Its left wall on the other's right, its right wall on the other's left.
      if (c.left !== undefined && t.right !== undefined) {
        const d = t.right - c.left;
        if (closer(bx, d, threshold)) bx = { delta: d, line: t.right, span: spanY };
      }
      if (c.right !== undefined && t.left !== undefined) {
        const d = t.left - c.right;
        if (closer(bx, d, threshold)) bx = { delta: d, line: t.left, span: spanY };
      }
    }
    if (overlaps(candidate.x, candidate.x + candidate.width, spanX)) {
      // Its back wall on the other's front, its front wall on the other's back.
      if (c.top !== undefined && t.bottom !== undefined) {
        const d = t.bottom - c.top;
        if (closer(by, d, threshold)) by = { delta: d, line: t.bottom, span: spanX };
      }
      if (c.bottom !== undefined && t.top !== undefined) {
        const d = t.top - c.bottom;
        if (closer(by, d, threshold)) by = { delta: d, line: t.top, span: spanX };
      }
    }
  }
  return {
    dx: bx?.delta ?? 0,
    dy: by?.delta ?? 0,
    snappedX: bx !== null,
    snappedY: by !== null,
    guides: guidesFor(candidate, bx, by),
  };
}

/**
 * The shared-wall snap for a room being resized: the edges the handle moves (`mode`, as snapResizeBounds takes it)
 * land on a neighbouring room's wall line when within `threshold`, the opposite edges staying put. The bounds as
 * given when nothing is in range.
 */
export function snapRoomWallsResize(
  candidate: Box,
  mode: 'se' | 'sw' | 'ne' | 'nw' | 'n' | 's' | 'e' | 'w',
  elements: readonly Element[],
  excludeIds: ReadonlySet<ElementId>,
  threshold: number,
  piece?: Element,
): { bounds: Box; guides: AlignmentGuide[] } {
  const right = mode === 'se' || mode === 'ne' || mode === 'e';
  const left = mode === 'sw' || mode === 'nw' || mode === 'w';
  const bottom = mode === 'se' || mode === 'sw' || mode === 's';
  const top = mode === 'ne' || mode === 'nw' || mode === 'n';
  let bx: Best = null;
  let by: Best = null;
  const c = candidateLines(candidate, piece);
  for (const el of elements) {
    if (!sharesWallLines(el) || excludeIds.has(el.id)) continue;
    const t = wallLines(el);
    const spanY: [number, number] = [el.y, el.y + el.height];
    const spanX: [number, number] = [el.x, el.x + el.width];
    const besideX = overlaps(candidate.y, candidate.y + candidate.height, spanY);
    const besideY = overlaps(candidate.x, candidate.x + candidate.width, spanX);
    if (left && besideX && c.left !== undefined && t.right !== undefined) {
      const d = t.right - c.left;
      if (closer(bx, d, threshold)) bx = { delta: d, line: t.right, span: spanY };
    }
    if (right && besideX && c.right !== undefined && t.left !== undefined) {
      const d = t.left - c.right;
      if (closer(bx, d, threshold)) bx = { delta: d, line: t.left, span: spanY };
    }
    if (top && besideY && c.top !== undefined && t.bottom !== undefined) {
      const d = t.bottom - c.top;
      if (closer(by, d, threshold)) by = { delta: d, line: t.bottom, span: spanX };
    }
    if (bottom && besideY && c.bottom !== undefined && t.top !== undefined) {
      const d = t.top - c.bottom;
      if (closer(by, d, threshold)) by = { delta: d, line: t.top, span: spanX };
    }
  }
  const b = { ...candidate };
  if (bx) {
    if (left) {
      b.x += bx.delta;
      b.width -= bx.delta;
    } else b.width += bx.delta;
  }
  if (by) {
    if (top) {
      b.y += by.delta;
      b.height -= by.delta;
    } else b.height += by.delta;
  }
  return { bounds: b, guides: guidesFor(b, bx && { ...bx, delta: 0 }, by && { ...by, delta: 0 }) };
}

// The guide along each shared wall line, spanning both rooms (the candidate as the snap leaves it).
function guidesFor(candidate: Box, bx: Best, by: Best): AlignmentGuide[] {
  const x0 = candidate.x + (bx?.delta ?? 0);
  const y0 = candidate.y + (by?.delta ?? 0);
  const out: AlignmentGuide[] = [];
  if (bx)
    out.push({
      axis: 'x',
      position: bx.line,
      start: Math.min(y0, bx.span[0]),
      end: Math.max(y0 + candidate.height, bx.span[1]),
    });
  if (by)
    out.push({
      axis: 'y',
      position: by.line,
      start: Math.min(x0, by.span[0]),
      end: Math.max(x0 + candidate.width, by.span[1]),
    });
  return out;
}
