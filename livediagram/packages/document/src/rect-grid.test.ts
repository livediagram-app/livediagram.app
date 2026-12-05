import { describe, expect, it } from 'vitest';
import { RectGrid } from './rect-grid';

// The grid only filters: every item whose bounds meet the question's is offered, each once, and none far away.
describe('RectGrid', () => {
  const offered = (grid: RectGrid<string>, x0: number, y0: number, x1: number, y1: number) => {
    const seen: string[] = [];
    grid.some(x0, y0, x1, y1, (item) => {
      seen.push(item);
      return false;
    });
    return seen.sort();
  };

  it('offers the items near the question, each once, and none far off', () => {
    const grid = new RectGrid<string>(100);
    grid.add('a', 0, 0, 50, 50);
    grid.add('wide', 0, 0, 450, 20);
    grid.add('far', 1000, 1000, 1010, 1010);
    expect(offered(grid, 10, 10, 20, 20)).toEqual(['a', 'wide']);
    expect(offered(grid, 420, 0, 430, 10)).toEqual(['wide']);
    expect(offered(grid, 600, 600, 610, 610)).toEqual([]);
  });

  it('offers an item that only touches the question at an edge', () => {
    const grid = new RectGrid<string>(100);
    grid.add('a', 0, 0, 100, 100);
    expect(offered(grid, 100, 100, 150, 150)).toEqual(['a']);
  });

  it('takes bounds in either order', () => {
    const grid = new RectGrid<string>(100);
    grid.add('line', 300, 300, 0, 0);
    expect(offered(grid, 150, 150, 160, 160)).toEqual(['line']);
  });

  it('offers to every question an item too large or not finite to file', () => {
    const grid = new RectGrid<string>(1);
    grid.add('huge', 0, 0, 10_000, 10_000);
    grid.add('lost', Number.NaN, 0, 5, 5);
    grid.add('small', 50_000, 50_000, 50_001, 50_001);
    expect(offered(grid, -900, -900, -899, -899)).toEqual(['huge', 'lost']);
  });

  it('asks every item a question too large to ask by cell', () => {
    const grid = new RectGrid<string>(1);
    grid.add('a', 0, 0, 1, 1);
    grid.add('b', 9000, 9000, 9001, 9001);
    expect(offered(grid, 0, 0, 10_000, 10_000)).toEqual(['a', 'b']);
  });

  it('stops at the first item the test holds for', () => {
    const grid = new RectGrid<number>();
    for (let i = 0; i < 5; i++) grid.add(i, 0, 0, 10, 10);
    let asked = 0;
    expect(grid.some(0, 0, 10, 10, (n) => (asked++, n === 1))).toBe(true);
    expect(asked).toBe(2);
    expect(grid.some(0, 0, 10, 10, () => false)).toBe(false);
  });
});
