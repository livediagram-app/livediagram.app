import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, ModelBuilder } from '../build';
import type { Model, Part } from '../model';
import { estimatePrint } from './index';

let builder: ModelBuilder;
beforeAll(async () => {
  builder = new ModelBuilder(await loadKernel());
});
afterAll(() => builder.dispose());

const box = (over: Partial<Part>): Part => ({
  id: 'a',
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#f97316',
  ...over,
});

describe('the print estimate', () => {
  it('puts a 20 mm cube near what a slicer says (about 4 g and a quarter hour)', () => {
    const m: Model = { parts: [box({})] };
    const e = estimatePrint(builder.build(m), m, { infill: 0.15, pricePerKg: 20 })!;
    expect(e.grams).toBeGreaterThan(3);
    expect(e.grams).toBeLessThan(5);
    expect(e.minutes).toBeGreaterThan(10);
    expect(e.minutes).toBeLessThan(30);
    expect(e.changes).toBe(0);
    expect(e.cost).toBeCloseTo((e.grams * 20) / 1000);
    expect(e.layers).toBe(100);
  });

  it('splits the filament by colour, counts colour changes where layers share colours, and leaves holes out', () => {
    const m: Model = {
      parts: [
        box({ id: 'a', size: [40, 40, 10] }),
        box({ id: 'b', at: [30, 0, 0], size: [10, 10, 10], colour: '#3b82f6' }),
        box({ id: 'h', at: [0, 0, 0], size: [5, 5, 30], hole: true, group: 'g' }),
      ],
    };
    const e = estimatePrint(builder.build(m), m)!;
    expect(e.colours.map((c) => c.colour)).toEqual(['#f97316', '#3b82f6']);
    expect(e.colours[0]!.grams).toBeGreaterThan(e.colours[1]!.grams);
    expect(e.changes).toBe(50);
    expect(e.purgeGrams).toBeCloseTo(12.5);
    const more = estimatePrint(builder.build(m), m, { infill: 1, pricePerKg: 20 })!;
    expect(more.grams).toBeGreaterThan(e.grams);
  });

  it('counts a change where one colour is stacked on another', () => {
    const m: Model = {
      parts: [
        box({ id: 'a', size: [20, 20, 10] }),
        box({ id: 'b', at: [0, 0, 10], size: [20, 20, 10], colour: '#3b82f6' }),
      ],
    };
    expect(estimatePrint(builder.build(m), m)!.changes).toBe(1);
  });

  it('has nothing to say without a solid', () => {
    const m: Model = { parts: [box({ hole: true })] };
    expect(estimatePrint(builder.build(m), m)).toBeNull();
  });
});
