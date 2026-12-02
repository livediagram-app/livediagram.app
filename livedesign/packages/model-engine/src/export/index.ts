// The files a slicer opens (docs/specs/032-model/model-pages.md "Exports"): a model's built solids as 3MF (one object
// per group or lone solid, each triangle's colour kept) or binary STL (one mesh, no colour). Holes alone are left
// out. Pure: the caller zips the 3MF's files (@liveworkspace/workbench zip-writer) and downloads the bytes.
import type { BuiltMesh, BuiltModel } from '../build';
import { MODEL_PALETTE, type Model } from '../model';
import { partName } from '../model';

/** The units a print takes: every built unit that is not a hole alone and has triangles. */
export function printedUnits(built: BuiltModel) {
  return built.units.filter((u): u is typeof u & { mesh: BuiltMesh } => !u.hole && !!u.mesh);
}

/** The lowest point of what prints, mm (the plate is 0); null when nothing prints. */
export function printedFloor(built: BuiltModel): number | null {
  let min = Infinity;
  for (const u of printedUnits(built))
    for (let i = 2; i < u.mesh.positions.length; i += 3) min = Math.min(min, u.mesh.positions[i]!);
  return Number.isFinite(min) ? min : null;
}

/** Binary STL of every printed unit as one mesh. */
export function exportStl(built: BuiltModel): Uint8Array<ArrayBuffer> {
  const units = printedUnits(built);
  const tris = units.reduce((n, u) => n + u.mesh.indices.length / 3, 0);
  const buf = new ArrayBuffer(84 + tris * 50);
  const view = new DataView(buf);
  const header = new TextEncoder().encode('livedesign 3D model');
  new Uint8Array(buf, 0, 80).set(header);
  view.setUint32(80, tris, true);
  let o = 84;
  for (const u of units) {
    const { positions: p, indices: ix } = u.mesh;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t]! * 3;
      const b = ix[t + 1]! * 3;
      const c = ix[t + 2]! * 3;
      const ux = p[b]! - p[a]!;
      const uy = p[b + 1]! - p[a + 1]!;
      const uz = p[b + 2]! - p[a + 2]!;
      const vx = p[c]! - p[a]!;
      const vy = p[c + 1]! - p[a + 1]!;
      const vz = p[c + 2]! - p[a + 2]!;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      for (const v of [nx, ny, nz]) {
        view.setFloat32(o, v, true);
        o += 4;
      }
      for (const i of [a, b, c])
        for (let k = 0; k < 3; k++) {
          view.setFloat32(o, p[i + k]!, true);
          o += 4;
        }
      view.setUint16(o, 0, true);
      o += 2;
    }
  }
  return new Uint8Array(buf);
}

const xml = (s: string) =>
  s.replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!,
  );

// A whole triangle in extruder `n` (1-based), as Bambu Studio and PrusaSlicer write a painted triangle: the state in
// the low nibble's top two bits for 1 and 2, else 3 (0xC) and the state less three in the next nibble.
export function paintCode(n: number): string {
  if (n < 3) return (n << 2).toString(16).toUpperCase();
  return `${(n - 3).toString(16).toUpperCase()}C`;
}

const colourName = (hex: string) =>
  MODEL_PALETTE.find((c) => c.hex === hex.toLowerCase())?.name ?? hex.toUpperCase();

const num = (v: number) => {
  const r = Math.round(v * 1e4) / 1e4;
  return Object.is(r, -0) ? '0' : String(r);
};

/** The 3MF package's files: one object per printed unit, named after its parts, with each triangle's colour as a
 *  base material (and, where the model has more than one colour, as the slicers' painted extruder, the colours
 *  numbered in the order they first appear). Null when nothing prints. */
export function export3mf(
  built: BuiltModel,
  model: Model,
  title: string,
): { name: string; data: Uint8Array }[] | null {
  const units = printedUnits(built);
  if (units.length === 0) return null;
  const partsById = new Map(model.parts.map((p) => [p.id, p]));
  const colours: string[] = [];
  const colourIndex = (hex: string) => {
    let i = colours.indexOf(hex);
    if (i < 0) {
      colours.push(hex);
      i = colours.length - 1;
    }
    return i;
  };
  const objects: string[] = [];
  units.forEach((u, n) => {
    const { positions: p, indices: ix, triPart, parts } = u.mesh;
    const triColour = Array.from(triPart, (i) =>
      colourIndex(partsById.get(parts[i]!)?.colour ?? '#9ca3af'),
    );
    const first = partsById.get(parts[0]!);
    const name = u.group ? `Group ${n + 1}` : first ? partName(first) : `Part ${n + 1}`;
    // The view's mesh splits a vertex at each sharp edge (one normal a face); a slicer wants one vertex a point, or it
    // reads the edges as open. Welded by the written coordinates, so what is one point in the file is one vertex.
    const verts: string[] = [];
    const at = new Map<string, number>();
    const weld = new Uint32Array(p.length / 3);
    for (let i = 0; i < p.length; i += 3) {
      const key = `x="${num(p[i]!)}" y="${num(p[i + 1]!)}" z="${num(p[i + 2]!)}"`;
      let v = at.get(key);
      if (v === undefined) {
        v = verts.length;
        at.set(key, v);
        verts.push(`<vertex ${key}/>`);
      }
      weld[i / 3] = v;
    }
    const tris: string[] = [];
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c3] = [weld[ix[t]!]!, weld[ix[t + 1]!]!, weld[ix[t + 2]!]!];
      // A triangle welded to a sliver has no area to print.
      if (a === b || b === c3 || a === c3) continue;
      const c = triColour[t / 3]!;
      tris.push(`<triangle v1="${a}" v2="${b}" v3="${c3}" p1="${c}" PAINT${c}/>`);
    }
    objects.push(
      `<object id="${n + 2}" type="model" name="${xml(name)}" pid="1" pindex="${triColour[0] ?? 0}"><mesh><vertices>${verts.join('')}</vertices><triangles>${tris.join('')}</triangles></mesh></object>`,
    );
  });
  const paint = colours.length > 1;
  const body = objects
    .join('\n')
    .replace(/ PAINT(\d+)\//g, (_, c: string) =>
      paint ? ` paint_color="${paintCode(Number(c) + 1)}"/` : '/',
    );
  const materials = colours
    .map((hex) => `<base name="${xml(colourName(hex))}" displaycolor="${hex.toUpperCase()}FF"/>`)
    .join('');
  const items = units.map((_, n) => `<item objectid="${n + 2}"/>`).join('');
  const model3d = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${xml(title)}</metadata>
<metadata name="Application">livedesign</metadata>
<resources>
<basematerials id="1">${materials}</basematerials>
${body}
</resources>
<build>${items}</build>
</model>`;
  const enc = new TextEncoder();
  return [
    {
      name: '[Content_Types].xml',
      data: enc.encode(
        '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
      ),
    },
    {
      name: '_rels/.rels',
      data: enc.encode(
        '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
      ),
    },
    { name: '3D/3dmodel.model', data: enc.encode(model3d) },
  ];
}
