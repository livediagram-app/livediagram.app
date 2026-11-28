// Real 3D's roofs (docs/specs/008-canvas/3d-view.md "Rooms on grass have roofs"): a box room's hipped roof, a shaped
// room's roof following its walls (a pavilion over an outline with no inward corner, a pitched roof over each wing of
// an outline of level and upright walls, else a flat tiled roof of its exact shape), and a glass room's flat glass.
// Pure: no three.js, no DOM.

import {
  roofShape,
  SPACE_ROOF_MAX_RISE,
  SPACE_ROOF_PITCH,
  type SpaceRoof,
} from '@/lib/space-3d/space-3d-roofs';
import { MeshBuilder, mix, shade, type Rgb } from './mesh-builder';
import type { WallPalette } from './scene-walls';

type Point = { x: number; y: number };

/** How far a roof's eaves hang past its walls, in canvas px. */
const OVERHANG = 9;
/** How deep one course of tiles is up a slope, in canvas px. */
const COURSE = 7;

/** A roof's blocks: glass and flat, hipped over a box, or following a shaped room's walls. */
export function roofMesh(roof: SpaceRoof, p: WallPalette): MeshBuilder {
  const m = new MeshBuilder();
  const base = roofShape(roof).base;
  const corners = (roof.outline ?? BOX).map((q) => ({
    x: roof.x + q.x * roof.width,
    y: roof.y + q.y * roof.height,
  }));
  if (roof.glass) {
    glassLid(m, corners, base);
    return m;
  }
  if (roof.outline) {
    shapedRoof(m, corners, base, p);
    return m;
  }
  boxRoof(m, roof, base, p);
  return m;
}

const BOX: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

function glassLid(m: MeshBuilder, pts: readonly Point[], base: number): void {
  const up: [number, number, number] = [0, 0, 1];
  for (const [a, b, c] of triangulate(pts))
    m.tri(
      [a.x, a.y, base + 1],
      [b.x, b.y, base + 1],
      [c.x, c.y, base + 1],
      up,
      up,
      up,
      [0.8, 0.9, 0.96],
      true,
    );
  for (let i = 0; i < pts.length; i++) {
    const u = pts[i]!;
    const v = pts[(i + 1) % pts.length]!;
    m.line([u.x, u.y, base + 1], [v.x, v.y, base + 1]);
  }
}

/** A hipped roof on a box: its ridge along the long side (roofShape). */
function boxRoof(
  m: MeshBuilder,
  box: { x: number; y: number; width: number; height: number },
  base: number,
  p: WallPalette,
): void {
  const along = box.width >= box.height;
  const rise = Math.min(
    ((along ? box.height : box.width) / 2) * SPACE_ROOF_PITCH,
    SPACE_ROOF_MAX_RISE,
  );
  const { x, y, width: w, height: h } = box;
  const L = along ? w : h;
  const S = (along ? h : w) / 2;
  const at = (u: number, v: number, z: number): [number, number, number] =>
    along ? [x + u, y + h / 2 + v, z] : [x + w / 2 + v, y + u, z];
  gableRoof(m, { L, S, base, rise, at, tile: p.roof, wall: p.wall, trim: p.wallTop });
}

/** A shaped room's roof, following its walls' corners (canvas px). */
export function shapedRoof(
  m: MeshBuilder,
  pts: readonly Point[],
  base: number,
  p: WallPalette,
): void {
  const ring = clockwise(pts);
  if (ring.length < 3) return;
  if (isConvex(ring)) {
    pavilionRoof(m, ring, base, p);
    return;
  }
  const wings = isRectilinear(ring) ? wingsOf(ring) : [];
  if (wings.length > 0) {
    for (const w of wings) boxRoof(m, w, base, p);
    return;
  }
  flatTiledRoof(m, ring, base, p);
}

/** The ring wound clockwise on the screen (y down), its repeated and in-line corners dropped. */
export function clockwise(pts: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const q of pts) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(q.x - last.x, q.y - last.y) > 0.01) out.push(q);
  }
  if (
    out.length > 1 &&
    Math.hypot(out[0]!.x - out[out.length - 1]!.x, out[0]!.y - out[out.length - 1]!.y) <= 0.01
  )
    out.pop();
  const ring = area(out) < 0 ? out.reverse() : out;
  return ring.filter((q, i) => {
    const a = ring[(i + ring.length - 1) % ring.length]!;
    const b = ring[(i + 1) % ring.length]!;
    return Math.abs(cross(a, q, b)) > 1e-6;
  });
}

