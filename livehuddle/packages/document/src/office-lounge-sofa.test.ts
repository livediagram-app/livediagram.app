import { describe, expect, it } from 'vitest';
import {
  createShape,
  isGridOfficeShape,
  isSelfDrawingShape,
  LOUNGE_SOFA_TONES,
  OFFICE_ART,
  pieceMaterial,
  SHAPE_KINDS,
  turnPiece,
  turnsWithFacing,
  type ShapeElement,
} from './index';
import { svgBehaviourFace } from './svg-render-faces';
import { SEAT_VIEWS } from '@livehuddle/avatar/seats';

// docs/specs/009-elements/chair.md "Lounge Sofa": Home's comfier three-seater.

const sofa = (): ShapeElement => ({ ...createShape('lounge-sofa', 100, 40), id: 's' });

describe('the Lounge Sofa piece', () => {
  it('is a shape kind drawn from a grid, turning and self-drawn', () => {
    expect(SHAPE_KINDS.has('lounge-sofa')).toBe(true);
    expect(isGridOfficeShape('lounge-sofa')).toBe(true);
    expect(turnsWithFacing('lounge-sofa')).toBe(true);
    expect(isSelfDrawingShape('lounge-sofa')).toBe(true);
  });

  it('places at 184 by 88, aspect locked, no words, facing the reader', () => {
    const el = sofa();
    expect([el.width, el.height]).toEqual([184, 88]);
    expect(el.aspectLocked).toBe(true);
    expect(el.label).toBe('');
  });

  it('turns onto its side as a tall sofa, keeping its centre', () => {
    const el = sofa();
    const side = turnPiece(el, 'e');
    expect([side.width, side.height]).toEqual([88, 184]);
    expect(side.x + side.width / 2).toBeCloseTo(el.x + el.width / 2);
    expect(side.y + side.height / 2).toBeCloseTo(el.y + el.height / 2);
  });

  it('draws three views on its seats’ own grids, in terracotta with mustard and cream scatter cushions', () => {
    const art = OFFICE_ART['lounge-sofa'];
    for (const view of ['front', 'back', 'side'] as const) {
      const grid = SEAT_VIEWS['lounge-sofa'][view];
      expect([art[view].width, art[view].height], view).toEqual([grid.width, grid.height]);
      expect(art[view].seats, view).toHaveLength(3);
    }
    for (const view of ['front', 'side'] as const) {
      const fills = art[view].parts.map((p) => p.fill);
      expect(fills, view).toContain(LOUNGE_SOFA_TONES.mustard);
      expect(fills, view).toContain(LOUNGE_SOFA_TONES.cream);
    }
    expect(pieceMaterial('lounge-sofa', undefined)).toBe('#c0714f');
    expect(pieceMaterial('lounge-sofa', '#334455')).toBe('#334455');
  });

  it('exports at its drawing’s grid', () => {
    const svg = svgBehaviourFace(sofa(), '', '#000', '#1f2937') ?? '';
    expect(svg).toContain('viewBox="0 0 184 88"');
  });
});
