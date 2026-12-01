import { describe, expect, it } from 'vitest';
import { freeDanglingEnds } from './arrow-free-ends';
import type { Element } from './element';

const box = (id: string, x: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width: 100,
  height: 100,
});

const before: Element[] = [
  box('a', 0),
  box('b', 300),
  {
    id: 'ab',
    type: 'arrow',
    from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
    to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
  },
  {
    id: 'hung',
    type: 'arrow',
    from: { kind: 'on-arrow', arrowId: 'ab', t: 0.5 },
    to: { kind: 'free', x: 200, y: 300 },
  },
];

describe('freeDanglingEnds', () => {
  it('frees each end naming an element that is not there, where it was drawn', () => {
    const left = before.filter((el) => el.id !== 'b');
    const out = freeDanglingEnds(left, before);
    expect(out[1]).toMatchObject({
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'free', x: 300, y: 50 },
    });
    expect(out[2]).toBe(left[2]);
  });

  it('frees an end hung off an arrow that went', () => {
    const left = before.filter((el) => el.id !== 'ab');
    expect(freeDanglingEnds(left, before)[2]).toMatchObject({
      from: { kind: 'free', x: 200, y: 50 },
    });
  });

  it('hands back the same array when every end is whole', () => {
    expect(freeDanglingEnds(before, before)).toBe(before);
  });
});
