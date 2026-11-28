// The shapes the hairstyles made in code are built from (docs/specs/008-canvas/3d-engine.md "Characters", Hair): an
// indexed triangle list with shared corners, so its normals come out smooth, and a few low-poly primitives (a lumpy
// ball, a tapered tube, a cone, a hanging curtain of hair). Each works in the head's frame (hair-shapes.ts): the head a
// unit ball about the middle of the skull, x across, y toward the back, z up. Pure: no three.js.

export type V3 = [number, number, number];

/** A triangle list being built: corners shared by position, so normals are smooth across it. */
export class TriList {
  readonly positions: number[] = [];
  readonly index: number[] = [];
  private readonly ids = new Map<string, number>();

  /** The corner at `p`, shared with any corner already at the same point. */
  corner(p: V3): number {
    const k = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)},${Math.round(p[2] * 1e4)}`;
    let id = this.ids.get(k);
    if (id === undefined) {
      id = this.positions.length / 3;
      this.positions.push(p[0], p[1], p[2]);
      this.ids.set(k, id);
    }
    return id;
  }

  tri(a: number, b: number, c: number): void {
    if (a !== b && b !== c && a !== c) this.index.push(a, b, c);
  }

  get triangles(): number {
    return this.index.length / 3;
  }

  /** Adds another list's triangles. */
  add(o: TriList): void {
    const map: number[] = [];
    for (let i = 0; i < o.positions.length / 3; i++)
      map.push(
        this.corner([o.positions[i * 3]!, o.positions[i * 3 + 1]!, o.positions[i * 3 + 2]!]),
      );
    for (let i = 0; i < o.index.length; i += 3)
      this.tri(map[o.index[i]!]!, map[o.index[i + 1]!]!, map[o.index[i + 2]!]!);
  }
}

const len = (v: V3) => Math.hypot(v[0], v[1], v[2]);
const norm = (v: V3): V3 => {
  const l = len(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** A seeded stream of numbers in [0, 1), so every head of a style is drawn the same. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** `n` directions spread evenly over the sphere (a Fibonacci spiral). */
export function spread(n: number): V3[] {
  const out: V3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - z * z);
    out.push([Math.cos(golden * i) * r, Math.sin(golden * i) * r, z]);
  }
  return out;
}

/**
 * A ball about `c` with radii `r`, `seg` round and `rings` from pole to pole; `bump` (of a unit direction) swells its
 * radius by that fraction; `keep` (of the corner's place) drops the triangles it is false for at all three corners.
 */
export function ball(
  out: TriList,
  c: V3,
  r: V3,
  seg: number,
  rings: number,
  bump?: (d: V3) => number,
  keep?: (p: V3) => boolean,
): void {
  const pos: V3[][] = [];
  for (let i = 0; i <= rings; i++) {
    const th = (Math.PI * i) / rings;
    const prow: V3[] = [];
    for (let j = 0; j < seg; j++) {
      const ph = (2 * Math.PI * j) / seg;
      const d: V3 = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
      const k = 1 + (bump ? bump(d) : 0);
      const p: V3 = [c[0] + d[0] * r[0] * k, c[1] + d[1] * r[1] * k, c[2] + d[2] * r[2] * k];
      prow.push(p);
    }
    pos.push(prow);
  }
  const id = (i: number, j: number) => {
    const jj = ((j % seg) + seg) % seg;
    // The poles are one corner each.
    return out.corner(i === 0 ? pos[0]![0]! : i === rings ? pos[rings]![0]! : pos[i]![jj]!);
  };
  const p = (i: number, j: number) => pos[i]![((j % seg) + seg) % seg]!;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < seg; j++) {
      const quad: [number, number][] = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ];
      if (keep && !quad.some(([a, b]) => keep(p(a, b)))) continue;
      const [a, b, cc, d] = quad.map(([x, y]) => id(x, y)) as [number, number, number, number];
      out.tri(a, b, cc);
      out.tri(a, cc, d);
    }
}

/**
 * A round tube along a smooth path through `points`, its radius running through `radii` (one a point), closed at both
 * ends; `sides` round, `steps` along each stretch between points.
 */
export function tube(
  out: TriList,
  points: V3[],
  radii: number[],
  sides = 10,
  steps = 4,
  bump?: (along: number, round: number) => number,
): void {
  // Catmull-Rom through the points.
  const path: V3[] = [];
  const rad: number[] = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++)
    for (let s = 0; s < (i === n - 2 ? steps + 1 : steps); s++) {
      const t = s / steps;
      const p0 = points[Math.max(0, i - 1)]!;
      const p1 = points[i]!;
      const p2 = points[i + 1]!;
      const p3 = points[Math.min(n - 1, i + 2)]!;
      const q = [0, 1, 2].map((k) => {
        const a = p0[k]!;
        const b = p1[k]!;
        const c = p2[k]!;
        const d = p3[k]!;
        return (
          0.5 *
          (2 * b +
            (-a + c) * t +
            (2 * a - 5 * b + 4 * c - d) * t * t +
            (-a + 3 * b - 3 * c + d) * t * t * t)
        );
      }) as V3;
      path.push(q);
      rad.push(radii[i]! + (radii[i + 1]! - radii[i]!) * t);
    }
  let side: V3 = [1, 0, 0];
  const rings: number[][] = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(path.length - 1, i + 1)]!;
    const dir = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    // A frame that turns with the path (the last side, made square to the new direction).
    let up = cross(dir, side);
    if (len(up) < 1e-4) up = cross(dir, [0, 1, 0]);
    up = norm(up);
    side = norm(cross(up, dir));
    const ring: number[] = [];
    for (let j = 0; j < sides; j++) {
      const ang = (2 * Math.PI * j) / sides;
      const k = rad[i]! * (1 + (bump ? bump(i / (path.length - 1), ang) : 0));
      const c = Math.cos(ang) * k;
      const s = Math.sin(ang) * k;
      ring.push(
        out.corner([
          path[i]![0] + side[0] * c + up[0] * s,
          path[i]![1] + side[1] * c + up[1] * s,
          path[i]![2] + side[2] * c + up[2] * s,
        ]),
      );
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = rings[i]![j]!;
      const b = rings[i]![(j + 1) % sides]!;
      const c = rings[i + 1]![(j + 1) % sides]!;
      const d = rings[i + 1]![j]!;
      out.tri(a, b, c);
      out.tri(a, c, d);
    }
  // Capped at each end with a fan to its middle, facing out of the end.
  const first = out.corner(path[0]!);
  const last = out.corner(path[path.length - 1]!);
  const end = rings[rings.length - 1]!;
  for (let j = 0; j < sides; j++) {
    out.tri(first, rings[0]![(j + 1) % sides]!, rings[0]![j]!);
    out.tri(last, end[j]!, end[(j + 1) % sides]!);
  }
}

/** A cone from a round base about `base` (radius `r`) to `tip`, `sides` round. */
export function cone(out: TriList, base: V3, tip: V3, r: number, sides = 6): void {
  const dir = norm([tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]]);
  let a = cross(dir, [0, 0, 1]);
  if (len(a) < 1e-4) a = cross(dir, [1, 0, 0]);
  a = norm(a);
  const b = cross(dir, a);
  const t = out.corner(tip);
  const m = out.corner(base);
  const ring: number[] = [];
  for (let j = 0; j < sides; j++) {
    const ang = (2 * Math.PI * j) / sides;
    const c = Math.cos(ang) * r;
    const s = Math.sin(ang) * r;
    ring.push(
      out.corner([
        base[0] + a[0] * c + b[0] * s,
        base[1] + a[1] * c + b[1] * s,
        base[2] + a[2] * c + b[2] * s,
      ]),
    );
  }
  for (let j = 0; j < sides; j++) {
    out.tri(ring[j]!, ring[(j + 1) % sides]!, t);
    out.tri(ring[(j + 1) % sides]!, ring[j]!, m);
  }
}

/**
 * A curtain of hair hanging round the back and sides of the head, from `top` down to `bottom` (heights in the head's
 * frame), `thick` deep, closed along its edges. `around(z)` is how far round from the back it reaches at a height
 * (radians either side), `radius(z, a)` how far out it hangs at a height and angle from the back, `back(z)` how far it
 * is carried back there.
 */
export function curtain(
  out: TriList,
  o: {
    top: number;
    bottom: number;
    thick: number;
    around: (z: number) => number;
    radius: (z: number, a: number) => number;
    back?: (z: number) => number;
    across?: number;
    down?: number;
  },
): void {
  const nu = o.across ?? 16;
  const nv = o.down ?? 12;
  const grid = (inset: number) => {
    const g: number[][] = [];
    for (let i = 0; i <= nv; i++) {
      const z = o.top + ((o.bottom - o.top) * i) / nv;
      const reach = o.around(z);
      const row: number[] = [];
      for (let j = 0; j <= nu; j++) {
        const a = -reach + (2 * reach * j) / nu;
        const r = Math.max(0.05, o.radius(z, a) - inset);
        row.push(out.corner([Math.sin(a) * r, Math.cos(a) * r + (o.back?.(z) ?? 0), z]));
      }
      g.push(row);
    }
    return g;
  };
  const outer = grid(0);
  const inner = grid(o.thick);
  const quad = (a: number, b: number, c: number, d: number) => {
    out.tri(a, b, c);
    out.tri(a, c, d);
  };
  // Wound so each face looks out: the outer side away from the head, the inner toward it, the edges outward.
  for (let i = 0; i < nv; i++)
    for (let j = 0; j < nu; j++) {
      quad(outer[i]![j + 1]!, outer[i + 1]![j + 1]!, outer[i + 1]![j]!, outer[i]![j]!);
      quad(inner[i]![j]!, inner[i + 1]![j]!, inner[i + 1]![j + 1]!, inner[i]![j + 1]!);
    }
  // The edges: down each side, along the hem and along the top (which tucks under the cap).
  for (let i = 0; i < nv; i++) {
    quad(outer[i + 1]![0]!, inner[i + 1]![0]!, inner[i]![0]!, outer[i]![0]!);
    quad(outer[i]![nu]!, inner[i]![nu]!, inner[i + 1]![nu]!, outer[i + 1]![nu]!);
  }
  for (let j = 0; j < nu; j++) {
    quad(outer[nv]![j + 1]!, inner[nv]![j + 1]!, inner[nv]![j]!, outer[nv]![j]!);
    quad(outer[0]![j]!, inner[0]![j]!, inner[0]![j + 1]!, outer[0]![j + 1]!);
  }
}
