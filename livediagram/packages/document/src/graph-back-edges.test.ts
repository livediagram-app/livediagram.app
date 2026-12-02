import { describe, expect, it } from 'vitest';
import { forwardEdges, movedTo, unloopedFlow } from './graph-back-edges';
import type { Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Layout choices": a flow is also ordered without its lines back.
const box = (id: string, x: number, y: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 50,
});
const line: Element = {
  id: 'l',
  type: 'arrow',
  from: { kind: 'pinned', elementId: 'a', anchor: 's' },
  to: { kind: 'pinned', elementId: 'b', anchor: 'n' },
};
const placed = [box('a', 0, 0), box('b', 200, 100), line];
const back = [
  { from: 'a', to: 'b' },
  { from: 'b', to: 'a' },
];

describe('a flow without its lines back', () => {
  it('keeps the edges that run forward down the page and across it', () => {
    expect(forwardEdges(placed, back, 'TB')).toEqual([back[0]]);
    expect(forwardEdges(placed, back, 'LR')).toEqual([back[0]]);
  });

  it('moves each box to its new place, leaving lines and boxes it does not place', () => {
    const moved = movedTo(placed, [box('a', 7, 9)]);
    expect(moved[0]).toMatchObject({ x: 7, y: 9 });
    expect(moved[1]).toBe(placed[1]);
    expect(moved[2]).toBe(line);
  });

  it('places the flow from its forward edges, or not at all where every edge runs forward', () => {
    const seen: unknown[] = [];
    const out = unloopedFlow(placed, back, 'TB', (forward) => {
      seen.push(forward);
      return [box('b', 0, 300)];
    });
    expect(seen).toEqual([[back[0]]]);
    expect(out?.[1]).toMatchObject({ x: 0, y: 300 });
    expect(unloopedFlow(placed, [back[0]!], 'TB', () => [])).toBeNull();
  });
});
