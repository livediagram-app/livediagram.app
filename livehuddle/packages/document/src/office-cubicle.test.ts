import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import { isGridOfficeShape, isOfficeShape } from './office';
import { CUBICLE_TONES, cubicleDividerParts } from './office-cubicle';
import { isFixedSizeElement, isPlacedShape } from './placed-kinds';
import { mountsOnWall } from './wall-mounted';
import { pieceMaterial } from './piece-material';
import { svgBehaviourFace } from './svg-render-faces';
import type { FurniturePart } from './seating';

// The furthest any part reaches, so a drawing is known to stay inside its box.
function reach(parts: readonly FurniturePart[]): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const p of parts) {
    if (p.tag === 'rect') {
      x = Math.max(x, p.x + p.w);
      y = Math.max(y, p.y + p.h);
    } else if (p.tag === 'ellipse') {
      x = Math.max(x, p.cx + p.rx);
      y = Math.max(y, p.cy + p.ry);
    }
  }
  return { x, y };
}

// docs/specs/009-elements/cubicle-divider.md
describe('the Cubicle Divider', () => {
  it('is a free-standing office piece, a desk wide and its feet deep, with no words', () => {
    const el = createShape('cubicle-divider', 0, 0);
    expect(el).toMatchObject({ width: 120, height: 24, label: '' });
    expect(el.aspectLocked).toBeFalsy();
    expect(isOfficeShape('cubicle-divider')).toBe(true);
    expect(mountsOnWall('cubicle-divider')).toBe(false);
  });

  it('is drawn to its size, so it resizes along its length', () => {
    expect(isGridOfficeShape('cubicle-divider')).toBe(false);
    expect(isPlacedShape('cubicle-divider')).toBe(false);
    expect(isFixedSizeElement(createShape('cubicle-divider', 0, 0))).toBe(false);
  });

  it('draws its panel along its longer side, inside its box, at any length', () => {
    for (const [w, h] of [
      [120, 24],
      [360, 24],
      [24, 120],
      [24, 300],
      [40, 40],
    ] as const) {
      const parts = cubicleDividerParts(w, h);
      expect(parts.length, `${w}x${h}`).toBeGreaterThan(4);
      const r = reach(parts);
      expect(r.x, `${w}x${h}`).toBeLessThanOrEqual(w + 0.01);
      expect(r.y, `${w}x${h}`).toBeLessThanOrEqual(h + 0.01);
      // Its fabric and its aluminium both show.
      expect(parts.some((p) => p.tag === 'rect' && p.role === 'panel' && !p.fill)).toBe(true);
      expect(parts.some((p) => p.fill === CUBICLE_TONES.aluminium)).toBe(true);
    }
    // A longer run draws a longer panel, not the same one scaled.
    expect(reach(cubicleDividerParts(360, 24)).x).toBeGreaterThan(300);
    expect(cubicleDividerParts(0, 24)).toEqual([]);
  });

  it('is made of a blue-grey felt unless it has a fill', () => {
    expect(pieceMaterial('cubicle-divider', undefined)).toBe(CUBICLE_TONES.fabric);
    expect(pieceMaterial('cubicle-divider', '#ff0000')).toBe('#ff0000');
  });

  it('exports as its drawing, its fabric in its fill', () => {
    const el = { ...createShape('cubicle-divider', 10, 20), id: 'cd', fillColor: '#123456' };
    const svg = svgBehaviourFace(el, '', '#000', '#334155');
    expect(svg).toContain('translate(10 20)');
    const { fillColor: _none, ...felt } = el;
    expect(svgBehaviourFace(felt, '', '#000', '#334155')).not.toBe(svg);
  });
});
