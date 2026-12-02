// Room for a label between two boxes side by side (docs/specs/015-api/mcp-server.md §4.7 "Labels stay off boxes"): a
// labelled line that runs straight across the gap between two level neighbours carries its label in that gap, so a
// gap narrower than the label's plate set it over both boxes ("Makes API calls to · JSON/HTTPS" across Mobile App's
// description, run 18). The gap opens to fit: everything right of it moves right by what it lacks, and what spans it
// (a group's frame, a boundary) grows by as much, so every other gap and every membership stays as it was.

import { labelWidth } from './graph-look-labels';
import { isBoxed, type BoxedElement, type Element } from './index';

// The room either side of the plate, so it reads clear of both boxes.
const PLATE_CLEAR = 16;
// Boxes count as side by side when they share this much of the smaller one's height.
const LEVEL_SHARE = 0.5;

const isContainer = (b: BoxedElement) =>
  b.type === 'shape' && (b.shape === 'frame' || b.shape === 'boundary' || b.shape === 'lane');

export function openLabelGaps(elements: Element[]): Element[] {
  const boxes = new Map(elements.filter(isBoxed).map((b) => [b.id, b] as const));
  // Each gap a labelled line crosses straight, widest need first, as [gap start x, room it lacks].
  const gaps: [number, number][] = [];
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
    const [l, r] = p.x <= q.x ? [p, q] : [q, p];
    const shared = Math.min(l.y + l.height, r.y + r.height) - Math.max(l.y, r.y);
    if (shared < Math.min(l.height, r.height) * LEVEL_SHARE) continue;
    const gap = r.x - (l.x + l.width);
    const need = labelWidth(a.label) + 2 * PLATE_CLEAR;
    if (gap >= 0 && gap < need) gaps.push([l.x + l.width, need - gap]);
  }
  if (gaps.length === 0) return elements;
  // Opened right to left, so a gap's start is where it was when it opens.
  gaps.sort((m, n) => n[0] - m[0]);
  let out = elements;
  for (const [at, by] of gaps)
    out = out.map((el) => {
      if (!isBoxed(el)) return el;
      if (el.x >= at - 0.5) return { ...el, x: el.x + by };
      return el.x + el.width > at + 0.5 ? { ...el, width: el.width + by } : el;
    });
  return out;
}
