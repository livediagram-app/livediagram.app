import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { viewAim } from './scene-camera';
import { sizeScale } from './scene-gizmo';

const grip = (axis: string, by: [number, number, number]) => ({
  axis,
  from: new Vector3(10, 0, 0),
  to: new Vector3(10 + by[0], by[1], by[2]),
});
const size = new Vector3(20, 10, 5);

// docs/specs/032-model/model-pages.md "The viewport".
describe('size handles', () => {
  it('grow by the drag in millimetres, both sides on X and Y, the top alone on Z, onto the snap', () => {
    expect(sizeScale(grip('X', [5.4, 0, 0]), size, 1, false).toArray()).toEqual([31 / 20, 1, 1]);
    expect(sizeScale(grip('Z', [0, 0, 3]), size, 1, false).toArray()).toEqual([1, 1, 8 / 5]);
    // Free while snap is off; never below the least size.
    expect(sizeScale(grip('X', [0.25, 0, 0]), size, 0, false).x).toBeCloseTo(20.5 / 20);
    expect(sizeScale(grip('X', [-50, 0, 0]), size, 0, false).x).toBeCloseTo(0.2 / 20);
  });

  it('keep proportions with Shift, and size every way from the middle cube', () => {
    const k = sizeScale(grip('X', [5, 0, 0]), size, 1, true);
    expect(k.x).toBe(k.y);
    expect(k.y).toBe(k.z);
    const all = sizeScale(grip('XYZ', [10, 10, 10]), size, 1, false);
    expect(all.x).toBe(all.z);
    // The longest side lands on the snap.
    expect(Number.isInteger(20 * all.x)).toBe(true);
    expect(all.x).toBeGreaterThan(1);
  });
});

describe('views', () => {
  it('stand farther back on a tall screen, so the plate fits its narrower width', () => {
    const plate = { width: 256, depth: 256 };
    const wide = viewAim('home', plate, null, 40, 1.6).dist;
    const tall = viewAim('home', plate, null, 40, 390 / 844).dist;
    expect(tall).toBeGreaterThan(wide * 1.8);
    expect(viewAim('home', plate, null, 40, 2).dist).toBe(wide);
  });
});
