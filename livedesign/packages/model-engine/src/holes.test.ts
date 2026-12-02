import { describe, expect, it } from 'vitest';
import { partBounds } from './geometry';
import { groupLooseHoles, looseHoles } from './holes';
import type { Model, Part } from './model';

const part = (id: string, over: Partial<Part> = {}): Part => ({
  id,
  shape: 'box',
  size: [20, 20, 4],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});

// docs/specs/032-model/model-pages.md "Exports": A hole that will not cut.
describe('loose holes', () => {
  const tag = part('tag');
  const hole = part('h', { shape: 'cylinder', size: [4, 4, 6], at: [0, 5, -1], hole: true });

  it('finds a hole in a solid it is not grouped with, and groups it to cut', () => {
    const m: Model = { parts: [tag, hole] };
    expect(looseHoles(m, partBounds)).toEqual([{ hole: 'h', solids: ['tag'] }]);
    const fixed = groupLooseHoles(m, partBounds);
    const g = fixed.parts.map((p) => p.group);
    expect(g[0]).toBeTruthy();
    expect(g[0]).toBe(g[1]);
    expect(looseHoles(fixed, partBounds)).toEqual([]);
  });

  it('leaves a grouped hole, and one in empty air, alone', () => {
    expect(
      looseHoles(
        {
          parts: [
            { ...tag, group: 'g' },
            { ...hole, group: 'g' },
          ],
        },
        partBounds,
      ),
    ).toEqual([]);
    expect(looseHoles({ parts: [tag, { ...hole, at: [80, 0, 0] }] }, partBounds)).toEqual([]);
  });

  it('counts a hole grouped with holes alone as loose', () => {
    const other = { ...hole, id: 'h2', at: [5, 0, 0] as Part['at'], group: 'g' };
    const m: Model = { parts: [tag, { ...hole, group: 'g' }, other] };
    expect(looseHoles(m, partBounds).map((l) => l.hole)).toEqual(['h', 'h2']);
  });
});
