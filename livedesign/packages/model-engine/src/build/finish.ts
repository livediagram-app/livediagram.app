// A part's finish (docs/specs/032-model/model-pages.md "The Part panel"): a texture cut into the walls of a shape that
// stands straight up. Each is made from the shape's cross-section: its outline pushed inward along a wave and extruded
// (Ribbed, Fluted, Wavy), stacked bands of it and its inset (Ridged), or, on a round part, a wall of helical grooves both
// ways (Knurled) or one way (Twisted), made as a mesh of the round wall straight off. Inward only, so a part never grows past its size; top and bottom stay flat.
import type {
  CrossSection as CS,
  Manifold as M,
  ManifoldToplevel,
  SimplePolygon,
} from 'manifold-3d';
import type { FinishId } from '../model';

type Wave = (phase: number) => number;
/** How deep a finish's grooves go and how far apart they are, mm (finishSettings), and which way they run: upright,
 *  level, or slanted (a round part's alone). */
export type FinishSize = { depth: number; spacing: number; direction?: 'level' | 'slant' };

// Each wave's inward depth at a phase (0..1 along one period), 0 on the surface and 1 at the deepest.
const WAVES: Record<'ribbed' | 'fluted' | 'wavy', Wave> = {
  // Upright ribs with flat-bottomed grooves between.
  ribbed: (t) => Math.min(1, Math.max(0, 0.5 - 2 * Math.sin(2 * Math.PI * t))),
  // Round scallops meeting at sharp ridges.
  fluted: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
  wavy: (t) => 0.5 + 0.5 * Math.sin(2 * Math.PI * t),
};

// The most points one ring of a finished outline takes: a long outline gets a coarser step instead.
const RING_POINTS_MAX = 3000;

/** `cs`'s outline pushed inward along `wave`, `size.depth` deep, each ring holding a whole number of periods about
 *  `size.spacing` long. */
export function waveOutline(k: ManifoldToplevel, cs: CS, wave: Wave, size: FinishSize): CS {
  const rings: SimplePolygon[] = [];
  for (const ring of cs.toPolygons()) {
    const n = ring.length;
    if (n < 3) continue;
    const lens: number[] = [];
    let total = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % n]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      lens.push(len);
      total += len;
    }
    if (total <= 0) continue;
    const periods = Math.max(3, Math.round(total / size.spacing));
    const step = Math.max(total / RING_POINTS_MAX, total / periods / 10);
    const out: [number, number][] = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % n]!;
      const len = lens[i]!;
      if (len === 0) continue;
      // The outward normal from the material: the edge's right side, for manifold's counter-clockwise outer rings
      // and clockwise holes alike.
      const nx = (b[1] - a[1]) / len;
      const ny = -(b[0] - a[0]) / len;
      const pieces = Math.max(1, Math.ceil(len / step));
      for (let j = 0; j < pieces; j++) {
        const f = j / pieces;
        const phase = (((s + f * len) / total) * periods) % 1;
        const d = -size.depth * wave(phase);
        out.push([a[0] + (b[0] - a[0]) * f + nx * d, a[1] + (b[1] - a[1]) * f + ny * d]);
      }
      s += len;
    }
    rings.push(out);
  }
  return new k.CrossSection(rings, 'Positive');
}

/** `cs` extruded `h` tall about its middle, with finish `finish` cut into its walls. `round`: it is a circle's (a
 *  cylinder's or tube's), so the twisting finishes can take it. The caller owns the result. */
