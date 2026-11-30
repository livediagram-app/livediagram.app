// The life in a Fish Tank (docs/specs/009-elements/fish-tank.md "The fish"): four fish swimming back and forth at
// their own depths, three streams of bubbles and three swaying plants, from the tank's id and the clock alone, so
// every viewer sees the same fish (as wildlife-motion.ts). Under reduced motion the fish hang still where they are and
// nothing else moves. Pure: no three.js, no DOM, nothing allocated per call but what the caller hands in.
import type { Element } from '@livehuddle/document';
import { pieceFrame, type PieceFrame } from './piece-frame';
import { fishTankWater } from './models/fish-tank';
import { POSE_STRIDE } from './wildlife-motion';
import { wildSeed } from './wildlife-places';

/** Per tank: its fish, its bubbles (three streams of four) and its plants. */
export const TANK_LIFE = { fish: 4, bubbles: 12, plants: 3 } as const;
/** The most tanks whose life is drawn at once. */
export const MAX_TANKS = 12;
/** The fish's colours: orange, a blue tetra, a yellow, a red. */
export const FISH_TONES: readonly number[] = [0xf08a24, 0x3b82f6, 0xfacc15, 0xe0443a];

export type Tank = {
  id: string;
  seed: number;
  frame: PieceFrame;
  water: ReturnType<typeof fishTankWater>;
  /** Its frame's turn's cosine and sine, so a pose is placed on the canvas with nothing allocated. */
  cos: number;
  sin: number;
};

/** Every Fish Tank on the tab. */
export function fishTanks(elements: readonly Element[]): Tank[] {
  const out: Tank[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'fish-tank') continue;
    const frame = pieceFrame(el);
    out.push({
      id: el.id,
      seed: wildSeed(el.id),
      frame,
      water: fishTankWater(frame),
      cos: Math.cos(frame.yaw),
      sin: Math.sin(frame.yaw),
    });
  }
  return out;
}

/** A key that changes only when a tank does (its id, box or facing), for finding them again. */
export function fishTankKey(elements: readonly Element[]): string {
  let key = '';
  for (const el of elements)
    if (el.type === 'shape' && el.shape === 'fish-tank')
      key += `${el.id}:${el.x},${el.y},${el.width},${el.height},${el.rotation ?? 0},${el.chairFacing ?? 'n'};`;
  return key;
}

/** A tank's own fixed numbers, 0..1, by a key: the same for every viewer. */
function rand(seed: number, a: number): number {
  let h = Math.imul(seed ^ Math.imul(a + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function put(
  out: Float32Array,
  i: number,
  tank: Tank,
  fx: number,
  fy: number,
  z: number,
  heading: number,
  pitch: number,
  flap: number,
  tone: number,
): void {
  // The frame's point on the canvas (piece-frame.ts frameToCanvas), written straight out.
  const o = i * POSE_STRIDE;
  out[o] = tank.frame.cx + fx * tank.cos - fy * tank.sin;
  out[o + 1] = tank.frame.cy + fx * tank.sin + fy * tank.cos;
  out[o + 2] = z;
  out[o + 3] = heading + tank.frame.yaw;
  out[o + 4] = pitch;
  out[o + 5] = flap;
  out[o + 6] = 0;
  out[o + 7] = tone;
}

/** A tank's fish at `t` (seconds), from `at` in `out`; `still` hangs them where they are at the start. */
export function tankFish(
  tank: Tank,
  t: number,
  out: Float32Array,
  at: number,
  still: boolean,
): number {
  const w = tank.water;
  const cx = (w.x0 + w.x1) / 2;
  const cy = (w.y0 + w.y1) / 2;
  const A = Math.max(1, (w.x1 - w.x0) / 2 - 5);
  const B = Math.max(0.5, (w.y1 - w.y0) / 2 - 3);
  for (let f = 0; f < TANK_LIFE.fish; f++) {
    const phase = rand(tank.seed, f) * Math.PI * 2;
    const speed = 0.16 + rand(tank.seed, 10 + f) * 0.12;
    const tt = still ? 0 : t;
    const a = tt * speed + phase;
    const x = cx + A * Math.sin(a);
    const y = cy + B * 0.7 * Math.sin(a * 0.37 + phase * 2);
    // It faces the way it swims: along x, turning through y at each end.
    const vx = A * Math.cos(a);
    const vy = B * 0.7 * 0.37 * Math.cos(a * 0.37 + phase * 2) + 0.4 * Math.sign(Math.sin(a * 0.5));
    const heading = Math.atan2(vy, vx);
    const depth = 0.22 + (f / (TANK_LIFE.fish - 1)) * 0.56;
    const z = w.z0 + (w.z1 - w.z0) * depth + (still ? 0 : 1.4 * Math.sin(tt * 0.4 + phase));
    const flap = still ? 0 : Math.sin(tt * 15 + phase) * (0.45 + 0.4 * Math.abs(Math.cos(a)));
    put(out, at + f, tank, x, y, z, heading, 0, flap, f % FISH_TONES.length);
  }
  return TANK_LIFE.fish;
}

/** A tank's bubbles at `t`, rising in three streams from the sand; none when `still`. */
export function tankBubbles(
  tank: Tank,
  t: number,
  out: Float32Array,
  at: number,
  still: boolean,
): number {
  if (still) return 0;
  const w = tank.water;
  let n = 0;
  for (let s = 0; s < 3; s++) {
    const sx = w.x0 + (w.x1 - w.x0) * [0.18, 0.47, 0.84][s]!;
    const sy = w.y0 + (w.y1 - w.y0) * (0.3 + 0.2 * s);
    const rate = 0.22 + rand(tank.seed, 30 + s) * 0.1;
    for (let k = 0; k < TANK_LIFE.bubbles / 3; k++) {
      const u = (t * rate + k / 4 + s * 0.13) % 1;
      const z = w.z0 + u * (w.z1 - w.z0);
      put(out, at + n++, tank, sx + Math.sin(u * 12 + k) * 0.9, sy, z, 0, 0, 0, 0);
    }
  }
  return n;
}

/** A tank's plants at `t`, swaying gently; upright when `still`. */
export function tankPlants(
  tank: Tank,
  t: number,
  out: Float32Array,
  at: number,
  still: boolean,
): number {
  const w = tank.water;
  for (let p = 0; p < TANK_LIFE.plants; p++) {
    const px = w.x0 + (w.x1 - w.x0) * [0.12, 0.34, 0.9][p]!;
    const py = w.y0 + (w.y1 - w.y0) * [0.3, 0.2, 0.35][p]!;
    const sway = still ? 0 : 0.8 * Math.sin(t * 0.9 + p * 1.7 + rand(tank.seed, 40 + p) * 6);
    put(out, at + p, tank, px, py, w.z0 - 1, rand(tank.seed, 50 + p) * Math.PI * 2, 0, sway, 0);
  }
  return TANK_LIFE.plants;
}
