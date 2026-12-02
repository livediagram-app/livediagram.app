// A state machine's many-input end state on the outer row (docs/specs/015-api/mcp-server.md §4.7 "Layout choices"):
// a state that SINK_MIN_INPUTS or more states lead into and that leads on only to an end (Cancelled, with its one
// line to the final state) is drawn a second way, below every other box down a flow that runs across (beside them,
// down one that runs down), in its own rank still. There its lines arrive from one side instead of threading between
// the rows. A small flow without groups only; that drawing wins only by crossing fewer lines than the flow as placed,
// and then only if it scores best (graph-input.ts drawnScore).

import type { GraphInput } from './graph-input';
import { isBoxed, type Element } from './index';

// The fewest states leading into an end state for it to be drawn on the outer row too.
const SINK_MIN_INPUTS = 3;
// The space between the outer row and the boxes beside it.
const SINK_GAP = 48;

type Edges = readonly { from: string; to: string }[];

/** The ids of the graph's many-input end states: SINK_MIN_INPUTS or more lines in, and out only to an end. */
export function endStatesOf(graph: Pick<GraphInput, 'nodes' | 'edges'>): string[] {
  const outs = new Map<string, string[]>();
  const ins = new Map<string, Set<string>>();
  for (const e of graph.edges as Edges) {
    if (e.from === e.to) continue;
    outs.set(e.from, [...(outs.get(e.from) ?? []), e.to]);
    ins.set(e.to, (ins.get(e.to) ?? new Set()).add(e.from));
  }
  const isEnd = (id: string) => !outs.has(id);
  return graph.nodes
    .filter((n) => (ins.get(n.id)?.size ?? 0) >= SINK_MIN_INPUTS)
    .filter((n) => (outs.get(n.id) ?? []).every(isEnd) && (outs.get(n.id)?.length ?? 0) > 0)
    .map((n) => n.id);
}

/** `elements` with each of `ids` moved past every other box across the flow (below them down a flow that runs
 * across, right of them down one that runs down), keeping its place along it. */
export function onOuterRow(
  elements: readonly Element[],
  ids: readonly string[],
  axis: 'TB' | 'LR',
): Element[] {
  const moving = new Set(ids);
  const boxes = elements.filter((e) => !moving.has(e.id)).filter(isBoxed);
  const across = axis === 'LR' ? 'y' : 'x';
  const size = axis === 'LR' ? 'height' : 'width';
  const edge = Math.max(...boxes.map((b) => b[across] + b[size]));
  return elements.map((el) =>
    moving.has(el.id) && isBoxed(el) ? { ...el, [across]: edge + SINK_GAP } : el,
  );
}
