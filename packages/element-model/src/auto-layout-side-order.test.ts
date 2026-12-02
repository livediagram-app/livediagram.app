import { describe, expect, it } from 'vitest';
import { autoLayoutElements } from './auto-layout';
import type { BoxedElement, Element } from './element';

// docs/specs/015-api/mcp-server.md §4.7 "Side steps": a side step travels with the node that sends it out while the
// crossings are reduced (run 02's login flow is held in diagram-lint's screen-fit fixtures, login-loop-run).
const sq = (id: string): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 160,
  height: 60,
});
const edge = (from: string, to: string): Element => ({
  id: `${from}-${to}`,
  type: 'arrow',
  from: { kind: 'pinned', elementId: from, anchor: 's' },
  to: { kind: 'pinned', elementId: to, anchor: 'n' },
});
const laid = (ids: string[], pairs: string, flat: string[]) => {
  const els = autoLayoutElements(
    [...ids.map(sq), ...pairs.split(' ').map((p) => edge(...(p.split('>') as [string, string])))],
    { direction: 'TB', flatEdges: new Set(flat), fixedSizeIds: new Set(ids) },
  );
  return (id: string) => els.find((e) => e.id === id) as BoxedElement;
};

describe('side steps in the crossing reduction', () => {
  it('keeps a side step two nodes send out beside the first, and never loops on a ring of them', () => {
    const at = laid(['a', 'b', 'x', 'p', 'q'], 'a>x b>x a>p p>q q>p', [
      'a->x',
      'b->x',
      'p->q',
      'q->p',
    ]);
    for (const id of ['a', 'b', 'x', 'p', 'q']) expect(at(id)).toBeDefined();
    expect(at('x').y).toBe(at('a').y);
  });
});
