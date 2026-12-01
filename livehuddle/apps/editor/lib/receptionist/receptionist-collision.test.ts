// The Receptionist stands on free floor and walks round what blocks the player's walk (docs/specs/008-canvas/
// receptionist.md "The reception bell" and "His day"; the owner, 2026-11-27: "Make sure the receptionist and dog don't
// clash with other elements"): his bell spot behind a desk is never in a piece's footprint or a wall, a desk backed
// onto a wall or a piece has him at free floor behind its counter or beside its front, and every route of his day
// stays out of footprints (the Real 3D view's models, setModelFootprints) and seats (solid to him as to people:
// docs/specs/009-elements/chair.md "Seats are solid") and never crosses a wall.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createShape, modelFrameSpot, type Element } from '@livehuddle/document';
import { officeFootprints, setModelFootprints } from '@livehuddle/avatar/office-geometry';
import {
  fenceReachFor,
  fenceSegments,
  pointSegmentDistance,
  seatSolidSegments,
  segmentsIntersect,
  type FenceSegment,
} from '@livehuddle/avatar/collision';
import { buildNavGrid } from '@livehuddle/avatar/pathing';
import { TEMPLATES } from '@livehuddle/templates';
import { buildTemplatedTab } from '../template-builders';
import {
  receptionistRoute,
  receptionistStop,
  receptionistWalls,
  receptionistWorld,
} from './receptionist-day';
import { bellDetour } from './receptionist-timeline';

type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

const piece = (shape: string, id: string, x: number, y: number, w?: number, h?: number) =>
  ({
    ...createShape(shape as Parameters<typeof createShape>[0], x, y),
    id,
    ...(w ? { width: w } : {}),
    ...(h ? { height: h } : {}),
  }) as Element;

beforeAll(() => setModelFootprints(modelFrameSpot));
afterAll(() => setModelFootprints(null));

const inside = (p: Point, b: Box) =>
  p.x > b.x && p.x < b.x + b.width && p.y > b.y && p.y < b.y + b.height;

function worldOf(elements: readonly Element[]) {
  const fences = receptionistWalls(elements);
  const grid = buildNavGrid(fences, fenceReachFor(1));
  return { world: receptionistWorld(elements, grid, fences)!, fences };
}

/** The boxes he must never stand in: every footprint, and every seat's whole box. */
function footprintsOf(elements: readonly Element[]): Box[] {
  const out: Box[] = [];
  for (const el of elements)
    if (el.type === 'shape' && el.shape !== 'room') out.push(...officeFootprints(el));
  for (const s of seatSolidSegments(elements)) if (s.solid) out.push(s.solid);
  return out;
}

/** The first problem with a walk along `route` from `from`: a point in a footprint, or a leg across a wall. */
function clash(
  from: Point,
  route: readonly Point[],
  footprints: readonly Box[],
  walls: readonly FenceSegment[],
): string | null {
  let at = from;
  for (const p of route) {
    const len = Math.hypot(p.x - at.x, p.y - at.y);
    const steps = Math.max(1, Math.ceil(len / 4));
    // Only the boxes the leg's own box meets can hold a point of it.
    const near = footprints.filter(
      (b) =>
        b.x < Math.max(at.x, p.x) &&
        b.x + b.width > Math.min(at.x, p.x) &&
        b.y < Math.max(at.y, p.y) &&
        b.y + b.height > Math.min(at.y, p.y),
    );
    for (let i = 1; i <= steps && near.length > 0; i += 1) {
      const q = { x: at.x + ((p.x - at.x) * i) / steps, y: at.y + ((p.y - at.y) * i) / steps };
      if (near.some((b) => inside(q, b))) return `in a footprint at ${q.x},${q.y}`;
    }
    for (const w of walls)
      if (!w.solid && segmentsIntersect({ a: at, b: p }, w))
        return `across a wall from ${at.x},${at.y} to ${p.x},${p.y}`;
    at = p;
  }
  return null;
}

/** Where a rung bell takes him, checked: on free floor, clear of every wall's reach, by a route that clashes nowhere. */
function bellSpot(elements: readonly Element[], deskId: string): Point {
  const { world, fences } = worldOf(elements);
  const desk = elements.find((el) => el.id === deskId)!;
  if (desk.type !== 'shape') throw new Error('desk');
  const detour = bellDetour(world, 0, null, desk)!;
  expect(detour).not.toBeNull();
  const end = detour.route.at(-1)!;
  expect(clash(detour.from, detour.route, footprintsOf(elements), fences)).toBeNull();
  for (const w of fences) if (!w.solid) expect(pointSegmentDistance(end, w)).toBeGreaterThan(8);
  return end;
}

