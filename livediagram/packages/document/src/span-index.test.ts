import { describe, expect, it } from 'vitest';
import { spanIndex } from './span-index';

const box = (id: string, x: number, width: number) => ({ id, x, width });
const ids = (found: readonly { id: string }[]) => found.map((b) => b.id).sort();

describe('spanIndex', () => {
  const boxes = [box('a', 0, 100), box('b', 100, 100), box('c', 300, 100), box('d', -250, 50)];
  const query = spanIndex(
    boxes,
    (b) => b.x,
    (b) => b.x + b.width,
  );

  it('finds what overlaps a span, touching ends included, each once', () => {
    expect(ids(query(150, 160))).toEqual(['b']);
    expect(ids(query(100, 100))).toEqual(['a', 'b']);
    expect(ids(query(0, 400))).toEqual(['a', 'b', 'c']);
    expect(ids(query(-230, -210))).toEqual(['d']);
    expect(query(220, 280)).toEqual([]);
  });

  it('answers a query far wider than its buckets', () => {
    expect(ids(query(-1e9, 1e9))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(query(-1e9, 150))).toEqual(['a', 'b', 'd']);
  });

  it('files a span too wide, or not finite, where every query reads it', () => {
    const wide = [
      box('w', 0, 1e9),
      box('n', Number.NaN, 10),
      box('i', 0, Infinity),
      box('s', 5, 10),
    ];
    const q = spanIndex(
      wide,
      (b) => b.x,
      (b) => b.x + b.width,
    );
    expect(ids(q(500_000, 500_001))).toEqual(['i', 'w']);
    expect(ids(q(6, 7))).toEqual(['i', 's', 'w']);
  });

  it('indexes nothing', () => {
    expect(
      spanIndex(
        [] as { id: string; x: number }[],
        (b) => b.x,
        (b) => b.x,
      )(0, 1),
    ).toEqual([]);
  });
});
