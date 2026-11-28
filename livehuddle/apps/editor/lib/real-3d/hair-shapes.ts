// The hairstyles made in code (docs/specs/008-canvas/3d-engine.md "Characters", Hair): what a game character's head
// wears when its pack has no hair of that name. Each is fitted to the head it goes on, measured from that head's own
// skin and eyes: a crop that follows the scalp (Buzz), a mop of curls (Curly), a big round Afro, hair to the
// shoulder blades (Long), a chin-length Bob with a fringe, a Bun at the back, a Top Knot on the crown, Pigtails, a
// plaited Braid, Spiky hair. Bald is the bare scalp: a head whose skin stops under its hair (the women's) gets a skull.
// Everything is built in the head's frame (the skull a unit ball, x across, y to the back, z up) and answered in the
// head mesh's own space. Pure: no three.js.

import type { HairShape } from './game-look';
import { TriList, ball, cone, curtain, seeded, spread, tube, type V3 } from './hair-mesh';

/** A head's skin and eyes, in the head mesh's own space (z up, -y forward, as the pack draws them). */
export type HeadMesh = {
  positions: ArrayLike<number>;
  index: ArrayLike<number> | null;
  eyeMin: V3;
  eyeMax: V3;
};

/** The skull's middle and radii in the head mesh's space, and whether the skin covers it (or stops under the hair). */
export type HeadFrame = { c: V3; r: V3; closed: boolean };

export type Mesh = { positions: Float32Array; index: Uint32Array };

/** What a hairstyle adds to a head: its hair, a skull where the skin has none, and which skin triangles to keep. */
export type Hairdo = { hair: Mesh | null; skull: Mesh | null; skinIndex: Uint32Array | null };

const at = (p: ArrayLike<number>, i: number): V3 => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mag = (q: V3) => Math.hypot(q[0], q[1], q[2]);

/** Measures a head: the skull's middle at the eyes' height, its width, depth and height. */
export function headFrame(h: HeadMesh): HeadFrame {
  const eyeZ = (h.eyeMin[2] + h.eyeMax[2]) / 2;
  const eyeY = h.eyeMin[1];
  const s = h.eyeMax[0] - h.eyeMin[0];
  let width = 0;
  let back = -Infinity;
  let top = -Infinity;
  let behind = 0;
  for (let i = 0; i < h.positions.length / 3; i++) {
    const [x, y, z] = at(h.positions, i);
    if (Math.abs(z - eyeZ) < 0.35 * s) width = Math.max(width, Math.abs(x));
    if (z > eyeZ - 0.6 * s && z < eyeZ + 0.9 * s) back = Math.max(back, y);
    top = Math.max(top, z);
    if (z > eyeZ + 0.25 * s && y > eyeY + 0.9 * s) behind++;
  }
  // The skin covers the back of the skull (the men's heads), or stops under the hair (the women's).
  const closed = behind >= 8;
  const front = eyeY - 0.1 * s;
  if (!closed) top = eyeZ + (back - front) * 0.55;
  return {
    c: [0, (front + back) / 2, eyeZ],
    r: [width * 0.98, (back - front) / 2, top - eyeZ],
    closed,
  };
}

/** Where the hair starts: its height at the front (the forehead), the sides (over the ears) and the back (the nape). */
type Line = { front: number; side: number; back: number };
const LINE: Line = { front: 0.42, side: 0.04, back: -0.45 };

/** How far toward the face a point lies, -1 at the back to 1 straight ahead. */
const frontness = (q: V3) => -q[1] / (Math.hypot(q[0], q[1]) || 1);
function hairline(q: V3, l: Line): number {
  const f = frontness(q);
  return f >= 0 ? l.side + (l.front - l.side) * f : l.side + (l.side - l.back) * f;
}
const inHair = (q: V3, l: Line) => q[2] > hairline(q, l);

/**
 * The scalp in the head's frame: the skin's triangles (`index`, those kept), and on an open head the skull under them.
 */
