// Pieces made for a wall (docs/specs/009-elements/wall-pieces.md): a Fireplace, a Bookshelf, a Screen, a Notice Board,
// a Room Sign and the rest only ever stand against a room's or a corridor's wall. Placed, dropped or moved, one lands on
// the nearest wall, its back to it, as a Door lands in one (room-builder.md "Door").
import { ROOM_BACK_FACE, ROOM_WALL } from '@livehuddle/avatar/office-geometry';
import type { SeatFacing } from '@livehuddle/avatar/facing';
import type { Element, ElementId, ShapeElement } from './index';
import { pieceFacing, turnPiece, turnsWithFacing } from './furniture-facing';
import { wallsOf } from './room-builder';
import { isTvScreen } from './tv-screen';

/** The kinds made for a wall. */
const WALL_MOUNTED: ReadonlySet<string> = new Set([
  'fireplace',
  'bookshelf',
  'screen',
  'notice-board',
  // The wall Whiteboard (docs/specs/009-elements/whiteboard.md); the easel stands.
  'whiteboard',
  'room-sign',
  'world-clock',
  'dartboard',
  'calendar-wall',
  'photo-wall',
  // The app boards (docs/specs/009-elements/app-boards.md "Sizes"): every one hangs on its wall.
  'diagram-board',
  'plan-board',
  'docs-board',
  'design-board',
  'knowledge-board',
  'poster',
  'hand-dryer',
]);

/**
 * Whether a piece of this kind, and of this type, only stands against a wall. A Screen's type counts: a TV stands
 * free on the floor (screen-and-room-sign.md "TV"), every other Screen hangs on its wall. Pass the piece's `variant`
 * wherever a piece is at hand.
 */
export function mountsOnWall(kind: string, variant?: unknown): boolean {
  return WALL_MOUNTED.has(kind) && !isTvScreen({ shape: kind, variant });
}

/** How far a mounted piece's back stands from its wall's centre line, in canvas px: the wall's half and a hair. */
export const WALL_MOUNT_GAP = ROOM_WALL;

type Side = {
  facing: SeatFacing;
  line: number;
  lo: number;
  hi: number;
  vertical: boolean;
  dir: 1 | -1;
  // How far up from the line a room's back wall's standing face reaches (its band in the plan), else 0.
  band: number;
};

/** How close to a wall's line a piece's box must come to count as on it, in canvas px. */
export const WALL_MOUNT_TOUCH = 24;

/**
 * How much nearer another wall face must be than the one a dragged piece is on before it moves there, in canvas px
 * (wall-pieces.md "Held on its wall"): a piece slid along a wall stays on it, round a corner it goes over only once the
 * pointer is clearly at the next wall, and it never flickers between two faces.
 */
export const WALL_HOLD_PX = 32;

/** How far below the top of a room's back wall a hung piece's top sits, in canvas px (as the templates hang them). */
export const WALL_HANG_INSET = 4;

// Each straight wall's two faces a piece can stand against: which way its back points (its facing), the wall's line,
// its span, and the side (+1 below or right of the line, -1 above or left).
function sidesOf(elements: readonly Element[]): Side[] {
  const out: Side[] = [];
  for (const { a, b, room } of wallsOf(elements)) {
    if (Math.abs(a.y - b.y) < 0.5) {
      const lo = Math.min(a.x, b.x);
      const hi = Math.max(a.x, b.x);
      const back =
        room.shape === 'room' &&
        !room.roomOutline &&
        Math.abs(a.y - (room.y + ROOM_BACK_FACE - ROOM_WALL / 2)) < 0.5;
      const band = back ? a.y - room.y : 0;
      out.push({ facing: 'n', line: a.y, lo, hi, vertical: false, dir: 1, band });
      out.push({ facing: 's', line: a.y, lo, hi, vertical: false, dir: -1, band: 0 });
    } else if (Math.abs(a.x - b.x) < 0.5) {
      const lo = Math.min(a.y, b.y);
      const hi = Math.max(a.y, b.y);
      out.push({ facing: 'w', line: a.x, lo, hi, vertical: true, dir: 1, band: 0 });
      out.push({ facing: 'e', line: a.x, lo, hi, vertical: true, dir: -1, band: 0 });
    }
  }
  return out;
}

