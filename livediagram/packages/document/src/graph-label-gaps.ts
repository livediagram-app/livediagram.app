// Room for a label between two boxes (docs/specs/015-api/mcp-server.md §4.7 "Labels stay off boxes"): a labelled line
// that runs straight across the gap between two level neighbours, or down between two stacked ones, carries its label
// in that gap, so a gap narrower (or shallower) than the label's plate set it over both boxes ("Makes API calls to ·
// JSON/HTTPS" across Mobile App's description, run 18; "sync replication" squeezed between two RDS boxes, run 13).
// The gap opens to fit: everything past it moves on by what it lacks, and what spans it (a group's frame, a boundary)
// grows by as much, so every other gap and every membership stays as it was.

import { labelWidth } from './graph-look-labels';
import { isBoxed, type BoxedElement, type Element } from './index';

// The room either side of the plate, so it reads clear of both boxes.
const PLATE_CLEAR = 8;
// One line of caption's plate, in px (arrow-label-layout's line height at the label's 12 px).
const PLATE_HEIGHT = 19;
// Boxes count as side by side (or stacked) when they share this much of the smaller one's height (or width).
const LEVEL_SHARE = 0.5;

const isContainer = (b: BoxedElement) =>
  b.type === 'shape' && (b.shape === 'frame' || b.shape === 'boundary' || b.shape === 'lane');

// The two ways a gap runs: across (boxes side by side, the plate's width to hold) and down (boxes stacked, its height).
type Axis = {
  pos: 'x' | 'y';
  size: 'width' | 'height';
  cross: 'y' | 'x';
  crossSize: 'height' | 'width';
};
const ACROSS: Axis = { pos: 'x', size: 'width', cross: 'y', crossSize: 'height' };
const DOWN: Axis = { pos: 'y', size: 'height', cross: 'x', crossSize: 'width' };

// The room a gap must give the plate along `axis`, when the two boxes face each other along it; null when they do not.
function lacking(
  p: BoxedElement,
  q: BoxedElement,
  label: string,
  axis: Axis,
): [number, number] | null {
  const { pos, size, cross, crossSize } = axis;
  const [l, r] = p[pos] <= q[pos] ? [p, q] : [q, p];
  const shared =
    Math.min(l[cross] + l[crossSize], r[cross] + r[crossSize]) - Math.max(l[cross], r[cross]);
  if (shared < Math.min(l[crossSize], r[crossSize]) * LEVEL_SHARE) return null;
  const gap = r[pos] - (l[pos] + l[size]);
  const need = (axis === ACROSS ? labelWidth(label) : PLATE_HEIGHT) + 2 * PLATE_CLEAR;
  return gap >= 0 && gap < need ? [l[pos] + l[size], need - gap] : null;
}

// Opens each gap, furthest first so a gap's start is where it was when it opens: what is past it moves on, and what
// spans it grows.
function opened(elements: Element[], gaps: [number, number][], axis: Axis): Element[] {
  const { pos, size } = axis;
  gaps.sort((m, n) => n[0] - m[0]);
  let out = elements;
  for (const [at, by] of gaps)
    out = out.map((el) => {
      if (!isBoxed(el)) return el;
      if (el[pos] >= at - 0.5) return { ...el, [pos]: el[pos] + by };
      return el[pos] + el[size] > at + 0.5 ? { ...el, [size]: el[size] + by } : el;
    });
  return out;
}

export function openLabelGaps(elements: Element[]): Element[] {
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  // Each gap a labelled line crosses straight, as [gap start, room it lacks], by the way it runs.
  const across: [number, number][] = [];
  const down: [number, number][] = [];
  for (const a of elements) {
    if (
      a.type !== 'arrow' ||
      !a.label?.trim() ||
      a.from.kind !== 'pinned' ||
      a.to.kind !== 'pinned'
    )
      continue;
    const p = boxes.get(a.from.elementId);
    const q = boxes.get(a.to.elementId);
    if (!p || !q || p === q || isContainer(p) || isContainer(q)) continue;
    const wide = lacking(p, q, a.label, ACROSS);
    if (wide) across.push(wide);
    const deep = lacking(p, q, a.label, DOWN);
    if (deep) down.push(deep);
  }
  if (across.length === 0 && down.length === 0) return elements;
  return opened(opened(elements, across, ACROSS), down, DOWN);
}
