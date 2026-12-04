// The model's solids (docs/specs/032-model/model-pages.md "Parts, holes and groups"), built by the manifold kernel so
// everything shown and exported is a closed solid: each part's shape about its centre, placed, and each group's
// solids united with its holes cut out, its surface remembering which part each triangle came from (for colours
// and for picking). The builder keeps what it built until a part changes, so an edit rebuilds only what it touched.
import Module from 'manifold-3d';
import type { CrossSection as CS, Manifold as M, ManifoldToplevel } from 'manifold-3d';
import { partMatrix, type Box3 } from '../geometry';
import {
  SMOOTH_SIDES,
  finishSettings,
  finishesOf,
  type PartFinish,
  type Model,
  type Part,
} from '../model';
import { finishedPrism, topGrooves } from './finish';
import type { MeshData } from '../mesh';

export type Kernel = ManifoldToplevel;

let loading: Promise<Kernel> | null = null;

/** The manifold kernel, loaded once. `wasmUrl` is where its .wasm is served (the editor's bundled asset); absent, the
 *  module finds it beside itself (node, the tests). */
export function loadKernel(wasmUrl?: string): Promise<Kernel> {
  loading ??= Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined).then((k) => {
    k.setup();
    return k;
  });
  return loading;
}

/** One mesh: positions (x, y, z per vertex, mm), normals beside them, triangles by vertex index, and each triangle's
 *  part (an index into `parts`). */
export type BuiltMesh = {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  triPart: Uint16Array;
  parts: string[];
};

/** What one unit of the model builds to: a group's united solid, or a part alone. */
export type BuiltUnit = {
  // The group's id, or the lone part's.
  key: string;
  group: boolean;
  // A lone hole, or a group of holes only: shown see-through, never exported.
  hole: boolean;
  mesh: BuiltMesh | null;
};

export type BuiltModel = {
  units: BuiltUnit[];
  // Each part's own solid's exact bounds.
  bounds: Record<string, Box3>;
};

// A part's shape settings and size: what its unplaced solid depends on.
function shapeKey(p: Part): string {
  return JSON.stringify([
    p.shape,
    p.size,
    p.radius,
    p.sides,
    p.top,
    p.wall,
    p.thickness,
    p.outline,
    p.mesh,
    p.finishes,
  ]);
}

const placedKey = (p: Part) => JSON.stringify([shapeKey(p), p.at, p.turn]);

// A regular polygon of `n` sides fitted to the unit square about the origin, a flat side to the front for even n.
function fittedPolygon(n: number): [number, number][] {
  const pts: [number, number][] = [];
  const offset = n % 2 === 0 ? Math.PI / n : Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const a = offset + (2 * Math.PI * i) / n;
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const sx = Math.max(...xs) - Math.min(...xs);
  const sy = Math.max(...ys) - Math.min(...ys);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return pts.map(([x, y]) => [(x - cx) / sx, (y - cy) / sy]);
}

/** A part's solid about its centre, unplaced. The caller owns it (and deletes it). A mesh part takes its triangles
 *  from `mesh`. */
