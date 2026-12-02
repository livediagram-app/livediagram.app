// Round shapes that overlap are drawn see-through (docs/specs/015-api/mcp-server.md §4.7 "Overlapping circles are
// see-through"): two circles that cross, each partly over the other, are a Venn's sets, and opaque fills hid
// every overlap but the top one's (run b02). A round shape an agent writes with no opacity of its own takes the Venn
// template's, so the overlaps blend; one given an opacity keeps it.

import type { Element } from './index';

/** The Venn template's circle opacity (packages/templates template-builders-venn.ts). */
export const OVERLAP_OPACITY = 0.45;
// Circles touching by less than this share of the smaller's radius do not count as overlapping.
const CROSS_SHARE = 0.1;

type Round = Element & { type: 'shape'; x: number; y: number; width: number; height: number };
const isRound = (e: Element): e is Round => e.type === 'shape' && e.shape === 'circle';

// Each circle (stretched or not) as one of its mean radius: two cross when their centres are nearer than their radii's sum (less
// a sliver) and further than their difference (neither within the other).
function cross(a: Round, b: Round): boolean {
  const [ra, rb] = [(a.width + a.height) / 4, (b.width + b.height) / 4];
  const d = Math.hypot(
    a.x + a.width / 2 - (b.x + b.width / 2),
    a.y + a.height / 2 - (b.y + b.height / 2),
  );
  return d < ra + rb - CROSS_SHARE * Math.min(ra, rb) && d > Math.abs(ra - rb);
}

/** The elements with every crossing round shape in `fresh` (all, when absent) and no opacity of its own made
 *  see-through. Quadratic in the round shapes, a handful on a tab. */
export function seeThroughOverlaps(
  elements: readonly Element[],
  fresh?: ReadonlySet<string>,
): Element[] {
  const round = elements.filter(isRound);
  const clear = new Set<string>();
  for (const [i, a] of round.entries())
    for (const b of round.slice(i + 1))
      if (cross(a, b)) {
        clear.add(a.id);
        clear.add(b.id);
      }
  return elements.map((e): Element =>
    isRound(e) && clear.has(e.id) && (!fresh || fresh.has(e.id)) && e.opacity === undefined
      ? { ...e, opacity: OVERLAP_OPACITY }
      : e,
  );
}
