// An imported mesh (docs/specs/032-model/model-pages.md "Importing a file"): the triangles of an STL, OBJ or 3MF,
// welded, fitted to the unit box about the origin (as every shape is built about its centre, then sized), and kept in
// the design's blob store under the id a mesh part names. The bytes: an 8-byte magic, the vertex and triangle counts
// (little-endian u32), the vertices (x, y, z as f32, each from -0.5 to 0.5) and the triangles (three u32 vertex
// indices each).
import type { Model, Part, Vec3 } from './model';
import { modelsOf } from './parse';

/** The content type a mesh is stored under. */
export const MESH_BLOB_TYPE = 'model/x-livedesign-mesh';
/** The first bytes of every stored mesh: "LDMESH1" and a newline. */
export const MESH_MAGIC = [0x4c, 0x44, 0x4d, 0x45, 0x53, 0x48, 0x31, 0x0a] as const;
/** The most triangles one imported part keeps: enough for a detailed print, small enough to build and cut quickly. */
export const MESH_MAX_TRIANGLES = 300_000;

/** A mesh in its unit box: vertex positions and triangles by vertex index. */
export type MeshData = { positions: Float32Array; triangles: Uint32Array };

/** Triangles as read from a file, in millimetres. */
export type RawMesh = { positions: Float32Array; triangles: Uint32Array; name?: string };

const HEAD = 16;

/** Whether `bytes` start as a stored mesh does. */
export const isMeshBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= HEAD && MESH_MAGIC.every((b, i) => bytes[i] === b);

export function encodeMesh(m: MeshData): Uint8Array {
  const verts = m.positions.length / 3;
  const tris = m.triangles.length / 3;
  const out = new Uint8Array(HEAD + verts * 12 + tris * 12);
  out.set(MESH_MAGIC, 0);
  const view = new DataView(out.buffer);
  view.setUint32(8, verts, true);
  view.setUint32(12, tris, true);
  let o = HEAD;
  for (let i = 0; i < m.positions.length; i++, o += 4) view.setFloat32(o, m.positions[i]!, true);
  for (let i = 0; i < m.triangles.length; i++, o += 4) view.setUint32(o, m.triangles[i]!, true);
  return out;
}

/** A stored mesh read back, or null when the bytes are not one (or name a vertex that is not there). */
export function decodeMesh(bytes: Uint8Array): MeshData | null {
  if (!isMeshBytes(bytes)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const verts = view.getUint32(8, true);
  const tris = view.getUint32(12, true);
  if (tris === 0 || tris > MESH_MAX_TRIANGLES || bytes.length !== HEAD + verts * 12 + tris * 12)
    return null;
  const positions = new Float32Array(verts * 3);
  const triangles = new Uint32Array(tris * 3);
  let o = HEAD;
  for (let i = 0; i < positions.length; i++, o += 4) {
    const v = view.getFloat32(o, true);
    if (!Number.isFinite(v)) return null;
    positions[i] = v;
  }
  for (let i = 0; i < triangles.length; i++, o += 4) {
    const t = view.getUint32(o, true);
    if (t >= verts) return null;
    triangles[i] = t;
  }
  return { positions, triangles };
}

/** Each corner of the same point (to a thousandth of a millimetre) made one vertex, and triangles with two corners
 *  the same dropped: a file that repeats its corners (STL always does) becomes one closed surface. */
export function weld(raw: RawMesh): RawMesh {
  const at = new Map<string, number>();
  const positions: number[] = [];
  const remap = new Uint32Array(raw.positions.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const x = raw.positions[i * 3]!;
    const y = raw.positions[i * 3 + 1]!;
    const z = raw.positions[i * 3 + 2]!;
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    let v = at.get(key);
    if (v === undefined) {
      v = positions.length / 3;
      at.set(key, v);
      positions.push(x, y, z);
    }
    remap[i] = v;
  }
  const triangles: number[] = [];
  for (let t = 0; t < raw.triangles.length; t += 3) {
    const a = remap[raw.triangles[t]!]!;
    const b = remap[raw.triangles[t + 1]!]!;
    const c = remap[raw.triangles[t + 2]!]!;
    if (a !== b && b !== c && a !== c) triangles.push(a, b, c);
  }
  return {
    positions: Float32Array.from(positions),
    triangles: Uint32Array.from(triangles),
    ...(raw.name ? { name: raw.name } : {}),
  };
}

/** A raw mesh's bounds, mm. */
export function rawBounds(raw: RawMesh): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < raw.positions.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const v = raw.positions[i + k]!;
      if (v < min[k]!) min[k] = v;
      if (v > max[k]!) max[k] = v;
    }
  return { min, max };
}

/** The mesh fitted to the unit box about the origin, and the size (mm) that gives it back its own; a flat side
 *  keeps a sliver of thickness so it can still be sized. */
export function fitMesh(raw: RawMesh): { data: MeshData; size: Vec3; centre: Vec3 } {
  const { min, max } = rawBounds(raw);
  const size = [0, 1, 2].map((k) => Math.max(0.1, max[k]! - min[k]!)) as Vec3;
  const centre = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2) as Vec3;
  const positions = new Float32Array(raw.positions.length);
  for (let i = 0; i < positions.length; i++) {
    const k = i % 3;
    positions[i] = (raw.positions[i]! - centre[k]!) / size[k]!;
  }
  return { data: { positions, triangles: raw.triangles.slice() }, size, centre };
}

const MESH_ID = /^[A-Za-z0-9_-]{22}$/;
/** Whether `v` is a stored mesh's id (a blob id: the first 16 bytes of its SHA-256, base64url). */
export const isMeshId = (v: unknown): v is string => typeof v === 'string' && MESH_ID.test(v);

/** The meshes a model's parts name. */
export function meshIdsOf(model: Model): Set<string> {
  const out = new Set<string>();
  for (const p of model.parts) if (p.shape === 'mesh' && p.mesh) out.add(p.mesh);
  return out;
}

/** Every mesh a tab's model pages name: the blobs the design's sweep keeps for them, and a copy carries. */
export function modelBlobIdsOf(tab: { models?: unknown } | undefined): Set<string> {
  const out = new Set<string>();
  for (const m of Object.values(modelsOf(tab))) for (const id of meshIdsOf(m)) out.add(id);
  return out;
}

/** Whether a part is an imported mesh. */
export const isMeshPart = (p: Pick<Part, 'shape'>): boolean => p.shape === 'mesh';
