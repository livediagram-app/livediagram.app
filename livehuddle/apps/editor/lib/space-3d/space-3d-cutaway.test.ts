import { describe, expect, it } from 'vitest';
import { buildTemplate } from '@livehuddle/templates';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { SpaceWall } from './space-3d-walls';
import { SPACE_POD_WALL_HEIGHT, SPACE_WALL_HEIGHT, spaceWalls } from './space-3d-walls';
import { WALL_RISE } from '../real-3d/models/kit';
import { SPACE_3D_TILT_DEG } from './space-3d-camera';
import {
  allFrontsDown,
  OVERVIEW_ZOOM,
  SPACE_CUT_DEPTH,
  SPACE_CUT_HALF_WIDTH,
  SPACE_ROOM_NEAR,
  areaMovedFar,
  cutAwayIds,
  cutDepth,
  frontWallIds,
  spaceRooms,
  viewArea,
} from './space-3d-cutaway';

const wall = (id: string, ax: number, ay: number, bx: number, by: number): SpaceWall => ({
  id,
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
  kind: 'wall',
  height: 60,
  shade: 0,
});

describe('the cut-away rule (docs/specs/008-canvas/3d-view.md "Walls in front of you are cut away")', () => {
  const feet = { x: 500, y: 300 };

  it('fades a wall just in front of your feet, between you and the camera', () => {
    expect(cutAwayIds([wall('front', 400, 340, 600, 340)], feet)).toEqual(new Set(['front']));
  });

  it('never cuts a row of grass, too low to hide anyone', () => {
    expect(cutAwayIds([{ ...wall('blades', 400, 340, 600, 340), kind: 'grass' }], feet)).toEqual(
      new Set(),
    );
  });

  it('keeps walls behind you, beside you and far in front of you standing', () => {
    const walls = [
      wall('behind', 400, 260, 600, 260),
      wall('beside', 500 + SPACE_CUT_HALF_WIDTH + 5, 300, 500 + SPACE_CUT_HALF_WIDTH + 5, 500),
      wall('far', 400, 300 + SPACE_CUT_DEPTH + 5, 600, 300 + SPACE_CUT_DEPTH + 5),
    ];
    expect(cutAwayIds(walls, feet)).toEqual(new Set());
  });

  it('fades a wall that crosses the box, but never a side wall running towards the camera', () => {
    // The owner, 2026-11-27: "why does the left wall of a room drop so often for no reason?"
    const walls = [wall('diagonal', 300, 500, 700, 320), wall('upright', 520, 200, 520, 700)];
    expect(cutAwayIds(walls, feet)).toEqual(new Set(['diagonal']));
  });

  it('fades nothing without feet', () => {
    expect(cutAwayIds([wall('front', 400, 340, 600, 340)], null).size).toBe(0);
  });
});

describe('the drawn area', () => {
  const size = { width: 1200, height: 800 };

  it('is round the middle of the view, deeper ahead than behind', () => {
    const area = viewArea({ zoom: 1, offset: { x: 0, y: 0 } }, size);
    expect(area.centre).toEqual({ x: 600, y: 400 });
    expect(area.centre.y - area.top).toBeGreaterThan(area.bottom - area.centre.y);
    expect(area.right - area.centre.x).toBe(area.centre.x - area.left);
  });

  it('is chosen again after a long walk, a zoom or a resize, not after a step', () => {
    const at = (x: number, zoom = 1, s = size) => viewArea({ zoom, offset: { x: -x, y: 0 } }, s);
    expect(areaMovedFar(at(0), at(40))).toBe(false);
    expect(areaMovedFar(at(0), at(2000))).toBe(true);
    expect(areaMovedFar(at(0), at(0, 1.5))).toBe(true);
    expect(areaMovedFar(at(0), at(0, 1, { width: 400, height: 800 }))).toBe(true);
    const y = viewArea({ zoom: 1, offset: { x: 0, y: -2000 } }, size);
    expect(areaMovedFar(at(0), y)).toBe(true);
  });

  it('cuts away on a large board within a step budget', () => {
    // Twenty Virtual Offices side by side: the walls every pose is checked against.
    const board = Array.from({ length: 20 }, (_, i) =>
      buildTemplate('virtual-office', i * 2000, 0),
    ).flat();
    const walls = spaceWalls(board);
    expect(walls.length).toBeGreaterThan(400);
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 100; i++) cutAwayIds(walls, { x: 500 + i, y: 300 });
    });
    // 100 poses: well under a millisecond each.
    expect(ms).toBeLessThan(cpuBudgetMs(100));
  });
});

