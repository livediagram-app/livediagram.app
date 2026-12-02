import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { viewAim } from './scene-camera';
import { heldZ, sizeScale } from './scene-gizmo';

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

describe('size handles near the plate', () => {
  it('stop at the plate, all sides together while kept in proportion', () => {
    const k = sizeScale(grip('X', [500, 0, 0]), size, 1, false, { width: 256, depth: 256 });
    expect(20 * k.x).toBeCloseTo(256);
    const all = sizeScale(grip('XYZ', [500, 500, 500]), size, 1, false, { width: 256, depth: 256 });
    expect(20 * all.x).toBeCloseTo(256);
    expect(all.y).toBe(all.x);
  });
});

describe('move handles', () => {
  const up = (axis: string, dz: number) => ({
    axis,
    from: new Vector3(0, 0, 0),
    to: new Vector3(0, 0, dz),
  });
  // A 15 mm tall part on the plate: its middle at 7.5, its bottom at 0.
  const start = { z: 7.5, bottom: 0 };

  it('snap the bottom, not the middle, so an odd height still lands on the grid and the plate', () => {
    expect(heldZ(up('Z', 10.4), start, 0, 1)).toBe(17.5);
    expect(heldZ(up('Z', 1.6), { z: 17.5, bottom: 10 }, 0, 1) - 7.5).toBe(12);
    // Back down near the plate: onto it, snap or none.
    expect(heldZ(up('Z', -8.3), { z: 15.5, bottom: 8 }, 0, 1)).toBe(7.5);
    expect(heldZ(up('Z', -6.5), { z: 15.5, bottom: 8 }, 0, 0)).toBe(7.5);
    expect(heldZ(up('Z', -5), { z: 15.5, bottom: 8 }, 0, 0)).toBe(10.5);
  });

  it('keep the height on the middle ball and on a flat handle', () => {
    expect(heldZ(up('XYZ', 9), start, 99, 1)).toBe(7.5);
    expect(heldZ(up('X', 9), start, 7.5, 1)).toBe(7.5);
  });
});
