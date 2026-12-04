// The Homes' shared parts (docs/specs/012-collaboration/virtual-office-template.md "Homes",
// immersive-templates-more.md "Homes"): a house's floors are closed rooms off a hall or a landing (campusPlan,
// IndoorRoom) with no Room Signs, no Directory and no Elevator, and windows in the outside walls.
//
// A floor may grow past the house's first floor (a back garden, a street, a new bedroom upstairs), but every floor
// keeps the same top left on the canvas, so the Stairs, placed at one site point, stand at the same canvas point on
// every tab and a climb lands where you expect.
//
// Pure: each helper returns fresh pieces; houseFloor's builder returns a fresh Element[], floors first.

import type { Element } from '@livehuddle/document';
import type { OfficePiece } from './template-office-parts';
import { campusPlan, type CampusSite, type IndoorRoom } from './template-campus-parts';
import { against, standAt, type WallSide } from './template-3d-place';

export type Floor = Omit<CampusSite, 'width' | 'height' | 'signs' | 'rooms'> & {
  rooms: readonly IndoorRoom[];
};
export type Box = { x: number; y: number; w: number; h: number };

/**
 * A floor of a house `width` x `height`, its top left where a floor `anchor` in size built round the same centre
 * would have it (the first floor's size), so every floor's site points meet on the canvas. No Room Signs; its Stairs
 * among its open pieces. Built when it is made.
 */
export const houseFloor =
  (width: number, height: number, floor: () => Floor, anchor = { w: width, h: height }) =>
  (cx: number, cy: number): Element[] =>
    campusPlan(cx + (width - anchor.w) / 2, cy + (height - anchor.h) / 2, {
      width,
      height,
      signs: false,
      ...floor(),
    });

/** A room of the house at `box`, its pieces laid out against that box. */
export const room = (
  name: string,
  box: Box,
  door: IndoorRoom['door'],
  windows: IndoorRoom['windows'],
  pieces: OfficePiece[],
  glass?: true,
): IndoorRoom => ({
  name,
  ...box,
  indoor: true,
  door,
  windows,
  pieces,
  ...(glass ? { glass } : {}),
});

/** The landing's Avatar Pad, its middle on a site point. */
export const landingPad = (x: number, y: number): OfficePiece => ({
  kind: 'avatar-pad',
  x: x - 64,
  y: y - 40,
});

/** Two desks facing each other across a shared edge: the first's sitter above it, the second's below. */
export const deskPair = (x: number, y: number): OfficePiece[] => [
  { kind: 'desk', x, y, facing: 'n' },
  { kind: 'desk', x, y: y + 112, facing: 's' },
];

/** A Desk Lamp on a desk whose top left is (x, y), at its corner away from the Focus Light (office-amenities.md "Lamps"). */
export const deskLampOn = (x: number, y: number): OfficePiece => ({
  kind: 'desk-lamp',
  x: x + 12,
  y: y + 34,
});
/** A Focus Light on a desk whose top left is (x, y) (team-pieces.md "Focus Light"). */
export const focusOn = (x: number, y: number): OfficePiece => ({
  kind: 'focus-light',
  x: x + 84,
  y: y + 38,
});

/** Three Bean Bags side by side along the bottom of a round rug, its top left at (x, y), facing up across it. */
export const beanBags = (x: number, y: number): OfficePiece[] => [
  { kind: 'rug', x, y, variant: 'round' },
  ...[10, 80, 150].map((dx) => standAt('bean-bag', x + dx, y + 140, 's')),
];

/**
 * A kitchen's back wall from `x` along it: a fridge, a sink with the kettle on it, a counter with the microwave on
 * it, and coffee, all flush on the wall.
 */
export const kitchenRun = (x: number, box: Box): OfficePiece[] => [
  against('fridge', 'n', x + 40, box),
  against('kitchen-sink', 'n', x + 152, box),
  standAt('kettle', x + 166, 58),
  against('kitchen-counter', 'n', x + 266, box),
  standAt('microwave', x + 266, 58),
  against('coffee-machine', 'n', x + 380, box),
];

/** A toilet cubicle and a basin along a small bathroom's back wall, a plant in the corner by the door. */
export const bathroom = (
  name: string,
  box: Box,
  door: IndoorRoom['door'],
  windows: IndoorRoom['windows'],
): IndoorRoom =>
  room(name, box, door, windows, [
    against('toilet-cubicle', 'n', 90, box),
    against('washbasin', 'n', 230, box),
    against('plant', 's', 60, box),
  ]);

/**
 * A Bed with its headboard on a room's `side` wall, its middle `at` along it (docs/specs/009-elements/bed.md "A wall
 * piece"): a Double on the back or front wall, a Single on any.
 */
export function bedOn(
  side: WallSide,
  at: number,
  box: Box,
  type: 'single' | 'double',
): OfficePiece {
  // against() sizes a Double by its own box, so either centres on `at`.
  return against('bed', side, at, box, type === 'double' ? { variant: 'double' } : {});
}

/** A Floor Lamp at a room point, its model's middle there (office-amenities.md "Lamps"). */
export const floorLamp = (x: number, y: number): OfficePiece => standAt('floor-lamp', x, y);

/** A Lantern, the light by a door, a step, a pond or a bridge (outdoor-lights.md), at a site point. */
export const lantern = (x: number, y: number): OfficePiece => standAt('lantern', x, y);

/** A Tree of a species (office.md "Tree species") at a site point. */
export const tree = (x: number, y: number, variant: string): OfficePiece =>
  standAt('tree', x, y, 'n', { variant });

/** An empty Poster's frame on a room's back wall (poster.md), `at` along it. */
export const poster = (at: number, box: Box, side: WallSide = 'n'): OfficePiece =>
  against('poster', side, at, box, { variant: 'small-portrait' });
