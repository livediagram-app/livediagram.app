import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, ModelBuilder } from '../build';
import type { Model, Part } from '../model';
import { export3mf, exportStl, paintCode, printedFloor, printedUnits } from './index';

let builder: ModelBuilder;
beforeAll(async () => {
  builder = new ModelBuilder(await loadKernel());
});
afterAll(() => builder.dispose());

const box = (over: Partial<Part> = {}): Part => ({
  id: 'a',
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});

describe('exports', () => {
  it('leaves lone holes out and finds the floor', () => {
    const built = builder.build({ parts: [box({ hole: true }), box({ id: 'b', at: [40, 0, 3] })] });
    expect(printedUnits(built)).toHaveLength(1);
    expect(printedFloor(built)).toBeCloseTo(3);
    expect(printedFloor(builder.build({ parts: [] }))).toBeNull();
  });

  it('writes a binary STL with every printed triangle', () => {
    const built = builder.build({ parts: [box(), box({ id: 'b', at: [40, 0, 0] })] });
    const stl = exportStl(built);
    const view = new DataView(stl.buffer);
    const tris = view.getUint32(80, true);
    expect(tris).toBe(24);
    expect(stl.byteLength).toBe(84 + tris * 50);
    // The first normal is a unit vector.
    expect(
      Math.hypot(view.getFloat32(84, true), view.getFloat32(88, true), view.getFloat32(92, true)),
    ).toBeCloseTo(1);
  });

  it('writes a 3MF with one object per unit and the colours painted when there are several', () => {
    const model: Model = {
      parts: [
        box({ id: 'a', group: 'g', name: 'Body & lid' }),
        box({ id: 'b', group: 'g', at: [10, 0, 10], colour: '#e5484d' }),
        box({ id: 'c', at: [60, 0, 0], colour: '#123456' }),
        box({ id: 'd', at: [90, 0, 0], hole: true }),
      ],
    };
    const files = export3mf(builder.build(model), model, 'Desk <Tidy>')!;
    expect(files.map((f) => f.name)).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      '3D/3dmodel.model',
    ]);
    const xml = new TextDecoder().decode(files[2]!.data);
    expect(xml).toContain('unit="millimeter"');
    expect(xml).toContain('<metadata name="Title">Desk &lt;Tidy&gt;</metadata>');
    expect(xml.match(/<object /g)).toHaveLength(2);
    expect(xml).toContain('name="Group 1"');
    expect(xml).toContain('<base name="Blue" displaycolor="#3B82F6FF"/>');
    expect(xml).toContain('<base name="Red" displaycolor="#E5484DFF"/>');
    expect(xml).toContain('<base name="#123456"');
    expect(xml).toContain('paint_color="4"');
    expect(xml).toContain('paint_color="8"');
    expect(xml).toContain('paint_color="0C"');
    expect(xml).not.toContain('PAINT');
  });

  it('writes each object watertight: one vertex a point, every edge shared by two triangles', () => {
    const model: Model = {
      parts: [
        box({ id: 'a', group: 'g' }),
        box({
          id: 'h',
          shape: 'cylinder',
          size: [8, 8, 30],
          at: [0, 0, -5],
          hole: true,
          group: 'g',
        }),
      ],
    };
    const xml = new TextDecoder().decode(export3mf(builder.build(model), model, 'T')!.at(-1)!.data);
    const verts = [...xml.matchAll(/<vertex ([^/]*)\/>/g)].map((m) => m[1]);
    expect(new Set(verts).size).toBe(verts.length);
    const edges = new Map<string, number>();
    for (const [, a, b, c] of xml.matchAll(/v1="(\d+)" v2="(\d+)" v3="(\d+)"/g))
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const) {
        const k = Number(u) < Number(v) ? `${u}-${v}` : `${v}-${u}`;
        edges.set(k, (edges.get(k) ?? 0) + 1);
      }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
  });

  it('paints nothing for one colour, and has nothing to export without a solid', () => {
    const model: Model = { parts: [box({ name: 'Cube' })] };
    const xml = new TextDecoder().decode(export3mf(builder.build(model), model, 'x')![2]!.data);
    expect(xml).not.toContain('paint_color');
    expect(xml).toContain('name="Cube"');
    const holes: Model = { parts: [box({ hole: true })] };
    expect(export3mf(builder.build(holes), holes, 'x')).toBeNull();
  });

  it('codes painted extruders as the slicers read them', () => {
    expect([1, 2, 3, 4, 5, 16].map(paintCode)).toEqual(['4', '8', '0C', '1C', '2C', 'DC']);
  });
});
