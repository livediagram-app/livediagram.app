// Lanes wrap to the screen (docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen"): a swimlane diagram
// whose flow runs far longer than its lanes are tall folds its columns into bands, one under another, each band its
// lanes again with their titles (those with a step in it), as a long process is printed "continued" on the next strip. The first band's lanes are
// the groups' own (their ids); each later band's are copies under ids of their own. The folding is graph-wrap.ts's.

import { wrapToScreen, type FoldReturn } from './graph-wrap';
import { isBoxed, type BoxedElement, type Element, type ShapeElement } from './index';

// The room between two bands (a return runs along it) and how far past a step a return turns: inside the gap
// between two columns (graph-lanes.ts COLUMN_GAP 48), so it never runs along a step's side.
const BAND_GAP = 96;
const LANE_STUB = 24;
// The space a lane keeps right of its last step (graph-lanes.ts LANE_PAD).
const LANE_PAD = 28;
// Bands are kept when they fit the screen this much larger. Lower than a plain flow's (graph-wrap.ts): every band
// repeats the lanes' full height, so a band can never gain as much, and a line between bands runs along the gap
// between them, so it is not charged as a crossing.
const LANES_GAIN = 1.1;

const isLane = (el: Element): el is ShapeElement => el.type === 'shape' && el.shape === 'lane';

/** The lanes layout (graph-lanes.ts's output) folded into bands when that fits the screen clearly better. */
export function wrapLanes(laid: Element[]): { elements: Element[]; returns: FoldReturn[] } {
  const lanes = laid.filter(isLane);
  const rest = laid.filter((el) => !isLane(el));
  if (lanes.length === 0) return { elements: laid, returns: [] };
  const top = Math.min(...lanes.map((l) => l.y));
  const bottom = Math.max(...lanes.map((l) => l.y + l.height));
  const wrapped = wrapToScreen(rest, 'LR', {
    held: [top, bottom],
    gap: BAND_GAP,
    stub: LANE_STUB,
    gain: LANES_GAIN,
    crossCost: 1,
  });
  if (wrapped.spans.length < 2) return { elements: laid, returns: [] };
  const boxes = wrapped.elements.filter(isBoxed);
  // Every band as wide as the widest needs: its last step and the lane's own padding.
  const right = Math.max(...boxes.map((b) => b.x + b.width)) + LANE_PAD;
  const taken = new Set(laid.map((el) => el.id));
  const copyId = (id: string, band: number) => {
    let out = `${id}-${band + 1}`;
    for (let k = 2; taken.has(out); k++) out = `${id}-${band + 1}-${k}`;
    taken.add(out);
    return out;
  };
  // Each band its lanes again, but only those with a step in that band: an empty lane is left out and the lanes below
  // it move up into its room (each lane's first band keeps the group's own id).
  const steps = boxes.filter((b) => !isLane(b));
  const holds = (lo: number, hi: number) =>
    steps.some((b) => b.y + b.height / 2 >= lo && b.y + b.height / 2 < hi);
  const pitch = lanes.length > 1 ? lanes[1]!.y - lanes[0]!.y : 0;
  let shifted = wrapped.elements;
  let returns = wrapped.returns;
  const bands: BoxedElement[] = [];
  const named = new Set<string>();
  // Bottom band first, its lowest lane first, so each lift moves only what has not been looked at yet.
  const spans = wrapped.spans.map(([lo], band) => ({ lo, band }));
  const kept: { lane: ShapeElement; band: number; y: number }[] = [];
  for (const { lo, band } of [...spans].reverse())
    for (const lane of [...lanes].reverse()) {
      const y = lane.y + lo - top;
      if (holds(y, y + lane.height) || lanes.length === 1) {
        kept.push({ lane, band, y });
        continue;
      }
      // Everything below the lane rises by one lane's pitch (its height and the gap after it).
      const rise = pitch || lane.height;
      const lift = (v: number) => (v > y ? v - rise : v);
      shifted = shifted.map((el) => (isBoxed(el) && el.y > y ? { ...el, y: el.y - rise } : el));
      returns = returns.map((r) => ({
        ...r,
        corners: r.corners.map((c) => ({ ...c, y: lift(c.y) })),
      }));
      for (const k of kept) if (k.y > y) k.y -= rise;
    }
  for (const { lane, band, y } of kept.reverse()) {
    const own = !named.has(lane.id);
    named.add(lane.id);
    bands.push({
      ...lane,
      ...(own ? {} : { id: copyId(lane.id, band) }),
      y,
      width: right - lane.x,
    });
  }
  return { elements: [...bands, ...shifted], returns };
}
