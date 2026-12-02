// The choice among a graph's candidate layouts (docs/specs/015-api/mcp-server.md §4.7 "Layout choices"): each drawn
// and judged by how large it opens and what its crossing lines cost, as graph-input.ts lays them out.

import { drawnCrossings, drawnScore, layoutScore } from './graph-crossings';
import { foldJudged } from './graph-fold-guard';
import type { LayoutDirection } from '@liveworkspace/element-model/auto-layout';
import type { FoldReturn } from './graph-wrap';
import type { Element } from './index';

// How much a tiered system diagram is preferred over a flow whose lines cross as often or more.
const TIERS_PREFERENCE = 1.25;
// How near the best straight-line score a candidate layout must come to be drawn and compared.
const DRAW_NEAR = 0.75;
// The most lines a drawing with two tiers side by side may cross beyond the drawing it was packed from.
const PACK_MAX_EXTRA = 1;

/** One candidate layout, placed but not yet drawn. */
export type Candidate = {
  elements: Element[];
  returns: FoldReturn[];
  dir: LayoutDirection;
  tiers?: boolean;
  // An end state moved to the outer row (graph-sink.ts): kept only where it crosses fewer lines.
  sink?: boolean;
  // A fold judged by where its lines cross as drawn (graph-fold-guard.ts): the unfolded flow's fit.
  fold?: { plainFit: number };
  // Two of its tiers set side by side (graph-tiers-pack.ts): wins only crossing at most one line more than its source.
  packedFrom?: Candidate;
};

/**
 * The best of `candidates` (at least one plain flow among them), each drawn by `finish` and opening at `fitOf`.
 */
export function chooseDrawn(
  candidates: readonly Candidate[],
  finish: (c: Candidate) => Element[],
  fitOf: (els: Element[]) => number,
): { els: Element[]; dir: LayoutDirection } {
  // Each finished, so the choice sees the lines as they are drawn: the one that opens largest with its heading and
  // key, as legible as it reads at that zoom and less what its crossing lines cost (drawnScore), is kept. Tiers draw a system as architects do, so they are
  // preferred (TIERS_PREFERENCE) wherever their lines cross no more than the flow's.
  // Only the flows whose straight-line score (layoutScore) comes near the best flow's are drawn: routing is most of
  // the cost, and one far behind before routing does not catch up. The tiers, already sifted above, always are.
  const pre = candidates.map((c) => layoutScore(c.elements));
  const bars = pre.filter(
    (_, i) => !(['tiers', 'sink', 'fold'] as const).some((k) => candidates[i]![k]),
  );
  const top = Math.max(...bars); // (a drawn fold may lose by where its lines cross: it sets no bar)
  // With tiers to compare, only the best flow is drawn beside them: drawing is most of the cost.
  const hasTiers = candidates.some((c) => c.tiers);
  const drawnOf = new Map<Candidate, ReturnType<typeof drawOnce>>();
  const draw = (c: Candidate) => drawnOf.get(c) ?? drawOnce(c);
  const drawOnce = (c: Candidate) => {
    const els = finish(c);
    const crossings = candidates.length > 1 ? drawnCrossings(els) : 0;
    const d = {
      els,
      crossings,
      dir: c.dir,
      tiers: c.tiers,
      sink: c.sink,
      fold: c.fold,
      packedFrom: c.packedFrom,
    };
    drawnOf.set(c, d);
    return d;
  };
  const kept = candidates.filter((c, i) => c.tiers || pre[i]! >= top * (hasTiers ? 1 : DRAW_NEAR));
  // The flows first (the tiers are judged against their crossings), then each tiers option in turn.
  // An end state on the outer row is drawn only when the flows as placed cross at all: it can win only by crossing
  // fewer (it comes last among the flows, as among the candidates).
  const flows = kept.filter((c) => !c.tiers && !c.sink).map(draw);
  const fewestAsPlaced = Math.min(...flows.map((d) => d.crossings));
  if (fewestAsPlaced > 0) flows.push(...kept.filter((c) => c.sink).map(draw));
  const fewest = Math.min(...flows.map((d) => d.crossings));
  let best: { els: Element[]; dir: LayoutDirection } | null = null;
  let bestScore = -1;
  // Among equal scores the earlier candidate wins, as in drawing order.
  let bestAt = -1;
  const beats = (s: number, at: number) => s > bestScore || (s === bestScore && at < bestAt);
  const judge = (d: ReturnType<typeof draw>, at: number) => {
    if (d.sink && d.crossings >= fewestAsPlaced) return;
    if (d.packedFrom && d.crossings > draw(d.packedFrom).crossings + PACK_MAX_EXTRA) return;
    const fit = fitOf(d.els);
    const crossings = d.fold ? foldJudged(d.els, fit, d.fold.plainFit) : d.crossings;
    if (crossings === null) return;
    const s =
      drawnScore(fit, crossings) * (d.tiers && d.crossings <= fewest ? TIERS_PREFERENCE : 1);
    if (beats(s, at)) [best, bestScore, bestAt] = [d, s, at];
  };
  flows.forEach((d, i) => judge(d, i));
  // Each tiers option by the best it could score (with no crossing: drawing moves no box, so its fit is known
  // before), most promising first; one that could not beat the best drawn so far is not drawn, routing being most
  // of the cost.
  const options = kept
    .map((c, at) => ({ c, at }))
    .filter(({ c }) => c.tiers)
    .map((o) => ({
      ...o,
      ceiling: drawnScore(fitOf(o.c.elements), 0) * TIERS_PREFERENCE,
    }))
    .sort((p, q) => q.ceiling - p.ceiling || p.at - q.at);
  for (const { c, at, ceiling } of options) if (beats(ceiling, at)) judge(draw(c), at);
  return best!;
}
