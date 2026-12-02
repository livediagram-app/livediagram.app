// Reading a mesh file someone imports (docs/specs/032-model/model-pages.md "Importing a file"): STL (binary or
// text), OBJ and 3MF, each into raw triangles in millimetres. A 3MF's build items each come back on their own, where
// the file put them; the others come back as one. Nothing here trusts the file: counts are checked against its
// length, indices against its vertices, and the triangles capped.
import { MESH_MAX_TRIANGLES, type RawMesh } from './mesh';

export type MeshFormat = 'stl' | 'obj' | '3mf';

/** Why a file could not be read, worded for the person importing it. */
export class MeshImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MeshImportError';
  }
}

const tooMany = () =>
  new MeshImportError(
    `That model has more than ${MESH_MAX_TRIANGLES.toLocaleString('en')} triangles. Simplify it in your slicer or modelling app, then import it again.`,
  );

/** The format a file name says, or null. */
export function meshFormatOf(name: string): MeshFormat | null {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return ext === 'stl' || ext === 'obj' || ext === '3mf' ? ext : null;
}

/** Reads a mesh file into its meshes. Throws MeshImportError when it cannot. */
export async function readMeshFile(bytes: Uint8Array, format: MeshFormat): Promise<RawMesh[]> {
  const meshes =
    format === 'stl'
      ? [readStl(bytes)]
      : format === 'obj'
        ? [readObj(new TextDecoder().decode(bytes))]
        : await read3mf(bytes);
  const kept = meshes.filter((m) => m.triangles.length > 0);
  if (!kept.length) throw new MeshImportError('That file holds no triangles to make a part from.');
  return kept;
}

// ---------- STL ----------

export function readStl(bytes: Uint8Array): RawMesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Binary: an 80-byte header, a count, then 50 bytes a triangle. A text STL starts "solid" and never fits that.
  if (bytes.length >= 84) {
    const n = view.getUint32(80, true);
    if (84 + n * 50 === bytes.length) {
      if (n > MESH_MAX_TRIANGLES) throw tooMany();
      const positions = new Float32Array(n * 9);
      for (let t = 0; t < n; t++) {
        const o = 84 + t * 50 + 12;
        for (let k = 0; k < 9; k++) positions[t * 9 + k] = view.getFloat32(o + k * 4, true);
      }
      return corners(positions);
    }
  }
  const text = new TextDecoder().decode(bytes);
  if (!/^\s*solid/i.test(text)) throw new MeshImportError('That STL file could not be read.');
  const out: number[] = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    out.push(Number(m[1]), Number(m[2]), Number(m[3]));
    if (out.length > MESH_MAX_TRIANGLES * 9) throw tooMany();
  }
  if (out.length % 9 !== 0 || out.some((v) => !Number.isFinite(v)))
    throw new MeshImportError('That STL file could not be read.');
  return corners(Float32Array.from(out));
}

// Each triangle's own three corners: welded later.
function corners(positions: Float32Array): RawMesh {
  const triangles = new Uint32Array(positions.length / 3);
  for (let i = 0; i < triangles.length; i++) triangles[i] = i;
  return { positions, triangles };
}

// ---------- OBJ ----------

export function readObj(text: string): RawMesh {
  const verts: number[] = [];
  const tris: number[] = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === 'v' && parts.length >= 4) {
      const xyz = parts.slice(1, 4).map(Number);
      if (xyz.some((v) => !Number.isFinite(v)))
        throw new MeshImportError('That OBJ file could not be read.');
      verts.push(...xyz);
    } else if (parts[0] === 'f' && parts.length >= 4) {
      const count = verts.length / 3;
      // "7", "7/1" or "7/1/3"; a negative index counts back from the last vertex so far.
      const ix = parts.slice(1).map((p) => {
        const n = parseInt(p.split('/')[0]!, 10);
        const i = n < 0 ? count + n : n - 1;
        if (!Number.isInteger(i) || i < 0 || i >= count)
          throw new MeshImportError('That OBJ file names a corner it does not have.');
        return i;
      });
      // A polygon as a fan of triangles.
      for (let k = 1; k + 1 < ix.length; k++) tris.push(ix[0]!, ix[k]!, ix[k + 1]!);
      if (tris.length > MESH_MAX_TRIANGLES * 3) throw tooMany();
    }
  }
  return { positions: Float32Array.from(verts), triangles: Uint32Array.from(tris) };
}

// ---------- 3MF ----------

// A 3MF is a zip: its central directory read from the end, each entry inflated as it is asked for.
type ZipEntry = { name: string; method: number; offset: number; size: number; raw: number };

