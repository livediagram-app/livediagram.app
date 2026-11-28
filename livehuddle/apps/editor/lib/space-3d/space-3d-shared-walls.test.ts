import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { frontWallIds, spaceRooms } from './space-3d-cutaway';
import { spaceWalls, type SpaceWall } from './space-3d-walls';

// 3d-view.md "Rooms that meet share a wall" (the owner, 2026-11-28: "some rooms aren't connecting").
const shape = (kind: string, x: number, y: number, w: number, h: number, extra = {}) =>
  ({ ...createShape(kind as never, x, y), x, y, width: w, height: h, ...extra }) as Element;

// Every stretch of wall standing on the line x (upright) or y (level), as [from, to] spans.
const onLine = (walls: readonly SpaceWall[], axis: 'x' | 'y', at: number) =>
  walls
    .filter(
      (w) =>
        (w.kind === 'wall' || w.kind === 'glass') &&
        Math.abs(w.a[axis] - at) < 0.5 &&
        Math.abs(w.b[axis] - at) < 0.5,
    )
    .map((w) => (axis === 'x' ? [w.a.y, w.b.y] : [w.a.x, w.b.x]).sort((a, b) => a - b));

const overlapping = (spans: number[][]) =>
  spans.some((a, i) => spans.some((b, j) => i !== j && a[0]! < b[1]! - 0.5 && b[0]! < a[1]! - 0.5));

describe('shared walls', () => {
  it('stands two rooms side by side on one wall, shared, with unique ids', () => {
    const a = shape('room', 0, 0, 400, 300, { roomDoor: 's' });
    // Snapped: B's left wall on A's right wall line (x = 395).
    const b = shape('room', 390, 0, 400, 300, { roomDoor: 's' });
    const walls = spaceWalls([a, b]);
    const line = onLine(walls, 'x', 395);
    expect(line.length).toBeGreaterThan(0);
    expect(overlapping(line)).toBe(false);
    const shared = walls.find((w) => Math.abs(w.a.x - 395) < 0.5 && w.shared);
    expect(shared?.shared).toEqual([b.id]);
    expect(new Set(walls.map((w) => w.id)).size).toBe(walls.length);
  });

  it('stands a room below another on the upper one’s front wall once, its back wall standing in Edit', () => {
    const a = shape('room', 0, 0, 400, 300, { roomDoor: 'w' });
    // Snapped: C's back wall face on A's front wall line (y = 295).
    const c = shape('room', 0, 264, 400, 300, { roomDoor: 's' });
    const walls = spaceWalls([a, c]);
    expect(overlapping(onLine(walls, 'y', 295))).toBe(false);
    const front = frontWallIds(walls, spaceRooms([a, c]), 0);
    const sharedIds = walls.filter((w) => Math.abs(w.a.y - 295) < 0.5).map((w) => w.id);
    expect(sharedIds.length).toBeGreaterThan(0);
    // A's front wall is C's back wall: it stands.
    for (const id of sharedIds) expect(front.has(id)).toBe(false);
  });

  it('shares a corridor’s wall with the room against it, and one doorway serves both', () => {
    const room = shape('room', 0, 0, 400, 300, { roomDoor: 'w' });
    // Corridor below, its top wall (y + 5) on the room's front wall line (295).
    const corridor = shape('corridor', 0, 290, 600, 120);
    const door = shape('door', 150, 280, 96, 30);
    const walls = spaceWalls([room, corridor, door]);
    expect(overlapping(onLine(walls, 'y', 295))).toBe(false);
    expect(walls.filter((w) => w.kind === 'doorway')).toHaveLength(1);
  });

  it('leaves walls that only run near each other alone', () => {
    const a = shape('room', 0, 0, 400, 300);
    const b = shape('room', 400, 0, 400, 300);
    const walls = spaceWalls([a, b]);
    expect(walls.some((w) => w.shared)).toBe(false);
  });
});
