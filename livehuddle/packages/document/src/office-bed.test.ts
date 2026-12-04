import { describe, expect, it } from 'vitest';
import {
  applyShapeVariant,
  bedArt,
  BED_TONES,
  BED_VARIANTS,
  changesType,
  createShape,
  isGridOfficeShape,
  isSelfDrawingShape,
  OFFICE_ART,
  pieceMaterial,
  pieceVariant,
  SHAPE_KINDS,
  turnPiece,
  turnsWithFacing,
  withPieceType,
  type ShapeElement,
} from './index';
import { svgBehaviourFace } from './svg-render-faces';

// docs/specs/009-elements/bed.md, DEFAULTS.md D310 to D312.

const single = (): ShapeElement => ({ ...createShape('bed', 100, 40), id: 'b' });

describe('the Bed piece', () => {
  it('is a shape kind drawn from a grid, turning, self-drawn, its type changed in place', () => {
    expect(SHAPE_KINDS.has('bed')).toBe(true);
    expect(isGridOfficeShape('bed')).toBe(true);
    expect(turnsWithFacing('bed')).toBe(true);
    expect(isSelfDrawingShape('bed')).toBe(true);
    expect(changesType('bed')).toBe(true);
    expect(BED_VARIANTS).toEqual(['single', 'double', 'hospital']);
  });

  it('places a Single at 112 by 184, aspect locked, no words, no stored type', () => {
    const el = single();
    expect([el.width, el.height]).toEqual([112, 184]);
    expect(el.aspectLocked).toBe(true);
    expect(el.label).toBe('');
    expect(el.variant).toBeUndefined();
    expect(pieceVariant(el)).toBe('single');
  });

  it('places a Double at 168 by 184', () => {
    const el = applyShapeVariant(single(), 'double');
    expect([el.width, el.height, el.variant]).toEqual([168, 184, 'double']);
    expect(el.aspectLocked).toBe(true);
  });

  it('keeps its head where it was when retyped, facing down or on its side', () => {
    const el = single();
    const double = withPieceType(el, 'double');
    expect(double.variant).toBe('double');
    expect([double.width, double.y]).toEqual([168, el.y]);
    expect(withPieceType(double, 'single').variant).toBeUndefined();
    // Against a side wall: its headboard's edge stays on the wall.
    const side = turnPiece(el, 'e');
    expect([side.width, side.height]).toEqual([184, 112]);
    const sideDouble = withPieceType(side, 'double');
    expect([sideDouble.width, sideDouble.height]).toEqual([184, 168]);
    expect(sideDouble.x + sideDouble.width).toBeCloseTo(side.x + side.width);
  });

  it('turns a Double from its own drawings, keeping its width', () => {
    const el = applyShapeVariant(single(), 'double');
    const turned = turnPiece(el, 'w');
    expect([turned.width, turned.height]).toEqual([184, 168]);
  });

  it('draws one pillow on a Single and two on a Double, the duvet and sheets in their own colours', () => {
    const pillowsOf = (v: string | undefined) =>
      bedArt(v).front.parts.filter(
        (p) => p.tag === 'rect' && p.fill === BED_TONES.sheet && p.h === 24,
      ).length;
    expect(pillowsOf(undefined)).toBe(1);
    expect(pillowsOf('double')).toBe(2);
    expect(bedArt('double').front.width).toBe(168);
    expect(bedArt(undefined)).toBe(OFFICE_ART.bed);
    for (const view of ['front', 'back', 'side'] as const)
      expect(bedArt('single')[view].parts.some((p) => p.fill === BED_TONES.duvet)).toBe(true);
    expect(BED_TONES.duvet).toBe('#8fa8c8');
    expect(pieceMaterial('bed', undefined)).toBe('#b98352');
    expect(pieceMaterial('bed', '#334455')).toBe('#334455');
  });

  it('exports at its type, in the paper ink', () => {
    const svg =
      svgBehaviourFace(applyShapeVariant(single(), 'double'), '', '#000', '#1f2937') ?? '';
    expect(svg).toContain('viewBox="0 0 168 184"');
  });
});