function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65_535); i--)
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) throw new MeshImportError('That 3MF file could not be opened.');
  const count = view.getUint16(end + 10, true);
  let o = view.getUint32(end + 16, true);
  const out: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (o + 46 > bytes.length || view.getUint32(o, true) !== 0x02014b50)
      throw new MeshImportError('That 3MF file could not be opened.');
    const method = view.getUint16(o + 10, true);
    const size = view.getUint32(o + 20, true);
    const raw = view.getUint32(o + 24, true);
    const nameLen = view.getUint16(o + 28, true);
    const extra = view.getUint16(o + 30, true);
    const comment = view.getUint16(o + 32, true);
    const local = view.getUint32(o + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(o + 46, o + 46 + nameLen));
    out.push({ name, method, offset: local, size, raw });
    o += 46 + nameLen + extra + comment;
  }
  return out;
}

// The largest part file read: a 3MF of the most triangles allowed stays well under it.
const ZIP_PART_MAX = 200 * 1024 * 1024;

async function zipRead(bytes: Uint8Array, e: ZipEntry): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (e.raw > ZIP_PART_MAX) throw tooMany();
  const o = e.offset;
  if (o + 30 > bytes.length || view.getUint32(o, true) !== 0x04034b50)
    throw new MeshImportError('That 3MF file could not be opened.');
  const start = o + 30 + view.getUint16(o + 26, true) + view.getUint16(o + 28, true);
  const data = bytes.subarray(start, start + e.size);
  if (e.method === 0) return new TextDecoder().decode(data);
  if (e.method !== 8)
    throw new MeshImportError('That 3MF file is packed in a way it cannot be read.');
  const stream = new Response(data.slice()).body!.pipeThrough(
    new DecompressionStream('deflate-raw'),
  );
  return new Response(stream).text();
}

type Mat = number[]; // 3MF's 4x3: m00 m01 m02 m10 m11 m12 m20 m21 m22 m30 m31 m32
const IDENTITY: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

function readMat(attr: string | undefined): Mat {
  if (!attr) return IDENTITY;
  const n = attr.trim().split(/\s+/).map(Number);
  return n.length === 12 && n.every(Number.isFinite) ? n : IDENTITY;
}

// a then b: a point goes through a, then b.
function chain(a: Mat, b: Mat): Mat {
  const out: Mat = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++)
      out.push(
        a[r * 3]! * b[c]! +
          a[r * 3 + 1]! * b[3 + c]! +
          a[r * 3 + 2]! * b[6 + c]! +
          (r === 3 ? b[9 + c]! : 0),
      );
  return out;
}

const attrs = (tag: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const re = /([\w:]+)\s*=\s*"([^"]*)"/g;
  for (let m = re.exec(tag); m; m = re.exec(tag)) out[m[1]!.replace(/^.*:/, '')] = m[2]!;
  return out;
};

type ObjectDef =
  | { kind: 'mesh'; positions: number[]; triangles: number[]; name?: string }
  | { kind: 'components'; parts: { id: string; path?: string; mat: Mat }[]; name?: string };

const UNITS: Record<string, number> = {
  micron: 0.001,
  millimeter: 1,
  centimeter: 10,
  inch: 25.4,
  foot: 304.8,
  meter: 1000,
};

