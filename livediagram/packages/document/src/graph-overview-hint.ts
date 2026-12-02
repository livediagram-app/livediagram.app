// A graph tab too dense to read at its opening zoom says so, and says what the editor offers instead
// (docs/specs/015-api/mcp-server.md §4.7 "A dense overview says to split it"): an overview tab of the groups as single
// boxes, each linked to a detail tab of its own. The note is advice only; the tab is drawn as asked.

import { drawnCrossings } from './graph-crossings';
import type { GraphInput } from './graph-input';
import { elementsFit } from './graph-wrap';
import type { Element } from './index';

// Under this opening zoom a tab is small on screen; with this many crossing lines, or this many nodes, it is dense.
export const OVERVIEW_MAX_FIT = 0.45;
export const OVERVIEW_MIN_CROSSINGS = 4;
export const OVERVIEW_MIN_NODES = 20;

// The edit that links a box to a tab, as update_document takes it.
const LINK_OP =
  'update_document ops [{"op":"update","elementId":"<box>","element":{"link":{"kind":"tab","tabId":"<tab>"}}}]';

/** What the reply says of a dense graph tab drawn as `elements`, or null when it reads well enough. */
export function graphOverviewNote(input: GraphInput, elements: readonly Element[]): string | null {
  const fit = Math.min(1, elementsFit(elements));
  if (fit >= OVERVIEW_MAX_FIT) return null;
  // Counted only for a tab already opening small: the count is quadratic in the lines' segments.
  const crossings = drawnCrossings(elements);
  const many = input.nodes.length >= OVERVIEW_MIN_NODES;
  if (crossings < OVERVIEW_MIN_CROSSINGS && !many) return null;
  const why =
    crossings >= OVERVIEW_MIN_CROSSINGS
      ? `${crossings} crossing lines`
      : `${input.nodes.length} boxes`;
  const parts = input.groups?.length ? 'its groups' : 'its main parts';
  return (
    `opens at ${Math.round(fit * 100)}% with ${why}. A system this dense reads better split: an overview tab of ` +
    `${parts} as single boxes, each linked to a tab of its own detail with ${LINK_OP}.`
  );
}
