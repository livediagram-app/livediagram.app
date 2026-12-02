import { describe, expect, it } from 'vitest';
import {
  ROUTER_CROSS_COST,
  ROUTER_SHARE_COST,
  routeOrthogonal,
  type Run,
} from './orthogonal-router';

// The router's price for sharing a run (docs/specs/015-api/mcp-server.md §4.7 "Loops and detours go round").
describe('routeOrthogonal sharing', () => {
  const straight = (runs: Run[]) =>
    routeOrthogonal({ x: 0, y: 0 }, 'e', { x: 200, y: 0 }, 'w', [], runs)!.cost;
  const alone = straight([]);

  it('prices a run on, or a few px beside, an earlier one as shared', () => {
    expect(straight([{ horizontal: true, at: 0, lo: 0, hi: 200 }])).toBe(alone + ROUTER_SHARE_COST);
    expect(straight([{ horizontal: true, at: 6, lo: 0, hi: 200 }])).toBe(alone + ROUTER_SHARE_COST);
    expect(straight([{ horizontal: true, at: 20, lo: 0, hi: 200 }])).toBe(alone);
  });

  it('prices a run on the same line ending a few px short of an earlier one as shared', () => {
    // The route is searched between its end stubs (x 18 to 182): an earlier run starting 6 px past that reads as the
    // same line.
    expect(straight([{ horizontal: true, at: 0, lo: 188, hi: 400 }])).toBe(
      alone + ROUTER_SHARE_COST,
    );
    expect(straight([{ horizontal: true, at: 0, lo: 260, hi: 400 }])).toBe(alone);
    // Across, not along: a vertical run never shares a horizontal one (it is crossed, priced below).
    expect(straight([{ horizontal: false, at: 100, lo: -50, hi: 50 }])).toBe(
      alone + ROUTER_CROSS_COST,
    );
  });
});

describe('routeOrthogonal crossings', () => {
  const from = { x: 0, y: 0 };
  const to = { x: 400, y: 0 };
  const route = (runs: Run[], ceiling?: number) =>
    routeOrthogonal(from, 'e', to, 'w', [], runs, { left: Infinity }, ceiling);
  const alone = route([])!.cost;

  it('prices each earlier line a step crosses outright, and not one it only touches', () => {
    expect(route([{ horizontal: false, at: 200, lo: -50, hi: 50 }])!.cost).toBe(
      alone + ROUTER_CROSS_COST,
    );
    expect(
      route([
        { horizontal: false, at: 150, lo: -50, hi: 50 },
        { horizontal: false, at: 250, lo: -50, hi: 50 },
      ])!.cost,
    ).toBe(alone + 2 * ROUTER_CROSS_COST);
    // Ending on the route's line, or across it outside the route's span, is no crossing.
    expect(route([{ horizontal: false, at: 200, lo: 0, hi: 50 }])!.cost).toBe(alone);
    expect(route([{ horizontal: false, at: 900, lo: -50, hi: 50 }])!.cost).toBe(alone);
  });

  it('goes round a short line rather than across it', () => {
    // A small box far off lends the grid a lane 68 px below the line to go round by.
    const r = routeOrthogonal(
      from,
      'e',
      to,
      'w',
      [{ x: 1000, y: 30, width: 20, height: 20 }],
      [{ horizontal: false, at: 200, lo: -20, hi: 20 }],
    )!;
    expect(r.corners.length).toBeGreaterThan(0);
    expect(r.cost).toBeLessThan(alone + ROUTER_CROSS_COST);
  });

  it('gives up on a route no cheaper than the ceiling, and finds one under it', () => {
    expect(route([], alone)).toBeNull();
    expect(route([], alone + 1)!.cost).toBe(alone);
  });
});
