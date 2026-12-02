import { describe, expect, it } from 'vitest';
import { chooseDrawn, type Candidate } from './graph-choice';
import { drawnCrossings } from './graph-crossings';
import type { Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers": a drawing with two tiers side by side may cross at
// most one line more than the option it was packed from.
const box = (id: string, x: number, y: number) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 60,
    height: 40,
    label: id,
  }) as unknown as Element;
const arrow = (id: string, from: string, to: string, out: string, into: string) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: out },
    to: { kind: 'pinned', elementId: to, anchor: into },
  }) as unknown as Element;
// Pairs of lines that cross, `n` of them, side by side; `scale` sizes the whole drawing (smaller opens larger).
const drawing = (n: number, scale: number): Element[] =>
  Array.from({ length: Math.max(1, n) }, (_, i) => {
    const x = i * 400 * scale;
    const s = 300 * scale;
    const boxes = [
      box(`a${i}`, x, 0),
      box(`b${i}`, x + s, s),
      box(`c${i}`, x + s, 0),
      box(`d${i}`, x, s),
    ];
    return n === 0
      ? boxes
      : [
          ...boxes,
          arrow(`p${i}`, `a${i}`, `b${i}`, 'e', 'w'),
          arrow(`q${i}`, `c${i}`, `d${i}`, 'w', 'e'),
        ];
  }).flat();
const fit = (els: Element[]) =>
  1 / Math.max(...els.filter((e) => e.type !== 'arrow').map((e) => (e as { x: number }).x + 60));
const choose = (cs: Candidate[]) => chooseDrawn(cs, (c) => c.elements, fit).els;

describe('chooseDrawn: a packed drawing', () => {
  it('wins crossing one line more than its source, when it opens larger', () => {
    expect(drawnCrossings(drawing(1, 1))).toBe(1);
    const source: Candidate = { elements: drawing(0, 1), returns: [], dir: 'TB', tiers: true };
    const packed: Candidate = {
      elements: drawing(1, 0.5),
      returns: [],
      dir: 'TB',
      tiers: true,
      packedFrom: source,
    };
    expect(choose([source, packed])).toBe(packed.elements);
  });

  it('is refused crossing two more, however large it opens', () => {
    const source: Candidate = { elements: drawing(0, 1), returns: [], dir: 'TB', tiers: true };
    const packed: Candidate = {
      elements: drawing(2, 0.1),
      returns: [],
      dir: 'TB',
      tiers: true,
      packedFrom: source,
    };
    expect(choose([source, packed])).toBe(source.elements);
  });
});
