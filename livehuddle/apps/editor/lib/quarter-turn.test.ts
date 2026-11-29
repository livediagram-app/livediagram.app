import { describe, expect, it } from 'vitest';
import { createShape, type ShapeElement } from '@livehuddle/document';
import { quarterTurn, turnsAQuarter } from './quarter-turn';

const corridor = { ...createShape('corridor', 0, 0), id: 'c' } as ShapeElement;

describe('quarter turns', () => {
  it('turns a Corridor by its rotation, a quarter each way', () => {
    expect(turnsAQuarter(corridor)).toBe(true);
    expect(quarterTurn(corridor, 1).rotation).toBe(90);
    expect(quarterTurn(corridor, -1).rotation).toBe(270);
    expect(quarterTurn({ ...corridor, rotation: 270 }, 1).rotation).toBeUndefined();
  });

  it('leaves a piece that does not turn alone', () => {
    const room = { ...createShape('room', 0, 0), id: 'r' } as ShapeElement;
    expect(turnsAQuarter(room)).toBe(false);
    expect(quarterTurn(room, 1)).toBe(room);
  });
});
