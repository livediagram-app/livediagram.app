// An orthogonal arrow router (docs/specs/015-api/mcp-server.md §4.7 "Loops and detours go round"): the shortest path
// of horizontal and vertical runs from one box side to another that crosses no box, with as few bends as it can.
// Used by graph input for the arrows its plain elbows cannot draw cleanly (a loop back, an edge skipping ranks).
//
// The search runs on a channel grid: every box grown by a margin, the lines along those grown edges plus the two
// stubs out of the arrow's ends, and their crossings outside every box. A* over (crossing, heading) with the run's
// length plus a penalty per bend, and a penalty for running along a channel an earlier route already took, so two
// detours never draw as one line. Pure; the grid is capped, beyond which the caller keeps its own route.

export type Pt = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };
export type Side = 'n' | 'e' | 's' | 'w';

// How far a route keeps off a box, the cost of a bend and of sharing a channel, and the largest grid searched.
const ROUTER_MARGIN = 18;
const ROUTER_BEND_COST = 80;
export const ROUTER_SHARE_COST = 400;
// What a route pays for each earlier line it crosses: a detour of a few hundred px reads better than a tangle.
export const ROUTER_CROSS_COST = 600;
// How near an earlier run a step counts as sharing it: a line a few px beside another, or on its line a few px short
// of its end (a "no" running up to the very point a "yes" turns into the step it passes), reads as riding it as surely
// as one on it does.
export const ROUTER_SHARE_NEAR = 8;
const ROUTER_MAX_GRID = 40_000;
// The most work the router does for one layout, every route together, in grid crossings laid out plus search steps
// taken: past it a route gives up (null) and the caller keeps its own (an outside track), so a dense graph never
// searches for seconds. A small flow's few loops use a fraction of it.
export const ROUTER_BUDGET = 600_000;

// What the router may still spend for one layout, shared by every route of it.
export type RouterBudget = { left: number };

// The steps by heading index (n, e, s, w), as STEP gives them.
const DI = [0, 1, 0, -1] as const;
const DJ = [-1, 0, 1, 0] as const;
const STEP: Readonly<Record<Side, Pt>> = {
  n: { x: 0, y: -1 },
  e: { x: 1, y: 0 },
  s: { x: 0, y: 1 },
  w: { x: -1, y: 0 },
};

// A run an earlier route took: horizontal at `at` from lo to hi, or vertical.
export type Run = { horizontal: boolean; at: number; lo: number; hi: number };

const inside = (p: Pt, r: Rect) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

// Earlier runs bucketed by axis and position, ROUTER_SHARE_NEAR wide, so a step looks only at the runs near its own
// line: the bucket it falls in and the one either side.
const bucketOf = (at: number) => Math.floor(at / ROUTER_SHARE_NEAR);
const runKey = (horizontal: boolean, bucket: number) => bucket * 2 + (horizontal ? 1 : 0);

function runIndex(runs: readonly Run[]): Map<number, Run[]> {
  const out = new Map<number, Run[]>();
  for (const r of runs) {
    const k = runKey(r.horizontal, bucketOf(r.at));
    (out.get(k) ?? out.set(k, []).get(k)!).push(r);
  }
  return out;
}

function sharesRun(a: Pt, b: Pt, runs: ReadonlyMap<number, readonly Run[]>): boolean {
  if (runs.size === 0) return false;
  const horizontal = a.y === b.y;
  const at = horizontal ? a.y : a.x;
  const [lo, hi] = horizontal
    ? [Math.min(a.x, b.x), Math.max(a.x, b.x)]
    : [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  // Within ROUTER_SHARE_NEAR of `at`: its bucket and the one either side are enough.
  for (let k = bucketOf(at) - 1; k <= bucketOf(at) + 1; k++)
    for (const r of runs.get(runKey(horizontal, k)) ?? [])
      if (
        Math.abs(r.at - at) < ROUTER_SHARE_NEAR &&
        r.hi > lo - ROUTER_SHARE_NEAR &&
        r.lo < hi + ROUTER_SHARE_NEAR
      )
        return true;
  return false;
}

// The first index of sorted `xs` greater than `v`.
function firstAbove(xs: readonly number[], v: number): number {
  let [lo, hi] = [0, xs.length];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid]! > v) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

