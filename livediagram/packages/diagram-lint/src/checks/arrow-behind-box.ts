// `arrow-behind-box` (warning): an arrow passes through a box it does not connect, one finding an arrow
// listing every such box (LN8). An arrow that opts out of route-behind is drawn over them by choice: not behind.

import {
  boundsOfPoints,
  pathPassesThrough,
  queryElementGrid,
  type BoxedElement,
} from '@livediagram/document';
import { arrowName, arrowSelector } from '../arrow-names';
import { boxBounds, isBackdrop, isLintBox, isMarker, isThinBar } from '../boxes';
import { LINT_MOVE_CLEAR } from '../constants';
import { padded, refOf, type DrawableArrow, type LintContext } from '../context';
import { fixes } from '../fixes';
import { isRule } from '../measures';
import { restyledRoutes } from '../restyle';
import type { Check } from './types';

// Whether a line through `box` is behind it: not its own end, and not a mark on a line, a thin bar (a lifeline or an
// activation, which a line crosses) or a group's backdrop panel (a line to a member crosses its panel).
const isBehind = (ctx: LintContext, d: DrawableArrow, box: BoxedElement) =>
  box.id !== d.from?.id &&
  box.id !== d.to?.id &&
  !isMarker(box) &&
  !isThinBar(box) &&
  !isBackdrop(box, queryElementGrid(ctx.grid, boxBounds(box)));

export const arrowBehindBox: Check = (ctx) =>
  ctx.drawable.flatMap((d) => {
    // Drawn over the boxes it crosses on purpose (routeBehind false), it passes behind none.
    if (d.arrow.routeBehind === false || isRule(d)) return [];
    const behind = queryElementGrid(ctx.grid, padded(ctx, d.bounds))
      .filter(isLintBox)
      .filter((box) => isBehind(ctx, d, box))
      .filter((box) => pathPassesThrough(d.polyline, box));
    if (behind.length === 0) return [];
    const boxes = behind.map((box) => refOf(ctx, box.id));
    // The first other style whose route passes behind no box but its ends, each route tested against the boxes near
    // it (the grid), so the cost follows the findings, not the tab.
    // A straight line offered only where it runs level or upright: a diagonal it suggested (s3 to dbt, run b14) was
    // taken, and crossed the frames between.
    const clears = restyledRoutes(ctx, d.arrow).find(
      ({ style, route }) =>
        (style !== 'straight' || axisAligned(route)) &&
        !queryElementGrid(ctx.grid, padded(ctx, boundsOfPoints(route)!))
          .filter(isLintBox)
          .some((box) => isBehind(ctx, d, box) && pathPassesThrough(route, box)),
    );
    return [
      {
        code: 'arrow-behind-box' as const,
        refs: [refOf(ctx, d.arrow.id), ...boxes],
        message: `${arrowName(ctx, d.arrow)} passes behind ${boxes.join(', ')}`,
        fix: fixes.arrowBehindBox(ctx.source, arrowSelector(ctx, d.arrow), clears?.style ?? null, {
          box: boxes[0]!,
          by: clearShift(d.polyline, behind[0]!),
        }),
        at: d.polyline[0]!,
      },
    ];
  });

// Whether a route's every run is level or upright.
const axisAligned = (route: readonly { x: number; y: number }[]) =>
  route.every(
    (p, i) => i === 0 || Math.abs(p.x - route[i - 1]!.x) < 1 || Math.abs(p.y - route[i - 1]!.y) < 1,
  );

// How far to move a box so a line through it clears it by LINT_MOVE_CLEAR: across the first run that passes through
// it, the shorter way.
function clearShift(
  route: readonly { x: number; y: number }[],
  box: { x: number; y: number; width: number; height: number },
): { dx: number; dy: number } {
  const run = route
    .slice(1)
    .map((p, i) => [route[i]!, p] as const)
    .find(([a, b]) => pathPassesThrough([a, b], box as never));
  // The finding exists because the route passes behind the box, so one of its runs does.
  const [a, b] = run!;
  const level = Math.abs(a.y - b.y) <= Math.abs(a.x - b.x);
  const at = level ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
  const [lo, size] = level ? [box.y, box.height] : [box.x, box.width];
  const after = Math.round(at + LINT_MOVE_CLEAR - lo);
  const before = Math.round(at - LINT_MOVE_CLEAR - (lo + size));
  const shift = Math.abs(after) <= Math.abs(before) ? after : before;
  return level ? { dx: 0, dy: shift } : { dx: shift, dy: 0 };
}