export function shapeSolid(k: Kernel, p: Part, mesh?: MeshData): M {
  const [w, d, h] = p.size;
  const { Manifold, CrossSection } = k;
  const owned: (M | CS)[] = [];
  const keep = <T extends M | CS>(x: T): T => {
    owned.push(x);
    return x;
  };
  try {
    const finishes = finishesOf(p);
    if (finishes.length) return finishedSolid(k, p, finishes);
    switch (p.shape) {
      case 'box': {
        const r = p.radius ?? 0;
        // A wall: open at the top, its sides and floor `wall` mm thick (an Open Box, a Tray).
        if (p.wall) {
          const wall = Math.min(p.wall, Math.min(w, d) / 2 - 0.05, h - 0.05);
          // Rounded below and up the corners, cut flat on top: rounding the rim would eat its height.
          const outer = keep(
            r > 0
              ? keep(
                  shapeSolid(k, { ...p, wall: undefined, size: [w, d, h + r] }).translate([
                    0,
                    0,
                    r / 2,
                  ]),
                ).intersect(keep(Manifold.cube([w, d, h], true)))
              : Manifold.cube([w, d, h], true),
          );
          // The inside follows the outside's corners, rounded `wall` less, so the wall is even all round; it runs
          // past the top, so the top stays open.
          const ri = Math.max(0, r - wall);
          const inner = keep(
            shapeSolid(k, {
              ...p,
              wall: undefined,
              radius: ri,
              size: [w - 2 * wall, d - 2 * wall, 2 * (h - wall)],
            }).translate([0, 0, wall - h / 2 + (h - wall)]),
          );
          return outer.subtract(inner);
        }
        if (r <= 0) return Manifold.cube([w, d, h], true);
        // The hull of a sphere at each corner, inset by the radius: every edge rounded.
        const s = keep(Manifold.sphere(r, 24));
        const corners: M[] = [];
        for (const x of [-1, 1])
          for (const y of [-1, 1])
            for (const z of [-1, 1])
              corners.push(keep(s.translate([x * (w / 2 - r), y * (d / 2 - r), z * (h / 2 - r)])));
        return Manifold.hull(corners);
      }
      case 'cylinder':
      case 'cone':
      case 'pyramid': {
        const n = p.sides ?? (p.shape === 'pyramid' ? 4 : SMOOTH_SIDES);
        const top = p.shape === 'cylinder' ? 1 : p.shape === 'cone' ? (p.top ?? 0) : 0;
        const base = keep(new CrossSection(fittedPolygon(n)).scale([w, d]));
        return Manifold.extrude(base, h, 0, 0, [top, top], true);
      }
      case 'sphere':
        return keep(Manifold.sphere(0.5, 48)).scale([w, d, h]);
      case 'wedge': {
        // A ramp down from the left (-X) top edge to the right (+X) bottom edge.
        const pts: [number, number, number][] = [];
        for (const y of [-d / 2, d / 2])
          pts.push([-w / 2, y, -h / 2], [w / 2, y, -h / 2], [-w / 2, y, h / 2]);
        return Manifold.hull(pts);
      }
      case 'torus': {
        const t = Math.min(p.thickness ?? 3, w / 2);
        const rt = t / 2;
        const ring = keep(CrossSection.circle(rt, 32).translate([w / 2 - rt, 0]));
        const solid = keep(Manifold.revolve(ring, SMOOTH_SIDES));
        return solid.scale([1, d / w, h / t]);
      }
      case 'tube': {
        const wall = Math.min(p.wall ?? 2, Math.min(w, d) / 2 - 0.05);
        const outer = keep(new CrossSection(fittedPolygon(SMOOTH_SIDES)).scale([w, d]));
        const inner = keep(
          new CrossSection(fittedPolygon(SMOOTH_SIDES)).scale([w - 2 * wall, d - 2 * wall]),
        );
        return Manifold.extrude(keep(outer.subtract(inner)), h, 0, 0, [1, 1], true);
      }
      case 'text':
      case 'outline': {
        const contours = p.outline?.contours ?? [];
        const flat = keep(
          new CrossSection(
            contours.map((ring) =>
              ring.map(([x, y]) => [(x - 0.5) * w, (y - 0.5) * d] as [number, number]),
            ),
            p.outline?.fill === 'evenodd' ? 'EvenOdd' : 'NonZero',
          ),
        );
        return Manifold.extrude(flat, h, 0, 0, [1, 1], true);
      }
      case 'mesh': {
        if (!mesh) return Manifold.cube([w, d, h], true);
        return keep(meshManifold(k, mesh)).scale([w, d, h]);
      }
      default:
        return Manifold.cube([w, d, h], true);
    }
  } finally {
    for (const o of owned) o.delete();
  }
}

/** A part with a finish (finish.ts), about its centre: its cross-section's walls textured, a hollow's inside plain. */
// The most grooves a side finish stacked with another keeps along its run (finishedSolid).
const STACK_GROOVES = 60;