const cross = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);

/** Twice the signed area, positive clockwise on the screen (y down). */
function area(pts: readonly Point[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    s += a.x * b.y - b.x * a.y;
  }
  return s;
}

/** Whether a clockwise ring turns the same way at every corner (no inward corner). */
export function isConvex(ring: readonly Point[]): boolean {
  for (let i = 0; i < ring.length; i++)
    if (cross(ring[i]!, ring[(i + 1) % ring.length]!, ring[(i + 2) % ring.length]!) < 0)
      return false;
  return true;
}

/** Whether every wall is level or upright. */
export function isRectilinear(ring: readonly Point[]): boolean {
  return ring.every((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return Math.abs(a.x - b.x) < 0.5 || Math.abs(a.y - b.y) < 0.5;
  });
}

/**
 * A rectilinear floor cut into wings: bands between its corners' heights, each band's runs inside the floor, a run
 * carried down while the next band has the same one. The fewest boxes for an L, a T or a U.
 */
export function wingsOf(
  ring: readonly Point[],
): { x: number; y: number; width: number; height: number }[] {
  const ys = [...new Set(ring.map((q) => Math.round(q.y * 100) / 100))].sort((a, b) => a - b);
  const runsAt = (y: number): [number, number][] => {
    const xs: number[] = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      if (Math.abs(a.x - b.x) > 0.5) continue;
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) xs.push(a.x);
    }
    xs.sort((a, b) => a - b);
    const runs: [number, number][] = [];
    for (let i = 0; i + 1 < xs.length; i += 2) runs.push([xs[i]!, xs[i + 1]!]);
    return runs;
  };
  const out: { x: number; y: number; width: number; height: number }[] = [];
  let open: { x0: number; x1: number; y0: number }[] = [];
  for (let k = 0; k + 1 < ys.length; k++) {
    const y0 = ys[k]!;
    const y1 = ys[k + 1]!;
    const runs = runsAt((y0 + y1) / 2);
    const next: typeof open = [];
    for (const [x0, x1] of runs) {
      const same = open.find((o) => Math.abs(o.x0 - x0) < 0.5 && Math.abs(o.x1 - x1) < 0.5);
      next.push(same ?? { x0, x1, y0 });
    }
    for (const o of open)
      if (!next.includes(o)) out.push({ x: o.x0, y: o.y0, width: o.x1 - o.x0, height: y0 - o.y0 });
    open = next;
  }
  const last = ys[ys.length - 1]!;
  for (const o of open) out.push({ x: o.x0, y: o.y0, width: o.x1 - o.x0, height: last - o.y0 });
  return out.filter((b) => b.width > 0.5 && b.height > 0.5);
}

/** The floor's middle (its area's centroid). */
function centroid(ring: readonly Point[]): Point {
  let cx = 0;
  let cy = 0;
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!;
    const q = ring[(i + 1) % ring.length]!;
    const f = p.x * q.y - q.x * p.y;
    a += f;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  return Math.abs(a) < 1e-9 ? ring[0]! : { x: cx / (3 * a), y: cy / (3 * a) };
}

/** How far a point stands from the line through a and b. */
function distanceToLine(c: Point, a: Point, b: Point): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return Math.abs((b.x - a.x) * (a.y - c.y) - (a.x - c.x) * (b.y - a.y)) / len;
}

/**
 * A pavilion roof: every wall's slope rising from its eave to one peak over the floor's middle, tiled in courses, a
 * hip capped where two slopes meet, the eaves hanging past the walls.
 */