// The corners of the route from `from` (leaving by `fromSide`) to `to` (entering by `toSide`), or null when none
// exists within the grid cap, or none costs less than `ceiling` (a caller holding a cheaper route already). The route
// leaves and enters square to the sides; the corners exclude both ends.
export function routeOrthogonal(
  from: Pt,
  fromSide: Side,
  to: Pt,
  toSide: Side,
  boxes: readonly Rect[],
  runs: readonly Run[] = [],
  budget: RouterBudget = { left: Infinity },
  ceiling = Infinity,
): { corners: Pt[]; cost: number } | null {
  if (budget.left <= 0) return null;
  const m = ROUTER_MARGIN;
  const start = { x: from.x + STEP[fromSide].x * m, y: from.y + STEP[fromSide].y * m };
  const goal = { x: to.x + STEP[toSide].x * m, y: to.y + STEP[toSide].y * m };
  // A box closer to an end than the margin keeps only its own outline, or the end could never leave.
  const grown = boxes.map((b) => {
    const g = { x: b.x - m, y: b.y - m, width: b.width + 2 * m, height: b.height + 2 * m };
    return inside(start, g) || inside(goal, g) ? b : g;
  });
  const xs = [...new Set([start.x, goal.x, ...grown.flatMap((r) => [r.x, r.x + r.width])])].sort(
    (a, b) => a - b,
  );
  const ys = [...new Set([start.y, goal.y, ...grown.flatMap((r) => [r.y, r.y + r.height])])].sort(
    (a, b) => a - b,
  );
  // Laying the grid out costs a step per crossing, charged to the same budget as the search (a grid past the cap is
  // charged the cap: working out that it is too big costs too).
  budget.left -= Math.min(xs.length * ys.length, ROUTER_MAX_GRID);
  if (xs.length * ys.length > ROUTER_MAX_GRID || budget.left <= 0) return null;
  const xi = new Map(xs.map((x, i) => [x, i]));
  const yi = new Map(ys.map((y, i) => [y, i]));
  // Each box rasterised onto the grid once: the crossings strictly inside it, and the unit steps through its inside
  // (every box edge is a grid line, so a step between neighbouring lines is inside or out whole).
  const [nx, ny] = [xs.length, ys.length];
  const pointIn = new Uint8Array(nx * ny);
  const stepX = new Uint8Array(nx * ny); // (i, j) → (i + 1, j)
  const stepY = new Uint8Array(nx * ny); // (i, j) → (i, j + 1)
  for (const r of grown) {
    const [x0, x1] = [xi.get(r.x)!, xi.get(r.x + r.width)!];
    const [y0, y1] = [yi.get(r.y)!, yi.get(r.y + r.height)!];
    const [ix0, iy0] = [firstAbove(xs, r.x), firstAbove(ys, r.y)];
    for (let i = ix0; i < x1; i++) for (let j = iy0; j < y1; j++) pointIn[i * ny + j] = 1;
    for (let j = iy0; j < y1; j++) for (let i = x0; i < x1; i++) stepX[i * ny + j] = 1;
    for (let i = ix0; i < x1; i++) for (let j = y0; j < y1; j++) stepY[i * ny + j] = 1;
  }
  const taken = runIndex(runs);
  const crossings = crossIndex(runs);
  // What sharing and crossing earlier runs adds to each unit step, the same either way along it: worked out once per
  // step (a search reaches a crossing by up to four headings), -1 until then.
  const priceX = new Float64Array(nx * ny).fill(-1); // (i, j) → (i + 1, j)
  const priceY = new Float64Array(nx * ny).fill(-1); // (i, j) → (i, j + 1)
  const priceOf = (i: number, j: number, ni: number, nj: number) => {
    const across = ni !== i;
    const at = across ? Math.min(i, ni) * ny + j : i * ny + Math.min(j, nj);
    const price = across ? priceX[at]! : priceY[at]!;
    if (price >= 0) return price;
    const a = { x: xs[i]!, y: ys[j]! };
    const b = { x: xs[ni]!, y: ys[nj]! };
    const worked =
      (sharesRun(a, b, taken) ? ROUTER_SHARE_COST : 0) +
      crossCount(a, b, crossings) * ROUTER_CROSS_COST;
    if (across) priceX[at] = worked;
    else priceY[at] = worked;
    return worked;
  };
  const dirs: Side[] = ['n', 'e', 's', 'w'];
  const key = (i: number, j: number, d: number) => (i * ys.length + j) * 4 + d;
  // The cheapest cost found to each (crossing, heading), and where it came from (-1: nowhere yet).
  const best = new Float64Array(nx * ny * 4).fill(Infinity);
  const came = new Int32Array(nx * ny * 4).fill(-1);
  // A binary heap of (cost + estimate, cost, state key), kept in three parallel arrays so a step allocates nothing.
  // Each entry moves along a hole rather than being swapped: the same order as swapping.
  const hf: number[] = [];
  const hc: number[] = [];
  const hk: number[] = [];
  const push = (f: number, c0: number, k0: number) => {
    let c = hf.length;
    hf.push(f);
    hc.push(c0);
    hk.push(k0);
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (hf[p]! <= f) break;
      hf[c] = hf[p]!;
      hc[c] = hc[p]!;
      hk[c] = hk[p]!;
      c = p;
    }
    hf[c] = f;
    hc[c] = c0;
    hk[c] = k0;
  };
  // Pops the top into `topF`, `topC` and `topK`.
  let topF = 0;
  let topC = 0;
  let topK = 0;
  const pop = () => {
    topF = hf[0]!;
    topC = hc[0]!;
    topK = hk[0]!;
    const lf = hf.pop()!;
    const lc = hc.pop()!;
    const lk = hk.pop()!;
    const n = hf.length;
    if (n === 0) return;
    let c = 0;
    for (;;) {
      const l = 2 * c + 1;
      const r = l + 1;
      let s = c;
      let least = lf;
      if (l < n && hf[l]! < least) {
        s = l;
        least = hf[l]!;
      }
      if (r < n && hf[r]! < least) s = r;
      if (s === c) break;
      hf[c] = hf[s]!;
      hc[c] = hc[s]!;
      hk[c] = hk[s]!;
      c = s;
    }
    hf[c] = lf;
    hc[c] = lc;
    hk[c] = lk;
  };
  // Each line's distance to the goal's, so the estimate is two lookups.
  const toGoalX = Float64Array.from(xs, (x) => Math.abs(x - goal.x));
  const toGoalY = Float64Array.from(ys, (y) => Math.abs(y - goal.y));
  const estimate = (i: number, j: number) => toGoalX[i]! + toGoalY[j]!;
  const [si, sj] = [xi.get(start.x)!, yi.get(start.y)!];
  const [gi, gj] = [xi.get(goal.x)!, yi.get(goal.y)!];
  const startDir = dirs.indexOf(fromSide);
  const goalDir = dirs.indexOf(
    toSide === 'n' ? 's' : toSide === 's' ? 'n' : toSide === 'e' ? 'w' : 'e',
  );
  best[key(si, sj, startDir)] = 0;
  push(estimate(si, sj), 0, key(si, sj, startDir));
  let found = -1;
  let foundCost = Infinity;
  while (hf.length) {
    if (budget.left-- <= 0) return null;
    pop();
    const f = topF;
    const cost = topC;
    const k = topK;
    const d = k & 3;
    const i = Math.floor((k >> 2) / ny);
    const j = (k >> 2) % ny;
    // Every route left costs at least f (the estimate never overstates): none can beat the one found, or the ceiling.
    if (f >= Math.min(foundCost, ceiling)) break;
    if (cost > best[k]!) continue;
    if (i === gi && j === gj) {
      const total = cost + (d === goalDir ? 0 : ROUTER_BEND_COST);
      if (total < foundCost) [found, foundCost] = [k, total];
      if (d === goalDir) break;
      continue;
    }
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (d + 2) % 4) continue; // never turn straight back
      const ni = i + DI[nd]!;
      const nj = j + DJ[nd]!;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      if (!(ni === gi && nj === gj) && pointIn[ni * ny + nj] !== 0) continue;
      if (ni !== i ? stepX[Math.min(i, ni) * ny + j] === 1 : stepY[i * ny + Math.min(j, nj)] === 1)
        continue;
      const len = ni !== i ? Math.abs(xs[ni]! - xs[i]!) : Math.abs(ys[nj]! - ys[j]!);
      const next = cost + len + (nd === d ? 0 : ROUTER_BEND_COST) + priceOf(i, j, ni, nj);
      const nk = key(ni, nj, nd);
      if (next >= best[nk]!) continue;
      best[nk] = next;
      came[nk] = k;
      push(next + estimate(ni, nj), next, nk);
    }
  }
  if (found < 0) return null;
  const path: Pt[] = [];
  for (let k = found; k >= 0; k = came[k]!) {
    const cell = Math.floor(k / 4);
    path.push({ x: xs[Math.floor(cell / ys.length)]!, y: ys[cell % ys.length]! });
  }
  path.reverse();
  const all = [from, ...path, to];
  // Corners only: drop every point on a straight run.
  const corners = all.filter((p, n) => {
    if (n === 0 || n === all.length - 1) return false;
    const [a, c] = [all[n - 1]!, all[n + 1]!];
    return !((a.x === p.x && p.x === c.x) || (a.y === p.y && p.y === c.y));
  });
  return { corners, cost: foundCost };
}

