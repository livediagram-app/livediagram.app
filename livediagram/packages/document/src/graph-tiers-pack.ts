// Two tiers side by side (docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers"): a drawing of tiers down
// the page is as tall as its tiers stacked, however narrow some of them are. Where two neighbouring tiers are each one
// group's frame and fit beside each other within the drawing's width, the lower stands right of the upper and every
// tier below moves up, so the drawing opens larger. Of the pairs, the one that fits the screen largest is taken.
// Linear in the drawing for each pair tried.

import { unionRects } from '@liveworkspace/model-core/geometry-primitives';
import { screenFit } from './graph-wrap';
import { isBoxed, type BoxedElement, type Element } from './index';

// The room between the two frames set side by side.
const PACK_GAP = 60;

const isFrame = (b: BoxedElement) => b.type === 'shape' && b.shape === 'frame';
const inside = (f: BoxedElement, b: BoxedElement) =>
  b.x >= f.x && b.y >= f.y && b.x + b.width <= f.x + f.width && b.y + b.height <= f.y + f.height;

type Band = { lo: number; hi: number; boxes: BoxedElement[]; frame: BoxedElement | null };

// The drawing's tiers: boxes whose spans down the page overlap share one. A tier is one frame's when every box in it
// lies inside one frame.
function bandsOf(boxes: readonly BoxedElement[]): Band[] {
  const sorted = [...boxes].sort((p, q) => p.y - q.y);
  const bands: Band[] = [];
  for (const b of sorted) {
    const last = bands.at(-1);
    if (last && b.y < last.hi) {
      last.boxes.push(b);
      last.hi = Math.max(last.hi, b.y + b.height);
    } else bands.push({ lo: b.y, hi: b.y + b.height, boxes: [b], frame: null });
  }
  for (const band of bands) {
    const frames = band.boxes.filter(isFrame);
    const outer = frames.find((f) => band.boxes.every((b) => inside(f, b)));
    band.frame = outer ?? null;
  }
  return bands;
}

/** The drawing with two neighbouring one-frame tiers side by side where that opens it larger, else null. */
export function tiersSideBySide(elements: readonly Element[]): Element[] | null {
  const boxes = elements.filter(isBoxed);
  const whole = unionRects(boxes);
  if (!whole) return null;
  const bands = bandsOf(boxes);
  let best: { fit: number; moves: Map<string, { dx: number; dy: number }> } | null = null;
  const baseFit = screenFit(whole);
  for (let i = 0; i + 1 < bands.length; i++) {
    const [upper, lower] = [bands[i]!.frame, bands[i + 1]!.frame];
    if (!upper || !lower) continue;
    const pair = upper.width + PACK_GAP + lower.width;
    if (pair > whole.width) continue;
    // The pair stays within the drawing's width, the upper tier moving left only as far as it must.
    const ux = Math.min(upper.x, whole.x + whole.width - pair);
    const width = whole.width;
    const dx = ux + upper.width + PACK_GAP - lower.x;
    const dy = upper.y - lower.y;
    // The tiers below move up by what the lower tier took, less what it now overhangs the upper.
    const bottom = Math.max(upper.y + upper.height, lower.y + dy + lower.height);
    const rise = bands[i + 1]!.hi - bottom;
    const height = whole.height - rise;
    const fit = screenFit({ width, height });
    if (fit <= (best?.fit ?? baseFit)) continue;
    const moves = new Map<string, { dx: number; dy: number }>();
    for (const b of bands[i]!.boxes) moves.set(b.id, { dx: ux - upper.x, dy: 0 });
    for (const b of bands[i + 1]!.boxes) moves.set(b.id, { dx, dy });
    for (const band of bands.slice(i + 2))
      for (const b of band.boxes) moves.set(b.id, { dx: 0, dy: -rise });
    best = { fit, moves };
  }
  if (!best) return null;
  const { moves } = best;
  return elements.map((el) => {
    const m = moves.get(el.id);
    return m && isBoxed(el) ? { ...el, x: el.x + m.dx, y: el.y + m.dy } : el;
  });
}
