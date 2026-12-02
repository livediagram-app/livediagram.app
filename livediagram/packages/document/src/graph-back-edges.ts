// A flow ordered without its lines back (docs/specs/015-api/mcp-server.md §4.7 "Layout choices"): a line back to an
// earlier step is routed round the outside, yet the layered order still pulls the steps it joins toward each other,
// so a loop can drag a step out of line with the one it follows (the matching-service fixture's retry). The flow is
// also placed without them, its boxes moved to those places with every line kept, and drawn to compare
// (graph-input.ts).

import { isBoxed, type Element } from './index';

type Edge = { from: string; to: string };

/** The edges that run forward along the flow as `placed` lays it out (not back to a step before their start). */
export function forwardEdges<E extends Edge>(
  placed: readonly Element[],
  edges: readonly E[],
  axis: 'TB' | 'LR',
): E[] {
  const at = new Map(
    placed
      .filter(isBoxed)
      .map((b) => [b.id, axis === 'TB' ? b.y + b.height / 2 : b.x + b.width / 2] as const),
  );
  return edges.filter((e) => (at.get(e.to) ?? 0) >= (at.get(e.from) ?? 0));
}

/** `elements` with each box moved to where `places` has it; lines stay pinned to their boxes. */
export function movedTo(elements: readonly Element[], places: readonly Element[]): Element[] {
  const at = new Map(places.filter(isBoxed).map((b) => [b.id, b] as const));
  return elements.map((el) => {
    const p = isBoxed(el) ? at.get(el.id) : undefined;
    return p ? { ...el, x: p.x, y: p.y } : el;
  });
}

/**
 * `placed` with its boxes moved to where `layout` places them given only the edges that run forward, or null where
 * every edge already does (the same drawing).
 */
export function unloopedFlow<E extends Edge>(
  placed: readonly Element[],
  edges: readonly E[],
  axis: 'TB' | 'LR',
  layout: (forward: E[]) => readonly Element[],
): Element[] | null {
  const forward = forwardEdges(placed, edges, axis);
  return forward.length < edges.length ? movedTo(placed, layout(forward)) : null;
}