describe('answering the bell', () => {
  const room = piece('room', 'room', 0, 0, 1000, 700);
  const pad = piece('avatar-pad', 'pad', 460, 560);

  it('stands behind a desk in the open, past its back edge', () => {
    const desk = piece('reception-desk', 'desk', 400, 260);
    const end = bellSpot([room, pad, desk], 'desk');
    expect(end.y).toBeLessThan(260);
  });

  it('a desk backed onto the room wall: free floor behind its counter, never in the wall', () => {
    // The desk's box starts at the room's back wall: the spots past its back edge are in or beyond the wall.
    const desk = piece('reception-desk', 'desk', 400, 31);
    const end = bellSpot([room, pad, desk], 'desk');
    expect(end.y).toBeGreaterThan(31);
  });

  it('a bookcase right behind the desk: a free spot, never inside the bookcase', () => {
    const desk = piece('reception-desk', 'desk', 400, 300);
    const shelf = piece('bookshelf', 'shelf', 380, 168, 240, 132);
    const end = bellSpot([room, pad, desk, shelf], 'desk');
    for (const b of officeFootprints(shelf as never)) expect(inside(end, b)).toBe(false);
  });

  it('a desk turned to face east: behind it is its west side', () => {
    const desk = { ...(piece('reception-desk', 'desk', 400, 200) as object), chairFacing: 'e' };
    const end = bellSpot([room, pad, desk as Element], 'desk');
    expect(end.x).toBeGreaterThan(400 + 200 / 2);
  });
});

describe('seats are solid to him', () => {
  const room = piece('room', 'room', 0, 0, 1000, 700);
  const pad = piece('avatar-pad', 'pad', 100, 300);
  // A long sofa straight across his way from beside the pad to the far side of the room.
  const sofa = piece('sofa', 'sofa', 300, 260, 240, 140);
  const elements = [room, pad, sofa];
  const box = { x: 300, y: 260, width: 240, height: 140 };

  it('walks round a sofa in his way, never across it', () => {
    const { world } = worldOf(elements);
    const from = world.home.at;
    const to = { x: 700, y: 330 };
    const route = receptionistRoute(world.grid, from, to);
    expect(route).not.toBeNull();
    expect(clash(from, route!, [box], [])).toBeNull();
  });

  it('where the walls alone would have him straight through it', () => {
    const walls = fenceSegments(elements);
    const world = receptionistWorld(elements, buildNavGrid(walls, fenceReachFor(1)), walls)!;
    const from = world.home.at;
    const route = receptionistRoute(world.grid, from, { x: 700, y: 330 })!;
    expect(clash(from, route, [box], [])).not.toBeNull();
  });

  it('never picks a stop inside a seat', () => {
    const { world } = worldOf(elements);
    for (let n = 0; n < 60; n += 1) expect(inside(receptionistStop(world, n).at, box)).toBe(false);
  });
});

describe('every template with a Reception Desk', () => {
  // His day is drawn from his pad's id (receptionist-day.ts), and a new tab's ids are random: the same few pad ids every
  // run, so a stop or route that clashes for one draw fails every run, not one run in thirty.
  const PAD_IDS = Array.from({ length: 24 }, (_, i) => `pad-${i}`);
  for (const { kind } of TEMPLATES) {
    const built = buildTemplatedTab(kind, 'default', 't', 'Tab').elements;
    const desks = built.filter((el) => el.type === 'shape' && el.shape === 'reception-desk');
    if (desks.length === 0 || !built.some((el) => el.type === 'shape' && el.shape === 'avatar-pad'))
      continue;
    it(`${kind}: his bell spots and his day keep to free floor inside the walls`, () => {
      // Built here, not while the file is collected: the 3D footprints (beforeAll) must be on for his world, as they
      // are for the check, or a turned piece's model blocks the check but not his route grid.
      const footprints = footprintsOf(built);
      // A pad's id moves nothing, so one set of walls and one route grid serve every draw, as the app builds them once
      // per board change (useReceptionist).
      const fences = receptionistWalls(built);
      const grid = buildNavGrid(fences, fenceReachFor(1));
      for (const padId of PAD_IDS) {
        const elements = built.map((el) =>
          el.type === 'shape' && el.shape === 'avatar-pad' ? { ...el, id: padId } : el,
        );
        const world = receptionistWorld(elements, grid, fences)!;
        if (padId === PAD_IDS[0])
          for (const desk of desks) {
            if (desk.type !== 'shape') continue;
            const detour = bellDetour(world, 0, null, desk);
            if (!detour) continue;
            expect(clash(detour.from, detour.route, footprints, fences), `${kind} bell`).toBeNull();
          }
        for (let n = 1; n < 40; n += 1) {
          const from = receptionistStop(world, n - 1).at;
          const to = receptionistStop(world, n).at;
          const route = receptionistRoute(world.grid, from, to);
          if (!route) continue;
          expect(clash(from, route, footprints, fences), `${kind} ${padId} leg ${n}`).toBeNull();
        }
      }
    });
  }
});
