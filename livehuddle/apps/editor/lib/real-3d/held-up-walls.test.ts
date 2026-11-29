import { describe, expect, it } from 'vitest';
import type { SpaceWall } from '@/lib/space-3d/space-3d-walls';
import { heldUpWalls, heldWallsMemo } from './held-up-walls';

const wall = (
  id: string,
  ax: number,
  bx: number,
  y = 0,
  extra: Partial<SpaceWall> = {},
): SpaceWall => ({ id, a: { x: ax, y }, b: { x: bx, y }, kind: 'wall', ...extra }) as SpaceWall;

// A front wall cut round a window, a side wall meeting it at the corner, and a wall in line further along.
const walls = [
  wall('room:0', 0, 100),
  wall('window:0', 100, 220, 0, { kind: 'window', windowId: 'win' }),
  wall('room:1', 220, 400),
  { ...wall('room:2', 0, 0), b: { x: 0, y: 300 } } as SpaceWall,
  wall('other:0', 500, 700),
];

describe('heldUpWalls', () => {
  it('holds up a selected window and the wall it stands in, to its corners', () => {
    expect([...heldUpWalls(walls, new Set(['win']))].sort()).toEqual([
      'room:0',
      'room:1',
      'window:0',
    ]);
  });

  it('joins segments that overlap, as a window cut wider than a doorway in it', () => {
    const overlapped = [
      wall('room:0', 0, 80),
      wall('window:0', 80, 200, 0, { kind: 'window', windowId: 'win' }),
      wall('door:0', 90, 190, 0, { kind: 'doorway', doorId: 'door' }),
      wall('room:1', 200, 300),
    ];
    expect(heldUpWalls(overlapped, new Set(['door'])).size).toBe(4);
  });

  it('holds up nothing when no door or window is selected', () => {
    expect(heldUpWalls(walls, new Set(['room'])).size).toBe(0);
  });

  it('finds them again only when the walls or the selection change', () => {
    const held = heldWallsMemo();
    const sel = { selectedId: 'win', multiSelectedIds: new Set<string>() };
    const first = held(walls, sel);
    expect(held(walls, sel)).toBe(first);
    expect(held(walls, { ...sel, selectedId: null }).size).toBe(0);
  });
});