function scalpOf(
  h: HeadMesh,
  f: HeadFrame,
  index: ArrayLike<number>,
  skull: TriList | null,
): TriList {
  const toFrame = (p: V3): V3 => [
    (p[0] - f.c[0]) / f.r[0],
    (p[1] - f.c[1]) / f.r[1],
    (p[2] - f.c[2]) / f.r[2],
  ];
  const out = new TriList();
  for (let i = 0; i < index.length; i += 3) {
    const ids = [0, 1, 2].map((k) => out.corner(toFrame(at(h.positions, index[i + k]!))));
    out.tri(ids[0]!, ids[1]!, ids[2]!);
  }
  if (skull) out.add(skull);
  return out;
}

/** A skull for a head whose skin stops under its hair: a ball, rounder below, open where the face is. */
function skullOf(): TriList {
  const out = new TriList();
  ball(out, [0, 0, 0], [1, 1, 1], 32, 20, undefined, (p) => {
    // Open where the face's own skin is, and below the jaw.
    const face = frontness(p) > 0.45 && p[2] < 0.2;
    return !face && p[2] > -0.85;
  });
  // Its front brought forward to meet the forehead's skin, a little wider than the face; tucked in under the ears, the lower half a little shorter
  // and narrower.
  const q = out.positions;
  for (let i = 0; i < q.length; i += 3) {
    if (q[i + 1]! < 0) q[i + 1] = q[i + 1]! * 1.1;
    q[i] = q[i]! * 1.06;
    if (q[i + 2]! < 0) {
      const k = 1 - 0.12 * -q[i + 2]!;
      q[i] = q[i]! * k;
      q[i + 1] = q[i + 1]! * k;
      q[i + 2] = q[i + 2]! * 0.8;
    }
  }
  return out;
}

/**
 * The hair that lies on the scalp: every scalp triangle above the hairline, lifted `t` off it (along the way out from
 * the skull's middle), its edge closed down to the scalp so the hairline has its depth.
 */
function cap(scalp: TriList, l: Line, t: number): TriList {
  const out = new TriList();
  const lift = (q: V3): V3 => {
    const k = 1 + t / (mag(q) || 1);
    return [q[0] * k, q[1] * k, q[2] * k];
  };
  const base = new Map<number, V3>();
  const put = (q: V3) => {
    const id = out.corner(lift(q));
    base.set(id, q);
    return id;
  };
  const p = scalp.positions;
  for (let i = 0; i < scalp.index.length; i += 3) {
    const qs = [0, 1, 2].map((k) => at(p, scalp.index[i + k]!));
    // Each triangle cut along the hairline (how far above it each corner is), so the hairline runs smooth.
    const above = qs.map((q) => q[2] - hairline(q, l));
    if (above.every((d) => d <= 0)) continue;
    const poly: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const a = qs[k]!;
      const b = qs[(k + 1) % 3]!;
      const da = above[k]!;
      const db = above[(k + 1) % 3]!;
      if (da > 0) poly.push(a);
      if (da > 0 !== db > 0) {
        const t = da / (da - db);
        poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      }
    }
    const ids = poly.map(put);
    for (let k = 1; k < ids.length - 1; k++) out.tri(ids[0]!, ids[k]!, ids[k + 1]!);
  }
  // The edge: each edge used by one triangle only, closed down to the scalp.
  const uses = new Map<string, [number, number]>();
  const count = new Map<string, number>();
  for (let i = 0; i < out.index.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = out.index[i + k]!;
      const b = out.index[i + ((k + 1) % 3)]!;
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      count.set(key, (count.get(key) ?? 0) + 1);
      uses.set(key, [a, b]);
    }
  for (const [key, n] of count) {
    if (n !== 1) continue;
    const [a, b] = uses.get(key)!;
    const a0 = out.corner(base.get(a)!);
    const b0 = out.corner(base.get(b)!);
    out.tri(b, a, a0);
    out.tri(b, a0, b0);
  }
  return out;
}

