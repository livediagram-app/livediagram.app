import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createShape, createWallLine, snapDoorToWall, type Element } from '@livehuddle/document';
import { fenceSegments } from '@livehuddle/avatar/collision';
import { SPACE_WALL_HEIGHT, spaceWalls } from './space-3d-walls';
import { wallSnap } from './wall-snap';
import { wallMoves, wallOwner } from '@/lib/real-3d/wall-drag';
import { walledIn3D, standsIn3D } from './space-3d-pieces';

// A drawn Wall in the 3D view (docs/specs/009-elements/room-builder.md "Wall": "In 3D it is a real wall").

// A 2000 x 600 room at the origin, its walls' centre lines at y = 5 (well, its back) and y = 595 (its front).
const room = {
  ...createShape('room', 0, 0),
  width: 2000,
  height: 600,
  roomDoor: 'none' as const,
};

function wall(x: number, glass = false) {
  const w = createWallLine(
    { x, y: 595 },
    { x, y: 100 },
    glass ? { ...room, variant: 'glass' } : room,
  );
  if (!w) throw new Error('no wall');
  return w;
}

describe('a drawn Wall in 3D', () => {
  it('stands a full room wall high, as plaster or glass, its flat drawing giving way', () => {
    const w = wall(500);
    const g = wall(900, true);
    const walls = spaceWalls([room, w, g]);
    const own = walls.filter((s) => wallOwner(s) === w.id);
    expect(own).toHaveLength(1);
    expect(own[0]!.kind).toBe('wall');
    expect(own[0]!.height).toBe(SPACE_WALL_HEIGHT);
    expect(walls.find((s) => wallOwner(s) === g.id)?.kind).toBe('glass');
    expect(walledIn3D(w)).toBe(true);
    expect(standsIn3D(w)).toBe(false);
  });

  it('stands a Door in it as a doorway, the wall cut either side', () => {
    const w = wall(500);
    const d = createShape('door', 0, 0);
    const door = snapDoorToWall({ ...d, x: 500 - d.width / 2, y: 300 - d.height / 2 }, [w]);
    const walls = spaceWalls([room, w, door]);
    expect(walls.filter((s) => wallOwner(s) === w.id)).toHaveLength(2);
    expect(walls.some((s) => s.kind === 'doorway' && s.doorId === door.id)).toBe(true);
  });

  it('lets furniture snap to either face', () => {
    const w = wall(500);
    const left = wallSnap({ x: 440, y: 300, width: 50, height: 40 }, [room, w], new Set());
    const right = wallSnap({ x: 510, y: 300, width: 50, height: 40 }, [room, w], new Set());
    expect(left.dx).toBe(500 - 5 - 490);
    expect(right.dx).toBe(500 + 5 - 510);
  });

  it('rides a drag like the other walls, and is rebuilt when its ends change', () => {
    const w = wall(500);
    const moved = { ...w, x: w.x + 30 };
    expect(wallMoves([room, w], [room, moved])?.get(w.id)).toEqual({ dx: 30, dy: 0 });
    const bent = { ...w, wallEnds: [w.wallEnds![1]!, w.wallEnds![0]!] };
    expect(wallMoves([room, w], [room, bent])).toBeNull();
  });

  it('builds twenty drawn Walls with the room within a CPU budget', () => {
    // A board the size of a big open plan split twenty ways, each Wall with a Door in it: the 3D walls and the walk's
    // walls, both rebuilt on a board change (never per frame).
    const board: Element[] = [room];
    for (let i = 0; i < 20; i++) {
      const w = wall(50 + i * 95);
      const d = createShape('door', 0, 0);
      board.push(w, snapDoorToWall({ ...d, x: w.x - d.width / 2, y: 300 - d.height / 2 }, [w]));
    }
    // Built once first, so the budget measures the rebuild, not the first compile.
    expect(spaceWalls(board).filter((s) => s.kind === 'doorway')).toHaveLength(20);
    expect(fenceSegments(board).length).toBeGreaterThan(40);
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 100; i++) {
        spaceWalls(board);
        fenceSegments(board);
      }
    });
    // 100 rebuilds: about 0.7 ms each measured (a Virtual Office's 3D walls alone take about 0.8 ms), under 2 ms each.
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