export function finishedPrism(
  k: ManifoldToplevel,
  cs: CS,
  h: number,
  finish: FinishId,
  round: boolean,
  size: FinishSize,
): M {
  const { Manifold } = k;
  const owned: (M | CS)[] = [];
  const keep = <T extends M | CS>(x: T): T => {
    owned.push(x);
    return x;
  };
  try {
    const b = cs.bounds();
    const [bw, bd] = [b.max[0] - b.min[0], b.max[1] - b.min[1]];
    if (finish === 'knurled' || finish === 'twisted') {
      if (!round) return Manifold.extrude(cs, h, 0, 0, [1, 1], true);
      return roundFinish(
        k,
        bw,
        bd,
        h,
        size,
        finish === 'knurled'
          ? { lean: 30, cut: (a, c) => Math.max(groove(a), groove(c)) }
          : { lean: 20, cut: (a) => 0.5 + 0.5 * Math.cos(2 * Math.PI * a) },
      );
    }
    if (finish === 'dimpled') {
      if (!round) return Manifold.extrude(cs, h, 0, 0, [1, 1], true);
      return roundFinish(k, bw, bd, h, size, {
        lean: 0,
        dense: true,
        cut: (a, _b, z) => dimple(a, z),
      });
    }
    if (finish === 'smooth') return Manifold.extrude(cs, h, 0, 0, [1, 1], true);
    const square: Wave = (t) => (t % 1 < 0.5 ? 1 : 0);
    if (finish === 'waffle') {
      // Grooves both ways: up the walls and round them, studs between.
      if (round)
        return roundFinish(k, bw, bd, h, size, {
          lean: 0,
          dense: true,
          cut: (a, _b, z) => Math.max(square(a - Math.floor(a)), square(z - Math.floor(z))),
        });
      // Bands up the part: studs (the outline grooved upright) between level grooves (the outline inset).
      // At most about 1,200 studs: a big part's are spaced wider, so it builds in a moment.
      const perimeter = 2 * (bw + bd);
      const cells = (perimeter / size.spacing) * (h / size.spacing);
      const spaced =
        cells > 1200 ? { ...size, spacing: size.spacing * Math.sqrt(cells / 1200) } : size;
      const studs = keep(waveOutline(k, cs, square, spaced));
      const inset = keep(cs.offset(-size.depth, 'Round'));
      const band = spaced.spacing / 2;
      const count = Math.max(1, Math.round(h / band));
      const tall = h / count;
      return Manifold.union(
        Array.from({ length: count }, (_, i) =>
          keep(
            Manifold.extrude(i % 2 ? inset : studs, tall + 1e-3, 0, 0, [1, 1], false).translate([
              0,
              0,
              -h / 2 + i * tall,
            ]),
          ),
        ),
      );
    }
    // Ridged and Stepped are level grooves of their own; the others run as asked.
    const wave: Wave =
      finish === 'ridged'
        ? square
        : finish === 'stepped'
          ? (t) => t - Math.floor(t)
          : WAVES[finish];
    const direction = finish === 'ridged' || finish === 'stepped' ? 'level' : size.direction;
    if (direction === 'slant' && round)
      return roundFinish(k, bw, bd, h, size, { lean: 30, cut: (a) => wave(a - Math.floor(a)) });
    // Round and level: the mesh, its depth by height alone, far quicker than slices of a round outline.
    if (direction === 'level' && round)
      return roundFinish(k, bw, bd, h, size, {
        lean: 0,
        cut: (_a, _b, z) => wave(z - Math.floor(z)),
      });
    if (direction === 'level') return levelFinish(k, cs, h, wave, size);
    const waved = keep(waveOutline(k, cs, wave, size));
    return Manifold.extrude(waved, h, 0, 0, [1, 1], true);
  } finally {
    for (const o of owned) o.delete();
  }
}

// The most points in a round part's grid when its cut varies both round and up: about twice as many triangles.
const GRID_MAX = 40_000;

// The most slices a level finish is cut in.
const LEVEL_SLICES_MAX = 320;

/** `cs` extruded `h` tall about its middle in level slices, each inset by `wave` at its height: grooves that run
 *  round the part. The slices share their outlines by depth, so a wave of a few steps makes a few outlines. */
function levelFinish(k: ManifoldToplevel, cs: CS, h: number, wave: Wave, size: FinishSize): M {
  const { Manifold } = k;
  const owned: (M | CS)[] = [];
  try {
    const periods = Math.max(1, Math.round(h / size.spacing));
    const perPeriod = Math.max(2, Math.min(8, Math.floor(LEVEL_SLICES_MAX / periods)));
    const count = periods * perPeriod;
    const tall = h / count;
    const outlines = new Map<number, CS>();
    const solids: M[] = [];
    const insetAt = (i: number) =>
      Math.round(size.depth * wave(((i + 0.5) / perPeriod) % 1) * 100) / 100;
    for (let i = 0; i < count;) {
      const inset = insetAt(i);
      // A run of slices at one depth is one slab (a square wave makes two a period).
      let run = 1;
      while (i + run < count && insetAt(i + run) === inset) run++;
      let ring = outlines.get(inset);
      if (!ring) {
        ring = inset > 0 ? cs.offset(-inset, 'Round') : cs.translate([0, 0]);
        owned.push(ring);
        outlines.set(inset, ring);
      }
      const slice = Manifold.extrude(ring, tall * run + 1e-3, 0, 0, [1, 1], false).translate([
        0,
        0,
        -h / 2 + i * tall,
      ]);
      solids.push(slice);
      owned.push(slice);
      i += run;
    }
    return Manifold.union(solids);
  } finally {
    for (const o of owned) o.delete();
  }
}

