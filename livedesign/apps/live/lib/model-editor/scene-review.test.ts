import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { reviewPath } from './scene-review';

// docs/specs/032-model/model-pages.md "The viewport": Review.
describe('the Review flyover', () => {
  const from = new Vector3(100, -150, 120);
  const look = new Vector3(10, 0, 0);
  const centre = new Vector3(0, 0, 10);

  it('sets off from the camera and comes back to it', () => {
    const path = reviewPath(from, look, centre, 80);
    for (const t of [0, 1]) {
      const at = path(t);
      expect(at.position.distanceTo(from)).toBeLessThan(1e-6);
      expect(at.target.distanceTo(look)).toBeLessThan(1e-6);
    }
  });

  it('circles the model at its distance, from low round the sides to high over the top', () => {
    const path = reviewPath(from, look, centre, 80);
    const heights: number[] = [];
    for (let t = 0.15; t <= 0.85; t += 0.05) {
      const at = path(t);
      expect(at.target.distanceTo(centre)).toBeLessThan(1e-6);
      expect(at.position.distanceTo(centre)).toBeCloseTo(80, 5);
      heights.push(at.position.z - centre.z);
    }
    expect(Math.max(...heights)).toBeGreaterThan(70);
    expect(Math.min(...heights)).toBeLessThan(30);
  });

  it('holds still between sides under reduced motion', () => {
    const path = reviewPath(from, look, centre, 80, true);
    expect(path(0.3).position.distanceTo(path(0.31).position)).toBe(0);
  });
});
