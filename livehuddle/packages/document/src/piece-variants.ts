// A piece's type within its kind (docs/specs/009-elements/room-builder.md "Door types", office.md "Rug types",
// corridor.md, office.md "Glass walls"): the stored `variant` a Door, a Rug, a Corridor and a Room's walls draw from.
// Absent is a kind's first type, and a value its kind does not take draws as the first, so an unknown value never
// breaks a drawing.
//
// A LEAF module: types only from './index', and the board kinds from the leaf team-utility-kinds.ts.

import { CORRIDOR_VARIANTS, corridorShape } from '@livehuddle/avatar/corridor';
import { BED_SIZES, BED_VARIANTS } from '@livehuddle/avatar/seats';
import { APP_BOARD_KINDS, APP_BOARD_VARIANT_SIZES, APP_BOARD_VARIANTS } from './team-utility-kinds';

/** A Bed's types (bed.md "Where it lives"): the Single, the one an absent `variant` draws, and the Double. */
export { BED_VARIANTS };

export {
  CORRIDOR_ARM,
  CORRIDOR_VARIANTS,
  corridorShape,
  corridorVariant,
  corridorWalls,
  type CorridorVariant,
} from '@livehuddle/avatar/corridor';

/** A Door's types (room-builder.md "Door types"), the first the one an absent `variant` draws. */
export const DOOR_VARIANTS = ['swing', 'double', 'sliding', 'revolving'] as const;

/** A Rug's types (office.md "Rug types"), the first the one an absent `variant` draws. */
export const RUG_VARIANTS = [
  'oval',
  'round',
  'bordered',
  'runner',
  'striped',
  'persian',
  'kilim',
  'doormat',
] as const;

/** A Tree's species (office.md "Tree species"), the first the one an absent `variant` draws: the Oak. */
export const TREE_VARIANTS = ['oak', 'pine', 'birch', 'palm', 'cherry', 'maple', 'willow'] as const;

/**
 * A Screen's sizes (screen-and-room-sign.md "Sizes"), the first the one an absent `variant` draws: the Medium, the
 * Screen's own default size. The palette lists them smallest first, then the free-standing TV (screen-and-room-sign.md
 * "TV", tv-screen.ts).
 */
export const SCREEN_VARIANTS = ['medium', 'monitor', 'small', 'large', 'cinema', 'tv'] as const;

/**
 * A Poster's sizes (poster.md "Sizes"), the first the one an absent `variant` draws: the Medium Portrait, the Poster's
 * own default. The palette lists them a row per orientation, smallest first.
 */
export const POSTER_VARIANTS = [
  'portrait',
  'small-portrait',
  'large-portrait',
  'landscape',
  'small-landscape',
  'large-landscape',
  'square',
  'small-square',
  'large-square',
] as const;

/** A Train Line's types (water-and-transport.md "Train Line"): plain track, or track beside a platform. */
export const TRAIN_LINE_VARIANTS = ['plain', 'platform'] as const;

/** A Room's wall styles (office.md "Glass walls"), the first the one an absent `variant` draws. */
export const ROOM_WALL_VARIANTS = ['solid', 'glass'] as const;

/** The kinds whose drawing reads a stored `variant`, each with its types in order. */
const STORED_VARIANTS: Readonly<Record<string, readonly string[]>> = {
  // A Room's walls (office.md "Glass walls"): Solid or Glass. Its presets are not stored (room-preset-shapes).
  room: ROOM_WALL_VARIANTS,
  // A drawn Wall (room-builder.md "Wall") takes its room's: Solid or Glass.
  wall: ROOM_WALL_VARIANTS,
  // The Meeting Table and its Long Table (office.md "Long Table").
  'meeting-table': ['standard', 'long'],
  door: DOOR_VARIANTS,
  rug: RUG_VARIANTS,
  corridor: CORRIDOR_VARIANTS,
  tree: TREE_VARIANTS,
  screen: SCREEN_VARIANTS,
  poster: POSTER_VARIANTS,
  'train-line': TRAIN_LINE_VARIANTS,
  // The Bed (docs/specs/009-elements/bed.md): Single, Double or Hospital (care-pieces.md).
  bed: BED_VARIANTS,
  // The app boards' sizes (docs/specs/009-elements/app-boards.md "Sizes"): Medium, Small, Large and Wall.
  ...Object.fromEntries(APP_BOARD_KINDS.map((kind) => [kind, APP_BOARD_VARIANTS])),
};

