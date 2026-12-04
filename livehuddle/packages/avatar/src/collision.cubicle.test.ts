// livehuddle's Cubicle Divider (its docs/specs/009-elements/cubicle-divider.md "How it walks"): it blocks walking as a
// Fence does, its line the centre line along its longer side with a Garden Fence's pad, whichever way it runs, and it
// is never "the element you are on".
import { describe, expect, it } from 'vitest';
import { FENCE_REACH, fenceSegments, fenceStep, PICKET_PAD } from './collision';
import type { FencePoint } from './fence';
import { elementUnderFeet } from './walk';

const across = {
  id: 'd',
  type: 'shape',
  shape: 'cubicle-divider',
  x: 0,
  y: 0,
  width: 120,
  height: 24,
};
const down = { ...across, id: 'v', x: 300, width: 24, height: 120 };

// Walks from `from` toward `to` in short steps, as a click-walk does, and says where it stopped.
function walk(from: FencePoint, to: FencePoint): FencePoint {
  const fences = fenceSegments([across, down]);
  let at = from;
  for (let i = 0; i < 400; i++) {
    const d = Math.hypot(to.x - at.x, to.y - at.y);
    if (d < 0.5) break;
    const k = Math.min(1, 4 / d);
    const next = fenceStep(
      at,
      { x: at.x + (to.x - at.x) * k, y: at.y + (to.y - at.y) * k },
      fences,
    );
    if (next.pos.x === at.x && next.pos.y === at.y) break;
    at = next.pos;
  }
  return at;
}

describe('the Cubicle Divider', () => {
  it('blocks along its longer side, either way it runs, with a picket’s pad', () => {
    const [h, v] = fenceSegments([across, down]);
    expect(h).toMatchObject({ a: { x: 0, y: 12 }, b: { x: 120, y: 12 }, pad: PICKET_PAD });
    expect(v).toMatchObject({ a: { x: 312, y: 0 }, b: { x: 312, y: 120 }, pad: PICKET_PAD });
  });

  it('stops a character walking into it from either side', () => {
    expect(walk({ x: 60, y: 80 }, { x: 60, y: -60 }).y).toBeGreaterThan(12 + FENCE_REACH * 0.5);
    expect(walk({ x: 60, y: -60 }, { x: 60, y: 80 }).y).toBeLessThan(12 - FENCE_REACH * 0.5);
    expect(walk({ x: 250, y: 60 }, { x: 380, y: 60 }).x).toBeLessThan(312);
  });

  it('lets a character walk round its end', () => {
    const end = walk({ x: 160, y: 80 }, { x: 160, y: -60 });
    expect(end.y).toBeLessThan(-59);
  });

  it('is not a destination', () => {
    expect(elementUnderFeet([across], { x: 60, y: 12 })).toBeNull();
  });
});
