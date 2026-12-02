// A label kept off other lines (docs/specs/015-api/mcp-server.md §4.7 "A label keeps off other lines"): an arrow's
// label that another line runs across (struck through, which a reader cannot read) slides along its own line to the
// first spot clear of every other line, label and box, and keeps it as its `labelOffset`. Two straight class-diagram
// associations crossing struck each other's labels (run b06), and two lines into the leaderboard stacked "results" on
// "stats" (run b12). A label the author placed (`labelOffset` given) stays where it is; one with no clear spot too.

import { arrowLabelPass } from '@liveworkspace/element-model/arrow-label-layout';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-route';
import { pathPassesThrough } from '@liveworkspace/element-model/arrow-path-hits';
import { buildElementGrid, queryElementGrid } from '@liveworkspace/element-model/element-grid';
import { estimatedLabelMeasure } from '@liveworkspace/element-model/svg-render-primitives';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };

/** Where along its own line a struck label is tried, nearest the middle first (the lint's label-collision fix). */
export const LABEL_CLEAR_SPOTS = [0.25, 0.75, 0.33, 0.67, 0.5, 0.15, 0.85] as const;

// A line grazing a plate's edge, or a box meeting it by this much, is not a strike.
const TOLERANCE = 2;

const overlaps = (a: Rect, b: Rect) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > TOLERANCE &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > TOLERANCE;
const holds = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;
const cell = (id: string, r: Rect): BoxedElement => ({ id, type: 'shape', shape: 'square', ...r });
const boundsOf = (pts: readonly Pt[]): Rect => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

/** The point a fraction of the way along a polyline (two points or more), by length. */
export function pointAlong(pts: readonly Pt[], t: number): Pt {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y));
  let left = t * lens.reduce((s, l) => s + l, 0);
  let i = 0;
  while (i < lens.length - 1 && left > lens[i]!) left -= lens[i++]!;
  const f = Math.min(1, left / Math.max(lens[i]!, 1e-9));
  return {
    x: pts[i]!.x + (pts[i + 1]!.x - pts[i]!.x) * f,
    y: pts[i]!.y + (pts[i + 1]!.y - pts[i]!.y) * f,
  };
}

// The axis of the run of `pts` a point lies on: a line along that track through the label is its own bus, not a strike.
function axisAt(pts: readonly Pt[], c: Pt): 'level' | 'upright' | null {
  for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1]!, pts[k]!];
    if (Math.abs(a.y - b.y) < 1 && Math.abs(c.y - a.y) < 1) {
      if (c.x >= Math.min(a.x, b.x) - 1 && c.x <= Math.max(a.x, b.x) + 1) return 'level';
    } else if (Math.abs(a.x - b.x) < 1 && Math.abs(c.x - a.x) < 1) {
      if (c.y >= Math.min(a.y, b.y) - 1 && c.y <= Math.max(a.y, b.y) + 1) return 'upright';
    }
  }
  return null;
}
const onTrack = (a: Pt, b: Pt, c: Pt, axis: 'level' | 'upright' | null) =>
  (axis === 'level' && Math.abs(a.y - b.y) < 1 && Math.abs(a.y - c.y) < 1) ||
  (axis === 'upright' && Math.abs(a.x - b.x) < 1 && Math.abs(a.x - c.x) < 1);

export type LabelsOffLinesOptions = {
  // The arrows to look at; every one when absent.
  only?: ReadonlySet<string>;
  // Whether a label already given a `labelOffset` may move too: the graph look's own placements (placeElbowLabels)
  // may, an author's may not.
  movePlaced?: boolean;
};

/**
 * The elements with each struck label moved along its line to the first clear spot. Each label asks the grids for the
 * lines, labels and boxes near it, so the cost follows the labels, not the tab squared.
 */
export function labelsOffLines(
  elements: Element[],
  { only, movePlaced = false }: LabelsOffLinesOptions = {},
): Element[] {
  const arrows = elements.filter((el): el is ArrowElement => el.type === 'arrow');
  const asked = arrows.filter(
    (a) => !!a.label?.trim() && (movePlaced || !a.labelOffset) && (!only || only.has(a.id)),
  );
  if (asked.length === 0) return elements;
  const pass = arrowLabelPass(elements, { measureFor: estimatedLabelMeasure });
  const routes = new Map(arrows.map((a) => [a.id, arrowRoutePoints(a, elements)] as const));
  const routeGrid = buildElementGrid(
    arrows.flatMap((a) => {
      const pts = routes.get(a.id)!;
      return pts.length > 1 ? [cell(a.id, boundsOf(pts))] : [];
    }),
  );
  const plates = new Map<string, Rect>();
  for (const [id, l] of pass.layouts)
    plates.set(id, {
      x: l.center.x - l.width / 2,
      y: l.center.y - l.height / 2,
      width: l.width,
      height: l.height,
    });
  const plateGrid = buildElementGrid([...plates].map(([id, r]) => cell(id, r)));
  const boxGrid = buildElementGrid(elements.filter(isBoxed));

  const struck = (id: string, r: Rect, centre: Pt) => {
    const axis = axisAt(routes.get(id)!, centre);
    const inner = cell('', {
      x: r.x + TOLERANCE,
      y: r.y + TOLERANCE,
      width: Math.max(1, r.width - 2 * TOLERANCE),
      height: Math.max(1, r.height - 2 * TOLERANCE),
    });
    return queryElementGrid(routeGrid, r).some(({ id: other }) => {
      if (other === id) return false;
      const pts = routes.get(other)!;
      return pts.some(
        (p, k) =>
          k > 0 &&
          !onTrack(pts[k - 1]!, p, centre, axis) &&
          pathPassesThrough([pts[k - 1]!, p], inner),
      );
    });
  };
  // Labels already moved, where they now sit: the grid keeps where they were, so these are asked apart (few).
  const placed = new Map<string, Rect>();
  const clearAt = (id: string, r: Rect, centre: Pt) =>
    !struck(id, r, centre) &&
    !queryElementGrid(plateGrid, r).some(
      (p) => p.id !== id && !placed.has(p.id) && overlaps(r, p),
    ) &&
    ![...placed.values()].some((p) => overlaps(r, p)) &&
    !queryElementGrid(boxGrid, r).some((b) => overlaps(r, b) && !holds(b, r));

  const moved = new Map<string, ArrowElement>();
  for (const a of asked) {
    const plate = plates.get(a.id);
    const route = routes.get(a.id)!;
    if (!plate || route.length < 2) continue;
    const centre = { x: plate.x + plate.width / 2, y: plate.y + plate.height / 2 };
    if (!struck(a.id, plate, centre)) continue;
    for (const t of LABEL_CLEAR_SPOTS) {
      const c = pointAlong(route, t);
      const r = { ...plate, x: c.x - plate.width / 2, y: c.y - plate.height / 2 };
      if (!clearAt(a.id, r, c)) continue;
      moved.set(a.id, { ...a, labelOffset: { t, offset: 0 } });
      // Later labels keep off this one where it now sits.
      placed.set(a.id, r);
      break;
    }
  }
  return moved.size === 0 ? elements : elements.map((el) => moved.get(el.id) ?? el);
}
