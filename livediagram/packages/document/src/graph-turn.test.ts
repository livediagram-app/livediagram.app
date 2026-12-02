import { describe, expect, it } from 'vitest';
import { drawnCrossings } from './graph-crossings';
import { layoutGraph, type GraphInput } from './graph-input';
import { graphTurnedTo, graphTurnNote } from './graph-turn';

// A direction given, turned when the other is clearly cleaner (docs/specs/015-api/mcp-server.md §4.7 "A direction
// given can turn when the other is clearly cleaner").

const graph = (direction: 'down' | 'right', lines: string, nodes = 7): GraphInput => ({
  direction,
  nodes: Array.from({ length: nodes }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
  edges: lines.split(' ').map((pair) => {
    const [from, to] = pair.split('>');
    return { from: `n${from}`, to: `n${to}` };
  }),
});

// Found by search: asked down it crosses at least three times as many lines as drawn across, and the reverse.
const DOWN_TANGLED = '0>1 1>2 2>3 2>4 4>5 2>6 6>5 1>6 3>5 4>3 3>2 1>2 6>2';
const ACROSS_TANGLED = '0>1 0>2 1>3 3>4 4>5 0>6 3>0 1>2 2>3 2>5 1>2 1>0';
// Asked across it crosses three or more, but drawn down not clearly fewer.
const TANGLED_BOTH_WAYS = '0>1 1>2 0>3 2>4 4>5 5>6 1>5 6>2 6>4 6>3';

const crossingsAsAsked = (g: GraphInput) => drawnCrossings(layoutGraph(g, { keepDirection: true }));

describe('a direction turned when the other is clearly cleaner', () => {
  it('draws a graph asked down across when that crosses clearly fewer, and says so', () => {
    const g = graph('down', DOWN_TANGLED);
    const asked = crossingsAsAsked(g);
    const crossings = drawnCrossings(layoutGraph(g));
    expect(asked).toBeGreaterThanOrEqual(3);
    expect(asked - crossings).toBeGreaterThanOrEqual(3);
    expect(crossings).toBeLessThanOrEqual(asked / 3);
    expect(graphTurnedTo(g)).toBe('right');
    expect(graphTurnNote(g)).toBe(
      `drawn right, not down as asked: down crossed ${asked} lines, right crosses ${crossings}.`,
    );
  });

  it('draws a graph asked across down when that crosses clearly fewer', () => {
    const g = graph('right', ACROSS_TANGLED);
    layoutGraph(g);
    expect(graphTurnedTo(g)).toBe('down');
    expect(graphTurnNote(g)).toMatch(/^drawn down, not right as asked: right crossed \d+ lines/);
  });

  it('keeps the direction asked when the other is not clearly cleaner', () => {
    const g = graph('right', TANGLED_BOTH_WAYS);
    expect(drawnCrossings(layoutGraph(g))).toBeGreaterThanOrEqual(3);
    expect(graphTurnedTo(g)).toBeUndefined();
    expect(graphTurnNote(g)).toBeNull();
  });

  it('keeps the direction asked when told to, forgetting an earlier turn', () => {
    const g = graph('down', DOWN_TANGLED);
    layoutGraph(g);
    expect(graphTurnedTo(g)).toBe('right');
    layoutGraph(g, { keepDirection: true });
    expect(graphTurnedTo(g)).toBeUndefined();
    // The editor's Mermaid import: what a person pasted keeps its direction.
    layoutGraph(g, { wholeLabels: true });
    expect(graphTurnedTo(g)).toBeUndefined();
  });

  it('never turns a graph with no direction, a large one, a flowchart or another style', () => {
    const tangled = graph('down', DOWN_TANGLED);
    const { direction: _direction, ...auto } = tangled;
    const large = graph('down', DOWN_TANGLED, 13);
    const flowchart: GraphInput = {
      ...tangled,
      nodes: tangled.nodes.map((n, i) => (i === 2 ? { ...n, shape: 'diamond' } : n)),
    };
    const tree: GraphInput = { ...tangled, style: 'tree' };
    for (const g of [auto, large, flowchart, tree]) {
      layoutGraph(g);
      expect(graphTurnedTo(g)).toBeUndefined();
    }
  });

  it('never turns a calm graph', () => {
    const g = graph('right', '0>1 1>2 2>3');
    layoutGraph(g);
    expect(graphTurnedTo(g)).toBeUndefined();
  });

  it('names the turned drawing’s arrows as the one asked for would be', () => {
    const g = graph('down', DOWN_TANGLED);
    let n = 0;
    const els = layoutGraph(g, { makeEdgeId: () => `e${++n}` });
    expect(graphTurnedTo(g)).toBe('right');
    const ids = els.filter((e) => e.type === 'arrow').map((e) => e.id);
    expect(new Set(ids)).toEqual(
      new Set(Array.from({ length: ids.length }, (_, i) => `e${i + 1}`)),
    );
    expect(n).toBe(ids.length);
  });
});
