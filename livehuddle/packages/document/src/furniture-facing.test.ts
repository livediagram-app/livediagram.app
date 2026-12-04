import { describe, expect, it } from 'vitest';
import { createShape } from './factories';
import {
  defaultPieceFacing,
  isFurnitureShape,
  pieceArt,
  pieceFacing,
  TURNING_SHAPES,
  turnPiece,
  turnPieceBy,
  turnsWithFacing,
} from './furniture-facing';
import { rotationOf, supportsRotation } from './rotation';
import { dropUnturnableRotation } from './unturnable-rotation';
import type { BoxedElement, ShapeElement } from './index';

// docs/specs/009-elements/furniture-facing.md: every piece with a front faces four ways, and a turn keeps its centre
// and its scale.

const centre = (el: { x: number; y: number; width: number; height: number }) => ({
  x: el.x + el.width / 2,
  y: el.y + el.height / 2,
});

describe('what turns', () => {
  it('turns every piece with a front, and none that read the same from every side or hang on the back wall', () => {
    expect(turnsWithFacing('sofa')).toBe(true);
    expect(turnsWithFacing('lockers')).toBe(true);
    for (const kind of [
      'plant',
      'tree',
      'campfire',
      'notice-board',
      'world-clock',
      'room',
      'door',
      'focus-button',
    ])
      expect(turnsWithFacing(kind)).toBe(false);
  });

  // A Road is drawn to its size (docs/specs/009-elements/road.md): it turns as a box, with no drawings to pick.
  // So are the River, the Bridge and the Train Line (water-and-transport.md).
  const DRAWN_TO_SIZE = new Set(['road', 'river', 'bridge', 'train-line', 'festoon-lights']);
  it('draws every piece that turns from three drawings', () => {
    for (const kind of TURNING_SHAPES) {
      if (DRAWN_TO_SIZE.has(kind)) continue;
      const art = pieceArt(kind);
      expect(art, kind).not.toBeNull();
      expect(art!.front.parts.length, kind).toBeGreaterThan(0);
    }
    expect(pieceArt('focus-button')).toBeNull();
  });

  // The Bar Stool reads the same from every side and turns only its sitter; a Rug's and a Hammock's back is its front
  // (a sling between two posts looks the same from behind; only its sitter turns).
  const ONE_DRAWING = new Set(['bar-stool']);
  const SAME_BACK = new Set(['bar-stool', 'rug', 'hammock']);
  it('gives every piece that turns a back and a side of its own', () => {
    for (const kind of TURNING_SHAPES) {
      if (DRAWN_TO_SIZE.has(kind)) continue;
      const art = pieceArt(kind)!;
      if (!SAME_BACK.has(kind)) expect(art.back, `${kind} back`).not.toEqual(art.front);
      if (!ONE_DRAWING.has(kind)) expect(art.side, `${kind} side`).not.toEqual(art.front);
    }
  });

  it('never takes the ordinary rotation, and a stored one is dropped and drawn upright', () => {
    expect(isFurnitureShape('sofa')).toBe(true);
    expect(isFurnitureShape('plant')).toBe(true);
    expect(isFurnitureShape('focus-button')).toBe(false);
    const sofa = { ...createShape('sofa', 0, 0), rotation: 90 } as BoxedElement;
    expect(supportsRotation(sofa)).toBe(false);
    expect(rotationOf(sofa)).toBe(0);
    const [stored] = dropUnturnableRotation([sofa]);
    expect(stored).not.toHaveProperty('rotation');
    expect(stored).toMatchObject({ x: sofa.x, y: sofa.y, width: sofa.width, height: sofa.height });
  });
});

describe('a piece facing', () => {
  it('defaults to Down, and Up for the pieces whose sitter faces up at what they use', () => {
    expect(defaultPieceFacing('sofa')).toBe('n');
    expect(defaultPieceFacing('lockers')).toBe('n');
    for (const kind of ['desk', 'standing-desk', 'hot-desk'])
      expect(defaultPieceFacing(kind)).toBe('s');
  });

  it('is its own when set, its default when not, and Down on a piece that never turns', () => {
    const sofa = createShape('sofa', 0, 0);
    expect(pieceFacing(sofa)).toBe('n');
    expect(pieceFacing({ ...sofa, chairFacing: 'e' })).toBe('e');
    expect(pieceFacing({ shape: 'plant', chairFacing: 'e' })).toBe('n');
    expect(pieceFacing({ shape: 'desk' })).toBe('s');
  });
});

describe('a turn', () => {
  it('keeps the centre and gives the box the turned drawing proportions', () => {
    const sofa = createShape('sofa', 100, 50);
    const side = turnPiece(sofa, 'e');
    expect(side.chairFacing).toBe('e');
    expect(centre(side).x).toBeCloseTo(centre(sofa).x);
    expect(centre(side).y).toBeCloseTo(centre(sofa).y);
    const art = pieceArt('sofa')!;
    expect(side.width / side.height).toBeCloseTo(art.side.width / art.side.height);
    // And back again to the box it had, give or take the slack a box not quite the drawing's proportions has.
    const back = turnPiece(side, 'n');
    expect(back.width).toBeCloseTo(sofa.width, 0);
    expect(back.height).toBeCloseTo(sofa.height, 0);
    expect(centre(back).x).toBeCloseTo(centre(sofa).x);
  });

  // fish-tank.md "Turning" (the owner, 2026-11-30: "why can't I rotate the fish tank"): it turns, its box taking the
  // side drawing's proportions about its centre on a quarter turn and keeping its own on a half turn.
  it('turns a Fish Tank four ways', () => {
    expect(turnsWithFacing('fish-tank')).toBe(true);
    const tank = createShape('fish-tank', 100, 50);
    const art = pieceArt('fish-tank')!;
    const side = turnPiece(tank, 'w');
    expect(side.chairFacing).toBe('w');
    expect(side.width / side.height).toBeCloseTo(art.side.width / art.side.height);
    expect(centre(side).x).toBeCloseTo(centre(tank).x);
    const back = turnPieceBy(tank, 2);
    expect(back).toMatchObject({ chairFacing: 's', width: tank.width, height: tank.height });
  });

  it('drops a rotation stored before furniture stopped rotating', () => {
    const sofa = { ...createShape('sofa', 0, 0), rotation: 45 } as ShapeElement;
    expect(turnPiece(sofa, 's')).not.toHaveProperty('rotation');
  });

  it('turns a quarter at a time, either way, round to where it began', () => {
    let lockers = createShape('lockers', 0, 0);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      lockers = turnPieceBy(lockers, 1);
      seen.push(lockers.chairFacing!);
    }
    expect(seen).toEqual(['e', 's', 'w', 'n']);
    expect(turnPieceBy(lockers, -1).chairFacing).toBe('w');
  });

  it('leaves a piece that does not turn as it is', () => {
    const plant = createShape('plant', 0, 0);
    expect(turnPiece(plant, 'e')).toBe(plant);
    expect(turnPieceBy(plant, 1)).toBe(plant);
  });
});