function finishedSolid(k: Kernel, p: Part, finishes: readonly PartFinish[]): M {
  const [w, d, h] = p.size;
  const { Manifold, CrossSection } = k;
  const owned: (M | CS)[] = [];
  const keep = <T extends M | CS>(x: T): T => {
    owned.push(x);
    return x;
  };
  const sides = finishes.filter((f) => f.on === 'sides');
  const tops = finishes.filter((f) => f.on === 'top');
  // The walls: the outline stood up `h`, each side finish cut in; several cut together (each keeps what all keep).
  const walls = (cs: CS, round: boolean): M => {
    if (!sides.length) return finishedPrism(k, cs, h, 'smooth', round, { depth: 0, spacing: 1 });
    // Stacked, each is cut whole and then met with the others: on a big part each keeps to at most STACK_GROOVES
    // grooves round it and up it, spaced wider past that, so the meeting stays quick.
    const each = sides.map((f) => {
      const size = finishSettings(p, f);
      if (sides.length > 1) {
        const run = f.direction === 'level' ? h : 2 * (w + d);
        size.spacing = Math.max(size.spacing, run / STACK_GROOVES);
      }
      return finishedPrism(k, cs, h, f.kind, round, size);
    });
    if (each.length === 1) return each[0]!;
    for (const m of each) keep(m);
    return Manifold.intersection(each);
  };
  try {
    // The part's outline from above, and its solid with the walls finished.
    let cs: CS;
    let body: M;
    switch (p.shape) {
      case 'box': {
        const r = Math.min(p.radius ?? 0, w / 2 - 0.05, d / 2 - 0.05);
        const square = keep(
          CrossSection.square([w - 2 * Math.max(0, r), d - 2 * Math.max(0, r)], true),
        );
        cs = r > 0 ? keep(square.offset(r, 'Round', 2, 32)) : square;
        body = keep(walls(cs, false));
        if (p.wall) {
          const wall = Math.min(p.wall, Math.min(w, d) / 2 - 0.05, h - 0.05);
          // Its upright corners rounded `wall` less than the outside's, so the wall is even all round.
          const ri = Math.max(0, r - wall);
          const plan = keep(
            CrossSection.square([w - 2 * wall - 2 * ri, d - 2 * wall - 2 * ri], true),
          );
          const inside = ri > 0 ? keep(plan.offset(ri, 'Round', 2, 32)) : plan;
          const inner = keep(
            Manifold.extrude(inside, h, 0, 0, [1, 1], true).translate([0, 0, wall]),
          );
          body = keep(body.subtract(inner));
        }
        break;
      }
      case 'cylinder': {
        cs = keep(new CrossSection(fittedPolygon(p.sides ?? SMOOTH_SIDES)).scale([w, d]));
        body = keep(walls(cs, true));
        break;
      }
      case 'tube': {
        const wall = Math.min(p.wall ?? 2, Math.min(w, d) / 2 - 0.05);
        cs = keep(new CrossSection(fittedPolygon(SMOOTH_SIDES)).scale([w, d]));
        const outer = keep(walls(cs, true));
        const hole = keep(
          new CrossSection(fittedPolygon(SMOOTH_SIDES)).scale([w - 2 * wall, d - 2 * wall]),
        );
        body = keep(outer.subtract(keep(Manifold.extrude(hole, h + 1, 0, 0, [1, 1], true))));
        break;
      }
      default: {
        const contours = p.outline?.contours ?? [];
        cs = keep(
          new CrossSection(
            contours.map((ring) =>
              ring.map(([x, y]) => [(x - 0.5) * w, (y - 0.5) * d] as [number, number]),
            ),
            p.outline?.fill === 'evenodd' ? 'EvenOdd' : 'NonZero',
          ),
        );
        body = keep(walls(cs, false));
      }
    }
    // Each top finish's grooves, cut down from the top.
    for (const f of tops) {
      const size = finishSettings(p, f);
      const grooves = keep(topGrooves(k, cs, f.kind, size));
      if (grooves.isEmpty()) continue;
      const depth = Math.min(size.depth, h / 2);
      const cut = keep(Manifold.extrude(grooves, depth + 0.5, 0, 0, [1, 1], false));
      body = keep(body.subtract(keep(cut.translate([0, 0, h / 2 - depth]))));
    }
    return body.translate([0, 0, 0]);
  } finally {
    for (const o of owned) o.delete();
  }
}

/** A stored mesh as a solid, in its unit box. Throws when its triangles do not close round a solid. */
export function meshManifold(k: Kernel, data: MeshData): M {
  const mesh = new k.Mesh({
    numProp: 3,
    vertProperties: data.positions,
    triVerts: data.triangles,
  });
  mesh.merge();
  const solid = new k.Manifold(mesh);
  if (solid.status() !== 'NoError' || solid.isEmpty()) {
    solid.delete();
    throw new Error('not a closed solid');
  }
  return solid;
}

/** Whether a mesh's triangles close round a solid that can be printed and cut (meshManifold builds it). */
export function meshIsSolid(k: Kernel, data: MeshData): boolean {
  try {
    meshManifold(k, data).delete();
    return true;
  } catch {
    return false;
  }
}

