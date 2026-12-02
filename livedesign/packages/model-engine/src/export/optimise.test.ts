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

  it('leaves raised details as they are: their shape is the design', () => {
    const m: Model = {
      parts: [
        box({ id: 'plaque', size: [80, 30, 4] }),
        box({
          id: 'words',
          shape: 'outline',
          size: [30, 10, 4],
          at: [-15, 0, 3],
          colour: '#3b82f6',
          outline: {
            contours: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
            ],
            fill: 'nonzero',
          },
        }),
        box({ id: 'rim', size: [10, 10, 2.3], at: [25, 0, 3], colour: '#3b82f6' }),
        box({ id: 'knob', size: [10, 10, 2.1], at: [25, 12, 3.5], colour: '#e5484d' }),
      ],
    };
    // Shapes are the design's: raised details keep their height (nothing here to lay flat, set down or merge).
    const before = builder.build(m).bounds;
    const out = optimiseModel(builder.build(m), m);
    const after = builder.build(out?.model ?? m).bounds;
    expect(after.words!.max[2]).toBeCloseTo(before.words!.max[2], 3);
    expect(after.knob!.max[2]).toBeCloseTo(before.knob!.max[2], 3);
  });

  it('never lays down a solid with a hole in it, and sets the hole down with it', () => {
    const m: Model = {
      parts: [
        box({ id: 'tall', size: [10, 10, 40], at: [0, 0, 5], colour: '#3b82f6' }),
        { ...box({ id: 'hole', size: [4, 4, 40], at: [0, 0, 5], colour: '#9ca3af' }), hole: true },
      ],
    };
    const out = optimiseModel(builder.build(m), m)!;
    expect(out.turned).toBe(0);
    const tall = out.model.parts.find((p) => p.id === 'tall')!;
    const hole = out.model.parts.find((p) => p.id === 'hole')!;
    expect(tall.turn).toBeUndefined();
    expect(tall.at[2]).toBeCloseTo(0);
    expect(hole.at[2]).toBeCloseTo(0);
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