/** Bumps on a ball: `n` rounded swellings `size` across (radians), `amp` high, placed the same on every head. */
function curls(n: number, size: number, amp: number, seed: number): (d: V3) => number {
  const rnd = seeded(seed);
  const centres = spread(n).map(
    (c) =>
      [c[0] + (rnd() - 0.5) * 0.25, c[1] + (rnd() - 0.5) * 0.25, c[2] + (rnd() - 0.5) * 0.25] as V3,
  );
  const cosSize = Math.cos(size);
  return (d) => {
    let m = 0;
    for (const c of centres) {
      const dot = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / (mag(c) || 1);
      if (dot > cosSize) m = Math.max(m, (dot - cosSize) / (1 - cosSize));
    }
    return amp * Math.sqrt(m);
  };
}

/** Keeps a big head of hair off the face and the neck. */
const offFace = (front: number, low: number) => (p: V3) =>
  !(frontness(p) > 0.3 && p[2] < front) && p[2] > low - 0.35 * Math.max(0, -frontness(p));

/** The hair of each style, in the head's frame. */
function hairOf(shape: HairShape, scalp: TriList): TriList {
  const out = new TriList();
  switch (shape) {
    case 'buzz':
      // Clipped close: a thin crop that follows the scalp.
      out.add(cap(scalp, LINE, 0.028));
      break;
    case 'curly':
      out.add(cap(scalp, { front: 0.38, side: 0, back: -0.45 }, 0.05));
      ball(
        out,
        [0, 0.06, 0.12],
        [1.17, 1.2, 1.1],
        30,
        18,
        curls(52, 0.3, 0.15, 7),
        offFace(0.4, -0.3),
      );
      break;
    case 'afro':
      out.add(cap(scalp, { front: 0.4, side: 0, back: -0.45 }, 0.05));
      ball(
        out,
        [0, 0.38, 0.4],
        [1.45, 1.32, 1.3],
        32,
        20,
        curls(34, 0.42, 0.06, 11),
        offFace(0.5, -0.4),
      );
      break;
    case 'long':
    case 'bob': {
      const long = shape === 'long';
      out.add(
        cap(
          scalp,
          long ? { front: 0.4, side: -0.05, back: -0.6 } : { front: 0.18, side: -0.1, back: -0.55 },
          0.07,
        ),
      );
      curtain(out, {
        top: 0.4,
        bottom: long ? -2.5 : -0.95,
        thick: 0.1,
        across: 18,
        down: long ? 14 : 8,
        around: (z) => (long ? 2.05 - 0.75 * smooth(-0.7, -1.5, z) : 2.2),
        radius: (z, a) =>
          (z > 0 ? Math.sqrt(Math.max(0, 1 - z * z)) : 1) +
          0.08 +
          0.035 * Math.abs(Math.sin(a * 7)) +
          (long ? 0.04 * Math.max(0, -z) : 0.14 * smooth(-0.35, -0.95, z)),
        back: (z) => (long ? 0.4 * smooth(-0.6, -1.6, z) : 0),
      });
      break;
    }
    case 'bun':
      // Hair drawn back to a round bun high on the back of the head.
      out.add(cap(scalp, LINE, 0.05));
      ball(out, [0, 1.02, 0.5], [0.42, 0.36, 0.38], 16, 10, curls(10, 0.6, 0.08, 5));
      break;
    case 'topknot':
      // Drawn up to a knot on the crown.
      out.add(cap(scalp, LINE, 0.05));
      tube(
        out,
        [
          [0, 0.05, 0.92],
          [0, 0.08, 1.08],
        ],
        [0.2, 0.17],
        10,
        2,
      );
      ball(out, [0, 0.1, 1.24], [0.36, 0.36, 0.3], 16, 10, curls(10, 0.6, 0.08, 3));
      break;
    case 'pigtails':
      out.add(cap(scalp, LINE, 0.05));
      for (const s of [-1, 1])
        tube(
          out,
          [
            [s * 0.86, 0.5, 0.22],
            [s * 1.14, 0.62, -0.15],
            [s * 1.18, 0.55, -0.7],
            [s * 1.08, 0.42, -1.2],
          ],
          [0.2, 0.21, 0.16, 0.05],
        );
      break;
    case 'braid': {
      // One plait down the back: lobes crossing side to side, smaller as they go.
      out.add(cap(scalp, { front: 0.42, side: 0.04, back: -0.5 }, 0.05));
      tube(
        out,
        [
          [0, 0.82, 0.3],
          [0, 1.02, -0.02],
        ],
        [0.22, 0.2],
        10,
        2,
      );
      for (let k = 0; k < 9; k++) {
        const r = 0.2 - k * 0.011;
        ball(
          out,
          [k % 2 ? 0.07 : -0.07, 1.04 + 0.16 * smooth(0, 4, k), -0.08 - k * 0.2],
          [r * 1.05, r * 0.92, r * 1.3],
          8,
          6,
        );
      }
      cone(out, [0, 1.2, -1.82], [0, 1.18, -2.1], 0.1, 6);
      break;
    }
    case 'spiky': {
      out.add(cap(scalp, { front: 0.4, side: 0.05, back: -0.4 }, 0.06));
      const rnd = seeded(13);
      for (const d of spread(70)) {
        if (d[2] < 0.22 || !inHair(d, { front: 0.5, side: 0.25, back: -0.1 })) continue;
        const base: V3 = [d[0] * 1.02, d[1] * 1.02, d[2] * 1.02];
        const lean: V3 = [d[0], d[1] + 0.25, d[2] + 0.55];
        const l = (0.38 + rnd() * 0.14) / (mag(lean) || 1);
        cone(
          out,
          base,
          [base[0] + lean[0] * l, base[1] + lean[1] * l, base[2] + lean[2] * l],
          0.15,
          6,
        );
      }
      break;
    }
  }
  return out;
}

