// Where a piece's 3D model has its back (docs/specs/008-canvas/3d-engine.md "A model stays inside its box"): a piece set
// with its back to a wall (a Bar, a Kitchen Counter, a Reception Desk, a Fridge) is drawn in the plan as its front
// elevation, the model standing on the near part of that drawing, so its back is not its box's back edge. The 3D wall
// snap and the templates put the model's back on the wall's face by this, rather than the box's edge (which left a
// Kitchen Counter 44 px off its wall, and a Bar's back bar, standing at its box's back edge, through it).
//
// Pinned to the models by apps/editor's model-back test. A piece's facing is the way its back points.
import { pieceFacing } from './furniture-facing';

// `front`: of the front drawing's depth (its box's height facing 'n'), from its back edge. `side`: of its turned box's
// width side on (facing 'e' or 'w'), from the edge its back is toward; below zero, the model reaches past it.
type Back = { front: number; side: number };
const BACK: Readonly<Record<string, Back>> = {
  bar: { front: 0 / 120, side: -8 / 104 },
  'kitchen-counter': { front: 44 / 88, side: 32 / 64 },
  'kitchen-sink': { front: 44 / 88, side: 32 / 64 },
  'reception-desk': { front: 52 / 112, side: 52 / 112 },
  fridge: { front: 107 / 136, side: 50 / 64 },
  'vending-machine': { front: 96 / 128, side: 45 / 60 },
  'drinks-cabinet': { front: 24 / 120, side: 9.6 / 48 },
  'drinks-fridge': { front: 25.6 / 128, side: 11.2 / 56 },
  'coffee-machine': { front: 28.8 / 96, side: 16.8 / 56 },
  'water-cooler': { front: 39.6 / 112, side: 11.3 / 56 },
  lockers: { front: 105.6 / 132, side: 44.8 / 56 },
  printer: { front: 59 / 80, side: 44 / 60 },
  'arcade-machine': { front: 52 / 112, side: 27.9 / 60 },
  jukebox: { front: 84 / 112, side: 42 / 56 },
};

/** The kinds whose model's back is set to a wall, with their back's fraction (see above). */
export const MODEL_BACK_KINDS: readonly string[] = Object.keys(BACK);

/** Where the model's back stands, as fractions (see BACK above); undefined for other kinds. */
export function modelBackFraction(kind: string): Back | undefined {
  return BACK[kind];
}

/**
 * How far in from each box edge a piece's model's back stands, canvas px, at its facing: on the edge its back is toward
 * only (facing 'n' its top, 'e' its right); zero elsewhere, and for a piece of another kind.
 */
export function modelBackInset(el: {
  shape: string;
  chairFacing?: 'n' | 'e' | 's' | 'w';
  width: number;
  height: number;
}): { top: number; bottom: number; left: number; right: number } {
  const none = { top: 0, bottom: 0, left: 0, right: 0 };
  const b = BACK[el.shape];
  if (b === undefined) return none;
  switch (pieceFacing(el)) {
    case 'n':
      return { ...none, top: b.front * el.height };
    case 's':
      return { ...none, bottom: b.front * el.height };
    case 'e':
      return { ...none, right: b.side * el.width };
    case 'w':
      return { ...none, left: b.side * el.width };
  }
}