describe('rooms open up as you come near (3d-view.md "Walls in front of you are cut away")', () => {
  // A 200 by 160 room at the origin: back wall y 0, front wall y 160, sides at x 0 and 200.
  const room = { id: 'r', x: 0, y: 0, width: 200, height: 160 };
  const walls = [
    wall('r:0', 0, 0, 200, 0),
    wall('r:1', 200, 0, 200, 160),
    wall('r:2', 0, 160, 200, 160),
    wall('r:3', 0, 0, 0, 160),
  ];

  it('fades the front wall while you stand inside, and keeps the back and sides', () => {
    const cut = cutAwayIds(walls, { x: 100, y: 40 }, 0, [room]);
    expect(cut.has('r:2')).toBe(true);
    expect(cut.has('r:0')).toBe(false);
    expect(cut.has('r:1')).toBe(false);
    expect(cut.has('r:3')).toBe(false);
  });

  it('fades it while you walk near, not once you are past SPACE_ROOM_NEAR', () => {
    expect(cutAwayIds(walls, { x: 100, y: 160 + SPACE_ROOM_NEAR - 10 }, 0, [room]).has('r:2')).toBe(
      true,
    );
    expect(cutAwayIds(walls, { x: 600, y: 600 }, 0, [room]).has('r:2')).toBe(false);
  });

  it('fades the wall on the camera side when turned: from behind, the back wall', () => {
    const cut = cutAwayIds(walls, { x: 100, y: 120 }, 2, [room]);
    expect(cut.has('r:0')).toBe(true);
    expect(cut.has('r:2')).toBe(false);
  });

  it("takes a doorway on the front edge as the room's own", () => {
    const door = { ...wall('door:0', 80, 160, 120, 160), kind: 'doorway' as const };
    expect(cutAwayIds([...walls, door], { x: 100, y: 40 }, 0, [room]).has('door:0')).toBe(true);
  });

  it('lists rooms and pods, unturned, and nothing else', () => {
    const rooms = spaceRooms([
      { id: 'a', type: 'shape', shape: 'room', x: 1, y: 2, width: 3, height: 4 },
      { id: 'b', type: 'shape', shape: 'office-pod', x: 0, y: 0, width: 5, height: 5 },
      { id: 'c', type: 'shape', shape: 'room', rotation: 90, x: 0, y: 0, width: 5, height: 5 },
      { id: 'd', type: 'shape', shape: 'desk', x: 0, y: 0, width: 5, height: 5 },
      { id: 'e', type: 'text' },
    ]);
    expect(rooms.map((r) => r.id)).toEqual(['a', 'b']);
    expect(rooms[0]).toEqual({ id: 'a', x: 1, y: 2, width: 3, height: 4 });
  });
});

describe('a door or a window splits a side into separate walls', () => {
  it("fades only the piece in your way, never the door's lintel or its other side", async () => {
    const { cutAwayIds: cut } = await import('./space-3d-cutaway');
    const wall = (id: string, ax: number, bx: number, kind = 'wall') =>
      ({ id, a: { x: ax, y: 300 }, b: { x: bx, y: 300 }, kind, height: 100, shade: 0 }) as never;
    const walls = [
      wall('r:0', 0, 100),
      wall('r:1', 100, 140, 'doorway'),
      wall('r:2', 140, 600),
      wall('other:0', 0, 600),
      {
        id: 'r:3',
        a: { x: 0, y: 0 },
        b: { x: 600, y: 0 },
        kind: 'wall',
        height: 100,
        shade: 0,
      } as never,
    ];
    // Feet just above the left piece: only it meets the cut box.
    const out = cut(walls, { x: 20, y: 200 });
    expect(out.has('r:0')).toBe(true);
    expect(out.has('r:1')).toBe(false);
    expect(out.has('r:2')).toBe(false);
    expect(out.has('r:3')).toBe(false);
  });
});