/** A dimple's depth (0 to 1) at `a` round and `z` up, both in spacings: round bowls on a staggered grid. */
function dimple(a: number, z: number): number {
  const row = Math.floor(z);
  const u = a + (row % 2) * 0.5;
  const du = u - Math.round(u);
  const dv = z - row - 0.5;
  const r = Math.hypot(du, dv) / 0.42;
  return r < 1 ? Math.sqrt(1 - r * r) : 0;
}

// How far a groove's sides reach from its middle, as a share of one period: narrow V grooves, diamonds between.
const GROOVE = 0.3;
const groove = (t: number): number => {
  const f = t - Math.floor(t);
  return Math.max(0, 1 - Math.min(f, 1 - f) / GROOVE);
};

/** A round part's wall, `w` by `d` and `h` tall about its middle, with helical grooves cut in, `size` deep and apart:
 *  `cut` says how deep (0 to 1) at a point, given its place along the grooves leaning one way and the other, `lean`
 *  degrees from upright (Knurled meets both ways; Twisted and a slanted finish follow one). Built as one mesh: a grid
 *  round and up the wall, closed by flat caps. The caller owns the result. */
export function roundFinish(
  k: ManifoldToplevel,
  w: number,
  d: number,
  h: number,
  size: FinishSize,
  // `z`: its place up the part in periods from the foot, for a level finish (`lean` 0).
  // `dense`: the cut varies round the part as well as up it (Waffle, Dimpled), so it takes as many columns as a lean.
  how: { lean: number; cut: (a: number, b: number, z: number) => number; dense?: boolean },
): M {
  const pitch = size.spacing;
  const depth = Math.min(size.depth, Math.min(w, d) / 4);
  const lean = Math.max(1e-6, Math.tan((how.lean * Math.PI) / 180));
  const level = how.lean === 0;
  const rx = w / 2;
  const ry = d / 2;
  const perimeter = Math.PI * (rx + ry);
  const around = Math.max(3, Math.round(perimeter / pitch));
  // Each groove's rise per turn: one helix climbs perimeter / lean for a whole turn.
  const climb = perimeter / lean;
  let cols = level && !how.dense ? 96 : Math.min(720, Math.max(24, around * 6));
  let rows = level
    ? Math.min(400, Math.max(2, Math.ceil((h / pitch) * 8)))
    : Math.min(160, Math.max(2, Math.ceil(h / Math.min(h, pitch / lean / 6))));
  // A grid that varies both ways (Waffle, Dimpled) is held to GRID_MAX points, coarsened evenly.
  if (how.dense && cols * rows > GRID_MAX) {
    const f = Math.sqrt(GRID_MAX / (cols * rows));
    cols = Math.max(24, Math.floor(cols * f));
    rows = Math.max(2, Math.floor(rows * f));
  }
  const vert = new Float32Array((cols * (rows + 1) + 2) * 3);
  let v = 0;
  for (let j = 0; j <= rows; j++) {
    const z = -h / 2 + (h * j) / rows;
    // The caps' rings are left round, so the top and bottom edges print clean.
    const edge = j === 0 || j === rows;
    for (let i = 0; i < cols; i++) {
      const a = (2 * Math.PI * i) / cols;
      const turn = i / cols;
      const rise = z / climb;
      const cut = edge
        ? 0
        : how.cut(around * (turn + rise), around * (turn - rise), (z + h / 2) / pitch);
      const k2 = 1 - (depth * cut) / Math.max(rx, ry);
      vert[v++] = Math.cos(a) * rx * k2;
      vert[v++] = Math.sin(a) * ry * k2;
      vert[v++] = z;
    }
  }
  const bottom = cols * (rows + 1);
  const top = bottom + 1;
  vert.set([0, 0, -h / 2, 0, 0, h / 2], bottom * 3);
  const tris = new Uint32Array((cols * rows * 2 + cols * 2) * 3);
  let t = 0;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * cols + i;
      const b = j * cols + ((i + 1) % cols);
      const c = a + cols;
      const e = b + cols;
      tris.set([a, b, e, a, e, c], t);
      t += 6;
    }
  for (let i = 0; i < cols; i++) {
    const n = (i + 1) % cols;
    tris.set([bottom, n, i, top, rows * cols + i, rows * cols + n], t);
    t += 6;
  }
  const mesh = new k.Mesh({ numProp: 3, vertProperties: vert, triVerts: tris });
  return new k.Manifold(mesh);
}

