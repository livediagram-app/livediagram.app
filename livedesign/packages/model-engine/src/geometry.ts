// A part's place in the world (docs/specs/032-model/model-pages.md "Domain language"): its shape is built about its
// own centre, then turned about X, then Y, then Z (fixed axes), then moved so its centre is `at` raised by half its
// height. One convention for the builder, the viewport and the edits, so they never disagree.
import type { Part, Vec3 } from './model';

/** A 3 x 3 matrix, row by row. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

const RAD = Math.PI / 180;

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function mul3(a: Mat3, b: Mat3): Mat3 {
  const o = new Array<number>(9);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      o[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!;
  return o as Mat3;
}

export function apply3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** The turn as a matrix: about X, then Y, then Z, each about the fixed axes (Rz · Ry · Rx). */
export function turnMatrix(turn: Vec3 | undefined): Mat3 {
  if (!turn) return IDENTITY;
  const [x, y, z] = turn.map((d) => d * RAD) as Vec3;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  const rx: Mat3 = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  const ry: Mat3 = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const rz: Mat3 = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  return mul3(rz, mul3(ry, rx));
}

// Rounded to 0.01, -0 as 0 and -180 as 180.
const clean = (d: number) => {
  const r = Math.round(d * 100) / 100;
  if (r === -180) return 180;
  return r === 0 ? 0 : r;
};

/** The turn a rotation matrix makes (Rz · Ry · Rx), degrees, each rounded to 0.01. */
export function turnOf(m: Mat3): Vec3 {
  // m[6] = -sin(y)
  const sy = -Math.max(-1, Math.min(1, m[6]));
  const y = Math.asin(sy);
  let x: number;
  let z: number;
  if (Math.abs(sy) < 0.999999) {
    x = Math.atan2(m[7], m[8]);
    z = Math.atan2(m[3], m[0]);
  } else {
    // Gimbal lock: all the turn about X folds into Z.
    x = 0;
    z = Math.atan2(-m[1], m[4]);
  }
  return [clean(x / RAD), clean(y / RAD), clean(z / RAD)];
}

/** The part's centre in the world. */
export function partCentre(p: Pick<Part, 'at' | 'size'>): Vec3 {
  return [p.at[0], p.at[1], p.at[2] + p.size[2] / 2];
}

export type Box3 = { min: Vec3; max: Vec3 };

/** The box around the part's own box once turned and placed: exact for a box, a little generous for round shapes
 *  turned off their axes (the builder's mesh bounds are exact). */
export function partBounds(p: Pick<Part, 'at' | 'size' | 'turn'>): Box3 {
  const m = turnMatrix(p.turn);
  const c = partCentre(p);
  const h = p.size.map((s) => s / 2) as Vec3;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        const v = apply3(m, [sx * h[0], sy * h[1], sz * h[2]]);
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i]!, c[i]! + v[i]!);
          max[i] = Math.max(max[i]!, c[i]! + v[i]!);
        }
      }
  return { min, max };
}

export function unionBox(boxes: readonly Box3[]): Box3 | null {
  if (boxes.length === 0) return null;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i]!, b.min[i]!);
      max[i] = Math.max(max[i]!, b.max[i]!);
    }
  return { min, max };
}

/** The 4 x 4 matrix (column-major, as manifold and three take it) that places a part's shape, built about its centre,
 *  in the world. */
export function partMatrix(p: Pick<Part, 'at' | 'size' | 'turn'>): number[] {
  const m = turnMatrix(p.turn);
  const c = partCentre(p);
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, c[0], c[1], c[2], 1];
}