// Earlier runs by axis, each list sorted by position, for counting the runs a step crosses.
type CrossIndex = { horizontal: Run[]; vertical: Run[] };
function crossIndex(runs: readonly Run[]): CrossIndex {
  const by = (h: boolean) => runs.filter((r) => r.horizontal === h).sort((p, q) => p.at - q.at);
  return { horizontal: by(true), vertical: by(false) };
}

// How many earlier runs the step a to b crosses outright: a run across its line, strictly between the step's ends,
// whose own span holds the step's line strictly inside (touching at an end is a join, not a crossing).
function crossCount(a: Pt, b: Pt, index: CrossIndex): number {
  const horizontal = a.y === b.y;
  const list = horizontal ? index.vertical : index.horizontal;
  if (list.length === 0) return 0;
  const [lo, hi] = horizontal
    ? [Math.min(a.x, b.x), Math.max(a.x, b.x)]
    : [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const line = horizontal ? a.y : a.x;
  // The first run past lo, by binary search; then every run up to hi.
  let l = 0;
  let r = list.length;
  while (l < r) {
    const m = (l + r) >> 1;
    if (list[m]!.at <= lo) l = m + 1;
    else r = m;
  }
  let n = 0;
  for (let i = l; i < list.length && list[i]!.at < hi; i++) {
    const run = list[i]!;
    if (run.lo < line && line < run.hi) n++;
  }
  return n;
}

// The runs of a routed path, for the next route to avoid sharing.
export function runsOf(points: readonly Pt[]): Run[] {
  const out: Run[] = [];
  for (let n = 1; n < points.length; n++) {
    const [a, b] = [points[n - 1]!, points[n]!];
    if (a.y === b.y)
      out.push({ horizontal: true, at: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
    else if (a.x === b.x)
      out.push({ horizontal: false, at: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
  }
  return out;
}
