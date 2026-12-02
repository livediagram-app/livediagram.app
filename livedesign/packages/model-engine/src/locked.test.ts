import { describe, expect, it } from 'vitest';
import { keepLocked, moveParts, setLocked, type Model } from './index';

const part = (id: string, x: number, locked = false) => ({
  id,
  shape: 'box' as const,
  size: [10, 10, 10] as [number, number, number],
  at: [x, 0, 0] as [number, number, number],
  colour: '#3b82f6',
  ...(locked ? { locked: true as const } : {}),
});

// docs/specs/032-model/model-pages.md "Locking".
describe('keepLocked', () => {
  const before: Model = { parts: [part('a', 0, true), part('b', 20)] };

  it('puts a locked part back as it was after a move, and lets the free one move', () => {
    const after = keepLocked(before, moveParts(before, ['a', 'b'], [5, 0, 0]));
    expect(after.parts.map((p) => p.at[0])).toEqual([0, 25]);
  });

  it('puts a deleted locked part back in its place', () => {
    const after = keepLocked(before, { parts: [before.parts[1]!] });
    expect(after.parts.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('lets Unlock through, and nothing else of it in the same edit', () => {
    const freed = keepLocked(before, setLocked(before, ['a'], false));
    expect(freed.parts[0]!.locked).toBeUndefined();
    const moved = moveParts(setLocked(before, ['a'], false), ['a'], [5, 0, 0]);
    expect(keepLocked(before, moved).parts[0]!.at[0]).toBe(0);
  });

  it('changes nothing for a model with nothing locked', () => {
    const free: Model = { parts: [part('b', 20)] };
    const after = moveParts(free, ['b'], [1, 0, 0]);
    expect(keepLocked(free, after)).toBe(after);
  });
});
