// A template's Room Signs hang inside (docs/specs/009-elements/screen-and-room-sign.md "It hangs inside"): every sign
// a template puts up hangs inside the room it names, on a wall that stays up in Edit, never on the front wall Edit
// cuts down out of the view's way (where it vanished with the wall) nor outside the room. The builders place their
// signs so (template-3d-place.ts signInside); this pass, run on every template's every tab after it is opened out
// (template-roomy.ts), rehangs any the opening-out moved off a standing wall. Pure: no React, no DOM.

import {
  isFloorShape,
  meetingPieceRoom,
  mountedFace,
  mountsOnWall,
  officeFootprint,
  roomZones,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { hungBox } from './template-3d-fit';
import { modelFloorBox } from './template-model-box';

// A room's side walls' lines stand half a wall in from its box, and a hung piece's back a wall's width past the line.
const SIDE_LINE = 5;
const MOUNT_GAP = 10;
// A room's back wall's line, and how far below it a sign on a side wall keeps so it is on the side wall alone (clear
// of the back wall's reach, wall-mounted.ts WALL_MOUNT_TOUCH, 24 px past its line).
const BACK_LINE = 31;
const CLEAR = 24 + 12;
// How far up from a room's front edge a sign rehung by the front corner hangs (template-3d-place.ts FRONT_CORNER).
const FRONT_CORNER = SIDE_LINE + CLEAR;

const isSign = (el: Element): el is ShapeElement => el.type === 'shape' && el.shape === 'room-sign';

// How far apart the spots a sign tries stand, and how far below a back wall's top a sign hung on it sits
// (wall-mounted.ts WALL_HANG_INSET).
const STEP = 8;
const HANG_INSET = 4;

type Box = { x: number; y: number; width: number; height: number };

/** The room a sign names, and why it hangs where Edit hides it or outside that room; null when it hangs well. */
export function signProblem(
  sign: ShapeElement,
  els: readonly Element[],
): { room: ShapeElement | null; why: string } | null {
  const id = meetingPieceRoom(sign, roomZones(els));
  const room = els.find((e): e is ShapeElement => e.id === id && e.type === 'shape') ?? null;
  const face = mountedFace(sign, els);
  if (!room) return { room, why: 'names no room' };
  const name = room.label ?? room.id;
  if (!face) return { room, why: `on no wall of ${name}` };
  const cx = sign.x + sign.width / 2;
  const cy = sign.y + sign.height / 2;
  const inside =
    cx > room.x && cx < room.x + room.width && cy > room.y && cy < room.y + room.height;
  if (!inside) return { room, why: `outside ${name}` };
  // A level wall in the room's front half is the camera's side: Edit cuts it down.
  if (!face.vertical && face.line > room.y + room.height / 2)
    return { room, why: `on the front wall of ${name}` };
  return null;
}

// What a sign must keep clear of: every other piece but the floors and the room itself, by its drawn box when it hangs
// on a wall, else where its model stands (template-model-box.ts) and where it blocks (officeFootprint).
function obstacles(sign: ShapeElement, els: readonly Element[]): Box[] {
  const out: Box[] = [];
  for (const o of els) {
    if (o.type !== 'shape' || o.id === sign.id || isFloorShape(o.shape)) continue;
    if (mountsOnWall(o.shape) || o.shape === 'door' || o.shape === 'window') {
      out.push(o);
      continue;
    }
    out.push(modelFloorBox(o));
    const foot = officeFootprint(o);
    if (foot) out.push(foot);
  }
  return out;
}

const meets = (a: Box, b: Box) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const within = (a: Box, b: Box) =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

// Where the 3D view hangs each other piece on its wall (template-3d-fit.ts hungBox), and a Door grown a hair, as the
// layout check judges a hung piece.
function bodies3D(sign: ShapeElement, els: readonly Element[]): Box[] {
  const out: Box[] = [];
  for (const o of els) {
    if (o.type !== 'shape' || o.id === sign.id) continue;
    if (o.shape === 'door')
      out.push({ x: o.x - 2, y: o.y - 2, width: o.width + 4, height: o.height + 4 });
    else if (mountsOnWall(o.shape)) {
      const face = mountedFace(o, els);
      if (face) out.push(hungBox(o, face));
    }
  }
  return out;
}

/** Whether a sign hangs well: inside the room it names, on a standing wall, over no other piece, in plan or in 3D. */
function hangsWell(sign: ShapeElement, room: ShapeElement, els: readonly Element[]): boolean {
  if (signProblem(sign, els)) return false;
  if (meetingPieceRoom(sign, roomZones(els)) !== room.id || !within(sign, room)) return false;
  if (obstacles(sign, els).some((o) => meets(sign, o))) return false;
  const face = mountedFace(sign, els);
  const hung = face ? hungBox(sign, face) : sign;
  return !bodies3D(sign, els).some((o) => meets(hung, o));
}

// The spots a sign tries inside a room, in turn: up the side wall on its side from the front corner, then the other
// side wall, then along the back wall's standing face out from its middle along.
function* spots(sign: ShapeElement, room: ShapeElement): Generator<{ x: number; y: number }> {
  const left = sign.x + sign.width / 2 < room.x + room.width / 2;
  const top = room.y + BACK_LINE + CLEAR;
  const bottom = room.y + room.height - FRONT_CORNER - sign.height;
  const sideX = (l: boolean) =>
    l ? room.x + SIDE_LINE + MOUNT_GAP : room.x + room.width - SIDE_LINE - MOUNT_GAP - sign.width;
  for (const l of [left, !left]) for (let y = bottom; y >= top; y -= STEP) yield { x: sideX(l), y };
  const lo = room.x + SIDE_LINE + MOUNT_GAP;
  const hi = room.x + room.width - SIDE_LINE - MOUNT_GAP - sign.width;
  const mid = Math.max(lo, Math.min(hi, sign.x));
  for (let d = 0; mid - d >= lo || mid + d <= hi; d += STEP) {
    if (mid + d <= hi) yield { x: mid + d, y: room.y + HANG_INSET };
    if (d > 0 && mid - d >= lo) yield { x: mid - d, y: room.y + HANG_INSET };
  }
}

/**
 * Every Room Sign hung inside its room on a wall that stays up and over no other piece: one outside its room, on no
 * wall, on the front wall, or over another piece tries the inside spots in turn (`spots`: up the side wall on its side
 * from the front corner, the other side wall, then the back wall's standing face) and takes the first where it hangs
 * well and still reads its room; with none, the first spot. A sign naming a turned or Room Builder room is left as it
 * is. Same array when every sign hangs well.
 */
export function hangSignsInside(elements: Element[]): Element[] {
  let out = elements;
  const zones = roomZones(elements);
  for (let i = 0; i < out.length; i++) {
    const sign = out[i]!;
    if (!isSign(sign)) continue;
    const id = meetingPieceRoom(sign, zones);
    const room = out.find((e): e is ShapeElement => e.id === id && e.type === 'shape');
    if (!room || room.shape !== 'room' || room.rotation || room.roomOutline) continue;
    if (hangsWell(sign, room, out)) continue;
    let chosen: ShapeElement | null = null;
    let first: ShapeElement | null = null;
    for (const p of spots(sign, room)) {
      const tried = { ...sign, x: Math.round(p.x), y: Math.round(p.y) };
      first ??= tried;
      if (out === elements) out = [...elements];
      out[i] = tried;
      if (hangsWell(tried, room, out)) {
        chosen = tried;
        break;
      }
    }
    out[i] = chosen ?? first ?? sign;
  }
  return out;
}
