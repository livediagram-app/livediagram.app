import { describe, expect, it } from 'vitest';
import { seatPoints } from '@livehuddle/avatar/seats';
import { officeFootprints } from '@livehuddle/avatar/office-geometry';
import {
  applyShapeVariant,
  bedArt,
  CARE_KINDS,
  CARE_TONES,
  createShape,
  HOSPITAL_BED_TONES,
  isGridOfficeShape,
  isSelfDrawingShape,
  OFFICE_ART,
  pieceMaterial,
  SHAPE_KINDS,
  turnPiece,
  turnsWithFacing,
  withPieceType,
  type ShapeElement,
} from './index';
import { svgBehaviourFace } from './svg-render-faces';

// docs/specs/009-elements/care-pieces.md.

const make = (kind: (typeof CARE_KINDS)[number]): ShapeElement => ({
  ...createShape(kind, 100, 40),
  id: kind,
});

describe('the care pieces', () => {
  it('are four grid-drawn shape kinds, self-drawn, with no words', () => {
    expect(CARE_KINDS).toEqual(['bedside-cabinet', 'privacy-curtain', 'drip-stand', 'wheelchair']);
    for (const kind of CARE_KINDS) {
      expect(SHAPE_KINDS.has(kind), kind).toBe(true);
      expect(isGridOfficeShape(kind), kind).toBe(true);
      expect(isSelfDrawingShape(kind), kind).toBe(true);
      const el = make(kind);
      expect(el.label, kind).toBe('');
      expect(el.aspectLocked, kind).toBe(true);
    }
  });

  it('are placed at their drawings` sizes, in proportion to the Bed', () => {
    const sizes = Object.fromEntries(CARE_KINDS.map((k) => [k, [make(k).width, make(k).height]]));
    expect(sizes).toEqual({
      'bedside-cabinet': [48, 64],
      'privacy-curtain': [176, 128],
      'drip-stand': [40, 136],
      wheelchair: [64, 72],
    });
    for (const kind of CARE_KINDS) {
      const front = OFFICE_ART[kind].front;
      expect([front.width, front.height], kind).toEqual(sizes[kind]);
    }
  });

  it('turns all but the round Drip Stand, each side drawing its front`s box turned', () => {
    expect(CARE_KINDS.filter((k) => turnsWithFacing(k))).toEqual([
      'bedside-cabinet',
      'privacy-curtain',
      'wheelchair',
    ]);
    for (const kind of ['bedside-cabinet', 'privacy-curtain', 'wheelchair'] as const) {
      const el = make(kind);
      const turned = turnPiece(el, 'e');
      expect([turned.width, turned.height], kind).toEqual([el.height, el.width]);
      expect(turned.chairFacing).toBe('e');
    }
    expect(turnPiece(make('drip-stand'), 'e')).toEqual(make('drip-stand'));
  });

  it('blocks walking by a footprint inside its box, at every facing', () => {
    for (const kind of CARE_KINDS)
      for (const facing of ['n', 'e', 's', 'w'] as const) {
        const el = turnPiece(make(kind), facing);
        const feet = officeFootprints(el);
        expect(feet.length, `${kind} ${facing}`).toBeGreaterThan(0);
        for (const f of feet) {
          expect(f.x, kind).toBeGreaterThanOrEqual(el.x - 0.01);
          expect(f.y, kind).toBeGreaterThanOrEqual(el.y - 0.01);
          expect(f.x + f.width, kind).toBeLessThanOrEqual(el.x + el.width + 0.01);
          expect(f.y + f.height, kind).toBeLessThanOrEqual(el.y + el.height + 0.01);
        }
      }
  });

  it('takes the piece`s colour where it should, its own material unstyled, and keeps its steel', () => {
    expect(pieceMaterial('privacy-curtain', undefined)).toBe('#9cc4b8');
    expect(pieceMaterial('wheelchair', undefined)).toBe('#3b4250');
    expect(pieceMaterial('bedside-cabinet', undefined)).toBe('#e8e1d4');
    const svg =
      svgBehaviourFace({ ...make('wheelchair'), fillColor: '#ff0000' }, '', '#000', '#1f2937') ??
      '';
    const plain = svgBehaviourFace(make('wheelchair'), '', '#000', '#1f2937') ?? '';
    expect(svg).not.toBe(plain);
    expect(svg).toContain(CARE_TONES.tyre);
  });

  it('draws each in an export', () => {
    for (const kind of CARE_KINDS) {
      const svg = svgBehaviourFace(make(kind), '', '#000', '#1f2937') ?? '';
      expect(svg, kind).toContain('<svg');
    }
  });
});

describe('the Hospital Bed', () => {
  const single = (): ShapeElement => ({ ...createShape('bed', 100, 40), id: 'b' });

  it('is the Bed`s hospital type, 124 by 184, one seat down the middle', () => {
    const el = applyShapeVariant(single(), 'hospital');
    expect([el.width, el.height, el.variant]).toEqual([124, 184, 'hospital']);
    const seats = seatPoints(el as Parameters<typeof seatPoints>[0]);
    expect(seats).toHaveLength(1);
    expect(seats[0]!.x).toBeCloseTo(el.x + el.width / 2);
  });

  it('keeps its head where it was when retyped, and turns from its own drawings', () => {
    const el = single();
    const hospital = withPieceType(el, 'hospital');
    expect([hospital.width, hospital.y]).toEqual([124, el.y]);
    expect([turnPiece(hospital, 'w').width, turnPiece(hospital, 'w').height]).toEqual([184, 124]);
  });

  it('draws its steel rails, castors and blanket in their own colours', () => {
    const art = bedArt('hospital');
    expect(art.front.width).toBe(124);
    for (const view of ['front', 'back', 'side'] as const) {
      const fills = art[view].parts.map((p) => p.fill);
      expect(fills, view).toContain(HOSPITAL_BED_TONES.steel);
      expect(fills, view).toContain(HOSPITAL_BED_TONES.castor);
      expect(fills, view).toContain(HOSPITAL_BED_TONES.blanket);
    }
    expect(art).not.toBe(bedArt('single'));
  });
});
