// A flow folded where its lines crossing a fold kept it whole (docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap
// to the screen"): the lines crossing a fold often run side by side through the gap between folds, so the fold is
// drawn and judged by where its lines cross. It may win only where every crossing sits in a gap between folds, clear
// of every box and line label, there are at most FOLD_MAX_CROSSINGS of them, and it opens FOLD_MIN_GAIN times larger
// than the flow unfolded. Quadratic in the lines' segments, as the crossing count is (graph-crossings.ts).

import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-layout';
import { labelRoom } from '@liveworkspace/element-model/auto-layout-tidy-flow';
import { isBoxed, type Element } from './index';

// The most crossings a drawn fold may carry, and how much larger than the flow unfolded it must open.
export const FOLD_MAX_CROSSINGS = 6;
export const FOLD_MIN_GAIN = 1.4;

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };

// The proper crossing point of two segments, or null (parallel, or meeting only at an end).
function hit(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const [rx, ry, sx, sy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const [qx, qy] = [c.x - a.x, c.y - a.y];
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * ry - qy * rx) / den;
  return t <= 0 || t >= 1 || u <= 0 || u >= 1 ? null : { x: a.x + rx * t, y: a.y + ry * t };
}

// The point halfway along a path, where its label sits unless placed.
function halfway(path: readonly Pt[]): Pt {
  const lens = path.slice(1).map((p, i) => Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y));
  let left = lens.reduce((s, l) => s + l, 0) / 2;
  for (const [i, l] of lens.entries()) {
    if (left <= l && l > 0) {
      const [a, b] = [path[i]!, path[i + 1]!];
      return { x: a.x + ((b.x - a.x) * left) / l, y: a.y + ((b.y - a.y) * left) / l };
    }
    left -= l;
  }
  return path[0]!;
}

const inside = (p: Pt, r: Rect) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

/**
 * Whether every pair of lines in `elements` that crosses does so in a gap between the folds `spans` (each fold's
 * reach across the flow), clear of every box and line label, and the crossings number at most `cap`.
 */
export function foldCrossingsClear(
  elements: readonly Element[],
  spans: readonly (readonly [number, number])[],
  axis: 'TB' | 'LR',
  cap = FOLD_MAX_CROSSINGS,
): boolean {
  const arrows = elements.filter((el) => el.type === 'arrow');
  const paths = arrows.map((a) => arrowRoutePoints(a, elements as Element[]));
  const blocks: Rect[] = elements.filter(isBoxed).filter((b) => b.type !== 'text');
  arrows.forEach((a, i) => {
    if (!a.label || paths[i]!.length < 2) return;
    const { w, h } = labelRoom(a.label);
    const c = halfway(paths[i]!);
    blocks.push({ x: c.x - w / 2, y: c.y - h / 2, width: w, height: h });
  });
  const inGap = (p: Pt) => {
    const at = axis === 'TB' ? p.x : p.y;
    return spans.some((s, i) => i > 0 && at > spans[i - 1]![1] && at < s[0]);
  };
  let n = 0;
  for (let i = 0; i < paths.length; i++)
    for (let j = i + 1; j < paths.length; j++) {
      const [p, q] = [paths[i]!, paths[j]!];
      const ends = [p[0], p.at(-1), q[0], q.at(-1)].filter((e): e is Pt => e !== undefined);
      let crossed = false;
      for (let a = 0; a + 1 < p.length; a++)
        for (let b = 0; b + 1 < q.length; b++) {
          const x = hit(p[a]!, p[a + 1]!, q[b]!, q[b + 1]!);
          if (!x || ends.some((e) => Math.hypot(e.x - x.x, e.y - x.y) <= 1)) continue;
          if (!inGap(x) || blocks.some((r) => inside(x, r))) return false;
          crossed = true;
        }
      if (crossed && ++n > cap) return false;
    }
  return true;
}

/** What a drawn fold is judged against: the unfolded flow's fit, and each fold's reach across the flow. */
export type DrawnFold = { plainFit: number; spans: readonly (readonly [number, number])[] };

/** Whether a drawn fold, opening at `fit`, may win (the rule above). */
export function foldWins(
  elements: readonly Element[],
  fit: number,
  fold: DrawnFold,
  axis: 'TB' | 'LR',
): boolean {
  return fit >= fold.plainFit * FOLD_MIN_GAIN && foldCrossingsClear(elements, fold.spans, axis);
}
