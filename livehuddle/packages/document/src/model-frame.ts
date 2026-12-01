// Where a piece's 3D model stands in its box (docs/specs/008-canvas/3d-engine.md "A turned piece is the same piece,
// turned"). A model is built facing 'n' in a frame `W` across and `D` deep: facing front or back, its box. On its side
// a piece's box is its side drawing's, foreshortened, not its front's box turned, so the model keeps its front's size
// and proportions (the owner, 2026-11-30: a Fish Tank on its side came out another shape), shrunk only as far as the
// part it stands on must to fit inside the box. A piece with a back stands its model's back on the box's back edge;
// a seat keeps its model's middle where its sitters are. The 3D view (apps/editor's piece-frame.ts), the walk's model
// footprints, the wall snap's back (modelBackInset) and the templates all read this one frame. Pure.
//
// MODEL_FLOOR is pinned to the models by apps/editor's model-frame test.
import { seatsACharacter } from '@livehuddle/avatar/office-geometry';
import type { SeatFacing } from '@livehuddle/avatar/facing';
import { pieceFacing, turnPiece } from './furniture-facing';
import { modelBackFraction } from './model-back';

type Fraction = { x0: number; y0: number; x1: number; y1: number };

// The part of a model's frame its model stands on, above the floor (its shadow aside), as fractions of the frame:
// x across, y from its back (0) to its front (1). Absent: the whole frame. Measured on each kind's model at its
// default size facing 'n'; a kind whose turned box is always its front's box turned (a Rug, a Road, a Bed) needs none.
const MODEL_FLOOR: Readonly<Record<string, Fraction>> = {
  chair: { x0: 0.234, y0: 0.35, x1: 0.766, y1: 0.765 },
  desk: { x0: 0.033, y0: 0.126, x1: 0.967, y1: 0.733 },
  sofa: { x0: 0.066, y0: 0.1, x1: 0.934, y1: 0.865 },
  'meeting-table': { x0: 0.025, y0: 0.147, x1: 0.975, y1: 0.782 },
  bench: { x0: 0, y0: 0.281, x1: 1, y1: 0.906 },
  'picnic-table': { x0: 0.1, y0: 0.158, x1: 0.9, y1: 0.855 },
  hammock: { x0: 0.041, y0: 0.313, x1: 0.959, y1: 0.688 },
  'bean-bag': { x0: 0.078, y0: 0.107, x1: 0.922, y1: 0.929 },
  'lounge-sofa': { x0: 0, y0: 0, x1: 1, y1: 0.955 },
  'reading-nook': { x0: 0.019, y0: 0.063, x1: 0.919, y1: 0.83 },
  'bedside-cabinet': { x0: 0.046, y0: 0.523, x1: 0.954, y1: 0.991 },
  'privacy-curtain': { x0: 0.006, y0: 0.869, x1: 0.994, y1: 0.975 },
  wheelchair: { x0: 0.059, y0: 0.221, x1: 0.941, y1: 0.972 },
  'office-pod': { x0: 0.045, y0: 0.542, x1: 0.955, y1: 0.903 },
  bar: { x0: 0.008, y0: 0, x1: 0.992, y1: 0.942 },
  'bar-stool': { x0: 0.192, y0: 0.157, x1: 0.808, y1: 0.58 },
  'drinks-cabinet': { x0: 0.04, y0: 0.2, x1: 0.96, y1: 0.745 },
  'drinks-fridge': { x0: 0.05, y0: 0.2, x1: 0.95, y1: 0.766 },
  bookshelf: { x0: 0.03, y0: 0.75, x1: 0.97, y1: 0.96 },
  printer: { x0: 0.083, y0: 0.738, x1: 0.917, y1: 0.965 },
  copier: { x0: 0.058, y0: 0.805, x1: 0.962, y1: 0.993 },
  lockers: { x0: 0.029, y0: 0.8, x1: 0.971, y1: 0.975 },
  'reception-desk': { x0: 0.01, y0: 0.464, x1: 0.99, y1: 0.938 },
  'hot-desk': { x0: 0.05, y0: 0.116, x1: 0.95, y1: 0.723 },
  'standing-desk': { x0: 0.036, y0: 0.462, x1: 0.964, y1: 0.846 },
  'phone-booth': { x0: 0, y0: 0.588, x1: 1, y1: 1.004 },
  'water-cooler': { x0: 0.143, y0: 0.353, x1: 0.857, y1: 0.675 },
  'coffee-machine': { x0: 0.06, y0: 0.3, x1: 0.94, y1: 0.66 },
  'vending-machine': { x0: 0.056, y0: 0.75, x1: 0.944, y1: 0.986 },
  'kitchen-counter': { x0: 0, y0: 0.5, x1: 1, y1: 0.955 },
  'kitchen-sink': { x0: 0, y0: 0.5, x1: 1, y1: 0.955 },
  fridge: { x0: 0.056, y0: 0.788, x1: 0.944, y1: 0.985 },
  microwave: { x0: 0.033, y0: 0.2, x1: 0.967, y1: 0.797 },
  kettle: { x0: 0.125, y0: 0.333, x1: 0.922, y1: 0.667 },
  'toilet-cubicle': { x0: 0, y0: 0.599, x1: 1, y1: 0.961 },
  washbasin: { x0: 0.111, y0: 0.75, x1: 0.889, y1: 1 },
  'ping-pong-table': { x0: 0.163, y0: 0.17, x1: 0.837, y1: 0.83 },
  'pool-table': { x0: 0.04, y0: 0.391, x1: 0.96, y1: 0.938 },
  'foosball-table': { x0: 0.08, y0: 0.365, x1: 0.92, y1: 1 },
  jukebox: { x0: 0.083, y0: 0.75, x1: 0.917, y1: 0.964 },
  'arcade-machine': { x0: 0.031, y0: 0.464, x1: 0.969, y1: 0.964 },
  fireplace: { x0: 0.016, y0: 0.783, x1: 0.984, y1: 1 },
  'nap-pod': { x0: 0.05, y0: 0.018, x1: 0.95, y1: 0.964 },
  treadmill: { x0: 0.083, y0: 0.036, x1: 0.917, y1: 0.964 },
  'weight-bench': { x0: 0.051, y0: 0.068, x1: 0.926, y1: 0.932 },
  'fish-tank': { x0: 0.054, y0: 0.596, x1: 0.946, y1: 0.954 },
  podium: { x0: 0.054, y0: 0.568, x1: 0.946, y1: 1 },
  'car-park': { x0: 0, y0: 0.141, x1: 1, y1: 0.981 },
  'bike-rack': { x0: 0.037, y0: 0.662, x1: 0.963, y1: 0.938 },
  'suggestion-box': { x0: 0.031, y0: 0.813, x1: 0.969, y1: 1.027 },
};

