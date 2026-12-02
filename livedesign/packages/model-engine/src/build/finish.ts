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
/** How deep a finish's grooves go and how far apart they are, mm (finishSettings). */
export type FinishSize = { depth: number; spacing: number };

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
    if (finish === 'knurled' || finish === 'twisted') {
      if (round) {
        const b = cs.bounds();
        return roundFinish(k, b.max[0] - b.min[0], b.max[1] - b.min[1], h, finish, size);
      }
      return Manifold.extrude(cs, h, 0, 0, [1, 1], true);
    }
    if (finish === 'smooth') return Manifold.extrude(cs, h, 0, 0, [1, 1], true);
    if (finish === 'ridged') {
      // Level grooves: the outline inset, with bands of the full outline round it, a band every 2 mm.
      const period = size.spacing;
      const depth = size.depth;
      const inset = keep(cs.offset(-depth, 'Round'));
      const solids: M[] = [keep(Manifold.extrude(inset, h, 0, 0, [1, 1], true))];
      const bands = Math.floor(h / period);
      const band = period / 2;
      const spare = h - bands * period + band;
      for (let i = 0; i < bands; i++) {
        const z = -h / 2 + spare / 2 + i * period;
        solids.push(keep(Manifold.extrude(cs, band, 0, 0, [1, 1], false).translate([0, 0, z])));
      }
      return Manifold.union(solids);
    }
    const wave = WAVES[finish];
    const waved = keep(waveOutline(k, cs, wave, size));
    return Manifold.extrude(waved, h, 0, 0, [1, 1], true);
  } finally {
    for (const o of owned) o.delete();
  }
}

// How far a groove's sides reach from its middle, as a share of one period: narrow V grooves, diamonds between.
const GROOVE = 0.3;
const groove = (t: number): number => {
  const f = t - Math.floor(t);
  return Math.max(0, 1 - Math.min(f, 1 - f) / GROOVE);
};

/** A round part's wall, `w` by `d` and `h` tall about its middle, with helical grooves cut in: both ways at 30 degrees
 *  (Knurled) or one way at 20 (Twisted), `size` deep and apart. Built as one mesh: a
 *  grid round and up the wall, closed by flat caps. The caller owns the result. */
export function roundFinish(
  k: ManifoldToplevel,
  w: number,
  d: number,
  h: number,
  finish: 'knurled' | 'twisted',
  size: FinishSize,
): M {
  const knurl = finish === 'knurled';
  const pitch = size.spacing;
  const depth = Math.min(size.depth, Math.min(w, d) / 4);
  const lean = Math.tan(((knurl ? 30 : 20) * Math.PI) / 180);
  const rx = w / 2;
  const ry = d / 2;
  const perimeter = Math.PI * (rx + ry);
  const around = Math.max(3, Math.round(perimeter / pitch));
  // Each groove's rise per turn: one helix climbs perimeter / lean for a whole turn.
  const climb = perimeter / lean;
  const cols = Math.min(720, Math.max(24, around * 6));
  const rows = Math.min(160, Math.max(2, Math.ceil(h / Math.min(h, pitch / lean / 6))));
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
        : knurl
          ? Math.max(groove(around * (turn + rise)), groove(around * (turn - rise)))
          : 0.5 + 0.5 * Math.cos(2 * Math.PI * around * (turn + rise));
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