/**
 * A wall piece put against the nearest wall face (wall-pieces.md "Only on a wall"): turned so its back is to the wall
 * (a piece that cannot turn keeps facing the room's camera: on a side wall it stands out from it, like a blade sign),
 * slid along it to stay on it, and `WALL_MOUNT_GAP` off its line; a hung piece on a room's back wall hangs on its
 * standing face. Unchanged for one already on a wall, any other piece, or when the board has no wall.
 */
export function snapToWallFace(
  piece: ShapeElement,
  elements: readonly Element[],
  // Aimed at a wall in the 3D view (wall-pieces.md "Aimed at a wall in 3D"): a point on the side of the wall the
  // camera sees it from. Only faces on that side are taken, and the piece always lands flush on one, never left
  // straddling the wall it was aimed at.
  toward?: { x: number; y: number },
  // Where the piece stood a moment ago (a drag's last frame): the face it was on is kept unless another is clearly
  // nearer (WALL_HOLD_PX).
  held?: ShapeElement,
  // Which faces it may go on (wall-pieces.md "Held on its wall": in 3D, not a wall cut down out of the view's way, where
  // it would be hidden with the wall). Ignored when it leaves no face at all.
  faceOk?: (face: MountedFace) => boolean,
): ShapeElement {
  if (!mountsOnWall(piece.shape, piece.variant)) return piece;
  const turns = turnsWithFacing(piece.shape);
  const all = sidesOf(elements);
  const seen = toward
    ? all.filter((side) => ((side.vertical ? toward.x : toward.y) - side.line) * side.dir > 0)
    : all;
  const allowed = faceOk ? seen.filter((side) => faceOk(side)) : seen;
  const sides = allowed.length > 0 ? allowed : seen;
  if (!toward && sides.some((side) => touches(piece, side, turns))) return piece;
  const cx = piece.x + piece.width / 2;
  const cy = piece.y + piece.height / 2;
  let best: { el: ShapeElement; dist: number } | null = null;
  for (const side of sides) {
    const turned = turns ? turnPiece(piece, side.facing) : piece;
    const { width: w, height: h } = turned;
    const across = side.vertical ? w : h;
    const along = side.vertical ? h : w;
    // Its back on the face: the near edge `WALL_MOUNT_GAP` past the line on this side; a hung piece on a room's back
    // wall hangs on its standing face instead, near its top.
    const back = side.line + side.dir * WALL_MOUNT_GAP;
    const hung = !turns && side.band > 0;
    const start = hung
      ? side.line - side.band + WALL_HANG_INSET
      : side.dir === 1
        ? back
        : back - across;
    const mid = side.vertical ? cy : cx;
    const span = side.hi - side.lo;
    const from =
      along <= span
        ? Math.max(side.lo, Math.min(side.hi - along, mid - along / 2))
        : side.lo + (span - along) / 2;
    const x = side.vertical ? start : from;
    const y = side.vertical ? from : start;
    const on = held !== undefined && touches(held, side, turns);
    const dist = Math.hypot(x + w / 2 - cx, y + h / 2 - cy) - (on ? WALL_HOLD_PX : 0);
    if (best && dist >= best.dist) continue;
    best = { el: { ...turned, x, y }, dist };
  }
  // A piece where it would land already touches its wall, so a found place always moves it.
  return best ? best.el : piece;
}

// Whether a piece already stands on this wall face: its box reaches the wall (or a back wall's standing face) with its
// middle along the wall's span, and a piece that turns has its back to it.
function touches(piece: ShapeElement, side: Side, turns: boolean): boolean {
  if (turns && pieceFacing(piece) !== side.facing) return false;
  const lo = side.vertical ? piece.x : piece.y;
  const hi = lo + (side.vertical ? piece.width : piece.height);
  const mid = side.vertical ? piece.y + piece.height / 2 : piece.x + piece.width / 2;
  if (mid < side.lo || mid > side.hi) return false;
  // On this face's side of the line (its middle past it, or on a back wall's standing face)...
  const centre = (lo + hi) / 2;
  if (side.dir === 1 ? centre < side.line - side.band : centre > side.line) return false;
  // ...with its box reaching the wall's band: over the line, against a face, or on a back wall's standing face.
  return hi >= side.line - side.band - WALL_MOUNT_TOUCH && lo <= side.line + WALL_MOUNT_TOUCH;
}

