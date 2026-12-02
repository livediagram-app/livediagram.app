import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, meshIsSolid, ModelBuilder, type Kernel } from './build/index';
import {
  decodeMesh,
  encodeMesh,
  fitMesh,
  MESH_MAX_TRIANGLES,
  modelBlobIdsOf,
  weld,
  type RawMesh,
} from './mesh';
import { MeshImportError, meshFormatOf, readMeshFile, readObj, readStl } from './import';
import { parsePart } from './parse';

// A 10 x 20 x 30 mm box from (0,0,0), as the twelve triangles a file would hold, each with its own corners.
const BOX: [number, number, number][][] = (() => {
  const c = (x: number, y: number, z: number): [number, number, number] => [x * 10, y * 20, z * 30];
  const q = (a: number[], b: number[], cc: number[], d: number[]) => [
    [
      c(...(a as [number, number, number])),
      c(...(b as [number, number, number])),
      c(...(cc as [number, number, number])),
    ],
    [
      c(...(a as [number, number, number])),
      c(...(cc as [number, number, number])),
      c(...(d as [number, number, number])),
    ],
  ];
  return [
    ...q([0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]),
    ...q([0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]),
    ...q([0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]),
    ...q([0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]),
    ...q([0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]),
    ...q([1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]),
  ];
})();

function binaryStl(tris: [number, number, number][][]): Uint8Array {
  const out = new Uint8Array(84 + tris.length * 50);
  const v = new DataView(out.buffer);
  v.setUint32(80, tris.length, true);
  tris.forEach((t, i) =>
    t.flat().forEach((n, k) => v.setFloat32(84 + i * 50 + 12 + k * 4, n, true)),
  );
  return out;
}

const asciiStl = (tris: [number, number, number][][]) =>
  new TextEncoder().encode(
    `solid box\n${tris
      .map(
        (t) =>
          `facet normal 0 0 0\nouter loop\n${t.map((p) => `vertex ${p.join(' ')}`).join('\n')}\nendloop\nendfacet`,
      )
      .join('\n')}\nendsolid box\n`,
  );

// A zip of stored (not packed) files: what a 3MF is.
function zip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = enc.encode(name);
    const data = enc.encode(text);
    const local = new Uint8Array(30 + n.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, n.length, true);
    local.set(n, 30);
    local.set(data, 30 + n.length);
    const central = new Uint8Array(46 + n.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, n.length, true);
    cv.setUint32(42, offset, true);
    central.set(n, 46);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const dir = centrals.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(10, centrals.length, true);
  ev.setUint32(12, dir, true);
  ev.setUint32(16, offset, true);
  const all = [...locals, ...centrals, end];
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
  let o = 0;
  for (const a of all) {
    out.set(a, o);
    o += a.length;
  }
  return out;
}

const boxModelXml = (
  unit = 'millimeter',
  build = '<item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 0 0"/><item objectid="1"/>',
) => {
  const w = weld(readStl(binaryStl(BOX)));
  const verts = [];
  for (let i = 0; i < w.positions.length; i += 3)
    verts.push(
      `<vertex x="${w.positions[i]}" y="${w.positions[i + 1]}" z="${w.positions[i + 2]}"/>`,
    );
  const tris = [];
  for (let i = 0; i < w.triangles.length; i += 3)
    tris.push(
      `<triangle v1="${w.triangles[i]}" v2="${w.triangles[i + 1]}" v3="${w.triangles[i + 2]}"/>`,
    );
  return `<?xml version="1.0"?><model unit="${unit}" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" name="Box" type="model"><mesh><vertices>${verts.join('')}</vertices><triangles>${tris.join('')}</triangles></mesh></object></resources><build>${build}</build></model>`;
};

const span = (m: RawMesh) => {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3]!, m.positions[i]!);
    hi[i % 3] = Math.max(hi[i % 3]!, m.positions[i]!);
  }
  return { lo, hi };
};

let k: Kernel;
beforeAll(async () => {
  k = await loadKernel();
});

