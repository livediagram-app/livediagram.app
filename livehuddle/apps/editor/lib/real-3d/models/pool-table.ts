// Real 3D's Pool Table (docs/specs/008-canvas/3d-engine.md "A pool table with detail"): turned legs, oak rails with a
// walnut trim, a cloth lighter toward its middle inside raised cushions, six pockets that read as holes, fifteen round
// balls racked in a triangle, the cue ball and a turned cue. Part of GAMES_MODELS (outdoor-games.ts).
import { faceNormal, shade, type Rgb, type Vec3 } from '../mesh-builder';
import type { PieceFrame } from '../piece-frame';
import { KIND_HEIGHT, mix, type Builder, type Model } from './kit';
import { FELT, FELT_DARK, GOLD, INK, OAK, OAK_DARK, WHITE } from './outdoor-kit';

const WALNUT = 0x5a2d14;
const LEATHER = 0x2a1a12;
const PEARL = 0xf1ead2;
const MAPLE = 0xe9d3a0;
const CHALK = 0x3b82f6;
/** The balls' colours, 1 to 8; the 9 to 15 are the 1 to 7 as stripes. */
const BALL: readonly Rgb[] = [
  0xf2c12e, 0x2563eb, 0xdc2626, 0x6d28d9, 0xf97316, 0x0d6b47, 0x8b1e2d, 0x17151a,
];
/** The rack, apex first: the 1 at its apex, the 8 in the middle of the third row, a solid and a stripe at the back. */
const RACK: readonly (readonly number[])[] = [
  [1],
  [9, 2],
  [10, 8, 3],
  [11, 7, 14, 4],
  [5, 13, 15, 6, 12],
];
/** How wide the rails are, how far a cushion's nose stands out from them, and a ball's radius. */
const RAIL = 9;
const CUSHION = 2.6;
const BALL_R = 2.5;
/** A ball's radius, for the break its moment plays (moment-acts-play.ts). */
export const POOL_BALL_R = BALL_R;
/** The cloth's height, which the balls rest on. */
export const POOL_FELT_Z = KIND_HEIGHT['pool-table']! - 3;

/** A ball's colour: 0 the cue ball, 1 to 15 the racked balls (a stripe by its band's colour). */
export function poolBallColour(n: number): Rgb {
  return n === 0 ? WHITE : BALL[(n - 1) % 8]!;
}

/**
 * Where the balls rest, in the model's frame: the rack on the foot spot (apex first, toward the head) and the cue
 * ball (n 0, last) behind the head string. `cloth` is the half size of the playing surface inside the cushions.
 */
export function poolBalls(f: Pick<PieceFrame, 'foot'>): {
  balls: { x: number; y: number; n: number }[];
  cloth: { hx: number; hy: number };
} {
  const { x0, y0, x1, y1 } = f.foot;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const ix = (x1 - x0) / 2 - RAIL;
  const iy = (y1 - y0) / 2 - RAIL;
  const hl = ix - CUSHION;
  const d = BALL_R + 0.05;
  const balls: { x: number; y: number; n: number }[] = [];
  RACK.forEach((row, k) =>
    row.forEach((n, j) =>
      balls.push({
        x: cx + hl / 2 + k * d * Math.sqrt(3),
        y: cy + (j - (row.length - 1) / 2) * 2 * d,
        n,
      }),
    ),
  );
  balls.push({ x: cx - hl / 2 - 5, y: cy + 3, n: 0 });
  return { balls, cloth: { hx: hl, hy: iy - CUSHION } };
}

/** A flat face of corners in order, lit facing away from `inside` (a point within the solid it bounds). */
function face(m: Builder, pts: readonly Vec3[], colour: Rgb, inside: Vec3): void {
  let n = faceNormal(pts[0]!, pts[1]!, pts[2]!);
  const g = pts.reduce<[number, number, number]>(
    (s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length],
    [0, 0, 0],
  );
  if (n[0] * (g[0] - inside[0]) + n[1] * (g[1] - inside[1]) + n[2] * (g[2] - inside[2]) < 0)
    n = [-n[0], -n[1], -n[2]];
  const rgb = shade(colour, 1);
  for (let i = 1; i + 1 < pts.length; i++) m.tri(pts[0]!, pts[i]!, pts[i + 1]!, n, n, n, rgb);
}

/**
 * A cushion along a rail from `a0` to `a1` (along it), its nose `CUSHION` in from the rail: a sloped top, a nose and
 * an undercut down to the cloth, its ends cut back at an angle (the pocket's jaws). `at(u, v, z)` maps along the rail
 * (u) and in from it (v) to the model.
 */
