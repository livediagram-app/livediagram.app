// A Room's name on its wall (docs/specs/009-elements/office.md "The name", screen-and-room-sign.md "Room Sign"): rooms
// carry no name plate of their own; an Editor's element menu adds a Room Sign, hung on the room's wall, which shows
// the room's name and is then dragged along any wall like every wall piece (wall-pieces.md "Only on a wall").
import { roomZones } from './call-geometry';
import { meetingPieceRoom } from './meeting-pieces';
import { createShape } from './shape-factory';
import { snapToWallFace } from './wall-mounted';
import { freeWallSpot, overHungPiece } from './wall-free-spot';
import type { Element, ShapeElement } from './index';

/** The Room Signs on the board that name `roomId` (the room each sign's middle is in, or beside). */
export function roomSignsOf(roomId: string, elements: readonly Element[]): ShapeElement[] {
  const signs = elements.filter(
    (el): el is ShapeElement => el.type === 'shape' && el.shape === 'room-sign',
  );
  if (signs.length === 0) return [];
  const zones = roomZones(elements);
  return signs.filter((s) => meetingPieceRoom(s, zones) === roomId);
}

/**
 * The Rooms that no Room Sign names yet (screen-and-room-sign.md "A sign on every room"), in board order: Add Signs to
 * Every Room hangs one in each. Office Pods are left out (a pod shows its state on its own door). One pass over the
 * board for the signs' rooms, so a board of many rooms costs one zone lookup per sign.
 */
export function roomsWithoutSign(elements: readonly Element[]): ShapeElement[] {
  const rooms = elements.filter(
    (el): el is ShapeElement => el.type === 'shape' && el.shape === 'room',
  );
  if (rooms.length === 0) return [];
  const named = new Set<string>();
  const zones = roomZones(elements);
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'room-sign') continue;
    const room = meetingPieceRoom(el, zones);
    if (room) named.add(room);
  }
  return rooms.filter((r) => !named.has(r.id));
}

/**
 * A new Room Sign for `room`, hung on the inside face of its back wall a quarter of the way along (where the room's
 * name plate used to read), or on the nearest inside face for a room with no straight back wall. A spot another wall
 * piece (a Room Sign, a Poster, a Screen) already holds is passed over for the next free one along the wall (three
 * quarters, the middle, then the eighths), so Add Another Room Sign never hangs a sign over one already up (QA
 * 2026-11-28); with every one of those taken it takes the nearest free spot to the first (`freeWallSpot`, as every
 * wall piece does: wall-pieces.md "Never over another"). Not yet on the board: the caller adds it, as one change.
 */
export function roomSignFor(room: ShapeElement, elements: readonly Element[]): ShapeElement {
  const sign = createShape('room-sign', 0, 0);
  const middle = { x: room.x + room.width / 2, y: room.y + room.height / 2 };
  const taken = (s: ShapeElement) => overHungPiece(s, elements);
  // Just inside the back wall: the nearest face toward the room's middle is that wall's inside face.
  const at = (along: number) => {
    const p = { x: room.x + room.width * along, y: room.y + 24 };
    const placed = snapToWallFace(
      { ...sign, x: p.x - sign.width / 2, y: p.y - sign.height / 2 },
      elements,
      middle,
    );
    return { ...placed, x: Math.round(placed.x), y: Math.round(placed.y) };
  };
  const spots = ALONG.map(at);
  return spots.find((s) => !taken(s)) ?? freeWallSpot(spots[0]!, elements);
}

/** Where along the back wall a new sign tries, in turn. */
const ALONG = [0.25, 0.75, 0.5, 0.125, 0.375, 0.625, 0.875] as const;