/** Whether a kind keeps its type in `variant`. */
export function storesVariant(kind: string): boolean {
  return Object.hasOwn(STORED_VARIANTS, kind);
}

/** The types a kind takes, in palette order; none for a kind that stores no variant. */
export function variantsOf(kind: string): readonly string[] {
  return Object.hasOwn(STORED_VARIANTS, kind) ? STORED_VARIANTS[kind]! : [];
}

/** The type a piece draws: its stored `variant` when its kind takes it, else the kind's first (or '' for none). */
export function pieceVariant(el: { shape: string; variant?: unknown }): string {
  const types = variantsOf(el.shape);
  return typeof el.variant === 'string' && types.includes(el.variant)
    ? el.variant
    : (types[0] ?? '');
}

// The longest a stored variant may be, and what it may be made of: a short lowercase word or words joined by hyphens.
export const PIECE_VARIANT_MAX = 32;

/** Whether a stored `variant` is well formed (validate-shape): 1 to 32 lowercase letters and hyphens. */
export function isPieceVariant(v: unknown): v is string {
  if (typeof v !== 'string' || v.length === 0 || v.length > PIECE_VARIANT_MAX) return false;
  for (const ch of v) if (ch !== '-' && (ch < 'a' || ch > 'z')) return false;
  return true;
}

/** Each type's size where it is not its kind's default (DEFAULTS.md D221, D223, D225). */
export const PIECE_VARIANT_SIZES: Readonly<
  Record<string, Readonly<Record<string, { width: number; height: number }>>>
> = {
  'meeting-table': { long: { width: 560, height: 168 } },
  'train-line': { platform: { width: 640, height: 160 } },
  // The Bed's Double (D310), as wide again as half a Single, as long.
  bed: { double: BED_SIZES.double, hospital: BED_SIZES.hospital },
  door: { double: { width: 144, height: 24 }, sliding: { width: 120, height: 24 } },
  rug: {
    round: { width: 160, height: 160 },
    bordered: { width: 240, height: 160 },
    runner: { width: 320, height: 88 },
    striped: { width: 220, height: 150 },
    persian: { width: 260, height: 170 },
    kilim: { width: 240, height: 150 },
    doormat: { width: 120, height: 72 },
  },
  // 16 by 10, as the Medium's 192 by 120 (screen-and-room-sign.md "Sizes").
  screen: {
    monitor: { width: 96, height: 60 },
    small: { width: 144, height: 90 },
    large: { width: 320, height: 200 },
    cinema: { width: 640, height: 400 },
    // The TV on its cabinet (screen-and-room-sign.md "TV"): its 16 by 9 panel 96 wide over a cabinet 120 wide.
    tv: { width: 120, height: 80 },
  },
  // Each orientation's three sizes about 3 by 4, the Medium Portrait the Poster's own 56 by 76 (poster.md "Sizes", D243).
  poster: {
    'small-portrait': { width: 40, height: 54 },
    'large-portrait': { width: 96, height: 130 },
    landscape: { width: 76, height: 56 },
    'small-landscape': { width: 54, height: 40 },
    'large-landscape': { width: 130, height: 96 },
    square: { width: 64, height: 64 },
    'small-square': { width: 44, height: 44 },
    'large-square': { width: 108, height: 108 },
  },
  // The app boards' sizes, 16 by 10, as the Medium's 320 by 200 (app-boards.md "Sizes").
  ...Object.fromEntries(APP_BOARD_KINDS.map((kind) => [kind, APP_BOARD_VARIANT_SIZES])),
  corridor: {
    corner: { width: 360, height: 360 },
    tee: { width: 480, height: 360 },
    cross: { width: 480, height: 480 },
  },
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** A run of points as an SVG path, closed (a floor) or open (a wall run). */
function pointsPath(pts: readonly { x: number; y: number }[], closed: boolean): string {
  return (
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${r2(p.x)} ${r2(p.y)}`).join(' ') +
    (closed ? ' Z' : '')
  );
}

/** A Corridor's drawing in its own px as SVG paths (corridor.md): its floor, and its wall runs (open at the ends),
 *  stroked ROOM_WALL wide by the canvas and the export alike. */
export function corridorPaths(
  width: number,
  height: number,
  variant: unknown,
): { floor: string; walls: string } {
  const { floor, walls } = corridorShape(width, height, variant);
  return {
    floor: pointsPath(floor, true),
    walls: walls.map((run) => pointsPath(run, false)).join(' '),
  };
}