const WHOLE: Fraction = { x0: 0, y0: 0, x1: 1, y1: 1 };

// The kinds whose model is built at one size whatever its box (laid out in the art's pixels, or about its seats):
// already the same piece at every facing, so its frame is never shrunk, only placed. Pinned to the models with
// MODEL_FLOOR.
const FIXED_SIZE: ReadonlySet<string> = new Set([
  'chair',
  'desk',
  'hammock',
  'bean-bag',
  'reading-nook',
  'bar',
  'bar-stool',
  'reception-desk',
  'hot-desk',
  'standing-desk',
  'phone-booth',
  'toilet-cubicle',
  'ping-pong-table',
  'nap-pod',
  'treadmill',
  'weight-bench',
  'podium',
]);

/** The kinds whose model keeps one size whatever its box (see FIXED_SIZE), for the test that pins them. */
export const MODEL_FIXED_SIZE_KINDS: readonly string[] = [...FIXED_SIZE];

/** The kinds whose model's floor is measured (MODEL_FLOOR), for the test that pins them. */
export const MODEL_FLOOR_KINDS: readonly string[] = Object.keys(MODEL_FLOOR);

/** Where a kind's model stands in its frame, as fractions (see MODEL_FLOOR); the whole frame when not measured. */
export function modelFloor(kind: string): Fraction {
  return MODEL_FLOOR[kind] ?? WHOLE;
}

export type ModelFrame = {
  facing: SeatFacing;
  /** The model's frame: across its front and front to back, canvas px. */
  W: number;
  D: number;
  /** The frame's middle from the box's middle, in the model's frame (x across, +y toward its front), canvas px. */
  ox: number;
  oy: number;
};

type FramedPiece = {
  shape: string;
  x?: number;
  y?: number;
  width: number;
  height: number;
  chairFacing?: SeatFacing;
  rotation?: number;
  variant?: unknown;
};

// Kept between lo and hi, or halfway when the model is wider than the room it has (a fixed-size one).
const clamp = (v: number, lo: number, hi: number) =>
  hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