describe('reading mesh files', () => {
  it('knows the formats by name', () => {
    expect(meshFormatOf('Benchy.STL')).toBe('stl');
    expect(meshFormatOf('a.obj')).toBe('obj');
    expect(meshFormatOf('plate.3mf')).toBe('3mf');
    expect(meshFormatOf('a.step')).toBeNull();
  });

  it('reads a binary and a text STL to the same welded solid', () => {
    for (const bytes of [binaryStl(BOX), asciiStl(BOX)]) {
      const w = weld(readStl(bytes));
      expect(w.positions.length / 3).toBe(8);
      expect(w.triangles.length / 3).toBe(12);
      expect(meshIsSolid(k, fitMesh(w).data)).toBe(true);
    }
  });

  it('reads an OBJ, polygons fanned into triangles and negative indices counted back', () => {
    const obj = readObj(
      'v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3 4\nf -4/1 -3/1 -2/1\n# a comment\n',
    );
    expect(Array.from(obj.triangles)).toEqual([0, 1, 2, 0, 2, 3, 0, 1, 2]);
    expect(() => readObj('v 0 0 0\nf 1 2 3\n')).toThrow(MeshImportError);
  });

  it('reads a 3MF: each build item on its own, moved where the file put it, in millimetres', async () => {
    const meshes = await readMeshFile(zip({ '3D/3dmodel.model': boxModelXml() }), '3mf');
    expect(meshes).toHaveLength(2);
    expect(meshes[0]!.name).toBe('Box');
    expect(span(meshes[0]!).lo[0]).toBeCloseTo(100);
    expect(span(meshes[1]!).hi).toEqual([10, 20, 30]);
    const cm = await readMeshFile(
      zip({ '3D/3dmodel.model': boxModelXml('centimeter', '<item objectid="1"/>') }),
      '3mf',
    );
    expect(span(cm[0]!).hi).toEqual([100, 200, 300]);
  });

  it('follows a 3MF object made of components in another of its files', async () => {
    const root = `<model unit="millimeter"><resources><object id="5" type="model"><components><component objectid="1" path="/3D/Objects/box.model" transform="1 0 0 0 1 0 0 0 1 0 0 5"/></components></object></resources><build><item objectid="5"/></build></model>`;
    const meshes = await readMeshFile(
      zip({
        '3D/3dmodel.model': root,
        '3D/Objects/box.model': boxModelXml('millimeter', ''),
      }),
      '3mf',
    );
    expect(meshes).toHaveLength(1);
    expect(span(meshes[0]!).lo[2]).toBeCloseTo(5);
  });

  it('reads a packed 3MF', async () => {
    const xml = new TextEncoder().encode(boxModelXml());
    const packed = new Uint8Array(
      await new Response(
        new Response(xml).body!.pipeThrough(new CompressionStream('deflate-raw')),
      ).arrayBuffer(),
    );
    // The stored zip, its entry swapped for the packed bytes and marked deflated.
    const name = new TextEncoder().encode('3D/3dmodel.model');
    const local = new Uint8Array(30 + name.length + packed.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, 8, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(packed, 30 + name.length);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(20, packed.length, true);
    cv.setUint32(24, xml.length, true);
    cv.setUint16(28, name.length, true);
    central.set(name, 46);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(10, 1, true);
    ev.setUint32(16, local.length, true);
    const file = new Uint8Array(local.length + central.length + end.length);
    file.set(local);
    file.set(central, local.length);
    file.set(end, local.length + central.length);
    expect(await readMeshFile(file, '3mf')).toHaveLength(2);
  });

  it('refuses what it cannot read, and a mesh past the cap', async () => {
    await expect(readMeshFile(new TextEncoder().encode('hello'), 'stl')).rejects.toThrow(
      MeshImportError,
    );
    await expect(readMeshFile(new Uint8Array(40), '3mf')).rejects.toThrow(MeshImportError);
    const huge = new Uint8Array(84);
    new DataView(huge.buffer).setUint32(80, MESH_MAX_TRIANGLES + 1, true);
    const big = new Uint8Array(84 + (MESH_MAX_TRIANGLES + 1) * 50);
    big.set(huge);
    expect(() => readStl(big)).toThrow(/more than/);
  });
});

describe('stored meshes', () => {
  it('round-trip, fitted to the unit box, and give back their size', () => {
    const { data, size, centre } = fitMesh(weld(readStl(binaryStl(BOX))));
    expect(size).toEqual([10, 20, 30]);
    expect(centre).toEqual([5, 10, 15]);
    const back = decodeMesh(encodeMesh(data))!;
    expect(Array.from(back.triangles)).toEqual(Array.from(data.triangles));
    expect(Math.max(...back.positions)).toBeCloseTo(0.5);
  });

  it('refuse bytes that are not one, or name a corner they lack', () => {
    expect(decodeMesh(new Uint8Array(40))).toBeNull();
    const bytes = encodeMesh({
      positions: new Float32Array(9),
      triangles: Uint32Array.from([0, 1, 3]),
    });
    expect(decodeMesh(bytes)).toBeNull();
  });

  it('tells an open surface from a solid', () => {
    const open = weld(readStl(binaryStl(BOX.slice(0, 10))));
    expect(meshIsSolid(k, fitMesh(open).data)).toBe(false);
  });

  it('are named by the part, kept by the tab, and built at the part’s size once loaded', () => {
    const id = 'AAAAAAAAAAAAAAAAAAAAAA';
    expect(
      parsePart({ id: 'm', shape: 'mesh', size: [10, 20, 30], at: [0, 0, 0], colour: '#000000' }),
    ).toBeUndefined();
    const part = parsePart({
      id: 'm',
      shape: 'mesh',
      mesh: id,
      size: [40, 20, 30],
      at: [0, 0, 0],
      colour: '#000000',
    })!;
    expect(part.mesh).toBe(id);
    expect([...modelBlobIdsOf({ models: { p1: { parts: [part] } } })]).toEqual([id]);
    const builder = new ModelBuilder(k);
    try {
      expect(builder.build({ parts: [part] }).units).toHaveLength(0);
      builder.setMesh(id, fitMesh(weld(readStl(binaryStl(BOX)))).data);
      const built = builder.build({ parts: [part] });
      const b = built.bounds.m!;
      expect(b.max[0] - b.min[0]).toBeCloseTo(40);
      expect(b.min[2]).toBeCloseTo(0);
    } finally {
      builder.dispose();
    }
  });
});

afterAll(() => undefined);
