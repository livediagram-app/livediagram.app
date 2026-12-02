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
  return crossingsOf(report) + m.behind + (m.edgeOverlaps ?? 0);
}

/** The crossings a report counted, none when it measured none. */
export const crossingsOf = (report: LintReport): number => report.measures.crossings ?? 0;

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
  const variants = DIRECTIONS.flatMap((direction) =>
    LINES.filter((style) => direction !== input.direction || style !== own).map((style) => {
      const report = lintGraph(
        { ...input, direction, lines: style },
        { log: quiet, keepDirection: true },
      ).report;
      return { report, tangle: tangleOf(report), direction, lines: style };
    }),
  );
  // Least tangled, then fewest errors; there is always a variant, the source being one of six.
  const best = variants.reduce((a, b) =>
    b.tangle < a.tangle || (b.tangle === a.tangle && b.report.counts.error < a.report.counts.error)
      ? b
      : a,
  );
  const clearly =
    best.report.counts.error <= base.counts.error &&
    baseTangle - best.tangle >= LINT_UNTANGLE_MIN_DROP &&
    best.tangle <= baseTangle * (1 - LINT_UNTANGLE_MIN_SHARE);
  log('[lint] untangle', {
    variants: variants.length,
    before: baseTangle,
    after: best.tangle,
    kept: clearly,
    ms: Math.round(performance.now() - started),
  });
  if (!clearly) return null;
  return {
    input: {
      ...input,
      direction: best.direction,
      lines: best.lines,
    },
    ...(best.direction !== input.direction ? { direction: best.direction } : {}),
    lines: best.lines,
    before: { crossings: crossingsOf(base), tangle: baseTangle },
    after: { crossings: crossingsOf(best.report), tangle: best.tangle },
  };
}