/** A piece's model frame in its box (see above). */
export function modelFrame(el: FramedPiece): ModelFrame {
  const facing = pieceFacing(el);
  const across = facing === 'e' || facing === 'w';
  // The box along the model's front and from its back to its front.
  const L = across ? el.height : el.width;
  const B = across ? el.width : el.height;
  const fills: ModelFrame = { facing, W: L, D: B, ox: 0, oy: 0 };
  if (facing === 'n') return fills;
  const front = turnPiece({ ...el, x: 0, y: 0 }, 'n');
  const W0 = front.width;
  const D0 = front.height;
  // Its front's box turned (a back drawing, a Rug, a Road, a Bed): the model fills its box as it does facing front.
  if (!(W0 > 0 && D0 > 0) || (Math.abs(W0 - L) < 0.5 && Math.abs(D0 - B) < 0.5)) return fills;
  const g = modelFloor(el.shape);
  // A piece with a known back (model-back.ts) stands it there.
  const y0 = modelBackFraction(el.shape)?.front ?? g.y0;
  const s = FIXED_SIZE.has(el.shape)
    ? 1
    : Math.min(1, L / ((g.x1 - g.x0) * W0), B / ((g.y1 - y0) * D0));
  const W = s * W0;
  const D = s * D0;
  // Along its front: its model's middle where a frame filling the box put it, kept inside the box.
  const ox = clamp(
    ((g.x0 + g.x1) / 2 - 0.5) * (L - W),
    -L / 2 - (g.x0 - 0.5) * W,
    L / 2 - (g.x1 - 0.5) * W,
  );
  const lo = -B / 2 - (y0 - 0.5) * D;
  const hi = B / 2 - (g.y1 - 0.5) * D;
  // A seat keeps its model's middle where its sitters are (inside the box); anything else stands its back on the
  // box's back edge, so it goes flush on a wall.
  const oy = seatsACharacter(el.shape) ? clamp(((y0 + g.y1) / 2 - 0.5) * (B - D), lo, hi) : lo;
  return { facing, W, D, ox, oy };
}

/** A quarter turn's cosine and sine, the model's frame to the canvas (piece-frame.ts: 'e' turns it clockwise). */
const TURN: Record<SeatFacing, { c: number; s: number }> = {
  n: { c: 1, s: 0 },
  e: { c: 0, s: 1 },
  s: { c: -1, s: 0 },
  w: { c: 0, s: -1 },
};

/**
 * The box the model's turned frame covers, as fractions of the piece's box, with its facing: what the walk's model
 * footprints (@livehuddle/avatar's setModelFootprints) place the front footprint, turned, on.
 */
export function modelFrameSpot(el: FramedPiece): { facing: SeatFacing } & Fraction {
  const f = modelFrame(el);
  if (f.ox === 0 && f.oy === 0 && (f.facing === 'n' || f.facing === 's'))
    return { facing: f.facing, x0: 0, y0: 0, x1: 1, y1: 1 };
  const { c, s } = TURN[f.facing];
  const across = f.facing === 'e' || f.facing === 'w';
  const w = across ? f.D : f.W;
  const h = across ? f.W : f.D;
  const mx = el.width / 2 + f.ox * c - f.oy * s;
  const my = el.height / 2 + f.ox * s + f.oy * c;
  return {
    facing: f.facing,
    x0: (mx - w / 2) / el.width,
    y0: (my - h / 2) / el.height,
    x1: (mx + w / 2) / el.width,
    y1: (my + h / 2) / el.height,
  };
}

/**
 * How far in from each box edge a piece's model's back stands, canvas px, at its facing: on the edge its back is toward
 * only (facing 'n' its top, 'e' its right); zero elsewhere, and for a kind with no known back (model-back.ts).
 */
export function modelBackInset(el: FramedPiece): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  const none = { top: 0, bottom: 0, left: 0, right: 0 };
  const b = modelBackFraction(el.shape);
  if (b === undefined) return none;
  const f = modelFrame(el);
  const across = f.facing === 'e' || f.facing === 'w';
  const B = across ? el.width : el.height;
  // The model's back, from the frame's middle, then from the box's back edge.
  const inset = f.oy + (b.front - 0.5) * f.D + B / 2;
  switch (f.facing) {
    case 'n':
      return { ...none, top: inset };
    case 's':
      return { ...none, bottom: inset };
    case 'e':
      return { ...none, right: inset };
    case 'w':
      return { ...none, left: inset };
  }
}
