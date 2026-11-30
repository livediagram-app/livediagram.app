// Where a piece's 3D model has its back (docs/specs/008-canvas/3d-engine.md "A model stays inside its box"): a piece set
// with its back to a wall (a Bar, a Kitchen Counter, a Reception Desk, a Fridge) is drawn in the plan as its front
// elevation, the model standing on the near part of that drawing, so its back is not its box's back edge. The 3D wall
// snap and the templates put the model's back on the wall's face by this, rather than the box's edge (which left a
// Kitchen Counter 44 px off its wall, and a Bar's back bar, standing at its box's back edge, through it).
//
// Pinned to the models by apps/editor's model-back test. A piece's facing is the way its back points. How far in its
// box the back stands at each facing is model-frame.ts's modelBackInset: on its side a model stands its back on its
// box's back edge (3d-engine.md "A turned piece is the same piece, turned").

// `front`: of the model's frame's depth (its front drawing's box's height facing 'n'), from its back edge.
type Back = { front: number };
const BACK: Readonly<Record<string, Back>> = {
  bar: { front: 0 / 120 },
  'kitchen-counter': { front: 44 / 88 },
  'kitchen-sink': { front: 44 / 88 },
  'reception-desk': { front: 52 / 112 },
  fridge: { front: 107 / 136 },
  'vending-machine': { front: 96 / 128 },
  'drinks-cabinet': { front: 24 / 120 },
  'drinks-fridge': { front: 25.6 / 128 },
  'coffee-machine': { front: 28.8 / 96 },
  'water-cooler': { front: 39.6 / 112 },
  lockers: { front: 105.6 / 132 },
  printer: { front: 59 / 80 },
  'arcade-machine': { front: 52 / 112 },
  jukebox: { front: 84 / 112 },
};

/** The kinds whose model's back is set to a wall, with their back's fraction (see above). */
export const MODEL_BACK_KINDS: readonly string[] = Object.keys(BACK);

/** Where the model's back stands, as fractions (see BACK above); undefined for other kinds. */
export function modelBackFraction(kind: string): Back | undefined {
  return BACK[kind];
}
