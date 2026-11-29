// The new Spaces' shared parts (docs/specs/012-collaboration/new-space-templates.md): the seats round a table, a desk
// with its light, and where a site's Avatar Pad goes, placed as the 3D view stands each piece (template-3d-place.ts).
//
// Pure: each call returns fresh OfficePieces.

import {
  SHAPE_DEFAULT_SIZE,
  PIECE_VARIANT_SIZES,
  type ChairFacing,
  type Element,
  type ShapeElement,
} from '@livehuddle/document';
import { doorOnWall, type DoorSide, type DoorVariant } from './template-wall-pieces';
import type { OfficePiece } from './template-office-parts';
import { standAt, type WallSide } from './template-3d-place';

// Facings name where a seat's back is turned from (template-model-box.ts FRONT): a chair facing `n` looks down the
// canvas, `s` up it, `w` right and `e` left.

// A seat's gap from its table's edge to its own middle.
const CHAIR_OFF = 50;

/**
 * Chairs round a Meeting Table whose top left is (x, y): `across` on each long side, facing in, and one at each end
 * when `ends`. A Long Table (`long`) is 560 wide, the standard 232.
 */
export function chairsRound(
  x: number,
  y: number,
  opts: { long?: boolean; across?: number; ends?: boolean; top?: boolean; bottom?: boolean } = {},
): OfficePiece[] {
  const size = opts.long
    ? PIECE_VARIANT_SIZES['meeting-table']!.long!
    : SHAPE_DEFAULT_SIZE['meeting-table'];
  const n = opts.across ?? (opts.long ? 4 : 2);
  const step = size.width / n;
  const xs = Array.from({ length: n }, (_, i) => x + step * (i + 0.5));
  const out: OfficePiece[] = [];
  if (opts.top !== false) out.push(...xs.map((cx) => standAt('chair', cx, y - CHAIR_OFF, 'n')));
  if (opts.bottom !== false)
    out.push(...xs.map((cx) => standAt('chair', cx, y + size.height + CHAIR_OFF, 's')));
  if (opts.ends) {
    out.push(standAt('chair', x - CHAIR_OFF - 4, y + size.height / 2, 'w'));
    out.push(standAt('chair', x + size.width + CHAIR_OFF + 4, y + size.height / 2, 'e'));
  }
  return out;
}

/** A Meeting Table (or a Long Table) with its top left at (x, y), and its chairs (chairsRound). */
export function tableWithChairs(
  x: number,
  y: number,
  opts: Parameters<typeof chairsRound>[2] & { lamp?: boolean } = {},
): OfficePiece[] {
  const size = opts.long
    ? PIECE_VARIANT_SIZES['meeting-table']!.long!
    : SHAPE_DEFAULT_SIZE['meeting-table'];
  return [
    { kind: 'meeting-table', x, y, ...(opts.long ? { variant: 'long' } : {}) },
    ...chairsRound(x, y, opts),
    // A Table Lamp on the table, off its middle (immersive-templates.md "Light indoors").
    ...(opts.lamp ? [{ kind: 'table-lamp' as const, x: x + size.width - 60, y: y + 30 }] : []),
  ];
}

/**
 * A desk with its top left at (x, y) and its light on the far corner from its sitter: a Focus Light for the team's own
 * desks, a Desk Lamp for a study's (immersive-templates.md "Light indoors"). A desk facing `n` seats its sitter above
 * it, looking down over it; one facing `s` below it.
 */
export function deskLit(
  x: number,
  y: number,
  facing: Extract<ChairFacing, 'n' | 's'>,
  light: 'focus-light' | 'desk-lamp' = 'focus-light',
): OfficePiece[] {
  return [
    { kind: 'desk', x, y, facing },
    { kind: light, x: x + 86, y: facing === 'n' ? y + 4 : y + 66 },
  ];
}

/** A room's second Door (campusPlan gives each room one): on the named room's `side` wall, `at` px along it. */
export type ExtraDoor = { room: string; side: DoorSide; at: number; variant?: DoorVariant };

/** A plan with its rooms' second Doors added, each after the floors so it paints over the wall it cuts. */
export function withExtraDoors(plan: Element[], doors: readonly ExtraDoor[]): Element[] {
  const added = doors.map((d) => {
    const room = plan.find(
      (el): el is ShapeElement => el.type === 'shape' && el.shape === 'room' && el.label === d.room,
    );
    if (!room) throw new Error(`no room ${d.room}`);
    return doorOnWall(room, d.side, d.at, 'door', d.variant);
  });
  return [...plan, ...added];
}

// A Room Sign at the campus size (template-campus-parts.ts CAMPUS_SIGN_W), and how far below its room's top it hangs on
// the back wall: far enough in that a room behind, sharing the wall, never takes it (template-room-signs.ts
// BACK_INSETS).
const SIGN_W = 88;
const SIGN_INSET = 24;
// How far from a Door's middle a sign beside it keeps: half a Double Door and a hand's width.
const DOOR_CLEAR = 96;

/**
 * Rooms each given a Room Sign on its back wall, facing the camera (screen-and-room-sign.md "A template's sign faces
 * the camera"): at `at[name]` px along it where given, else beside its Door when that is on the back wall, else in the
 * back wall's middle (hangSignsInside moves it along to a free spot). signInside's sign beside a Door on a shared wall
 * hangs in the room in front and names that room.
 */
export function withBackSigns<
  R extends {
    name: string;
    w: number;
    h: number;
    pieces: OfficePiece[];
    door: { side: WallSide; at: number; sign: -1 | 1 };
  },
>(rooms: readonly R[], at: Readonly<Record<string, number>>): R[] {
  return rooms.map((r) => {
    // Beside a Door on the back wall, on the side its sign faces; else the wall's middle.
    const beside = r.door.at + r.door.sign * (DOOR_CLEAR + SIGN_W / 2);
    const along = at[r.name] ?? (r.door.side === 'n' ? beside : r.w / 2);
    const x = Math.max(16, Math.min(r.w - SIGN_W - 16, Math.round(along - SIGN_W / 2)));
    const sign: OfficePiece = { kind: 'room-sign', x, y: SIGN_INSET, w: SIGN_W };
    return { ...r, pieces: [...r.pieces, sign] };
  });
}
