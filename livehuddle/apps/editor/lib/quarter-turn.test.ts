import { describe, expect, it } from 'vitest';
import { applyShapeVariant, createShape, type ShapeElement } from '@livehuddle/document';
import { quarterTurn, turnGroup, turnsAQuarter } from './quarter-turn';

const corridor = { ...createShape('corridor', 0, 0), id: 'c' } as ShapeElement;

describe('quarter turns', () => {
  it('turns a Corridor by its rotation, a quarter each way', () => {
    expect(turnsAQuarter(corridor)).toBe(true);
    expect(quarterTurn(corridor, 1).rotation).toBe(90);
    expect(quarterTurn(corridor, -1).rotation).toBe(270);
    expect(quarterTurn({ ...corridor, rotation: 270 }, 1).rotation).toBeUndefined();
  });

  // screen-and-room-sign.md "TV": the free-standing Screen turns from Rotate as a Rug does; a wall Screen never does.
  it('turns a TV by its facing, and leaves a wall Screen alone', () => {
    const tv = {
      ...applyShapeVariant(createShape('screen', 100, 100), 'tv'),
      id: 'tv',
    } as ShapeElement;
    expect(turnsAQuarter(tv)).toBe(true);
    const right = quarterTurn(tv, 1);
    expect(right.chairFacing).toBe('e');
    expect([right.width, right.height]).toEqual([tv.height, tv.width]);
    expect(quarterTurn(tv, -1).chairFacing).toBe('w');
    expect(quarterTurn(right, -1).chairFacing).toBe('n');
    const wall = { ...createShape('screen', 0, 0), id: 's' } as ShapeElement;
    expect(turnsAQuarter(wall)).toBe(false);
    expect(quarterTurn(wall, 1)).toBe(wall);
  });

  it('leaves a piece that does not turn alone', () => {
    const room = { ...createShape('room', 0, 0), id: 'r' } as ShapeElement;
    expect(turnsAQuarter(room)).toBe(false);
    expect(quarterTurn(room, 1)).toBe(room);
  });

  it('turns a Fence by swapping its sides about its middle', () => {
    const fence = {
      ...createShape('fence', 0, 0),
      id: 'f',
      x: 100,
      y: 100,
      width: 200,
      height: 20,
    } as ShapeElement;
    expect(turnsAQuarter(fence)).toBe(true);
    expect(quarterTurn(fence, 1)).toMatchObject({ x: 190, y: 10, width: 20, height: 200 });
    expect(quarterTurn(fence, 2)).toBe(fence);
  });
});

describe('turnGroup', () => {
  const table = (id: string, x: number) =>
    ({ ...createShape('pool-table', x, 0), id, width: 88, height: 240 }) as ShapeElement;
  const middle = (el: ShapeElement) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
  // QA 2026-11-29: three Pool Tables in a row, each turned where it stood, overlapped one another.
  it('turns a row about its middle, so the pieces never overlap', () => {
    const row = [table('a', 0), table('b', 112), table('c', 224)];
    const turned = turnGroup(row, 1);
    const [a, b, c] = ['a', 'b', 'c'].map((id) => turned.get(id));
    if (!a || !b || !c) throw new Error('turnGroup dropped a piece of the row');
    // A column now, down the row's middle, each turned and the same distance apart.
    for (const t of [a, c]) expect(middle(t).x).toBeCloseTo(middle(b).x);
    expect(middle(b).x).toBeCloseTo(middle(row[1]!).x);
    expect(middle(b).y).toBeCloseTo(middle(row[1]!).y);
    expect(middle(c).y - middle(b).y).toBeCloseTo(112);
    expect(a.width).toBe(quarterTurn(row[0]!, 1).width);
    // Four quarters bring it back.
    let back = row;
    for (let i = 0; i < 4; i++) back = back.map((el) => turnGroup(back, 1).get(el.id)!);
    back.forEach((el, i) => {
      expect(middle(el).x).toBeCloseTo(middle(row[i]!).x);
      expect(middle(el).y).toBeCloseTo(middle(row[i]!).y);
    });
  });

  it('turns one piece where it stands, and leaves out what does not turn', () => {
    const one = table('a', 40);
    expect(turnGroup([one], 1).get('a')).toEqual(quarterTurn(one, 1));
    const room = { ...createShape('room', 0, 0), id: 'r' } as ShapeElement;
    expect(turnGroup([room, one], 1).has('r')).toBe(false);
  });
});
