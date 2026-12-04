import { describe, expect, it } from 'vitest';
import { createShape, createWallLine, ROOM_WALL, type Element } from '@livehuddle/document';
import { SPACE_WALL_HEIGHT } from '@/lib/space-3d/space-3d-walls';
import { pickPiece } from './piece-pick';
import { openingBounds, openingsOf } from './opening-bounds';
import { WINDOW_HEAD, WINDOW_SILL } from './scene-walls';

const door = (): Element => ({ ...createShape('door', 100, 0), id: 'door', width: 60, height: 8 });
const window_ = (): Element => ({
  ...createShape('window', 300, 0),
  id: 'win',
  width: 80,
  height: 8,
});

describe('opening bounds', () => {
  it('boxes a Door from the floor and a Window from sill to head, and nothing else', () => {
    expect(openingBounds(door())).toMatchObject({ z0: 0, x0: -30, x1: 30 });
    expect(openingBounds(window_())).toMatchObject({ z0: WINDOW_SILL, z1: WINDOW_HEAD });
    expect(openingBounds({ ...createShape('chair', 0, 0), id: 'c' })).toBeNull();
    expect(openingBounds({ ...createShape('fence', 0, 0), id: 'f' })).toMatchObject({ z0: 0 });
  });

  // A press on a Door's leaf meets its opening, not the floor outside the room.
  it('is met by a press on the door', () => {
    const board = [door(), window_()];
    const hit = pickPiece(openingsOf(board), { x: 130, y: 400, z: 400 }, { x: 0, y: -1, z: -1 });
    expect(hit?.id).toBe('door');
  });

  // A drawn Wall (room-builder.md "Wall") is met along its own run, at any angle, a full wall high.
  it('boxes a drawn Wall along its run', () => {
    const wall = createWallLine({ x: 0, y: 0 }, { x: 100, y: 100 })!;
    const b = openingBounds(wall)!;
    expect(b.f.yaw).toBeCloseTo(Math.PI / 4, 6);
    expect(b.x1 - b.x0).toBeCloseTo(Math.hypot(100, 100), 6);
    expect(b.y1 - b.y0).toBe(ROOM_WALL);
    expect(b.z1).toBe(SPACE_WALL_HEIGHT);
  });

  it('is found once per board', () => {
    const board = [door()];
    expect(openingsOf(board)).toBe(openingsOf(board));
  });
});