/** A triangle list in the head's frame, answered in the head mesh's space. */
function toMesh(t: TriList, f: HeadFrame): Mesh {
  const p = new Float32Array(t.positions.length);
  for (let i = 0; i < p.length; i += 3)
    for (let k = 0; k < 3; k++) p[i + k] = f.c[k]! + t.positions[i + k]! * f.r[k]!;
  return { positions: p, index: Uint32Array.from(t.index) };
}

/**
 * The skin triangles an open head keeps: all but its forehead's flat top, which stood up through where the hair was
 * (the skull, its front brought level with the forehead, takes over above the brow).
 * Null for a closed head, whose skin is kept whole.
 */
function skinKept(h: HeadMesh, f: HeadFrame): Uint32Array | null {
  if (f.closed) return null;
  const keep: number[] = [];
  const n = h.index ? h.index.length : h.positions.length / 3;
  for (let i = 0; i < n; i += 3) {
    const v = [0, 1, 2].map((k) => (h.index ? h.index[i + k]! : i + k));
    // Every triangle reaching above the brow's top goes: the skull takes over there.
    if (v.some((j) => (at(h.positions, j)[2] - f.c[2]) / f.r[2] > 0.32)) continue;
    keep.push(...v);
  }
  return Uint32Array.from(keep);
}

/** What a hairstyle made in code (or Bald, `null`) adds to a head. */
export function hairdo(shape: HairShape | null, h: HeadMesh): Hairdo {
  const f = headFrame(h);
  const kept = skinKept(h, f);
  const all = h.index ?? Array.from({ length: h.positions.length / 3 }, (_, i) => i);
  const skull = f.closed ? null : skullOf();
  return {
    hair: shape ? toMesh(hairOf(shape, scalpOf(h, f, kept ?? all, skull)), f) : null,
    skull: skull ? toMesh(skull, f) : null,
    skinIndex: kept,
  };
}
