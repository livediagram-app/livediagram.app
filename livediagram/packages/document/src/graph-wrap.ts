// Long flows wrap to the screen (docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen"): a layered
// layout whose ranks run far longer than the drawing is wide (a pipeline across the page, a flowchart down it) folds
// its ranks into rows (across) or columns (down), each reading the way the flow does, so the whole drawing lands near
// a landscape screen and opens at a zoom that reads. Pure and linear in the drawing: the ranks are found by one sort,
// each fold scored by its bounding box, and the boxes moved once.

import { edgeKey } from '@liveworkspace/element-model/auto-layout';
import { reanchorArrow, type Pt } from '@liveworkspace/element-model/auto-layout-shared';
import { unionRects } from '@liveworkspace/model-core/geometry-primitives';
import { segmentHitsBox, type Routes } from './graph-look-routes';
import { isBoxed, type Anchor, type BoxedElement, type Element } from './index';

// The screen a drawing is fitted to, as the editor opens a tab: a 1440 by 900 canvas less its 60 px margins, 1320 by
// 780, with the Map's panel at the bottom left kept clear. The fit takes whichever way round it is larger: beside
// the Map (1092 wide, the full height) or above it (the full width, 560 high).
export const SCREEN_W = 1320;
export const SCREEN_H = 780;
const SCREEN_BESIDE_MAP_W = 1092;
const SCREEN_ABOVE_MAP_H = 560;
// The room between two folds: a return line runs here, with space for its label.
export const WRAP_GAP = 120;
// The most folds a flow takes, and the fewest ranks a fold holds (a fold of one rank reads as a stray box).
const WRAP_MAX_FOLDS = 5;
const WRAP_MIN_RANKS = 3;
// How many lines may cross a break between groups before each further one costs the fold.
const WRAP_FRAMED_FREE_LINES = 3;
// A fold is kept only when the drawing then fits the screen at least this much larger.
const WRAP_GAIN = 1.08;
// What each line crossing a break beyond its one return costs a fold's fit.
const WRAP_CROSS_COST = 0.85;
// The cost per line crossing a fold for a fold that is drawn, then judged by where its lines cross (graph-fold-guard.ts).
export const WRAP_DRAWN_CROSS_COST = 0.95;

/** How large `b` fits the screen: the zoom at which it just fits, 1 at a screen's size. */
export function screenFit(b: { width: number; height: number }): number {
  const [w, h] = [Math.max(1, b.width), Math.max(1, b.height)];
  return Math.max(
    Math.min(SCREEN_BESIDE_MAP_W / w, SCREEN_H / h),
    Math.min(SCREEN_W / w, SCREEN_ABOVE_MAP_H / h),
  );
}

/** The screen fit of a drawing's boxes; 0 when there are none. */
export function elementsFit(elements: readonly Element[]): number {
  const b = unionRects(elements.filter(isBoxed));
  return b ? screenFit(b) : 0;
}

type Band = { lo: number; hi: number; boxes: BoxedElement[] };

const isFrame = (b: BoxedElement) => b.type === 'shape' && b.shape === 'frame';
const holds = (f: BoxedElement, b: BoxedElement) =>
  b.x >= f.x && b.y >= f.y && b.x + b.width <= f.x + f.width && b.y + b.height <= f.y + f.height;

// The ranks along `axis`: boxes whose spans along the flow overlap share one (a side step level with its decision).
function bandsOf(boxes: readonly BoxedElement[], axis: 'TB' | 'LR'): Band[] {
  const span = (b: BoxedElement): [number, number] =>
    axis === 'TB' ? [b.y, b.y + b.height] : [b.x, b.x + b.width];
  const sorted = [...boxes].sort((p, q) => span(p)[0] - span(q)[0]);
  const bands: Band[] = [];
  for (const b of sorted) {
    const [lo, hi] = span(b);
    const last = bands.at(-1);
    if (last && lo < last.hi - 1) {
      last.hi = Math.max(last.hi, hi);
      last.boxes.push(b);
    } else bands.push({ lo, hi, boxes: [b] });
  }
  return bands;
}

