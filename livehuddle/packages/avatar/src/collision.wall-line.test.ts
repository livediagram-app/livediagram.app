// A drawn Wall blocks walking as a room's wall does, broken where a Door stands in it (docs/specs/009-elements/
// room-builder.md "Wall": "It blocks walking").
import { describe, expect, it } from 'vitest';
import { fenceReachFor, fenceSegments, fenceStep } from './collision';
import { AVATAR_SIZE_SCALE } from './size-scale';
import { wallLineSegment } from './wall-line';

// An upright Wall down x = 200 from y = 0 to y = 300.
const wall = {
  id: 'w',
  type: 'shape',
  shape: 'wall',
  x: 195,
  y: 0,
  width: 10,
  height: 300,
  wallEnds: [
    { x: 0.5, y: 0 },
    { x: 0.5, y: 1 },
  ],
};
// A Door in its middle, its opening y 102..198.
const door = {
  id: 'd',
  type: 'shape',
  shape: 'door',
  x: 200 - 48,
  y: 150 - 12,
  width: 96,
  height: 24,
  rotation: 90,
};
const reach = fenceReachFor(AVATAR_SIZE_SCALE.regular);

// Steps from `from` toward `to` a few px at a time; where it ends.
function walk(
  from: { x: number; y: number },
  to: { x: number; y: number },
  fences = fenceSegments([wall]),
) {
  let at = from;
  for (let i = 0; i < 200; i++) {
    const d = Math.hypot(to.x - at.x, to.y - at.y);
    if (d < 0.5) break;
    const k = Math.min(1, 4 / d);
    at = fenceStep(
      at,
      { x: at.x + (to.x - at.x) * k, y: at.y + (to.y - at.y) * k },
      fences,
      reach,
    ).pos;
  }
  return at;
}

describe('a drawn Wall', () => {
  it('is its two ends in its box', () => {
    expect(wallLineSegment(wall)).toEqual({ a: { x: 200, y: 0 }, b: { x: 200, y: 300 } });
  });

  it('stops a character crossing it', () => {
    expect(walk({ x: 150, y: 60 }, { x: 250, y: 60 }).x).toBeLessThan(200);
  });

  it('lets a character through a Door in it', () => {
    const end = walk({ x: 150, y: 150 }, { x: 250, y: 150 }, fenceSegments([wall, door]));
    expect(end.x).toBeGreaterThan(240);
  });
});
