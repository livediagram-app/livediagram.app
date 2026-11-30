// Real 3D's model kit (docs/specs/008-canvas/3d-engine.md "Block models"): each piece kind built of boxes in its
// own drawing's colours, facing the default camera in its frame (piece-frame.ts): x across its front, y from its back
// (-D/2) to its front (+D/2), z up from the floor, all in canvas px. A kind without a model of its own is a block of
// its footprint at its kind's height, in its drawing's colours. Pure: no three.js, no DOM.

import { MeshBuilder, mix, type BoxSpec, type Rgb } from '../mesh-builder';
import type { PieceFrame } from '../piece-frame';
import type { PieceTones } from '../piece-tones';

export { mix };

/**
 * How much taller every piece, wall and roof stands than it is built (3d-engine.md "Heights match the people"): the
 * models are made in the plan's old heights, then risen together, so they keep their proportions to each other.
 */
export const RISE = 1.4;
/** Walls, doors and roofs rise less, so a corridor's walls never wall off the view: a doorway still clears a head. */
export const WALL_RISE = 1.2;

/** How high a sitter's seat is as built: a seated figure's hips rest at `SEAT_Z * RISE` (character-rig). */
export const SEAT_Z = 15;

/**
 * Every kind's height in canvas px, in an order under a character's 56 (the owner, 2026-11-25: "there should be some
 * visual height hierarchy"): low pieces you see over, tall ones that hide you.
 */
export const KIND_HEIGHT: Record<string, number> = {
  chair: 36,
  desk: 30,
  sofa: 30,
  // The Lounge Sofa (chair.md "Lounge Sofa"): its plump back cushions' top, a little over the Sofa's.
  'lounge-sofa': 34,
  'meeting-table': 28,
  plant: 52,
  bookshelf: 104,
  'water-cooler': 62,
  'coffee-machine': 54,
  bar: 34,
  'bar-stool': 26,
  'drinks-cabinet': 72,
  'drinks-fridge': 84,
  'outdoor-plant': 40,
  tree: 150,
  'notice-board': 60,
  // A Whiteboard (whiteboard.md): the wall board's frame top, the easel's legs.
  whiteboard: 106,
  'whiteboard-easel': 104,
  'world-clock': 50,
  jukebox: 68,
  'ping-pong-table': 24,
  'arcade-machine': 72,
  fireplace: 70,
  campfire: 14,
  bench: 18,
  'picnic-table': 26,
  hammock: 26,
  'garden-umbrella': 104,
  fountain: 34,
  'pool-table': 26,
  'foosball-table': 28,
  dartboard: 40,
  'vending-machine': 84,
  'bean-bag': 16,
  'reading-nook': 62,
  printer: 44,
  copier: 46,
  lockers: 92,
  'coat-rack': 74,
  'umbrella-stand': 22,
  // The Fish Tank (fish-tank.md): its stand and tank, built to its lid.
  'fish-tank': 62,
  'kitchen-counter': 32,
  'kitchen-sink': 32,
  fridge: 88,
  microwave: 16,
  kettle: 10,
  'toilet-cubicle': 112,
  washbasin: 34,
  'hand-dryer': 20,
  // The lamps (office-amenities.md "Lamps"): a floor lamp a coat rack's height; the others their own, on a desk.
  'floor-lamp': 78,
  'table-lamp': 22,
  'desk-lamp': 20,
  // A Street Lamp stands well over a character, under a wall's top.
  'street-lamp': 127,
  // The outdoor lights (outdoor-lights.md): a Lamppost a little under a Street Lamp, a Festoon's poles over a head, a
  // knee-high bollard, a lantern on the ground and a torch at about a character's shoulder.
  lamppost: 121,
  'festoon-lights': 80,
  'bollard-light': 23,
  lantern: 25,
  'garden-torch': 90,
  // The Cubicle Divider (cubicle-divider.md): about 1.4 m, a shoulder's height, so heads show over it.
  'cubicle-divider': 46,
  pillar: 152,
  column: 152,
  'bike-rack': 36,
  'stage-curtains': 150,
  podium: 40,
  'nap-pod': 42,
  treadmill: 50,
  'weight-bench': 18,
  'phone-booth': 112,
  'standing-desk': 42,
  'hot-desk': 30,
  'pet-bed': 6,
  'reception-desk': 32,
  // The Bed (bed.md): its headboard's top, over the mattress at a seat's height.
  bed: 34,
  // The care pieces (care-pieces.md): a cabinet at the mattress's height, a curtain over a head, a drip stand's hooks
  // a little higher, a wheelchair's push handles.
  'bedside-cabinet': 30,
  'privacy-curtain': 76,
  'drip-stand': 92,
  wheelchair: 36,
  directory: 104,
  elevator: 152,
  stairs: 108,
  'calendar-wall': 70,
  'suggestion-box': 50,
  signpost: 84,
  'photo-wall': 80,
  // The gathering pieces (gathering-pieces.md): a games table, balloons over heads, a mic at the mouth, a low bed.
  'chess-table': 26,
  balloons: 104,
  'karaoke-mic': 46,
  'garden-bed': 14,
  // The team utility pieces (team-pieces.md): a Focus Light on a desk, a Plan Board on a wall, its top under the
  // wall's (at 100 its frame stood over every wall).
  'focus-light': 16,
  // Every app board (app-boards.md) at the Medium's height; a smaller board is built shorter (models/team-utility.ts).
  'diagram-board': 80,
  'plan-board': 80,
  'docs-board': 80,
  'design-board': 80,
  'knowledge-board': 80,
  // Water and transport (water-and-transport.md): a shelter's roof and sign, a food truck's roof.
  'bus-stop': 82,
  'food-truck': 48,
};

