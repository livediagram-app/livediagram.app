import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, shapeSolid, type Kernel } from './index';
import { FINISHES, finishSettings, takesFinish, type FinishId, type Part } from '../model';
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
        const p = part({ ...s, finish });
        if (!takesFinish(p, finish) || finish === 'smooth') continue;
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
    const at = (over: Partial<Part>) => measure(part({ shape: 'cylinder', finish: 'ribbed', ...over })).volume;
    expect(at({ finishDepth: 2 })).toBeLessThan(at({}));
    expect(at({ finishDepth: 2, finishSpacing: 10 })).not.toBeCloseTo(at({ finishDepth: 2 }), 0);
    expect(finishSettings(part({ finish: 'ribbed' }))).toEqual({ depth: 0.8, spacing: 3 });
    expect(finishSettings(part({ size: [4, 4, 4], finish: 'ribbed', finishDepth: 5 })).depth).toBe(1);
    const base = { id: 'a', size: [10, 10, 10], at: [0, 0, 0], colour: '#000000', shape: 'box' };
    const read = parsePart({ ...base, finish: 'ridged', finishDepth: 99, finishSpacing: 0 });
    expect([read?.finishDepth, read?.finishSpacing]).toEqual([5, 1]);
    expect(parsePart({ ...base, finishDepth: 2 })?.finishDepth).toBeUndefined();
    expect(measure(part({ shape: 'tube', wall: 3, finish: 'knurled', finishSpacing: 6 })).ok).toBe(true);
  });

  it('keeps a rounded box closed under a finish', () => {
    expect(measure(part({ radius: 5, wall: 2, finish: 'fluted' })).ok).toBe(true);
  });

  it('offers the twisting finishes to round parts alone, and reads a finish only where it can go', () => {
    expect(takesFinish({ shape: 'cylinder' }, 'knurled')).toBe(true);
    expect(takesFinish({ shape: 'box' }, 'knurled')).toBe(false);
    expect(takesFinish({ shape: 'sphere' }, 'ribbed')).toBe(false);
    expect(takesFinish({ shape: 'sphere' }, 'smooth')).toBe(true);
    const base = { id: 'a', size: [10, 10, 10], at: [0, 0, 0], colour: '#000000' };
    expect(parsePart({ ...base, shape: 'box', finish: 'ribbed' })?.finish).toBe('ribbed');
    expect(parsePart({ ...base, shape: 'box', finish: 'knurled' })?.finish).toBeUndefined();
    expect(parsePart({ ...base, shape: 'box', finish: 'smooth' })?.finish).toBeUndefined();
    expect(parsePart({ ...base, shape: 'box', finish: 'velvet' })?.finish).toBeUndefined();
  });

  it('builds the heaviest finish on a big part within its budget', () => {
    const big = part({ shape: 'cylinder', size: [150, 150, 100], finish: 'knurled' });
    const ms = cpuMsOf(() => expect(measure(big).ok).toBe(true));
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});
