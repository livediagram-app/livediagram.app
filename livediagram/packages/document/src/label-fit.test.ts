import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { frameHeadingWidth, headingShortfall, widenToLabels, wordShortfall } from './label-fit';
import { layoutGraph } from './graph-input';
import type { BoxedElement, Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": words and headings never cut.
const sq = (id: string, x: number, label: string, width = 120): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y: 0,
  width,
  height: 60,
  label,
  textSize: 'md',
});
const at = (els: Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;

describe('label fit', () => {
  it('widens a box to its longest word and moves its right-hand neighbour by as much', () => {
    const els = [sq('a', 0, 'Supercalifragilistic', 80), sq('b', 120, 'B')];
    const out = widenToLabels(els);
    const d = at(out, 'a').width - 80;
    expect(d).toBeGreaterThan(0);
    expect(wordShortfall(at(out, 'a')).by).toBe(0);
    expect(at(out, 'b').x).toBe(120 + d);
  });

  it('never resizes an element the tab already held', () => {
    const els = [sq('a', 0, 'Supercalifragilistic', 80)];
    expect(widenToLabels(els, new Set(['a']))).toEqual(els);
  });

  it('sizes a group frame to its heading, nested or not', () => {
    const els = layoutGraph({
      nodes: [{ id: 'x', label: 'X', group: 'inner' }],
      groups: [
        { id: 'outer', label: 'Private data subnets across both zones', members: ['inner'] },
        { id: 'inner', label: 'Private app subnets (AZ a, AZ b)' },
      ],
      edges: [],
    });
    for (const id of ['outer', 'inner']) expect(headingShortfall(at(els, id)), id).toBe(0);
    expect(frameHeadingWidth('Data tier', 'md')).toBeGreaterThan(100);
  });

  it('widens 60 narrow boxes within budget', () => {
    const els = Array.from({ length: 60 }, (_, i) => sq(`n${i}`, i * 140, 'Infrastructure', 60));
    const ms = cpuMsOf(() => widenToLabels(els));
    expect(ms).toBeLessThan(cpuBudgetMs(300));
  });
});