export function kindHeight(kind: string): number {
  return KIND_HEIGHT[kind] ?? 24;
}

/** A model's context: its frame, its colours and, for a piece that seats people, its seats in its frame. */
export type ModelContext = {
  f: PieceFrame;
  t: PieceTones;
  /** Seats in the model's frame (where a sitter's feet go) and which way each sitter faces in it. */
  seats: readonly { x: number; y: number; facing: string }[];
  /** The piece's type where its kind takes one (a tree's species, office.md "Tree species"); absent for the first. */
  variant?: string;
  /** What a piece shows written on it: a Room Sign's room name (screen-and-room-sign.md "Room Sign"). */
  label?: string;
  /** The piece's own fill as stored, for a model painted in it (a Stage's deck, a River's water). */
  fill?: string;
  /** A Bridge over a Road or Train Line: a footbridge (water-and-transport.md "Bridge"). */
  high?: boolean;
  /** The Clock's hands (social-pieces.md "Clock"): the viewer's own local time; absent draws a face with no hands. */
  clock?: ClockDial;
  /** A Signpost's arms (team-pieces.md "In Real 3D"): each place's name and the canvas angle it points along. */
  arms?: readonly { name: string; angle: number }[];
  /** A gathering piece's stored play (gathering-pieces.md "The wire"): a board's game, a garden's minutes. */
  play?: unknown;
  /** A Team Garden left a week without a visit (gathering-pieces.md "Team Garden"): its plants droop and brown. */
  wilted?: boolean;
};

/** The Clock's time: the viewer's own local hour (0 to 23) and minute. */
export type ClockDial = { hour: number; minute: number };

export type Model = (m: Builder, c: ModelContext) => void;

/** A MeshBuilder with corner-to-corner boxes in the model's frame. */
export class Builder extends MeshBuilder {
  /** A box from (x0, y0, z0) to (x1, y1, z1). */
  b(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    colour: Rgb,
    o: Partial<BoxSpec> = {},
  ): void {
    this.box({
      x: Math.min(x0, x1),
      y: Math.min(y0, y1),
      z: Math.min(z0, z1),
      w: Math.abs(x1 - x0),
      d: Math.abs(y1 - y0),
      h: Math.abs(z1 - z0),
      colour,
      ...o,
    });
  }
  /** A box by its middle on the floor plan, its size and its height range. */
  c(
    x: number,
    y: number,
    w: number,
    d: number,
    z0: number,
    z1: number,
    colour: Rgb,
    o: Partial<BoxSpec> = {},
  ): void {
    this.b(x - w / 2, y - d / 2, z0, x + w / 2, y + d / 2, z1, colour, o);
  }
  /** Four legs under a top from (x0, y0) to (x1, y1), `t` thick, up to z. */
  legs(x0: number, y0: number, x1: number, y1: number, z: number, t: number, colour: Rgb): void {
    for (const [x, y] of [
      [x0, y0],
      [x1 - t, y0],
      [x0, y1 - t],
      [x1 - t, y1 - t],
    ] as const)
      this.b(x, y, 0, x + t, y + t, z, colour, { bare: true });
  }
}

export const WOOD = 0xb8834f;
export const WOOD_DARK = 0x8a5a33;
export const METAL = 0x94a3b8;
export const METAL_DARK = 0x475569;
export const GLASS = 0xcfe6f3;

/** A seat for one: a cushioned seat on legs, a back behind, facing +y. */
export function chairAt(
  m: Builder,
  x: number,
  y: number,
  w: number,
  t: PieceTones,
  back = true,
): void {
  const d = w * 0.9;
  m.legs(x - w / 2 + 1, y - d / 2 + 1, x + w / 2 - 1, y + d / 2 - 1, SEAT_Z - 4, 2.5, t.stroke);
  m.c(x, y, w, d, SEAT_Z - 4, SEAT_Z, mix(t.seat, t.stroke, 0.2), { top: t.seat });
  if (back) m.c(x, y - d / 2 + 2, w, 4, SEAT_Z, SEAT_Z + 20, mix(t.seat, t.stroke, 0.15));
}

export type ModelTable = Record<string, Model>;