function cushion(
  m: Builder,
  a0: number,
  a1: number,
  feltZ: number,
  top: number,
  at: (u: number, v: number, z: number) => Vec3,
): void {
  const jaw = 2.4;
  const profile: [number, number][] = [
    [0, feltZ],
    [0, top - 0.5],
    [CUSHION, top - 1.4],
    [CUSHION, feltZ + 0.9],
    [CUSHION - 0.7, feltZ],
  ];
  const inset = (v: number) => (jaw * v) / CUSHION;
  const inside = at((a0 + a1) / 2, CUSHION * 0.4, (feltZ + top) / 2);
  const shades: Rgb[] = [FELT, FELT, mix(FELT, FELT_DARK, 0.45), FELT_DARK];
  for (let i = 1; i + 1 < profile.length; i++) {
    const [v0, z0] = profile[i]!;
    const [v1, z1] = profile[i + 1]!;
    face(
      m,
      [
        at(a0 + inset(v0), v0, z0),
        at(a1 - inset(v0), v0, z0),
        at(a1 - inset(v1), v1, z1),
        at(a0 + inset(v1), v1, z1),
      ],
      shades[i]!,
      inside,
    );
  }
  for (const end of [0, 1]) {
    const pts = profile.map(([v, z]) => (end ? at(a1 - inset(v), v, z) : at(a0 + inset(v), v, z)));
    face(m, pts, FELT_DARK, inside);
  }
}

/** A pocket at (x, y): a black well down to the cloth under a leather lip ringed in brass. */
function pocket(m: Builder, x: number, y: number, feltZ: number, top: number): void {
  const r = 4.2;
  m.lathe(
    x,
    y,
    [
      { r, z: feltZ - 0.2 },
      { r, z: top + 0.1 },
      { r: r + 0.9, z: top + 0.35 },
      { r: r + 1.5, z: top - 0.2 },
    ],
    LEATHER,
    { segments: 10, colours: [INK, LEATHER, GOLD] },
  );
  m.lathe(
    x,
    y,
    [
      { r: r + 0.1, z: top + 0.05 },
      { r: 0, z: top + 0.05 },
    ],
    INK,
    { segments: 10 },
  );
}

/** A ball resting on the cloth: round, low-poly; a stripe wears a white cap over its band of colour. */
function ball(m: Builder, x: number, y: number, feltZ: number, n: number): void {
  const c = poolBallColour(n);
  const stripe = n > 8;
  const rings = 5;
  // From the first ring up: the bottom cap sits on the cloth, never seen.
  const profile = Array.from({ length: rings }, (_, i) => {
    const phi = -Math.PI / 2 + ((i + 1) / rings) * Math.PI;
    return { r: Math.max(0, Math.cos(phi)) * BALL_R, z: feltZ + BALL_R + Math.sin(phi) * BALL_R };
  });
  m.lathe(x, y, profile, c, {
    segments: 8,
    colours: stripe ? [c, c, c, WHITE] : undefined,
  });
}

/** The cue lying on the cloth from its butt at `a` to its tip at `b`, turned: each part a tapered rod. */
function cue(m: Builder, a: Vec3, b: Vec3): void {
  const parts: [number, number, number, number, Rgb][] = [
    // from, to (0 butt to 1 tip), radius there and at its end, colour
    [0, 0.02, 1.1, 1.1, INK],
    [0.02, 0.44, 1.1, 0.92, WALNUT],
    [0.44, 0.47, 0.92, 0.88, GOLD],
    [0.47, 0.975, 0.86, 0.6, MAPLE],
    [0.975, 0.993, 0.6, 0.58, WHITE],
    [0.993, 1, 0.58, 0.56, CHALK],
  ];
  const p = (t: number, r: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t + r,
  ];
  for (const [t0, t1, r0, r1, c] of parts) m.tube(p(t0, r0), p(t1, r1), r0, c, { segments: 6, r1 });
}

