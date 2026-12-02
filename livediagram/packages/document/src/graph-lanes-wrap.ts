// Lanes wrap to the screen (docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen"): a swimlane diagram
// whose flow runs far longer than its lanes are tall folds its columns into bands, one under another, each band every
// lane again with its title, as a long process is printed "continued" on the next strip. The first band's lanes are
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
  const bands: BoxedElement[] = wrapped.spans.flatMap(([lo], band) =>
    lanes.map((lane) => ({
      ...lane,
      ...(band === 0 ? {} : { id: copyId(lane.id, band) }),
      y: lane.y + lo - top,
      width: right - lane.x,
    })),
  );
  return { elements: [...bands, ...wrapped.elements], returns: wrapped.returns };
}
