import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import { isGridOfficeShape, isOfficeShape, OFFICE_ART } from './office';
import {
  FESTOON_POLE_INSET,
  FESTOON_SPACING,
  festoonBulbs,
  festoonParts,
  festoonSag,
  OFFICE_OUTDOOR_LIGHT_ART,
  OUTDOOR_LIGHT_TONES,
} from './office-outdoor-lights';
import { turnPiece, turnsWithFacing } from './furniture-facing';
import { isValidElement } from './validate';
import { isSelfDrawingShape } from './data-shapes';
import { SHAPE_KINDS } from './shape-kinds';

// docs/specs/009-elements/outdoor-lights.md
const GRID = Object.keys(OFFICE_OUTDOOR_LIGHT_ART) as (keyof typeof OFFICE_OUTDOOR_LIGHT_ART)[];

describe('the outdoor lights', () => {
  it('draws a lamppost, a bollard, a lantern and a torch as wordless grid pieces at their own size', () => {
    expect(GRID).toEqual(['lamppost', 'bollard-light', 'lantern', 'garden-torch']);
    const sizes = {
      lamppost: [72, 184],
      'bollard-light': [24, 48],
      lantern: [32, 52],
      'garden-torch': [24, 120],
    };
    for (const kind of GRID) {
      expect(SHAPE_KINDS.has(kind), kind).toBe(true);
      expect(isGridOfficeShape(kind), kind).toBe(true);
      expect(isSelfDrawingShape(kind), kind).toBe(true);
      expect(OFFICE_ART[kind]).toBe(OFFICE_OUTDOOR_LIGHT_ART[kind]);
      const el = createShape(kind, 0, 0);
      expect(isValidElement(el), kind).toBe(true);
      expect([el.width, el.height], kind).toEqual(sizes[kind]);
      expect(el.label, kind).toBe('');
      expect(el.aspectLocked, kind).toBe(true);
      expect(turnsWithFacing(kind), kind).toBe(false);
      const { width, height, parts } = OFFICE_ART[kind].front;
      // A warm pool round its foot, drawn first, inside its grid.
      expect(parts[0]!.role, kind).toBe('dye');
      const pool = parts[0]!;
      if (pool.tag === 'ellipse') {
        expect(pool.cx + pool.rx, kind).toBeLessThanOrEqual(width);
        expect(pool.cy + pool.ry, kind).toBeLessThanOrEqual(height);
      }
    }
    expect(OFFICE_ART.lamppost.front.parts.some((p) => p.fill === OUTDOOR_LIGHT_TONES.green)).toBe(
      true,
    );
    expect(
      OFFICE_ART['garden-torch'].front.parts.some((p) => p.fill === OUTDOOR_LIGHT_TONES.flame),
    ).toBe(true);
  });

  it('makes Festoon Lights a sized piece that stretches and turns as the Road does', () => {
    const el = createShape('festoon-lights', 0, 0);
    expect(SHAPE_KINDS.has('festoon-lights')).toBe(true);
    expect(isOfficeShape('festoon-lights')).toBe(true);
    expect(isGridOfficeShape('festoon-lights')).toBe(false);
    expect(isSelfDrawingShape('festoon-lights')).toBe(true);
    expect(isValidElement(el)).toBe(true);
    expect([el.width, el.height]).toEqual([320, 96]);
    expect(el.label).toBe('');
    expect(el.aspectLocked).not.toBe(true);
    expect(turnsWithFacing('festoon-lights')).toBe(true);
    const turned = turnPiece({ ...el, id: 'f' }, 'e');
    expect([turned.width, turned.height]).toEqual([96, 320]);
  });

  it('hangs a bulb every spacing between the poles, sagging most in the middle', () => {
    const bulbs = festoonBulbs(320);
    expect(bulbs).toHaveLength(Math.floor((320 - 2 * FESTOON_POLE_INSET) / FESTOON_SPACING));
    for (const b of bulbs) {
      expect(b.at).toBeGreaterThan(FESTOON_POLE_INSET);
      expect(b.at).toBeLessThan(320 - FESTOON_POLE_INSET);
    }
    const mid = bulbs[Math.floor(bulbs.length / 2)]!;
    expect(mid.sag).toBeGreaterThan(bulbs[0]!.sag);
    expect(festoonBulbs(800).length).toBeGreaterThan(bulbs.length);
    expect(festoonBulbs(4)).toEqual([]);
    expect(festoonSag(1000, 96)).toBeLessThanOrEqual(96 * 0.45);
  });

  it('draws the festoon both ways, poles and a bulb each, and nothing for an empty box', () => {
    const wide = festoonParts(320, 96);
    const tall = festoonParts(96, 320);
    const bulbs = festoonBulbs(320).length;
    for (const parts of [wide, tall]) {
      expect(parts.filter((p) => p.fill === OUTDOOR_LIGHT_TONES.globe)).toHaveLength(bulbs);
      expect(
        parts.filter((p) => p.fill === OUTDOOR_LIGHT_TONES.iron).length,
      ).toBeGreaterThanOrEqual(2);
    }
    expect(festoonParts(0, 96)).toEqual([]);
  });
});