function readModelXml(xml: string): {
  objects: Map<string, ObjectDef>;
  build: { id: string; path?: string; mat: Mat }[];
  unit: number;
} {
  const objects = new Map<string, ObjectDef>();
  const unit = UNITS[attrs(/<model\b[^>]*>/.exec(xml)?.[0] ?? '').unit ?? 'millimeter'] ?? 1;
  const objRe = /<object\b([^>]*)>([\s\S]*?)<\/object>/g;
  let tris = 0;
  for (let m = objRe.exec(xml); m; m = objRe.exec(xml)) {
    const a = attrs(m[1]!);
    const body = m[2]!;
    if (!a.id) continue;
    if (/<mesh\b/.test(body)) {
      const positions: number[] = [];
      const triangles: number[] = [];
      const vRe = /<vertex\b([^>]*)\/?>/g;
      for (let v = vRe.exec(body); v; v = vRe.exec(body)) {
        const va = attrs(v[1]!);
        positions.push(Number(va.x), Number(va.y), Number(va.z));
      }
      const count = positions.length / 3;
      const tRe = /<triangle\b([^>]*)\/?>/g;
      for (let t = tRe.exec(body); t; t = tRe.exec(body)) {
        const ta = attrs(t[1]!);
        const ix = [Number(ta.v1), Number(ta.v2), Number(ta.v3)];
        if (ix.some((i) => !Number.isInteger(i) || i < 0 || i >= count))
          throw new MeshImportError('That 3MF file names a corner it does not have.');
        triangles.push(...ix);
        if (++tris > MESH_MAX_TRIANGLES) throw tooMany();
      }
      if (positions.some((v) => !Number.isFinite(v)))
        throw new MeshImportError('That 3MF file could not be read.');
      objects.set(a.id, {
        kind: 'mesh',
        positions,
        triangles,
        ...(a.name ? { name: a.name } : {}),
      });
    } else {
      const parts: { id: string; path?: string; mat: Mat }[] = [];
      const cRe = /<component\b([^>]*)\/?>/g;
      for (let c = cRe.exec(body); c; c = cRe.exec(body)) {
        const ca = attrs(c[1]!);
        if (ca.objectid)
          parts.push({
            id: ca.objectid,
            ...(ca.path ? { path: ca.path.replace(/^\//, '') } : {}),
            mat: readMat(ca.transform),
          });
      }
      objects.set(a.id, { kind: 'components', parts, ...(a.name ? { name: a.name } : {}) });
    }
  }
  const build: { id: string; path?: string; mat: Mat }[] = [];
  const iRe = /<item\b([^>]*)\/?>/g;
  const buildXml = /<build\b[^>]*>([\s\S]*?)<\/build>/.exec(xml)?.[1] ?? '';
  for (let i = iRe.exec(buildXml); i; i = iRe.exec(buildXml)) {
    const ia = attrs(i[1]!);
    if (ia.objectid)
      build.push({
        id: ia.objectid,
        ...(ia.path ? { path: ia.path.replace(/^\//, '') } : {}),
        mat: readMat(ia.transform),
      });
  }
  return { objects, build, unit };
}

export async function read3mf(bytes: Uint8Array): Promise<RawMesh[]> {
  const entries = zipEntries(bytes);
  const files = new Map<string, ReturnType<typeof readModelXml>>();
  const load = async (path: string) => {
    if (files.has(path)) return files.get(path)!;
    const e = entries.find((x) => x.name === path);
    if (!e) throw new MeshImportError('That 3MF file is missing a part it names.');
    const read = readModelXml(await zipRead(bytes, e));
    files.set(path, read);
    return read;
  };
  const root =
    entries.find((e) => /^3D\/3dmodel\.model$/i.test(e.name))?.name ??
    entries.find((e) => /\.model$/i.test(e.name))?.name;
  if (!root) throw new MeshImportError('That 3MF file holds no model.');
  const top = await load(root);
  let total = 0;
  // One object's triangles, through its components, moved by `mat`, into `out`.
  const flatten = async (
    path: string,
    id: string,
    mat: Mat,
    out: { p: number[]; t: number[] },
    depth: number,
  ): Promise<string | undefined> => {
    if (depth > 8) throw new MeshImportError('That 3MF file nests its parts too deep.');
    const file = await load(path);
    const def = file.objects.get(id);
    if (!def) throw new MeshImportError('That 3MF file is missing a part it names.');
    if (def.kind === 'mesh') {
      const base = out.p.length / 3;
      const k = file.unit;
      for (let i = 0; i < def.positions.length; i += 3) {
        const x = def.positions[i]! * k;
        const y = def.positions[i + 1]! * k;
        const z = def.positions[i + 2]! * k;
        out.p.push(
          x * mat[0]! + y * mat[3]! + z * mat[6]! + mat[9]! * top.unit,
          x * mat[1]! + y * mat[4]! + z * mat[7]! + mat[10]! * top.unit,
          x * mat[2]! + y * mat[5]! + z * mat[8]! + mat[11]! * top.unit,
        );
      }
      for (const t of def.triangles) out.t.push(base + t);
      total += def.triangles.length / 3;
      if (total > MESH_MAX_TRIANGLES) throw tooMany();
      return def.name;
    }
    for (const c of def.parts)
      await flatten(c.path ?? path, c.id, chain(c.mat, mat), out, depth + 1);
    return def.name;
  };
  const meshes: RawMesh[] = [];
  for (const item of top.build) {
    const out = { p: [] as number[], t: [] as number[] };
    const name = await flatten(item.path ?? root, item.id, item.mat, out, 0);
    meshes.push({
      positions: Float32Array.from(out.p),
      triangles: Uint32Array.from(out.t),
      ...(name ? { name } : {}),
    });
  }
  return meshes;
}