// Where `n` bands split into `k` folds of near-even length along the flow: for each break, among the rank gaps near
// its even share, the one the fewest arrows cross (the fold turns on one line where it can), then the nearest; with
// no gap near it (a few long groups), the nearest gap.
function breaksFor(
  bands: readonly Band[],
  k: number,
  crossing: readonly number[],
  minRanks: number,
): number[] | null {
  const start = bands[0]!.lo;
  const total = bands.at(-1)!.hi - start;
  const breaks: number[] = [];
  let prev = 0;
  for (let j = 1; j < k; j++) {
    const target = start + (total * j) / k;
    const slack = total / k / 4;
    let best = -1;
    let bestKey: [number, number] = [Infinity, Infinity];
    // Gap g sits between band g - 1 and band g.
    for (let g = prev + minRanks; g <= bands.length - minRanks * (k - j); g++) {
      const at = (bands[g - 1]!.hi + bands[g]!.lo) / 2;
      const off = Math.abs(at - target);
      const key: [number, number] = [off > slack ? Infinity : crossing[g]!, off];
      if (key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) {
        best = g;
        bestKey = key;
      }
    }
    if (best === -1) return null;
    breaks.push(best);
    prev = best;
  }
  return breaks;
}

// The boxes' new places when the bands fold at `breaks`: each fold starts at the first fold's start along the flow
// and sits `gap` past the one before across it. A fold reaches across as far as its boxes do, or as `held` when given
// (a lanes diagram's every fold holds every lane). `extent` is the folded drawing's size along and across the flow.
function folded(
  bands: readonly Band[],
  breaks: readonly number[],
  axis: 'TB' | 'LR',
  held: readonly [number, number] | undefined,
  gap: number,
): {
  pos: Map<string, Pt>;
  foldOf: number[];
  spans: [number, number][];
  extent: { main: number; cross: number };
} {
  const pos = new Map<string, Pt>();
  const foldOf: number[] = [];
  // Each fold's reach across the flow, where it was placed.
  const spans: [number, number][] = [];
  const cuts = [0, ...breaks, bands.length];
  const start = bands[0]!.lo;
  let across: number | null = null;
  let main = 0;
  for (let f = 0; f + 1 < cuts.length; f++) {
    const fold = bands.slice(cuts[f], cuts[f + 1]);
    for (let i = cuts[f]!; i < cuts[f + 1]!; i++) foldOf.push(f);
    const boxes = fold.flatMap((b) => b.boxes);
    const [crossLo, crossHi] = held ?? [
      Math.min(...boxes.map((b) => (axis === 'TB' ? b.x : b.y))),
      Math.max(...boxes.map((b) => (axis === 'TB' ? b.x + b.width : b.y + b.height))),
    ];
    main = Math.max(main, fold.at(-1)!.hi - fold[0]!.lo);
    const shiftMain = start - fold[0]!.lo;
    const at: number = across ?? crossLo;
    const shiftCross = at - crossLo;
    for (const b of boxes)
      pos.set(
        b.id,
        axis === 'TB'
          ? { x: b.x + shiftCross, y: b.y + shiftMain }
          : { x: b.x + shiftMain, y: b.y + shiftCross },
      );
    spans.push([at, at + (crossHi - crossLo)]);
    across = at + (crossHi - crossLo) + gap;
  }
  return {
    pos,
    foldOf,
    spans,
    extent: { main, cross: spans.at(-1)![1] - spans[0]![0] },
  };
}

// A line that turns from one fold into the next: it leaves its step toward the next fold (the bottom across the
// page, the right down it) or, when a box stands that way, onward past its end; runs along the gap between the folds;
// and enters its next step from the side facing back (the top, the left) or, when a box stands there, from the side
// the flow enters by. The return a reader's eye makes at the end of a line of text.
export type FoldReturn = {
  id: string;
  // The edge's key (auto-layout's edgeKey), as the loop routing names the lines it leaves alone.
  key: string;
  from: Anchor;
  to: Anchor;
  corners: Pt[];
};

// Space between two returns sharing one gap, the clearance a return's legs keep from a box they pass, and how far
// past its step's end a return leaving onward turns (by default: less where the ranks stand closer).
const RETURN_SPREAD = 20;
const RETURN_CLEAR = -12;
const RETURN_STUB = 40;

export type WrapOptions = {
  // The span across the flow every fold holds, whatever its boxes reach (a lanes diagram's lanes).
  held?: readonly [number, number];
  // The room between folds (WRAP_GAP by default) and how far past a step a return turns (RETURN_STUB).
  gap?: number;
  stub?: number;
  gain?: number;
  crossCost?: number;
  // The fewest ranks a fold holds (WRAP_MIN_RANKS by default; one group a fold where there are groups).
  minRanks?: number;
};

export type Wrapped = {
  elements: Element[];
  returns: FoldReturn[];
  // Each fold's span across the flow once placed, first fold first; at most one when the flow did not fold.
  spans: [number, number][];
};