/** Each wall piece among `ids` put back against its nearest wall (one moved by a drag). Same array when none moved. */
export function snapMovedWallPieces(
  els: Element[],
  ids: { has(id: ElementId): boolean },
  // A dragged wall piece aimed at a wall in 3D (snapToWallFace's `aim`): where it goes and the side it faces.
  aim?: (piece: ShapeElement) => {
    at: { x: number; y: number };
    toward: { x: number; y: number };
    faceOk?: (face: MountedFace) => boolean;
  } | null,
  // The board a moment ago (a drag's last frame), for the face each piece was on (snapToWallFace's `held`).
  before?: readonly Element[],
): Element[] {
  let changed = false;
  const was = before ? new Map(before.map((el) => [el.id, el] as const)) : null;
  const out = els.map((el) => {
    if (!ids.has(el.id) || el.type !== 'shape' || !mountsOnWall(el.shape, el.variant)) return el;
    const aimed = aim?.(el);
    const prev = was?.get(el.id);
    const held = prev?.type === 'shape' ? prev : undefined;
    const next = aimed
      ? snapToWallFace(
          { ...el, x: aimed.at.x - el.width / 2, y: aimed.at.y - el.height / 2 },
          els,
          aimed.toward,
          held,
          aimed.faceOk,
        )
      : snapToWallFace(el, els, undefined, held);
    if (next !== el) changed = true;
    return next;
  });
  return changed ? out : els;
}

// Each board's wall faces, found once for every wall piece on it (the 3D view asks for each of its pieces in turn).
const sidesFor = new WeakMap<readonly Element[], Side[]>();

/** The wall face a mounted piece stands against: the wall's line, along x or y, and the side of it the piece is on. */
export type MountedFace = { line: number; vertical: boolean; dir: 1 | -1; lo: number; hi: number };

/**
 * The wall face a mounted piece stands against (wall-pieces.md "Only on a wall"), or null for any other piece or one
 * standing on no wall: of the faces it touches, one whose back wall's standing face holds its middle (a piece hung on
 * a room's back wall belongs to the room's side), else the one its middle stands furthest out from. The 3D view hangs
 * it flat on that face (3d-engine.md "Wall pieces sit on their wall").
 */
export function mountedFace(piece: ShapeElement, elements: readonly Element[]): MountedFace | null {
  if (!mountsOnWall(piece.shape, piece.variant)) return null;
  const turns = turnsWithFacing(piece.shape);
  let sides = sidesFor.get(elements);
  if (!sides) sidesFor.set(elements, (sides = sidesOf(elements)));
  let best: { side: Side; score: number } | null = null;
  for (const side of sides) {
    if (!touches(piece, side, turns)) continue;
    const centre = side.vertical ? piece.x + piece.width / 2 : piece.y + piece.height / 2;
    // Hung at a back wall's top (snapToWallFace's hang inset), a piece belongs to that wall however near a side wall
    // its end comes: a wide Cinema Screen in a corner went to the side wall, along its short side, out of the room.
    const top = side.line - side.band;
    const hungAtTop = !turns && piece.y >= top - 1 && piece.y <= top + WALL_HANG_INSET + 1;
    const inBand =
      side.band > 0 && ((centre >= side.line - side.band && centre <= side.line) || hungAtTop);
    // Flush where snapToWallFace puts a piece on this face (its near edge WALL_MOUNT_GAP past the line): that is its
    // face, however deep into a corner it stands (QA 2026-11-29: a Screen snapped onto a back wall beside a side wall
    // was read as hung on the side wall, cut down in Edit, and vanished as it was dropped).
    const near = side.vertical
      ? side.dir === 1
        ? piece.x
        : piece.x + piece.width
      : side.dir === 1
        ? piece.y
        : piece.y + piece.height;
    const flush = Math.abs(near - (side.line + side.dir * WALL_MOUNT_GAP)) < 1;
    const score = inBand ? Infinity : flush ? Number.MAX_VALUE : (centre - side.line) * side.dir;
    if (!best || score > best.score) best = { side, score };
  }
  if (!best) return null;
  const { line, vertical, dir, lo, hi } = best.side;
  return { line, vertical, dir, lo, hi };
}
