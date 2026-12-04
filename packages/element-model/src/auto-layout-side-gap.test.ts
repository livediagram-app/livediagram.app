import { describe, expect, it } from 'vitest';
import { autoLayoutElements } from './auto-layout';
import { labelRoom } from './auto-layout-tidy-flow';
import type { BoxedElement, Element } from './element';

// docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole": a labelled side step stands as far from the node it
// leaves as its label needs, as a rank gap does.
const sq = (id: string): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 180,
  height: 64,
});
const edge = (id: string, from: string, to: string, label?: string): Element => ({
  id,
  type: 'arrow',
  from: { kind: 'pinned', elementId: from, anchor: 's' },
  to: { kind: 'pinned', elementId: to, anchor: 'n' },
  ...(label ? { label } : {}),
});

const laid = (label?: string, direction: 'TB' | 'LR' = 'TB') => {
  const els = autoLayoutElements(
    [
      sq('a'),
      sq('d'),
      sq('side'),
      sq('next'),
      edge('1', 'a', 'd'),
      edge('2', 'd', 'side', label),
      edge('3', 'd', 'next'),
    ],
    {
      direction,
      flatEdges: new Set(['d->side']),
      fixedSizeIds: new Set(['a', 'd', 'side', 'next']),
    },
  );
  const at = (id: string) => els.find((e) => e.id === id) as BoxedElement;
  return { d: at('d'), side: at('side') };
};

describe('a labelled side step', () => {
  it('is set its label room away, down the page', () => {
    const { d, side } = laid('Correct and verified');
    expect(side.x - (d.x + d.width)).toBeGreaterThanOrEqual(
      labelRoom('Correct and verified').w - 1,
    );
  });

  it('keeps the sibling gap when unlabelled', () => {
    const { d, side } = laid();
    expect(side.x - (d.x + d.width)).toBeLessThan(labelRoom('Correct and verified').w - 1);
  });

  it('is set two label lines and a pad away, across the page', () => {
    const { d, side } = laid('Correct', 'LR');
    expect(side.y - (d.y + d.height)).toBeGreaterThanOrEqual(labelRoom('Correct').h * 2);
  });
});