// The return from `src` into `dst` across the gap at `gap`, or null when every way round meets a box. Worked in
// flow terms (main along the flow, cross toward the next fold) and turned to the page at the end.
function foldReturn(
  src: BoxedElement,
  dst: BoxedElement,
  gap: number,
  axis: 'TB' | 'LR',
  boxes: readonly BoxedElement[],
  stub: number,
): { from: Anchor; to: Anchor; corners: Pt[] } | null {
  const lr = axis === 'LR';
  const m = (b: BoxedElement): [number, number] => (lr ? [b.x, b.width] : [b.y, b.height]);
  const c = (b: BoxedElement): [number, number] => (lr ? [b.y, b.height] : [b.x, b.width]);
  const page = (main: number, cross: number): Pt =>
    lr ? { x: main, y: cross } : { x: cross, y: main };
  const [sm, sml] = m(src);
  const [sc, scl] = c(src);
  const [dm, dml] = m(dst);
  const [dc, dcl] = c(dst);
  const onward = sm + sml + stub;
  const back = dm - stub;
  // Each way out: its anchor, where it starts, and its corners up to the gap; each way in likewise from the gap.
  const outs = [
    {
      anchor: (lr ? 's' : 'e') as Anchor,
      start: page(sm + sml / 2, sc + scl),
      corners: [page(sm + sml / 2, gap)],
    },
    {
      anchor: (lr ? 'e' : 's') as Anchor,
      start: page(sm + sml, sc + scl / 2),
      corners: [page(onward, sc + scl / 2), page(onward, gap)],
    },
  ];
  const ins = [
    {
      anchor: (lr ? 'n' : 'w') as Anchor,
      end: page(dm + dml / 2, dc),
      corners: [page(dm + dml / 2, gap)],
    },
    {
      anchor: (lr ? 'w' : 'n') as Anchor,
      end: page(dm, dc + dcl / 2),
      corners: [page(back, gap), page(back, dc + dcl / 2)],
    },
  ];
  // A group holding either end is passed out of or into, not round.
  const others = boxes.filter(
    (o) => o.id !== src.id && o.id !== dst.id && !(isFrame(o) && (holds(o, src) || holds(o, dst))),
  );
  for (const out of outs)
    for (const into of ins) {
      const points = [out.start, ...out.corners, ...into.corners, into.end];
      const clear = points.every(
        (p, i) =>
          i === 0 || !others.some((o) => segmentHitsBox(points[i - 1]!, p, o, RETURN_CLEAR)),
      );
      if (clear)
        return { from: out.anchor, to: into.anchor, corners: [...out.corners, ...into.corners] };
    }
  return null;
}

/**
 * The flow folded to fit the screen, or the elements unchanged when no fold fits it clearly better. A group folds
 * whole (its frame and members one band); a drawing of lanes is folded by its own caller (graph-lanes-wrap.ts). A line from one fold into the next whose
 * legs run clear becomes a return (routeFoldReturns); every other line whose ends land in different folds is
 * re-anchored on the sides that face, and the loop routing takes it round.
 */
