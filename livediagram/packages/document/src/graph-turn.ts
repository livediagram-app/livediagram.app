// A direction the caller chose, turned when the other draws clearly cleaner (docs/specs/015-api/mcp-server.md §4.7
// "Layout choices"): a flow asked to run across whose drawing crosses at least TURN_MIN_DROP more lines than the
// same graph drawn down, and over three times as many, is drawn down instead (or across, asked down), and the reply
// says so (graphTurnNote). Only a flow with a direction of its own; never a flowchart (it reads down by design). Only
// a small graph (TURN_MAX_NODES): the other direction is a second whole layout, inside the layout's CPU budget only
// while the graph is small.

import { drawnCrossings } from './graph-crossings';
import type { GraphInput } from './graph-input';
import { isFlowchart } from './graph-look-tones';
import type { Element } from './index';

// The fewest crossings the other direction must save, and the most it may keep (a third of the asked one's).
const TURN_MIN_DROP = 3;
const TURN_MAX_SHARE = 1 / 3;
// The most nodes a graph may have to be drawn the other way too: at 16 the two layouts cost over 400 ms.
export const TURN_MAX_NODES = 12;

type Turn = { direction: 'down' | 'right'; asked: number; crossings: number };

// The turn layoutGraph last made of each input it was given, for the reply's note.
const turns = new WeakMap<GraphInput, Turn>();

/**
 * The other direction's drawing when it crosses clearly fewer lines than `laid` (the graph as asked), else `laid`.
 * `layout` draws a graph as asked, without turning it; null keeps the direction asked.
 */
export function turnedLayout(
  input: GraphInput,
  laid: Element[],
  layout: ((graph: GraphInput) => Element[]) | null,
): Element[] {
  turns.delete(input);
  if (
    !layout ||
    !input.direction ||
    input.nodes.length > TURN_MAX_NODES ||
    (input.style ?? 'flow') !== 'flow' ||
    isFlowchart(input.nodes)
  )
    return laid;
  const asked = drawnCrossings(laid);
  if (asked < TURN_MIN_DROP) return laid;
  const direction = input.direction === 'right' ? 'down' : 'right';
  const other = layout({ ...input, direction });
  const crossings = drawnCrossings(other);
  if (asked - crossings < TURN_MIN_DROP || crossings > asked * TURN_MAX_SHARE) return laid;
  turns.set(input, { direction, asked, crossings });
  return other;
}

/** The direction `input` was last drawn in instead of the one it asked for, if layoutGraph turned it. */
export function graphTurnedTo(input: GraphInput): 'down' | 'right' | undefined {
  return turns.get(input)?.direction;
}

/** What the reply says of a turned graph, or null when it was drawn as asked. */
export function graphTurnNote(input: GraphInput): string | null {
  const turn = turns.get(input);
  if (!turn) return null;
  const was = turn.direction === 'down' ? 'right' : 'down';
  return (
    `drawn ${turn.direction}, not ${was} as asked: ${was} crossed ${turn.asked} lines, ${turn.direction} ` +
    `crosses ${turn.crossings}.`
  );
}