function pavilionRoof(m: MeshBuilder, ring: readonly Point[], base: number, p: WallPalette): void {
  const c = centroid(ring);
  const near = Math.min(...ring.map((a, i) => distanceToLine(c, a, ring[(i + 1) % ring.length]!)));
  const rise = Math.min(near * SPACE_ROOF_PITCH, SPACE_ROOF_MAX_RISE);
  const peak: [number, number, number] = [c.x, c.y, base + rise];
  const drop = (OVERHANG * rise) / Math.max(near, 1);
  // Each eave corner pushed out from the middle by the overhang, lowered along its slope.
  const eaves = ring.map((a) => {
    const d = Math.hypot(a.x - c.x, a.y - c.y) || 1;
    const k = (d + OVERHANG) / d;
    return [c.x + (a.x - c.x) * k, c.y + (a.y - c.y) * k, base - drop] as [number, number, number];
  });
  const lerp = (
    a: readonly number[],
    b: readonly number[],
    t: number,
  ): [number, number, number] => [
    a[0]! + (b[0]! - a[0]!) * t,
    a[1]! + (b[1]! - a[1]!) * t,
    a[2]! + (b[2]! - a[2]!) * t,
  ];
  const tile = p.roof;
  for (let i = 0; i < ring.length; i++) {
    const a = eaves[i]!;
    const b = eaves[(i + 1) % ring.length]!;
    const slant = Math.hypot(
      (a[0] + b[0]) / 2 - peak[0],
      (a[1] + b[1]) / 2 - peak[1],
      a[2] - peak[2],
    );
    const n = Math.max(3, Math.round(slant / COURSE));
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const c0 = shade(
        mix(tile, k % 2 ? 0x000000 : 0xffffff, 0.04 + (((k * 37) % 5) / 5) * 0.04),
        1,
      );
      m.quad(lerp(a, peak, t0), lerp(b, peak, t0), lerp(b, peak, t1), lerp(a, peak, t1), c0);
    }
    // The fascia board along the eave.
    m.quad(
      [a[0], a[1], a[2] - 3],
      [b[0], b[1], b[2] - 3],
      [b[0], b[1], b[2]],
      [a[0], a[1], a[2]],
      shade(mix(p.wallTop, 0xffffff, 0.2), 1),
    );
    // The hip capping the seam up to the peak.
    m.tube(
      [a[0], a[1], a[2] + 0.8],
      [peak[0], peak[1], peak[2] + 1.2],
      2.2,
      mix(tile, 0x000000, 0.22),
      { segments: 8 },
    );
  }
}

/** A flat roof of tiles the exact shape of the floor, its parapet along each wall. */
function flatTiledRoof(m: MeshBuilder, ring: readonly Point[], base: number, p: WallPalette): void {
  const colour = shade(mix(p.wallTop, 0x64748b, 0.25), 1);
  const up: [number, number, number] = [0, 0, 1];
  for (const [a, b, c] of triangulate(ring))
    m.tri([a.x, a.y, base + 2], [b.x, b.y, base + 2], [c.x, c.y, base + 2], up, up, up, colour);
  for (let i = 0; i < ring.length; i++)
    m.slab(
      ring[i]!,
      ring[(i + 1) % ring.length]!,
      4,
      base,
      base + 5,
      mix(p.wallTop, 0x475569, 0.3),
    );
}

/** Ear clipping: a simple ring (either winding) as triangles that fill exactly it, never past an inward corner. */
export function triangulate(pts: readonly Point[]): [Point, Point, Point][] {
  const ring = clockwise(pts);
  const out: [Point, Point, Point][] = [];
  const idx = ring.map((_, i) => i);
  const inTri = (q: Point, a: Point, b: Point, c: Point) =>
    cross(a, b, q) >= 0 && cross(b, c, q) >= 0 && cross(c, a, q) >= 0;
  let guard = idx.length * idx.length;
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const a = ring[idx[(i + idx.length - 1) % idx.length]!]!;
      const b = ring[idx[i]!]!;
      const c = ring[idx[(i + 1) % idx.length]!]!;
      if (cross(a, b, c) <= 0) continue;
      if (
        idx.some((j) => {
          const q = ring[j]!;
          return q !== a && q !== b && q !== c && inTri(q, a, b, c);
        })
      )
        continue;
      out.push([a, b, c]);
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (idx.length === 3) out.push([ring[idx[0]!]!, ring[idx[1]!]!, ring[idx[2]!]!]);
  return out;
}

