// Seats are solid (docs/specs/009-elements/chair.md "Seats are solid"), and no Space is cut up by them: on every
// template's every floor, with the seats blocking as the walk's own route grid has them (useAvatarWalk: the walls and
// footprints, fenceSegments, plus seatSolidSegments), every cell a character can stand on is reachable from where
// people arrive, the Avatar Pad (or, on a floor above, its Stairs or Elevator). A seat set down across a pod's door or
// a gap between two pieces fails here with the pocket's box and the seats beside it. Run with the 3D view's model
// footprints too, since a turned piece blocks where its model stands while that view draws.

import { afterAll, describe, expect, it } from 'vitest';
import { modelFrameSpot, type Element } from '@livehuddle/document';
import {
  fenceReachFor,
  fenceSegments,
  seatSolidSegments,
  type FenceSegment,
} from '@livehuddle/avatar/collision';
import { setModelFootprints } from '@livehuddle/avatar/office-geometry';
import { buildNavGrid, type NavGrid } from '@livehuddle/avatar/pathing';
import { AVATAR_SIZE_SCALE } from '@livehuddle/avatar/size-scale';
import { buildTemplate } from './build-template';
import { templateFloors } from './template-floors';
import { TEMPLATES } from './templates';

// livehuddle draws everyone at Regular (its AvatarBindings has no Size choice).
const REACH = fenceReachFor(AVATAR_SIZE_SCALE.regular);
// Where people arrive on a floor: its pad, else (a floor above) the way up to it.
const ARRIVALS = ['avatar-pad', 'stairs', 'elevator'];

type Box = { x: number; y: number; width: number; height: number };

const centreOf = (g: NavGrid, i: number) => ({
  x: g.ox + ((i % g.cols) + 0.5) * g.cell,
  y: g.oy + (Math.floor(i / g.cols) + 0.5) * g.cell,
});

/** The open cell nearest a point. */
function nearestOpen(g: NavGrid, p: { x: number; y: number }): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < g.region.length; i += 1) {
    if (g.region[i]! < 0) continue;
    const c = centreOf(g, i);
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * The cells a character reaches from the arrival on the floor's walls alone that, with the seats solid too, it no longer
 * can, as their count and bounding box; null when there are none. A cell under a seat is no longer floor, so it does
 * not count. (A sliver the walls alone already cut off, a strip between two walls a cell wide, is not a seat's doing.)
 */
function pocket(elements: readonly Element[]): { cells: number; box: Box; near: string[] } | null {
  const walls = fenceSegments(elements);
  const seats = seatSolidSegments(elements);
  if (walls.length === 0) return null;
  // Both grids over the same box, so a cell is the same patch of floor in each: a dot at two opposite corners of
  // everything pins it.
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of [...walls, ...seats]) {
    x0 = Math.min(x0, s.a.x, s.b.x);
    y0 = Math.min(y0, s.a.y, s.b.y);
    x1 = Math.max(x1, s.a.x, s.b.x);
    y1 = Math.max(y1, s.a.y, s.b.y);
  }
  const pins: FenceSegment[] = [
    { a: { x: x0, y: y0 }, b: { x: x0, y: y0 } },
    { a: { x: x1, y: y1 }, b: { x: x1, y: y1 } },
  ];
  const before = buildNavGrid([...walls, ...pins], REACH)!;
  const grid = buildNavGrid([...walls, ...seats, ...pins], REACH)!;
  expect([grid.cols, grid.rows, grid.ox, grid.oy]).toEqual([
    before.cols,
    before.rows,
    before.ox,
    before.oy,
  ]);
  const arrival = ARRIVALS.map((kind) =>
    elements.find((el) => el.type === 'shape' && el.shape === kind),
  ).find(Boolean);
  if (!arrival || arrival.type !== 'shape') throw new Error('no arrival');
  const start = nearestOpen(grid, {
    x: arrival.x + arrival.width / 2,
    y: arrival.y + arrival.height / 2,
  });
  const reached = before.region[start]!;
  const home = grid.region[start]!;
  let cells = 0;
  x0 = Infinity;
  y0 = Infinity;
  x1 = -Infinity;
  y1 = -Infinity;
  for (let i = 0; i < grid.region.length; i += 1) {
    const r = grid.region[i]!;
    if (r < 0 || r === home || before.region[i] !== reached) continue;
    cells += 1;
    const c = centreOf(grid, i);
    x0 = Math.min(x0, c.x);
    y0 = Math.min(y0, c.y);
    x1 = Math.max(x1, c.x);
    y1 = Math.max(y1, c.y);
  }
  if (cells === 0) return null;
  const box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  // The seats round the pocket, to say which one to move.
  const near = new Set<string>();
  for (const s of seats) {
    const b = s.solid!;
    if (
      b.x < x1 + grid.cell * 3 &&
      b.x + b.width > x0 - grid.cell * 3 &&
      b.y < y1 + grid.cell * 3 &&
      b.y + b.height > y0 - grid.cell * 3
    ) {
      const el = elements.find((e) => e.id === s.seat);
      near.add(`${el?.type === 'shape' ? el.shape : '?'} at ${b.x},${b.y}`);
    }
  }
  return { cells, box, near: [...near] };
}

const FLOORS: [string, () => Element[]][] = TEMPLATES.flatMap((t) => [
  [t.kind, () => buildTemplate(t.kind, 0, 0)] as [string, () => Element[]],
  ...templateFloors(t.kind).map(
    (f) => [`${t.kind} (${f.name})`, () => f.build(0, 0)] as [string, () => Element[]],
  ),
]);

afterAll(() => setModelFootprints(null));

describe.each([
  ['the 2D view', null],
  ['the 3D view', modelFrameSpot],
] as const)('every template floor in %s: no seat cuts any floor off', (_view, footprints) => {
  for (const [name, build] of FLOORS)
    it(name, () => {
      setModelFootprints(footprints);
      const elements = build();
      if (!elements.some((el) => el.type === 'shape' && ARRIVALS.includes(el.shape))) return;
      expect(pocket(elements), name).toBeNull();
    });
});
