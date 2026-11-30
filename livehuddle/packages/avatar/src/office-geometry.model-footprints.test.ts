import { afterEach, describe, expect, it } from 'vitest';
import {
  footprintFractions,
  modelFootprintsOn,
  officeFootprints,
  setModelFootprints,
  subscribeModelFootprints,
} from './office-geometry';

// livehuddle's 3d-engine.md "Block models": while the 3D view draws, a turned piece blocks where its model stands,
// the front drawing's footprint turned with it. The editor's model-footprints.test.ts checks it against the models.
afterEach(() => setModelFootprints(null));

const whole = (facing: 'n' | 'e' | 's' | 'w') => () => ({ facing, x0: 0, y0: 0, x1: 1, y1: 1 });

describe('model footprints', () => {
  it('are off until the 3D view turns them on, and off again after', () => {
    expect(modelFootprintsOn()).toBe(false);
    setModelFootprints(whole('n'));
    expect(modelFootprintsOn()).toBe(true);
    setModelFootprints(null);
    expect(modelFootprintsOn()).toBe(false);
  });

  it('turn the front footprint a quarter turn at a time', () => {
    const [front] = footprintFractions('fridge', 'n');
    setModelFootprints(whole('n'));
    expect(footprintFractions('fridge', 'n')).toEqual([front]);
    const f = front!;
    expect(footprintFractions('fridge', 'e')).toEqual([
      { x0: 1 - f.y1, x1: 1 - f.y0, y0: f.x0, y1: f.x1 },
    ]);
    expect(footprintFractions('fridge', 's')).toEqual([
      { x0: 1 - f.x1, x1: 1 - f.x0, y0: 1 - f.y1, y1: 1 - f.y0 },
    ]);
    expect(footprintFractions('fridge', 'w')).toEqual([
      { x0: f.y0, x1: f.y1, y0: 1 - f.x1, y1: 1 - f.x0 },
    ]);
  });

  it("place a piece's boxes at the facing its model stands at, not the one stored", () => {
    const el = { shape: 'fridge', x: 0, y: 0, width: 100, height: 100, chairFacing: 'n' as const };
    const drawn = officeFootprints(el);
    setModelFootprints(whole('s'));
    const modelled = officeFootprints(el);
    expect(modelled).not.toEqual(drawn);
    const [f] = footprintFractions('fridge', 's');
    expect(modelled).toEqual([
      {
        x: 100 * f!.x0,
        y: 100 * f!.y0,
        width: 100 * (f!.x1 - f!.x0),
        height: 100 * (f!.y1 - f!.y0),
      },
    ]);
  });

  it("place the turned footprint on the part of the box the model's frame covers", () => {
    const el = { shape: 'fridge', x: 10, y: 20, width: 64, height: 156, chairFacing: 'e' as const };
    setModelFootprints(() => ({ facing: 'e', x0: 0.5, y0: 0.25, x1: 1, y1: 0.75 }));
    const [f] = footprintFractions('fridge', 'e');
    expect(officeFootprints(el)).toEqual([
      {
        x: 10 + 32 + 32 * f!.x0,
        y: 20 + 39 + 78 * f!.y0,
        width: 32 * (f!.x1 - f!.x0),
        height: 78 * (f!.y1 - f!.y0),
      },
    ]);
  });
});

describe('telling the worlds built on them', () => {
  const turn = () => new Promise<void>((resolve) => queueMicrotask(resolve));

  it('tells each listener once when the 3D view turns them on, and again when it turns them off', async () => {
    let calls = 0;
    const stop = subscribeModelFootprints(() => (calls += 1));
    setModelFootprints(whole('e'));
    setModelFootprints(whole('w'));
    await turn();
    expect(calls).toBe(1);
    setModelFootprints(null);
    await turn();
    expect(calls).toBe(2);
    stop();
    setModelFootprints(whole('e'));
    await turn();
    expect(calls).toBe(2);
  });

  it('wakes no one for an on-and-off within one call (a template fit)', async () => {
    let calls = 0;
    const stop = subscribeModelFootprints(() => (calls += 1));
    setModelFootprints(whole('e'));
    setModelFootprints(null);
    await turn();
    expect(calls).toBe(0);
    stop();
  });
});