/**
 * A pitched roof of tiles over a box: two slopes of overlapping courses from the eaves up to a capped ridge, eaves and
 * gable ends hanging past the walls with their boards, and a soffit under the overhang; each course's tiles a shade
 * apart so the light picks out the rows, as the plan's roof drawing has them.
 */
function gableRoof(
  m: MeshBuilder,
  o: {
    L: number;
    S: number;
    base: number;
    rise: number;
    at: (u: number, v: number, z: number) => [number, number, number];
    tile: Rgb;
    wall: Rgb;
    trim: Rgb;
  },
): void {
  const { L, S, base, rise, at, tile } = o;
  const over = 9;
  const drop = (over * rise) / S;
  const eaveZ = base - drop;
  const ridgeZ = base + rise;
  const u0 = -over;
  const u1 = L + over;
  const V = S + over;
  const course = 7;
  const n = Math.max(3, Math.round(Math.hypot(V, ridgeZ - eaveZ) / course));
  const lip = 0.9;
  const trim = mix(o.trim, 0xffffff, 0.2);
  const soffit = mix(o.wall, 0x000000, 0.25);
  const zAt = (v: number) => eaveZ + (ridgeZ - eaveZ) * (1 - Math.abs(v) / V);
  for (const side of [-1, 1] as const) {
    // Courses from the eave up: each a band of the slope, its lower edge standing proud by a lip.
    for (let k = 0; k < n; k++) {
      const va = side * V * (1 - k / n);
      const vb = side * V * (1 - (k + 1) / n);
      const za = zAt(va) + lip;
      const zb = zAt(vb) + lip;
      const shadeK = ((k * 37) % 5) / 5;
      const c = shade(mix(tile, k % 2 ? 0x000000 : 0xffffff, 0.04 + shadeK * 0.04), 1);
      // Each course in tiles along the ridge, alternate tiles a touch darker, so the slope reads as tiled.
      const tiles = Math.max(2, Math.round((u1 - u0) / 12));
      for (let t = 0; t < tiles; t++) {
        const ua = u0 + ((u1 - u0) * t) / tiles;
        const ub = u0 + ((u1 - u0) * (t + 1)) / tiles;
        const tc = (t + k) % 3 === 0 ? shade(mix(tile, 0x000000, 0.07), 1) : c;
        m.quad(at(ua, va, za), at(ub, va, za), at(ub, vb, zb), at(ua, vb, zb), tc);
      }
      // The course's lip: its lower edge's face.
      m.quad(
        at(u0, va, za - lip),
        at(u1, va, za - lip),
        at(u1, va, za),
        at(u0, va, za),
        shade(mix(tile, 0x000000, 0.28), 1),
      );
    }
    // The soffit under the overhang, and the fascia board along the eave.
    m.quad(
      at(u0, side * V, eaveZ),
      at(u1, side * V, eaveZ),
      at(u1, side * S, base),
      at(u0, side * S, base),
      shade(soffit, 1),
    );
    m.quad(
      at(u0, side * V, eaveZ - 3),
      at(u1, side * V, eaveZ - 3),
      at(u1, side * V, eaveZ + lip),
      at(u0, side * V, eaveZ + lip),
      shade(trim, 1),
    );
  }
  // The gable ends: plaster triangles over the end walls, and barge boards along their edges.
  for (const u of [0, L]) {
    m.quad(
      at(u, -S, base),
      at(u, S, base),
      at(u, 0, ridgeZ),
      at(u, 0, ridgeZ),
      shade(mix(o.wall, 0x000000, 0.05), 1),
    );
  }
  for (const u of [u0, u1])
    for (const side of [-1, 1] as const) {
      const a = at(u, side * V, eaveZ - 0.5);
      const b = at(u, 0, ridgeZ + 1.2);
      m.tube(a, b, 1.6, trim, { segments: 6 });
    }
  // The ridge cap: a rounded roll of darker tile along the top.
  m.tube(at(u0 - 1, 0, ridgeZ + 1.2), at(u1 + 1, 0, ridgeZ + 1.2), 2.6, mix(tile, 0x000000, 0.22), {
    segments: 10,
  });
}