function meshOf(m: M, parts: string[], originals: Map<number, number>): BuiltMesh | null {
  // Manifold counts the normal's index among the properties after x, y, z: 0 puts it right after them.
  const withNormals = m.calculateNormals(0, 35);
  try {
    const mesh = withNormals.getMesh(0);
    const tris = mesh.triVerts.length / 3;
    if (tris === 0) return null;
    const n = mesh.numProp;
    const verts = mesh.vertProperties.length / n;
    const positions = new Float32Array(verts * 3);
    const normals = new Float32Array(verts * 3);
    for (let i = 0; i < verts; i++) {
      positions[i * 3] = mesh.vertProperties[i * n]!;
      positions[i * 3 + 1] = mesh.vertProperties[i * n + 1]!;
      positions[i * 3 + 2] = mesh.vertProperties[i * n + 2]!;
      normals[i * 3] = mesh.vertProperties[i * n + 3]!;
      normals[i * 3 + 1] = mesh.vertProperties[i * n + 4]!;
      normals[i * 3 + 2] = mesh.vertProperties[i * n + 5]!;
    }
    const triPart = new Uint16Array(tris);
    const runIndex = mesh.runIndex;
    const runOriginalID = (mesh as unknown as { runOriginalID: Uint32Array }).runOriginalID;
    for (let r = 0; r < runOriginalID.length; r++) {
      const part = originals.get(runOriginalID[r]!) ?? 0;
      triPart.fill(part, runIndex[r]! / 3, runIndex[r + 1]! / 3);
    }
    return { positions, normals, indices: new Uint32Array(mesh.triVerts), triPart, parts };
  } finally {
    withNormals.delete();
  }
}

/** A hole leaves its walls in the solid it cuts: those faces take that solid's part (its colour, its object), not the
 *  hole's, so a cut prints in the solid's filament. The solid is the smallest whose bounds hold the face's centre;
 *  failing that, the nearest. */
export function giveCutsTheirSolid(
  mesh: BuiltMesh,
  isHole: (partIndex: number) => boolean,
  solids: readonly { i: number; box: Box3 }[],
): void {
  if (!solids.length) return;
  const { positions: p, indices: ix, triPart } = mesh;
  const vol = (b: Box3) => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
  const bySize = [...solids].sort((a, b) => vol(a.box) - vol(b.box));
  const E = 1e-3;
  for (let t = 0; t < triPart.length; t++) {
    if (!isHole(triPart[t]!)) continue;
    const c = [0, 1, 2].map(
      (k) => (p[ix[t * 3]! * 3 + k]! + p[ix[t * 3 + 1]! * 3 + k]! + p[ix[t * 3 + 2]! * 3 + k]!) / 3,
    );
    let best = bySize.find(({ box }) =>
      c.every((v, k) => v >= box.min[k]! - E && v <= box.max[k]! + E),
    );
    if (!best) {
      let far = Infinity;
      for (const s of bySize) {
        const d = c.reduce(
          (sum, v, k) => sum + Math.max(0, s.box.min[k]! - v, v - s.box.max[k]!) ** 2,
          0,
        );
        if (d < far) [far, best] = [d, s];
      }
    }
    triPart[t] = best!.i;
  }
}

type Placed = { key: string; solid: M; id: number };

/** Builds models, keeping each part's solid and each unit's mesh until it changes. `dispose` lets every solid go. */
export class ModelBuilder {
  private shapes = new Map<string, M>();
  private placed = new Map<string, Placed>();
  private units = new Map<string, { key: string; unit: BuiltUnit }>();

  private readonly k: Kernel;

  constructor(k: Kernel) {
    this.k = k;
  }

  // Imported meshes by id, loaded by the editor (setMesh) before a part naming one builds.
  private meshes = new Map<string, MeshData>();

  /** Hands the builder a stored mesh's triangles; a part naming it builds from the next build on. */
  setMesh(id: string, data: MeshData): void {
    this.meshes.set(id, data);
  }

  /** Whether a mesh's triangles close round a solid this builder can print and cut. */
  isSolid(data: MeshData): boolean {
    return meshIsSolid(this.k, data);
  }

  /** Whether the builder holds a mesh's triangles. */
  hasMesh(id: string): boolean {
    return this.meshes.has(id);
  }

  private shape(p: Part): M {
    const key = shapeKey(p);
    let s = this.shapes.get(key);
    if (!s) {
      s = shapeSolid(this.k, p, p.mesh ? this.meshes.get(p.mesh) : undefined);
      this.shapes.set(key, s);
    }
    return s;
  }