export const poolTable: Model = (m, { f }) => {
  const H = KIND_HEIGHT['pool-table']!;
  const { x0, y0, x1, y1 } = f.foot;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2;
  const hd = (y1 - y0) / 2;
  const feltZ = H - 3;
  // Turned walnut legs under an oak apron.
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      m.lathe(
        cx + sx * (hw - 16),
        cy + sy * (hd - 12),
        [
          { r: 5.2, z: 0 },
          { r: 4.4, z: 3 },
          { r: 3, z: 6 },
          { r: 4.4, z: 11 },
          { r: 5.6, z: 15 },
        ],
        OAK_DARK,
        { segments: 8 },
      );
  m.b(cx - hw + 4, cy - hd + 4, 14, cx + hw - 4, cy + hd - 4, H - 6, mix(OAK, OAK_DARK, 0.3));
  // The walnut trim band under the rails' lip, and the rails.
  const ring = (z0: number, z1: number, c: Rgb) => {
    m.b(cx - hw, cy - hd, z0, cx + hw, cy - hd + RAIL, z1, c);
    m.b(cx - hw, cy + hd - RAIL, z0, cx + hw, cy + hd, z1, c);
    m.b(cx - hw, cy - hd + RAIL, z0, cx - hw + RAIL, cy + hd - RAIL, z1, c);
    m.b(cx + hw - RAIL, cy - hd + RAIL, z0, cx + hw, cy + hd - RAIL, z1, c);
  };
  ring(H - 6, H - 3.5, WALNUT);
  ring(H - 3.5, H, OAK);
  // The cloth's bed, then the cloth a shade lighter toward its middle in soft steps (a nap, not a flat smear).
  const ix = hw - RAIL;
  const iy = hd - RAIL;
  m.b(cx - ix - 1, cy - iy - 1, H - 6, cx + ix + 1, cy + iy + 1, feltZ, FELT_DARK, {
    top: FELT,
    bare: true,
  });
  for (let k = 1; k <= 4; k++) {
    const s = 1 - k * 0.17;
    const px = ix * s;
    const py = iy * s;
    m.flat(
      [
        { x: cx - px, y: cy - py },
        { x: cx + px, y: cy - py },
        { x: cx + px, y: cy + py },
        { x: cx - px, y: cy + py },
      ],
      feltZ + 0.04 * k,
      mix(FELT, 0xffffff, 0.025 * k),
    );
  }
  // The cushions, broken at the pockets.
  const corner = 6.5;
  const side = 5;
  const along =
    (sy: -1 | 1) =>
    (u: number, v: number, z: number): Vec3 => [cx + u, cy + sy * (iy - v), z];
  const across =
    (sx: -1 | 1) =>
    (u: number, v: number, z: number): Vec3 => [cx + sx * (ix - v), cy + u, z];
  for (const sy of [-1, 1] as const) {
    cushion(m, -ix + corner, -side, feltZ, H, along(sy));
    cushion(m, side, ix - corner, feltZ, H, along(sy));
  }
  for (const sx of [-1, 1] as const) cushion(m, -iy + corner, iy - corner, feltZ, H, across(sx));
  // The pockets: four at the corners, one in the middle of each long side.
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) pocket(m, cx + sx * (ix + 0.6), cy + sy * (iy + 0.6), feltZ, H);
  for (const sy of [-1, 1]) pocket(m, cx, cy + sy * (iy + 1.4), feltZ, H);
  // Pearl diamond sights along the rails, three between each pair of pockets.
  const sight = (x: number, y: number, long: boolean) => {
    const a = long ? 1.3 : 0.75;
    const b = long ? 0.75 : 1.3;
    m.flat(
      [
        { x: x - a, y },
        { x, y: y - b },
        { x: x + a, y },
        { x, y: y + b },
      ],
      H + 0.03,
      PEARL,
    );
  };
  const lx = ix + 0.6;
  const ly = iy + 0.6;
  for (const k of [1, 2, 3, 5, 6, 7])
    for (const sy of [-1, 1]) sight(cx - lx + (k * 2 * lx) / 8, cy + sy * (hd - RAIL / 2), true);
  for (const k of [1, 2, 3])
    for (const sx of [-1, 1]) sight(cx + sx * (hw - RAIL / 2), cy - ly + (k * 2 * ly) / 4, false);
  // The head string, faint across the cloth a quarter of the way from the head rail.
  const hl = ix - CUSHION;
  const headX = cx - hl / 2;
  m.flat(
    [
      { x: headX - 0.2, y: cy - iy + CUSHION },
      { x: headX + 0.2, y: cy - iy + CUSHION },
      { x: headX + 0.2, y: cy + iy - CUSHION },
      { x: headX - 0.2, y: cy + iy - CUSHION },
    ],
    feltZ + 0.2,
    mix(FELT, 0xffffff, 0.3),
  );
  // The rack on the foot spot, its apex toward the head; the cue ball behind the head string.
  for (const b of poolBalls(f).balls) ball(m, b.x, b.y, feltZ, b.n);
  // The cue, lying on the cloth along the near side.
  const iyc = iy - CUSHION;
  cue(m, [cx - hl + 5, cy + iyc - 4, feltZ], [cx + hl * 0.12, cy + iyc - 13, feltZ]);
};
