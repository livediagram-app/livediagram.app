import { afterEach, describe, expect, it } from 'vitest';
import { onStartCorner } from '@/components/canvas/useCanvasPolygonGesture';
import { setReal3DProjector } from '@/lib/real-3d/real-3d-pick';

const corners = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
];

describe('onStartCorner', () => {
  afterEach(() => setReal3DProjector(null));

  it('needs three corners', () => {
    expect(onStartCorner(corners.slice(0, 2), { x: 0, y: 0 }, { x: 0, y: 0 }, 1)).toBe(false);
  });

  it('measures by the plan zoom on the flat view', () => {
    expect(onStartCorner(corners, { x: 5, y: 0 }, { x: 999, y: 999 }, 2)).toBe(true);
    expect(onStartCorner(corners, { x: 7, y: 0 }, { x: 999, y: 999 }, 2)).toBe(false);
  });

  // QA 2026-11-29: in 3D the start corner is where the camera shows it, not where the plan's zoom puts it.
  it('measures on the screen through the 3D camera', () => {
    setReal3DProjector(() => ({ x: 500, y: 300 }));
    expect(onStartCorner(corners, { x: 80, y: 80 }, { x: 508, y: 305 }, 1)).toBe(true);
    expect(onStartCorner(corners, { x: 0, y: 0 }, { x: 530, y: 300 }, 1)).toBe(false);
  });
});