  private place(p: Part): Placed {
    const key = placedKey(p);
    const had = this.placed.get(p.id);
    if (had && had.key === key) return had;
    had?.solid.delete();
    const moved = this.shape(p).transform(partMatrix(p) as never);
    const solid = moved.asOriginal();
    moved.delete();
    const placed = { key, solid, id: solid.originalID() };
    this.placed.set(p.id, placed);
    return placed;
  }

  build(model: Model): BuiltModel {
    const { Manifold } = this.k;
    const bounds: Record<string, Box3> = {};
    const groups = new Map<string, Part[]>();
    const order: { key: string; group: boolean }[] = [];
    for (const p of model.parts) {
      // Text waiting for its outline builds nothing yet.
      if (p.shape === 'text' && !p.outline) continue;
      // An imported mesh waiting for its triangles, the same.
      if (p.shape === 'mesh' && !(p.mesh && this.meshes.has(p.mesh))) continue;
      const key = p.group ?? p.id;
      if (!groups.has(key)) {
        groups.set(key, []);
        order.push({ key, group: !!p.group });
      }
      groups.get(key)!.push(p);
    }
    const units: BuiltUnit[] = [];
    const liveUnits = new Set<string>();
    for (const { key, group } of order) {
      const parts = groups.get(key)!;
      const placed = parts.map((p) => this.place(p));
      parts.forEach((p, i) => {
        const b = placed[i]!.solid.boundingBox();
        bounds[p.id] = { min: [...b.min] as Box3['min'], max: [...b.max] as Box3['max'] };
      });
      const unitKey = parts.map((p, i) => `${p.id}:${p.hole ? 1 : 0}:${placed[i]!.key}`).join('|');
      liveUnits.add(key);
      const cached = this.units.get(key);
      if (cached && cached.key === unitKey) {
        units.push(cached.unit);
        continue;
      }
      const ids = parts.map((p) => p.id);
      const originals = new Map(placed.map((pl, i) => [pl.id, i]));
      const solids = placed.filter((_, i) => !parts[i]!.hole).map((pl) => pl.solid);
      const holes = placed.filter((_, i) => parts[i]!.hole).map((pl) => pl.solid);
      let unit: BuiltUnit;
      if (!group || solids.length === 0) {
        // Alone (or a group of holes only): each part's own solid, side by side.
        const all =
          parts.length === 1 ? placed[0]!.solid : Manifold.compose(placed.map((pl) => pl.solid));
        unit = {
          key,
          group,
          hole: parts.every((p) => p.hole),
          mesh: meshOf(all, ids, originals),
        };
        if (all !== placed[0]!.solid) all.delete();
      } else {
        const joined = solids.length === 1 ? solids[0]! : Manifold.union(solids);
        let result = joined;
        if (holes.length > 0) {
          const cut = holes.length === 1 ? holes[0]! : Manifold.union(holes);
          result = Manifold.difference(joined, cut);
          if (cut !== holes[0]) cut.delete();
        }
        const mesh = meshOf(result, ids, originals);
        if (mesh && holes.length > 0) {
          const solidBoxes = parts.flatMap((p, i) => (p.hole ? [] : [{ i, box: bounds[p.id]! }]));
          giveCutsTheirSolid(mesh, (i) => parts[i]!.hole === true, solidBoxes);
        }
        unit = { key, group, hole: false, mesh };
        if (result !== joined) result.delete();
        if (joined !== solids[0]) joined.delete();
      }
      this.units.set(key, { key: unitKey, unit });
      units.push(unit);
    }
    // Let go of what the model no longer holds.
    const liveParts = new Set(model.parts.map((p) => p.id));
    for (const [id, pl] of this.placed)
      if (!liveParts.has(id)) {
        pl.solid.delete();
        this.placed.delete(id);
      }
    for (const key of this.units.keys()) if (!liveUnits.has(key)) this.units.delete(key);
    const liveShapes = new Set(model.parts.map(shapeKey));
    for (const [key, s] of this.shapes)
      if (!liveShapes.has(key)) {
        s.delete();
        this.shapes.delete(key);
      }
    return { units, bounds };
  }

  dispose(): void {
    for (const pl of this.placed.values()) pl.solid.delete();
    for (const s of this.shapes.values()) s.delete();
    this.placed.clear();
    this.shapes.clear();
    this.units.clear();
  }
}
