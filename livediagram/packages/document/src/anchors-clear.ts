// A line kept out from behind boxes by its anchors (docs/specs/015-api/mcp-server.md §4.7 "A line keeps out from behind
// boxes"): an angled line an agent pinned to two boxes whose route passes behind a box it does not connect takes the
// sides, of the four on each end, whose route passes behind none (fewest when none is clear), the shortest of those.
// Pinned below S3 into dbt's right side, a line ran down through Snowflake (run b14); from S3's left side it runs clear.
// A straight or curved line, and one with bends of its own, keeps its anchors; the bends the normaliser gives an unbent
// elbow (element-normalise.ts withRawElbows) are not its own, and are worked out again for the sides it takes.

import { anchorPrimarySide } from '@liveworkspace/element-model/anchors';
import { arrowRoutePoints } from '@liveworkspace/element-model/arrow-label-route';
import { orthogonalBends } from '@liveworkspace/element-model/arrow-orthogonal';
import { arrowStyleOf } from '@liveworkspace/element-model/arrow-style';
import { pathPassesThrough } from '@liveworkspace/element-model/arrow-path-hits';
import { buildElementGrid, queryElementGrid } from '@liveworkspace/element-model/element-grid';
import { isBoxed, type ArrowElement, type BoxedElement, type Element } from './index';

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };

const SIDES = ['n', 'e', 's', 'w'] as const;
type Pinned = Extract<ArrowElement['from'], { kind: 'pinned' }>;

const holds = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;
const boundsOf = (pts: readonly Pt[]): Rect => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};
// An elbow as the normaliser draws one pinned at both ends: bent along the axis its start leaves by, or straight when
// its ends line up.
function defaultElbow(a: ArrowElement, elements: Element[]): ArrowElement {
  const side = anchorPrimarySide(
    (a.from as { anchor: Parameters<typeof anchorPrimarySide>[0] }).anchor,
  );
  const bends = orthogonalBends(
    { ...a, curvePoints: undefined },
    elements,
    side === 'n' || side === 's' ? 'TB' : 'LR',
  );
  return bends
    ? { ...a, arrowStyle: 'angled', curvePoints: bends }
    : { ...a, arrowStyle: 'straight', curvePoints: undefined };
}
type Bends = NonNullable<ArrowElement['curvePoints']>;
const sameBends = (p: Bends, q: ArrowElement['curvePoints']) =>
  p.length === q?.length &&
  p.every((b, i) => Math.abs(b.dx - q[i]!.dx) < 0.5 && Math.abs(b.dy - q[i]!.dy) < 0.5);

const lengthOf = (pts: readonly Pt[]) =>
  pts.reduce(
    (s, p, i) => (i === 0 ? 0 : s + Math.hypot(p.x - pts[i - 1]!.x, p.y - pts[i - 1]!.y)),
    0,
  );

/** The elements with each angled, unbent line (of those `only` names, every one when absent) that passes behind a box
 *  re-pinned to the sides that keep it clear. Each try asks the box grid for what lies near its route. */
export function anchorsClearOfBoxes(elements: Element[], only?: ReadonlySet<string>): Element[] {
  const asked = elements.filter(
    (el): el is ArrowElement =>
      el.type === 'arrow' &&
      arrowStyleOf(el) === 'angled' &&
      el.from.kind === 'pinned' &&
      el.to.kind === 'pinned' &&
      el.from.elementId !== el.to.elementId &&
      (!only || only.has(el.id)) &&
      (!el.curvePoints?.length ||
        sameBends(el.curvePoints, defaultElbow(el, elements).curvePoints)),
  );
  if (asked.length === 0) return elements;
  const boxes = elements.filter(isBoxed);
  const byId = new Map(boxes.map((b) => [b.id, b] as const));
  const grid = buildElementGrid(boxes);
  const changed = new Map<string, ArrowElement>();
  for (const a of asked) {
    // Both ends pinned (asked above).
    const [start, end] = [a.from, a.to] as Pinned[];
    const ends = [byId.get(start!.elementId), byId.get(end!.elementId)];
    if (!ends[0] || !ends[1]) continue;
    // Behind a box: not an end, and not a frame or band holding an end (a line to a member crosses its panel).
    const blocks = (b: BoxedElement) => !ends.some((e) => e!.id === b.id || holds(b, e!));
    const behind = (route: Pt[]) =>
      queryElementGrid(grid, boundsOf(route)).filter(
        (b) => blocks(b) && pathPassesThrough(route, b),
      ).length;
    const given = arrowRoutePoints(a, elements);
    const was = behind(given);
    if (was === 0) continue;
    let best = { arrow: a, behind: was, length: lengthOf(given) };
    for (const from of SIDES)
      for (const to of SIDES) {
        const pinned: ArrowElement = {
          ...a,
          from: { ...start!, anchor: from },
          to: { ...end!, anchor: to },
        };
        // Normalised bends are worked out again for these sides; an unbent line draws its own.
        const tried = a.curvePoints?.length ? defaultElbow(pinned, elements) : pinned;
        const route = arrowRoutePoints(tried, elements);
        const score = { arrow: tried, behind: behind(route), length: lengthOf(route) };
        if (
          score.behind < best.behind ||
          (score.behind === best.behind && score.length < best.length - 0.5)
        )
          best = score;
      }
    if (best.behind < was) changed.set(a.id, best.arrow);
  }
  return changed.size === 0 ? elements : elements.map((el) => changed.get(el.id) ?? el);
}
