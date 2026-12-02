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

  it('slims raised text to 1.2 mm over its base, and evens raised parts within half a millimetre', () => {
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
    const out = optimiseModel(builder.build(m), m)!;
    expect(out.slimmed).toBe(1);
    const built = builder.build(out.model).bounds;
    // The words' top 1.2 mm over the plaque's (4 mm).
    expect(built.words!.max[2]).toBeCloseTo(5.2, 1);
    // The rim (top 5.3) and knob (top 5.6) are within 0.5 mm: both at the rim's.
    expect(built.knob!.max[2]).toBeCloseTo(built.rim!.max[2], 1);
    expect(out.evened).toBeGreaterThanOrEqual(1);
    const before = out.before;
    const after = estimatePrint(builder.build(out.model), out.model)!;
    expect(after.grams).toBeLessThan(before.grams);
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
