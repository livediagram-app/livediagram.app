// Untangling a graph (docs/specs/024-agents/diagram-lint.md "Where it runs"), for a call that asks to tidy: a graph
// source with any tangle is drawn again in both directions and every line style, even where the source sets them,
// each linted, and the variant that tangles least is returned when it clearly beats the source as given. Never run
// unasked: the layout already picks its direction by drawn crossings and its router prices each crossing, so on a
// source that sets neither the variants measured no better, only a layout and lint dearer.
// Flow and tree layouts only: a mind map, cycle, sequence, storm, lanes or C4 layout sets its own shape.

import type { LintReport } from '@livediagram/api-schema';
import type { ArrowStyle, GraphInput } from '@livediagram/document';
import { consoleLintLogger, type LintLogger } from '@liveworkspace/diagram-lint/log';
import { LINT_UNTANGLE_MIN_DROP, LINT_UNTANGLE_MIN_SHARE } from './constants';
import { lintGraph } from './lint';

const DIRECTIONS = ['down', 'right'] as const;
const LINES: readonly ArrowStyle[] = ['angled', 'straight', 'curved'];
// A flow's and a tree's own line style.
const DEFAULT_LINES: ArrowStyle = 'angled';

/** Lines that cross, pass behind a box, or run on top of another: what an untangle lowers. */
export function tangleOf(report: LintReport): number {
  const m = report.measures;
  return (m.crossings ?? 0) + m.behind + (m.edgeOverlaps ?? 0);
}

export type Untangled = {
  input: GraphInput;
  // The line style the kept variant set, and its direction when the variant changed it.
  direction?: 'down' | 'right';
  lines: ArrowStyle;
  before: { crossings: number; tangle: number };
  after: { crossings: number; tangle: number };
};

/** Whether a graph's layout is one an untangle may vary: a flow or a tree. */
export const canUntangle = (input: GraphInput) =>
  !input.sequence &&
  (input.style === undefined || input.style === 'flow' || input.style === 'tree');

/**
 * The variant to draw instead, or null: the source is not a flow or tree, has no tangle at all, or no variant clearly
 * beats it. A calm source given its `base` costs nothing more; a tangled one costs a layout and lint a variant, five.
 */
export function untangleGraph(
  input: GraphInput,
  // The source's own lint when the caller has it (the tab it built, a changeset's answer): saves a layout.
  options: { log?: LintLogger; base?: LintReport } = {},
): Untangled | null {
  if (!canUntangle(input)) return null;
  // Each variant's own lint run stays quiet; the untangle logs once, with its counts.
  const quiet = () => {};
  const log = options.log ?? consoleLintLogger;
  const started = performance.now();
  const base = options.base ?? lintGraph(input, { log: quiet }).report;
  const baseTangle = tangleOf(base);
  if (baseTangle === 0) return null;
  const own = input.lines ?? DEFAULT_LINES;
  let best: {
    report: LintReport;
    tangle: number;
    direction: 'down' | 'right';
    lines: ArrowStyle;
  } | null = null;
  let variants = 0;
  for (const direction of DIRECTIONS)
    for (const style of LINES) {
      if (direction === input.direction && style === own) continue;
      variants++;
      const report = lintGraph(
        { ...input, ...(direction ? { direction } : {}), lines: style },
        { log: quiet },
      ).report;
      const tangle = tangleOf(report);
      if (
        !best ||
        tangle < best.tangle ||
        (tangle === best.tangle && report.counts.error < best.report.counts.error)
      )
        best = { report, tangle, direction, lines: style };
    }
  const clearly =
    best !== null &&
    best.report.counts.error <= base.counts.error &&
    baseTangle - best.tangle >= LINT_UNTANGLE_MIN_DROP &&
    best.tangle <= baseTangle * (1 - LINT_UNTANGLE_MIN_SHARE);
  log('[lint] untangle', {
    variants,
    before: baseTangle,
    after: best?.tangle ?? baseTangle,
    kept: clearly,
    ms: Math.round(performance.now() - started),
  });
  if (!clearly || !best) return null;
  return {
    input: {
      ...input,
      direction: best.direction,
      lines: best.lines,
    },
    ...(best.direction !== input.direction ? { direction: best.direction } : {}),
    lines: best.lines,
    before: { crossings: base.measures.crossings ?? 0, tangle: baseTangle },
    after: { crossings: best.report.measures.crossings ?? 0, tangle: best.tangle },
  };
}