export function wrapToScreen(
  elements: Element[],
  axis: 'TB' | 'LR',
  options: WrapOptions = {},
): Wrapped {
  const {
    held,
    gap: foldGap = WRAP_GAP,
    stub = RETURN_STUB,
    gain = WRAP_GAIN,
    crossCost = WRAP_CROSS_COST,
  } = options;
  const unchanged: Wrapped = { elements, returns: [], spans: [] };
  const boxes = elements.filter(isBoxed);
  if (boxes.length === 0 || boxes.some((b) => b.type === 'shape' && b.shape === 'lane'))
    return unchanged;
  // A group's frame spans its members along the flow, so it and they make one band: a fold breaks only between
  // groups, never through one, and a chain of groups (each feeding the next) folds a group at a time.
  const framed = boxes.some(isFrame);
  const minRanks = options.minRanks ?? (framed ? 1 : WRAP_MIN_RANKS);
  const bands = bandsOf(boxes, axis);
  if (bands.length < minRanks * 2) return unchanged;
  const bandOf = new Map<string, number>();
  bands.forEach((b, i) => b.boxes.forEach((x) => bandOf.set(x.id, i)));
  // How many arrows cross each rank gap: a difference array over each arrow's span of bands.
  const diff = new Array<number>(bands.length + 1).fill(0);
  for (const el of elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    const [p, q] = [bandOf.get(el.from.elementId), bandOf.get(el.to.elementId)];
    if (p === undefined || q === undefined || p === q) continue;
    diff[Math.min(p, q) + 1]! += 1;
    diff[Math.max(p, q) + 1]! -= 1;
  }
  const crossing: number[] = [];
  let run = 0;
  for (let g = 0; g <= bands.length; g++) crossing.push((run += diff[g]!));

  let best: (ReturnType<typeof folded> & { fit: number }) | null = null;
  const fitOf = (e: { main: number; cross: number }) =>
    screenFit(
      axis === 'TB' ? { width: e.cross, height: e.main } : { width: e.main, height: e.cross },
    );
  const whole = folded(bands, [], axis, held, foldGap);
  const baseFit = fitOf(whole.extent);
  const maxFolds = Math.min(WRAP_MAX_FOLDS, Math.floor(bands.length / minRanks));
  for (let k = 2; k <= maxFolds; k++) {
    const breaks = breaksFor(bands, k, crossing, minRanks);
    if (!breaks) continue;
    const fold = folded(bands, breaks, axis, held, foldGap);
    // Each line past the one return that crosses a break runs a long way round: the fold pays for it.
    // Between groups a few lines may cross a break free: each joins two frames that face across the gap.
    const free = framed ? WRAP_FRAMED_FREE_LINES : 1;
    const extra = breaks.reduce((n, g) => n + Math.max(0, crossing[g]! - free), 0);
    const fit = fitOf(fold.extent) * crossCost ** extra;
    if (fit > (best?.fit ?? baseFit * gain)) best = { fit, ...fold };
  }
  if (!best) return { ...unchanged, spans: whole.spans };
  const { pos, foldOf: bandFold, spans } = best;
  const placed = elements.map((el) => {
    const p = isBoxed(el) ? pos.get(el.id) : undefined;
    return p ? { ...el, x: p.x, y: p.y } : el;
  });
  const placedBoxes = placed.filter(isBoxed);
  const byId = new Map(placedBoxes.map((b) => [b.id, b]));
  const centres = new Map<string, Pt>(
    placedBoxes.map((b) => [b.id, { x: b.x + b.width / 2, y: b.y + b.height / 2 }]),
  );
  const foldOf = (id: string) => bandFold[bandOf.get(id) ?? -1] ?? -1;
  // Each gap's returns, spread across it so no two share one line.
  const across = new Map<number, number>();
  const returns: FoldReturn[] = [];
  const turned = placed.map((el) => {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') return el;
    const [f, t] = [foldOf(el.from.elementId), foldOf(el.to.elementId)];
    if (f === t) return el;
    const [src, dst] = [byId.get(el.from.elementId)!, byId.get(el.to.elementId)!];
    if (t === f + 1) {
      const k = across.get(f) ?? 0;
      const gap =
        (spans[f]![1] + spans[t]![0]) / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * RETURN_SPREAD;
      const found = foldReturn(src, dst, gap, axis, placedBoxes, stub);
      if (found) {
        across.set(f, k + 1);
        returns.push({ id: el.id, key: edgeKey(src.id, dst.id), ...found });
        return {
          ...el,
          from: { ...el.from, anchor: found.from },
          to: { ...el.to, anchor: found.to },
        };
      }
    }
    const { arrowStyle } = el;
    const faced = reanchorArrow(el, centres, axis);
    return arrowStyle === undefined
      ? (({ arrowStyle: _a, ...rest }) => rest)(faced)
      : { ...faced, arrowStyle };
  });
  return { elements: turned, returns, spans };
}

/**
 * Each fold return drawn as one: both ends exactly on the sides wrapToScreen gave them, through its corners.
 * Run after every other pass has chosen its anchors, so nothing moves the ends it routes from.
 */
export function routeFoldReturns(
  elements: Element[],
  returns: readonly FoldReturn[],
  routes: Routes,
): Element[] {
  if (returns.length === 0) return elements;
  const byId = new Map(returns.map((r) => [r.id, r]));
  return elements.map((el) => {
    const r = el.type === 'arrow' ? byId.get(el.id) : undefined;
    if (!r || el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned')
      return el;
    routes.set(el.id, { kind: 'path', corners: r.corners });
    return {
      ...el,
      from: { ...el.from, anchor: r.from },
      to: { ...el.to, anchor: r.to },
      exactStart: true,
      exactEnd: true,
    };
  });
}

/** Whether two layouts put every box in the same place. */
export function samePlaces(a: readonly Element[], b: readonly Element[]): boolean {
  const at = new Map(a.filter(isBoxed).map((x) => [x.id, x] as const));
  const bs = b.filter(isBoxed);
  return (
    bs.length === at.size &&
    bs.every((y) => {
      const x = at.get(y.id);
      return (
        x !== undefined &&
        x.x === y.x &&
        x.y === y.y &&
        x.width === y.width &&
        x.height === y.height
      );
    })
  );
}