describe('acrossView', () => {
  it('counts only walls running across the screen at each quarter turn', async () => {
    const { acrossView } = await import('./space-3d-cutaway');
    const level = { a: { x: 0, y: 0 }, b: { x: 200, y: 0 } };
    const side = { a: { x: 0, y: 0 }, b: { x: 0, y: 200 } };
    expect(acrossView(level, 0)).toBe(true);
    expect(acrossView(side, 0)).toBe(false);
    expect(acrossView(level, 1)).toBe(false);
    expect(acrossView(side, 3)).toBe(true);
    expect(acrossView(side, -1)).toBe(true);
    // A free turn takes its nearest quarter (3d-view.md "Everything turns together").
    expect(acrossView(level, 0.4)).toBe(true);
    expect(acrossView(level, 0.6)).toBe(false);
    expect(acrossView(side, 1.3)).toBe(true);
  });
});

describe('the cut-away is as deep as the floor a wall hides (3d-view.md "Walls in front of you are cut away")', () => {
  const feet = { x: 500, y: 300 };
  const tall = (id: string, y: number, height = SPACE_WALL_HEIGHT): SpaceWall => ({
    ...wall(id, 400, y, 600, y),
    height,
  });

  it("is the risen wall's height times tan(tilt): about 233 px for a Room wall at 52 degrees", () => {
    const expected = SPACE_WALL_HEIGHT * WALL_RISE * Math.tan((SPACE_3D_TILT_DEG * Math.PI) / 180);
    expect(cutDepth(SPACE_WALL_HEIGHT)).toBeCloseTo(expected, 6);
    expect(SPACE_CUT_DEPTH).toBeCloseTo(233.5, 0);
  });

  it('cuts a Room wall 200 px in front of your feet (it hides them), not one 240 px off', () => {
    expect(cutAwayIds([tall('near', feet.y + 200)], feet).has('near')).toBe(true);
    expect(cutAwayIds([tall('far', feet.y + 240)], feet).has('far')).toBe(false);
  });

  it("follows the wall's own height: a Pod's lower wall hides less floor", () => {
    const at = feet.y + cutDepth(SPACE_POD_WALL_HEIGHT) + 10;
    expect(cutAwayIds([tall('pod', at, SPACE_POD_WALL_HEIGHT)], feet).size).toBe(0);
    expect(cutAwayIds([tall('room', at)], feet).size).toBe(1);
  });

  it('follows the tilt: a camera low over the floor cuts deeper, one overhead shallower', () => {
    const w = tall('w', feet.y + 300);
    expect(cutAwayIds([w], feet, 0, [], 70).has('w')).toBe(true);
    expect(cutAwayIds([w], feet, 0, [], 24).has('w')).toBe(false);
  });
});

describe('editing cuts every room\'s front walls (3d-view.md "Editing in 3D")', () => {
  const rooms = [
    { id: 'a', x: 0, y: 0, width: 200, height: 160 },
    { id: 'b', x: 1000, y: 1000, width: 200, height: 160 },
  ];
  const walls = [
    wall('a:0', 0, 0, 200, 0),
    wall('a:1', 200, 0, 200, 160),
    wall('a:2', 0, 160, 200, 160),
    wall('b:0', 1000, 1000, 1200, 1000),
    wall('b:2', 1000, 1160, 1200, 1160),
    { ...wall('door:0', 1080, 1160, 1120, 1160), kind: 'doorway' as const },
    { ...wall('f:0', 0, 2000, 400, 2000), kind: 'fence' as const },
  ];

  it("takes each room's camera-side wall and its doorways, never a back wall, a side or a fence", () => {
    expect([...frontWallIds(walls, rooms, 0)].sort()).toEqual(['a:2', 'b:2', 'door:0']);
  });

  it('follows the turn: from behind, the back walls', () => {
    expect([...frontWallIds(walls, rooms, 2)].sort()).toEqual(['a:0', 'b:0']);
  });

  it("takes a window in a room's back wall, which stands in from the room's top, when it faces the camera", () => {
    // A Room's back wall line is ROOM_BACK_FACE - ROOM_WALL / 2 (31) below its top.
    const win = { ...wall('win:0', 60, 31, 120, 31), kind: 'window' as const };
    expect(frontWallIds([...walls, win], rooms, 2).has('win:0')).toBe(true);
  });
});

describe('allFrontsDown', () => {
  it('drops every front wall while editing, at any zoom', () => {
    expect(allFrontsDown(false, 1.8)).toBe(true);
  });
  it('drops them walking zoomed out, and keeps them walking close in', () => {
    expect(allFrontsDown(true, OVERVIEW_ZOOM - 0.01)).toBe(true);
    expect(allFrontsDown(true, OVERVIEW_ZOOM)).toBe(false);
    expect(allFrontsDown(true, 1.8)).toBe(false);
  });
});
