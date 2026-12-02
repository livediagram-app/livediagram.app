import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, shapeSolid, type Kernel } from './index';
import {
  FINISHES,
  finishSettings,
  takesFinish,
  type FinishId,
  type Part,
  type PartFinish,
} from '../model';
import { parsePart } from '../parse';
import { outlineFromPaths } from '../outline';

let k: Kernel;
beforeAll(async () => {
  k = await loadKernel();
});

const part = (over: Partial<Part>): Part => ({
  id: 'a',
  shape: 'box',
  size: [40, 30, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});
const letters = outlineFromPaths([{ d: 'M0 0 H10 V10 H0 Z M2 2 V8 H8 V2 Z' }])!.outline;
const SHAPES: Partial<Part>[] = [
  { shape: 'box' },
  { shape: 'box', wall: 2 },
  { shape: 'cylinder' },
  { shape: 'tube', wall: 3 },
  { shape: 'text', outline: letters },
];
const finishes = Object.keys(FINISHES) as FinishId[];
const on = (kind: PartFinish['kind'], more: Partial<PartFinish> = {}): Pick<Part, 'finishes'> => ({
  finishes: [{ kind, on: 'sides', ...more }],
});

function measure(p: Part) {
  const m = shapeSolid(k, p);
  try {
    const b = m.boundingBox();
    return {
      ok: m.status() === 'NoError' && !m.isEmpty(),
      volume: m.volume(),
      size: [0, 1, 2].map((i) => b.max[i]! - b.min[i]!),
    };
  } finally {
    m.delete();
  }
}

// docs/specs/032-model/model-pages.md "The Part panel": Finish.
describe('finishes', () => {
  it('cuts every finish a shape takes into a closed solid, inward only, its height kept', () => {
    for (const s of SHAPES) {
      const smooth = measure(part(s));
      for (const finish of finishes) {
        if (!takesFinish(part(s), finish) || finish === 'smooth') continue;
        const p = part({ ...s, ...on(finish) });
        const m = measure(p);
        expect(m.ok, `${s.shape} ${finish}`).toBe(true);
        expect(m.volume, `${s.shape} ${finish}`).toBeLessThan(smooth.volume);
        expect(m.volume, `${s.shape} ${finish}`).toBeGreaterThan(smooth.volume * 0.6);
        for (const i of [0, 1, 2])
          expect(m.size[i]!, `${s.shape} ${finish}`).toBeLessThanOrEqual(smooth.size[i]! + 0.01);
        expect(m.size[2]).toBeCloseTo(smooth.size[2]!, 1);
      }
    }
  });

  it('cuts deeper and closer as Depth and Spacing say, within their limits', () => {
    const at = (more: Partial<PartFinish>) =>
      measure(part({ shape: 'cylinder', ...on('ribbed', more) })).volume;
    expect(at({ depth: 2 })).toBeLessThan(at({}));
    expect(at({ depth: 2, spacing: 10 })).not.toBeCloseTo(at({ depth: 2 }), 0);
    expect(finishSettings(part({}), { kind: 'ribbed' })).toEqual({ depth: 0.8, spacing: 3 });
    expect(finishSettings(part({ size: [4, 4, 4] }), { kind: 'ribbed', depth: 5 }).depth).toBe(1);
    const base = { id: 'a', size: [10, 10, 10], at: [0, 0, 0], colour: '#000000', shape: 'box' };
    const read = parsePart({
      ...base,
      finishes: [{ kind: 'ridged', on: 'sides', depth: 99, spacing: 0, direction: 'level' }],
    });
    expect(read?.finishes).toEqual([
      { kind: 'ridged', on: 'sides', depth: 5, spacing: 1, direction: 'level' },
    ]);
    expect(measure(part({ shape: 'tube', wall: 3, ...on('knurled', { spacing: 6 }) })).ok).toBe(
      true,
    );
  });

  it('keeps a rounded box closed under a finish', () => {
    expect(measure(part({ radius: 5, wall: 2, ...on('fluted') })).ok).toBe(true);
  });

  it('offers the twisting finishes to round parts alone, and reads a finish only where it can go', () => {
    expect(takesFinish({ shape: 'cylinder' }, 'knurled')).toBe(true);
    expect(takesFinish({ shape: 'box' }, 'knurled')).toBe(false);
    expect(takesFinish({ shape: 'sphere' }, 'ribbed')).toBe(false);
    expect(takesFinish({ shape: 'sphere' }, 'smooth')).toBe(true);
    const base = { id: 'a', size: [10, 10, 10], at: [0, 0, 0], colour: '#000000' };
    const read = (kind: string, where = 'sides') =>
      parsePart({ ...base, shape: 'box', finishes: [{ kind, on: where }] })?.finishes;
    expect(read('ribbed')).toEqual([{ kind: 'ribbed', on: 'sides' }]);
    expect(read('knurled')).toBeUndefined();
    // Any texture goes on a top.
    expect(read('knurled', 'top')).toEqual([{ kind: 'knurled', on: 'top' }]);
    expect(read('smooth')).toBeUndefined();
    expect(read('velvet')).toBeUndefined();
    const many = Array.from({ length: 9 }, () => ({ kind: 'ribbed', on: 'top' }));
    expect(parsePart({ ...base, shape: 'box', finishes: many })?.finishes).toHaveLength(4);
  });

  it('cuts several finishes together: one on the sides and another on the top, or two on the sides', () => {
    const smooth = measure(part({})).volume;
    const ribs = measure(part(on('ribbed'))).volume;
    const both = measure(
      part({
        finishes: [
          { kind: 'ribbed', on: 'sides' },
          { kind: 'waffle', on: 'top' },
        ],
      }),
    );
    expect(both.ok).toBe(true);
    expect(both.volume).toBeLessThan(ribs);
    const crossed = measure(
      part({
        finishes: [
          { kind: 'ribbed', on: 'sides' },
          { kind: 'ribbed', on: 'sides', direction: 'level' },
        ],
      }),
    );
    expect(crossed.ok).toBe(true);
    expect(crossed.volume).toBeLessThan(ribs);
    expect(crossed.volume).toBeGreaterThan(smooth * 0.6);
  });

  it('keeps a hollow box with rounded corners closed, finished or not', () => {
    // The inside follows the outside's corners, so a 6 mm corner on a 2 mm wall leaves no square pocket.
    const plain = measure(part({ radius: 6, wall: 2 }));
    const ribbed = measure(part({ radius: 6, wall: 2, ...on('ribbed') }));
    expect(plain.ok && ribbed.ok).toBe(true);
    // Its rim is flat, at the full height.
    expect(plain.size[2]).toBeCloseTo(20, 2);
    expect(ribbed.size[2]).toBeCloseTo(20, 2);
    expect(ribbed.volume).toBeLessThan(
      measure(part({ radius: 6, wall: 2, ...on('ribbed', { depth: 0.1 }) })).volume,
    );
  });

  it('builds four stacked finishes on a big part within its budget', () => {
    const big = part({
      shape: 'cylinder',
      size: [150, 150, 90],
      finishes: [
        { kind: 'ribbed', on: 'sides' },
        { kind: 'wavy', on: 'sides', direction: 'level' },
        { kind: 'waffle', on: 'top' },
        { kind: 'stepped', on: 'top' },
      ],
    });
    const ms = cpuMsOf(() => expect(measure(big).ok).toBe(true));
    expect(ms).toBeLessThan(cpuBudgetMs(2000));
  });

  it('builds the heaviest finish on a big part within its budget', () => {
    const big = part({ shape: 'cylinder', size: [150, 150, 100], ...on('knurled') });
    const ms = cpuMsOf(() => expect(measure(big).ok).toBe(true));
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});