/** Finish `finish`'s grooves on a top whose outline is `cs`: lines across for Ribbed (half the spacing wide), Fluted
 *  (wider) and Twisted (on a slant), wavy lines for Wavy, rings following the outline in for Ridged, and a diamond
 *  grid for Knurled; clipped to the outline. The caller owns the result. */
export function topGrooves(k: ManifoldToplevel, cs: CS, finish: FinishId, size: FinishSize): CS {
  const { CrossSection } = k;
  const owned: CS[] = [];
  const keep = (x: CS): CS => {
    owned.push(x);
    return x;
  };
  try {
    const { spacing } = size;
    if (finish === 'dimpled') {
      // Round dimples on a staggered grid.
      const b = cs.bounds();
      const dots: CS[] = [];
      // At most about 900 dimples: past that, spaced wider.
      const fit = ((b.max[0] - b.min[0]) * (b.max[1] - b.min[1])) / (size.spacing ** 2 * 0.87);
      const spacing = fit > 900 ? size.spacing * Math.sqrt(fit / 900) : size.spacing;
      const r = spacing * 0.32;
      for (
        let y = b.min[1] + spacing / 2, row = 0;
        y < b.max[1] && dots.length < 4000;
        y += spacing * 0.87, row++
      )
        for (let x = b.min[0] + (row % 2 ? spacing : spacing / 2); x < b.max[0]; x += spacing)
          dots.push(keep(CrossSection.circle(r, 16).translate([x, y])));
      return keep(CrossSection.union(dots)).intersect(cs);
    }
    if (finish === 'ridged' || finish === 'stepped') {
      // Rings in from the edge: each band the outline's inset, less the next inset.
      const rings: CS[] = [];
      for (let i = 0; i < 200; i++) {
        const outer = keep(cs.offset(-(i * spacing + spacing / 2), 'Round'));
        if (outer.isEmpty()) break;
        rings.push(keep(outer.subtract(keep(cs.offset(-(i + 1) * spacing, 'Round')))));
      }
      return CrossSection.union(rings);
    }
    const b = cs.bounds();
    const cx = (b.min[0] + b.max[0]) / 2;
    const cy = (b.min[1] + b.max[1]) / 2;
    const reach = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1]) / 2 + spacing;
    const width = spacing * (finish === 'fluted' ? 0.65 : finish === 'knurled' ? 0.35 : 0.5);
    const amp = finish === 'wavy' ? spacing * 0.6 : 0;
    // Grooves across at `angle` degrees: a polygon each, a wavy one following a sine.
    const lines = (angle: number): SimplePolygon[] => {
      const a = (angle * Math.PI) / 180;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      const [vx, vy] = [-uy, ux];
      const out: SimplePolygon[] = [];
      const count = Math.min(400, Math.ceil(reach / spacing));
      const steps = amp ? Math.min(200, Math.ceil((2 * reach) / (spacing / 4))) : 1;
      for (let i = -count; i <= count; i++) {
        const top: [number, number][] = [];
        const bottom: [number, number][] = [];
        for (let j = 0; j <= steps; j++) {
          const t = -reach + (2 * reach * j) / steps;
          const off = i * spacing + amp * Math.sin((2 * Math.PI * t) / (spacing * 3));
          const at = (o: number): [number, number] => [cx + ux * t + vx * o, cy + uy * t + vy * o];
          top.push(at(off + width / 2));
          bottom.unshift(at(off - width / 2));
        }
        out.push([...bottom, ...top]);
      }
      return out;
    };
    const polys =
      finish === 'knurled'
        ? [...lines(45), ...lines(-45)]
        : finish === 'waffle'
          ? [...lines(0), ...lines(90)]
          : finish === 'twisted'
            ? lines(30)
            : lines(size.direction === 'level' ? 0 : size.direction === 'slant' ? 45 : 90);
    // NonZero: each groove fills whichever way round it winds.
    const pattern = keep(new CrossSection(polys, 'NonZero'));
    return pattern.intersect(cs);
  } finally {
    for (const o of owned) o.delete();
  }
}
