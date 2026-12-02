import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, ModelBuilder } from '../build';
import type { Model, Part } from '../model';
import { estimatePrint, optimiseModel } from './index';

let builder: ModelBuilder;
beforeAll(async () => {
  builder = new ModelBuilder(await loadKernel());
});
afterAll(() => builder.dispose());

const box = (over: Partial<Part>): Part => ({
  id: 'a',
  shape: 'box',
  size: [10, 10, 60],
  at: [0, 0, 0],
  colour: '#f97316',
  ...over,
});

describe('Optimise Model', () => {
  it('lays a tall free-standing part on its side, and it prints quicker', () => {
    const m: Model = { parts: [box({})] };
    const out = optimiseModel(builder.build(m), m)!;
    expect(out.turned).toBe(1);
    const after = estimatePrint(builder.build(out.model), out.model)!;
    expect(after.layers).toBeLessThan(out.before.layers);
    expect(after.minutes).toBeLessThan(out.before.minutes);
    const b = builder.build(out.model).bounds;
    expect(b.a!.min[2]).toBeCloseTo(0, 3);
  });

  it('sets a floating part on the plate, and leaves parts that touch (an assembly) as they are', () => {
    const m: Model = {
      parts: [
        box({ id: 'f', size: [20, 20, 10], at: [60, 0, 15] }),
        box({ id: 'base', size: [30, 30, 10], at: [0, 0, 0] }),
        box({ id: 'top', size: [10, 10, 40], at: [0, 0, 10], colour: '#3b82f6' }),
      ],
    };
    const out = optimiseModel(builder.build(m), m)!;
    expect(out.dropped).toBe(1);
    expect(out.turned).toBe(0);
    const by = Object.fromEntries(out.model.parts.map((p) => [p.id, p]));
    expect(by.f!.at[2]).toBeCloseTo(0);
    expect(by.top!.at).toEqual([0, 0, 10]);
    expect(by.base!.at).toEqual([0, 0, 0]);
  });

  it('leaves text floating over a plaque where it is: it is part of the design, not a part to drop', () => {
    const m: Model = {
      parts: [
        box({ id: 'plaque', size: [60, 20, 4] }),
        box({ id: 'words', size: [50, 10, 2], at: [0, 0, 6], colour: '#3b82f6' }),
      ],
    };
    expect(optimiseModel(builder.build(m), m)).toBeNull();
  });

  it('merges colours the eye barely tells apart, keeping the one used most', () => {
    const m: Model = {
      parts: [
        box({ id: 'a', size: [30, 30, 10] }),
        box({ id: 'b', size: [10, 10, 10], at: [50, 0, 0], colour: '#f5721a' }),
        box({ id: 'c', size: [10, 10, 10], at: [80, 0, 0], colour: '#3b82f6' }),
      ],
    };
    const out = optimiseModel(builder.build(m), m)!;
    expect(out.merged).toBe(1);
    expect(out.model.parts.map((p) => p.colour)).toEqual(['#f97316', '#f97316', '#3b82f6']);
  });

  it('changes nothing in a model already flat, on the plate and in distinct colours', () => {
    const m: Model = { parts: [box({ size: [40, 40, 5] })] };
    expect(optimiseModel(builder.build(m), m)).toBeNull();
  });
});
