import { describe, expect, it } from 'vitest';
import { buildModel } from './models';
import { pieceFrame } from './piece-frame';
import { CAR_LENGTH, CAR_WIDTH } from '@livehuddle/document';
import { KERB_Z, roadCar } from './models/road';
import { RISE } from './models/kit';
import { CAR_PARK_GROUND_Z } from './models/rounded';

// The Road's 3D parts (docs/specs/009-elements/road.md "The piece", "Traffic").
describe('roadCar', () => {
  const { body, trim } = roadCar();

  it('splits the car into a body to tint and trim that keeps its colours, whole triangles each', () => {
    expect(body.positions.length).toBeGreaterThan(0);
    expect(trim.positions.length).toBeGreaterThan(0);
    for (const part of [body, trim]) {
      expect(part.positions.length % 9).toBe(0);
      expect(part.colours.length).toBe(part.positions.length);
      expect(part.normals.length).toBe(part.positions.length);
    }
    // The body is built in shades of white (tinted per car); the trim keeps its darker tyres and glass.
    const grey = (c: Float32Array, i: number) =>
      Math.abs(c[i]! - c[i + 1]!) < 1e-6 && Math.abs(c[i]! - c[i + 2]!) < 1e-6;
    for (let i = 0; i < body.colours.length; i += 3) expect(grey(body.colours, i)).toBe(true);
    expect(Math.min(...trim.colours)).toBeLessThan(0.3);
  });

  it('is about its size, nose to +y, standing on the floor and risen as the pieces are', () => {
    let x = 0;
    let y = 0;
    let z0 = Infinity;
    let z1 = 0;
    for (const p of [body.positions, trim.positions])
      for (let i = 0; i < p.length; i += 3) {
        x = Math.max(x, Math.abs(p[i]!));
        y = Math.max(y, Math.abs(p[i + 1]!));
        z0 = Math.min(z0, p[i + 2]!);
        z1 = Math.max(z1, p[i + 2]!);
      }
    expect(x).toBeLessThan(CAR_WIDTH / 2 + 4);
    expect(y).toBeLessThan(CAR_LENGTH / 2 + 2);
    expect(z0).toBeGreaterThanOrEqual(-0.01);
    expect(z1).toBeGreaterThan(30 * RISE * 0.9);
  });
});

describe('the road model', () => {
  for (const [w, h] of [
    [480, 136],
    [136, 480],
  ] as const)
    it(`stands two low kerbs along its length (${w} x ${h})`, () => {
      const f = pieceFrame({ id: 'r', shape: 'road', x: 0, y: 0, width: w, height: h });
      const m = buildModel('road', { f, t: {} as never, seats: [] });
      let zMax = 0;
      for (let i = 0; i < m.positions.length; i += 3) zMax = Math.max(zMax, m.positions[i + 2]!);
      const xs = [];
      const ys = [];
      for (let i = 0; i < m.positions.length; i += 3) {
        xs.push(m.positions[i]!);
        ys.push(m.positions[i + 1]!);
      }
      const longest = Math.max(
        Math.max(...xs) - Math.min(...xs),
        Math.max(...ys) - Math.min(...ys),
      );
      expect(zMax).toBeCloseTo(KERB_Z, 3);
      expect(longest).toBeCloseTo(Math.max(f.W, f.D), 0);
    });
});

// One life-size car on the road and in a Car Park's bay (docs/specs/009-elements/venue-pieces.md "Car Park"): the
// parked car is the road's car, never a smaller one.
describe('the car park cars', () => {
  // Across, nose to tail and up, of the corners above `z` (over the kerb and the wheel stop) whose x passes `keep`.
  const span = (p: ArrayLike<number>, keep: (x: number) => boolean, z: number) => {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 2]! <= z || !keep(p[i]!)) continue;
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k]!, p[i + k]!);
        hi[k] = Math.max(hi[k]!, p[i + k]!);
      }
    }
    return [hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]!];
  };

  it('parks the road car itself, at every facing: the same width, length and height', () => {
    const { body, trim } = roadCar();
    const road = span(
      new Float32Array([...body.positions, ...trim.positions]),
      () => true,
      4 * RISE,
    );
    for (const facing of ['n', 's', 'e', 'w'] as const) {
      const side = facing === 'e' || facing === 'w';
      const f = pieceFrame({
        id: 'p',
        shape: 'car-park',
        x: 0,
        y: 0,
        width: side ? 128 : 240,
        height: side ? 240 : 128,
        chairFacing: facing,
      });
      const m = buildModel('car-park', { f, t: {} as never, seats: [] });
      // In the model's own frame, the left car is the one at negative x; a model is built unrisen (the scene rises
      // it), the road car risen.
      const parked = span(m.positions, (x) => x < 0, 4);
      expect(parked[0], facing).toBeCloseTo(road[0]!, 1);
      expect(parked[1], facing).toBeCloseTo(road[1]!, 1);
      expect(parked[2]! * RISE, facing).toBeCloseTo(road[2]!, 1);
    }
  });

  it('lays its own tarmac and white bay lines on the ground, as its flat drawing is hidden under the model', () => {
    const f = pieceFrame({ id: 'p', shape: 'car-park', x: 0, y: 0, width: 240, height: 128 });
    const m = buildModel('car-park', { f, t: {} as never, seats: [] });
    // Corners at the tarmac's height, and the paint's, their colours.
    let tarmac = 0;
    let paint = 0;
    let tarmacX = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      const z = m.positions[i + 2]!;
      const c = m.colours[i]! + m.colours[i + 1]! + m.colours[i + 2]!;
      if (Math.abs(z - CAR_PARK_GROUND_Z) < 1e-6 && c < 1.2) {
        tarmac++;
        tarmacX = Math.max(tarmacX, Math.abs(m.positions[i]!));
      }
      if (Math.abs(z - CAR_PARK_GROUND_Z - 0.15) < 1e-6 && c > 2.7) paint++;
    }
    expect(tarmac).toBeGreaterThan(0);
    // Out to the piece's sides, so car parks side by side make one strip.
    expect(tarmacX).toBeCloseTo(120, 0);
    // Four lines, each its top's corners at least.
    expect(paint).toBeGreaterThanOrEqual(4 * 4);
  });
});
