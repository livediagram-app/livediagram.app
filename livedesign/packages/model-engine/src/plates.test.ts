import { describe, expect, it } from 'vitest';
import type { Model, Part } from './model';
import { parseModel } from './parse';
import {
  addPlate,
  movePartsToPlate,
  onPlate,
  platePartCounts,
  removePlate,
  withPlate,
} from './plates';

const part = (id: string, plate?: number): Part => ({
  id,
  shape: 'box',
  size: [10, 10, 10],
  at: [0, 0, 0],
  colour: '#fff',
  ...(plate ? { plate } : {}),
});

// docs/specs/032-model/model-pages.md "Plates".
describe('plates', () => {
  const two: Model = { parts: [part('a'), part('b', 2)], plates: 2 };

  it('shows each plate its own parts, and folds an edit of one back into the whole', () => {
    expect(onPlate(two, 2).parts.map((p) => p.id)).toEqual(['b']);
    // A part added on plate 2 goes on plate 2; plate 1 stays as it was, first.
    const made = { ...onPlate(two, 2), parts: [...onPlate(two, 2).parts, part('c')] };
    const back = withPlate(two, 2, made);
    expect(back.parts.map((p) => [p.id, p.plate ?? 1])).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 2],
    ]);
    expect(back.plates).toBe(2);
    // One plate: the model is its own view.
    const one: Model = { parts: [part('a')] };
    expect(onPlate(one, 1)).toBe(one);
  });

  it('adds plates up to the cap, removes only an empty one, and moves parts between them', () => {
    expect(addPlate(two)!.plates).toBe(3);
    expect(addPlate({ parts: [], plates: 9 })).toBeNull();
    expect(removePlate(two, 2)).toBeNull();
    const three = { parts: [part('a'), part('c', 3)], plates: 3 };
    const less = removePlate(three, 2)!;
    expect(less.plates).toBe(2);
    expect(less.parts.find((p) => p.id === 'c')!.plate).toBe(2);
    const moved = movePartsToPlate(two, ['a'], 2);
    expect(platePartCounts(moved)).toEqual([0, 2]);
    expect(movePartsToPlate(moved, ['a'], 1).parts[0]!.plate).toBeUndefined();
  });

  it('reads plates defensively: never fewer than the last one a part is on', () => {
    expect(parseModel({ parts: [part('a', 3)] }).plates).toBe(3);
    expect(parseModel({ parts: [part('a')], plates: 1 }).plates).toBeUndefined();
    expect(parseModel({ parts: [{ ...part('a'), plate: 40 }] }).parts[0]!.plate).toBeUndefined();
  });
});
