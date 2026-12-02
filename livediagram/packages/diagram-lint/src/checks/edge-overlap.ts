// `edge-overlap` (warning): two arrows whose lines run on top of each other, so they read as one doubled line: a
// stretch at least LINT_EDGE_OVERLAP_MIN_PX long where a segment of each lies within LINT_EDGE_OVERLAP_GAP_PX of the
// other and parallel to it (docs/specs/024-agents/diagram-lint.md). One finding a pair. A fork or merge (both arrows
// pinned to one element at one anchor on the same end) reads as one line branching and is not counted; nor is a line
// drawn over by choice or a rule, as for crossings. Skipped above LINT_MAX_ARROWS, as crossings are.

import type { ArrowElement, Endpoint, Point } from '@livediagram/document';
import { arrowName, arrowSelector } from '../arrow-names';
import {
  LINT_EDGE_OVERLAP_GAP_PX,
  LINT_EDGE_OVERLAP_MIN_PX,
  LINT_MAX_ARROWS,
  LINT_MAX_LINES_PER_CODE,
  LINT_MOVE_CLEAR,
} from '../constants';
import { refOf, type DrawableArrow, type LintContext } from '../context';
import { fixes } from '../fixes';
import { isRule } from '../measures';
import { restyledRoutes } from '../restyle';
import type { Check, RawFinding } from './types';

// Two segments this close to parallel (the sine of about 3 degrees) run side by side.
const PARALLEL_SINE = 0.05;

type Run = { length: number; at: Point; along: Point };

// The longest stretch two routes run on top of each other, with where it starts and its direction; null when none
// reaches the minimum.
export function sharedRun(p: readonly Point[], q: readonly Point[]): Run | null {
  let best: Run | null = null;
  for (let i = 1; i < p.length; i++) {
    const a0 = p[i - 1]!;
    const a1 = p[i]!;
    const ax = a1.x - a0.x;
    const ay = a1.y - a0.y;
    const len = Math.hypot(ax, ay);
    if (len < LINT_EDGE_OVERLAP_MIN_PX) continue;
    const ux = ax / len;
    const uy = ay / len;
    for (let j = 1; j < q.length; j++) {
      const b0 = q[j - 1]!;
      const b1 = q[j]!;
      const bx = b1.x - b0.x;
      const by = b1.y - b0.y;
      const blen = Math.hypot(bx, by);
      if (blen < LINT_EDGE_OVERLAP_MIN_PX) continue;
      if (Math.abs(ux * by - uy * bx) / blen > PARALLEL_SINE) continue;
      const off0 = ux * (b0.y - a0.y) - uy * (b0.x - a0.x);
      const off1 = ux * (b1.y - a0.y) - uy * (b1.x - a0.x);
      if (Math.abs(off0) > LINT_EDGE_OVERLAP_GAP_PX || Math.abs(off1) > LINT_EDGE_OVERLAP_GAP_PX)
        continue;
      const t0 = ux * (b0.x - a0.x) + uy * (b0.y - a0.y);
      const t1 = ux * (b1.x - a0.x) + uy * (b1.y - a0.y);
      const from = Math.max(0, Math.min(t0, t1));
      const to = Math.min(len, Math.max(t0, t1));
      const length = to - from;
      if (length >= LINT_EDGE_OVERLAP_MIN_PX && (!best || length > best.length))
        best = {
          length,
          at: { x: a0.x + ux * from, y: a0.y + uy * from },
          along: { x: ux, y: uy },
        };
    }
  }
  return best;
}

const sameEnd = (a: Endpoint, b: Endpoint) =>
  a.kind === 'pinned' &&
  b.kind === 'pinned' &&
  a.elementId === b.elementId &&
  a.anchor === b.anchor;

// Both leave one element at one anchor (a fork) or both arrive at one (a merge).
const forkOrMerge = (p: ArrowElement, q: ArrowElement) =>
  sameEnd(p.from, q.from) || sameEnd(p.to, q.to);

const counted = (d: DrawableArrow) => d.arrow.routeBehind !== false && !isRule(d);

const near = (a: DrawableArrow, b: DrawableArrow) =>
  a.bounds.x <= b.bounds.x + b.bounds.width + LINT_EDGE_OVERLAP_GAP_PX &&
  b.bounds.x <= a.bounds.x + a.bounds.width + LINT_EDGE_OVERLAP_GAP_PX &&
  a.bounds.y <= b.bounds.y + b.bounds.height + LINT_EDGE_OVERLAP_GAP_PX &&
  b.bounds.y <= a.bounds.y + a.bounds.height + LINT_EDGE_OVERLAP_GAP_PX;

/** Every pair of drawable arrows that run on top of each other; null above LINT_MAX_ARROWS. */
export function edgeOverlapPairs(
  ctx: Pick<LintContext, 'drawable'>,
): { p: DrawableArrow; q: DrawableArrow; run: Run }[] | null {
  const arrows = ctx.drawable.filter(counted);
  if (ctx.drawable.length > LINT_MAX_ARROWS) return null;
  const pairs: { p: DrawableArrow; q: DrawableArrow; run: Run }[] = [];
  for (let i = 0; i < arrows.length; i++) {
    for (let j = i + 1; j < arrows.length; j++) {
      const [p, q] = [arrows[i]!, arrows[j]!];
      if (!near(p, q) || forkOrMerge(p.arrow, q.arrow)) continue;
      const run = sharedRun(p.polyline, q.polyline);
      if (run) pairs.push({ p, q, run });
    }
  }
  return pairs;
}

// The fix: a line style for one of the two that parts them, else a move of the box at the second's own end, clear of
// the run, across it. Re-routing costs a route a style, so only the pairs the text report prints try styles.
function fixFor(
  ctx: LintContext,
  p: DrawableArrow,
  q: DrawableArrow,
  run: Run,
  tryStyles: boolean,
): string {
  for (const d of tryStyles ? [q, p] : []) {
    const other = d === q ? p : q;
    for (const { style, route } of restyledRoutes(ctx, d.arrow))
      if (!sharedRun(route, other.polyline))
        return fixes.edgeOverlap(ctx.source, { arrow: arrowSelector(ctx, d.arrow), style }, null);
  }
  const end = q.to ?? q.from;
  const by = {
    dx: Math.round(-run.along.y * LINT_MOVE_CLEAR * 2),
    dy: Math.round(run.along.x * LINT_MOVE_CLEAR * 2),
  };
  return fixes.edgeOverlap(
    ctx.source,
    null,
    end ? { box: refOf(ctx, end.id), by } : { box: arrowSelector(ctx, q.arrow), by },
  );
}

export const edgeOverlap: Check = (ctx) => {
  const pairs = edgeOverlapPairs(ctx);
  if (!pairs) return [];
  return pairs.map(({ p, q, run }, i): RawFinding => ({
    code: 'edge-overlap',
    refs: [refOf(ctx, p.arrow.id), refOf(ctx, q.arrow.id)],
    message: `${arrowName(ctx, p.arrow)} and ${arrowName(ctx, q.arrow)} run on top of each other for ${Math.round(run.length)} px`,
    fix: fixFor(ctx, p, q, run, i < LINT_MAX_LINES_PER_CODE),
    at: run.at,
  }));
};
