import { describe, expect, it } from 'vitest';
import type { Element } from '@livehuddle/document';
import {
  fishTankKey,
  fishTanks,
  TANK_LIFE,
  tankBubbles,
  tankFish,
  tankPlants,
} from './fish-tank-life';
import { POSE_STRIDE } from './wildlife-motion';
import { buildModel, KIND_HEIGHT } from './models';
import { pieceFrame } from './piece-frame';
import { pieceTones } from './piece-tones';
import { RISE } from './models/kit';

// The Fish Tank (docs/specs/009-elements/fish-tank.md).
const tank = (id: string, x = 0, y = 0, rotation = 0) =>
  ({
    id,
    type: 'shape',
    shape: 'fish-tank',
    x,
    y,
    width: 112,
    height: 104,
    rotation,
  }) as unknown as Element;

const T0 = 1_764_000_000;

describe('the Fish Tank model', () => {
  it('stands its stand on its footprint with a see-through tank on it', () => {
    const el = tank('a') as Extract<Element, { type: 'shape' }>;
    const f = pieceFrame(el);
    const m = buildModel('fish-tank', {
      f,
      t: pieceTones(null, '#7a5236', '#334155'),
      seats: [],
    });
    expect(m.positions.length).toBeGreaterThan(0);
    // The water is glass, so the fish show through it.
    expect(m.glassPositions.length).toBeGreaterThan(0);
    let top = 0;
    for (let i = 2; i < m.positions.length; i += 3) top = Math.max(top, m.positions[i]!);
    expect(top).toBeCloseTo(KIND_HEIGHT['fish-tank']!, 0);
  });
});

describe('the life in a Fish Tank', () => {
  const [a] = fishTanks([tank('a', 100, 200)]);
  const out = new Float32Array(32 * POSE_STRIDE);

  it('keeps its fish in the water, swimming, the same for every viewer', () => {
    const w = a!.water;
    const first = new Float32Array(out.length);
    tankFish(a!, T0, first, 0, false);
    let moved = 0;
    for (let t = 0; t < 120; t += 0.5) {
      expect(tankFish(a!, T0 + t, out, 0, false)).toBe(TANK_LIFE.fish);
      for (let i = 0; i < TANK_LIFE.fish; i++) {
        const o = i * POSE_STRIDE;
        const fx = out[o]! - a!.frame.cx;
        const fy = out[o + 1]! - a!.frame.cy;
        expect(fx).toBeGreaterThanOrEqual(w.x0);
        expect(fx).toBeLessThanOrEqual(w.x1);
        expect(fy).toBeGreaterThanOrEqual(w.y0);
        expect(fy).toBeLessThanOrEqual(w.y1);
        expect(out[o + 2]!).toBeGreaterThan(w.z0);
        expect(out[o + 2]!).toBeLessThan(w.z1);
        if (Math.abs(out[o]! - first[o]!) > 2) moved++;
      }
    }
    expect(moved).toBeGreaterThan(100);
    const again = new Float32Array(out.length);
    tankFish(a!, T0 + 7, out, 0, false);
    tankFish(a!, T0 + 7, again, 0, false);
    expect(Array.from(again)).toEqual(Array.from(out));
  });

  it('hangs still under reduced motion: no bubbles, upright plants', () => {
    const one = new Float32Array(out.length);
    tankFish(a!, T0, one, 0, true);
    tankFish(a!, T0 + 30, out, 0, true);
    expect(Array.from(out.subarray(0, TANK_LIFE.fish * POSE_STRIDE))).toEqual(
      Array.from(one.subarray(0, TANK_LIFE.fish * POSE_STRIDE)),
    );
    expect(tankBubbles(a!, T0, out, 0, true)).toBe(0);
    expect(tankPlants(a!, T0, out, 0, true)).toBe(TANK_LIFE.plants);
    for (let p = 0; p < TANK_LIFE.plants; p++) expect(out[p * POSE_STRIDE + 5]).toBe(0);
  });

  it('bubbles rise from the sand to the top and start again', () => {
    const w = a!.water;
    expect(tankBubbles(a!, T0, out, 0, false)).toBe(TANK_LIFE.bubbles);
    for (let i = 0; i < TANK_LIFE.bubbles; i++) {
      const z = out[i * POSE_STRIDE + 2]!;
      expect(z).toBeGreaterThanOrEqual(w.z0);
      expect(z).toBeLessThanOrEqual(w.z1);
    }
    expect(w.z1).toBeLessThan(KIND_HEIGHT['fish-tank']! * RISE);
  });

  it('follows a turned tank, and keys on its box', () => {
    const [turned] = fishTanks([tank('a', 100, 200, 90)]);
    expect(turned!.sin).toBeCloseTo(1);
    expect(fishTankKey([tank('a')])).not.toBe(fishTankKey([tank('a', 5)]));
    expect(fishTankKey([])).toBe('');
  });

  // fish-tank.md "Turning": a tank turned from the plan swims its fish along the turned tank, every way it faces.
  it('turns its fish with its facing, a half turn too, whose box stays the same', () => {
    const facing = (chairFacing: string) => ({ ...tank('a', 100, 200), chairFacing }) as never;
    const yaws = (['n', 'e', 's', 'w'] as const).map((f) => fishTanks([facing(f)])[0]!.frame.yaw);
    expect(yaws.map((y) => Math.round((y * 2) / Math.PI))).toEqual([0, 1, 2, 3]);
    expect(fishTankKey([facing('s')])).not.toBe(fishTankKey([facing('n')]));
  });
});
