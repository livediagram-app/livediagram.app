import { describe, expect, it } from 'vitest';
import { graphOverviewNote } from './graph-overview-hint';
import { elementsFit } from './graph-wrap';
import { layoutGraph, type GraphInput } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "A dense overview says to split it".
const services = (n: number, step: number): GraphInput => ({
  nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}`, label: `Service ${i}` })),
  edges: Array.from({ length: n }, (_, i) => ({
    from: `n${i}`,
    to: `n${(i * step + 1) % n}`,
  })).filter((e) => e.from !== e.to),
});
const LINK =
  'update_document ops [{"op":"update","elementId":"<box>","element":{"link":{"kind":"tab","tabId":"<tab>"}}}]';

describe('graphOverviewNote', () => {
  it('a many-box tab opening small says so and names the tab link', () => {
    const graph = services(24, 3);
    expect(graphOverviewNote(graph, layoutGraph(graph))).toBe(
      'opens at 40% with 24 boxes. A system this dense reads better split: an overview tab of its main parts as ' +
        `single boxes, each linked to a tab of its own detail with ${LINK}.`,
    );
  });

  it('a tangled tab opening small names its crossings, and a grouped one its groups', () => {
    const graph = services(20, 5);
    const note = graphOverviewNote(
      { ...graph, groups: [{ id: 'g', label: 'G', members: ['n0'] }] },
      layoutGraph(graph),
    );
    expect(note).toMatch(
      /^opens at 42% with 4 crossing lines\. .* an overview tab of its groups as single boxes/,
    );
  });

  it('a small tab, or a big one that still opens large, says nothing', () => {
    const small = services(20, 3);
    expect(graphOverviewNote(small, layoutGraph(small))).toBeNull();
    const big = services(28, 3);
    expect(graphOverviewNote(big, layoutGraph(big))).toBeNull();
  });

  it('a tab opening small with few boxes and few crossings says nothing', () => {
    const graph = services(10, 3);
    const wide = layoutGraph(graph).map((el) =>
      el.type === 'arrow' ? el : { ...el, x: el.x * 6, width: el.width * 6 },
    );
    expect(elementsFit(wide)).toBeLessThan(0.45);
    expect(graphOverviewNote(graph, wide)).toBeNull();
  });
});
