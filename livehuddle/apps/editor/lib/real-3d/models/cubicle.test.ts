// docs/specs/009-elements/cubicle-divider.md "How it looks" and "It turns": the Cubicle Divider's model stands along
// its box's longer side, whichever way it runs, at its shoulder height, and a quarter turn swaps its box's sides.
import { describe, expect, it } from 'vitest';
import { createShape, mountsOnWall, type ShapeElement } from '@livehuddle/document';
import { quarterTurn, turnsAQuarter } from '../../quarter-turn';
import { standsIn3D } from '../../space-3d/space-3d-pieces';
import { buildModel } from '.';
import { KIND_HEIGHT } from './kit';
import { pieceFrame } from '../piece-frame';
import { pieceTones } from '../piece-tones';

const divider = (width = 120, height = 24): ShapeElement => ({
  ...createShape('cubicle-divider', 100, 100),
  id: 'cd',
  width,
  height,
});

// The model's extent on each axis: x across the frame, y front to back, z up.
function extent(el: ShapeElement): { x: number; y: number; z: number } {
  const m = buildModel('cubicle-divider', {
    f: pieceFrame(el),
    t: pieceTones(null, '#7b8aa3', '#334155'),
    seats: [],
  });
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i++) {
    const a = i % 3;
    lo[a] = Math.min(lo[a]!, m.positions[i]!);
    hi[a] = Math.max(hi[a]!, m.positions[i]!);
  }
  return { x: hi[0]! - lo[0]!, y: hi[1]! - lo[1]!, z: hi[2]! - lo[2]! };
}

describe('the Cubicle Divider in Real 3D', () => {
  it('stands, free of any wall', () => {
    expect(standsIn3D(divider())).toBe(true);
    expect(mountsOnWall('cubicle-divider')).toBe(false);
  });

  it('builds a thin panel its run long, at a shoulder’s height', () => {
    const e = extent(divider());
    expect(e.x).toBeCloseTo(120, 0);
    expect(e.y).toBeLessThanOrEqual(24);
    expect(e.z).toBeCloseTo(KIND_HEIGHT['cubicle-divider']!, 0);
    expect(KIND_HEIGHT['cubicle-divider']).toBeLessThan(56);
  });

  it('runs down the canvas when its box is tall, and stretches with its length', () => {
    const e = extent(divider(24, 240));
    expect(e.y).toBeCloseTo(240, 0);
    expect(e.x).toBeLessThanOrEqual(24);
  });

  it('turns a quarter by swapping its sides about its middle', () => {
    const el = divider();
    expect(turnsAQuarter(el)).toBe(true);
    const turned = quarterTurn(el, 1);
    expect(turned).toMatchObject({ x: 148, y: 52, width: 24, height: 120 });
    expect(quarterTurn(turned, -1)).toMatchObject({ x: 100, y: 100, width: 120, height: 24 });
  });
});
