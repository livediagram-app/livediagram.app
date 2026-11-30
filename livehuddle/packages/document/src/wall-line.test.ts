import { describe, expect, it } from 'vitest';
import {
  createShape,
  createWallLine,
  doorsFollowRooms,
  isGlassWall,
  isValidElement,
  isWallEnds,
  mountedFace,
  paintOrder,
  ROOM_WALL,
  snapDoorToWall,
  snapToWallFace,
  wallLineArt,
  wallLineEnd,
  wallLineSegment,
  wallLineStart,
  wallsOf,
  withAttachedDoors,
  withCarriedContents,
  type Element,
  type ShapeElement,
} from './index';
import { renderElementsToSvg } from './svg-render';

// docs/specs/009-elements/room-builder.md "Wall".

// A 400 x 300 room at the origin, its walls' centre lines at x = 5 and 395, its front wall at y = 295.
function room(extra: Partial<ShapeElement> = {}): ShapeElement {
  return { ...createShape('room', 0, 0), width: 400, height: 300, roomDoor: 'none', ...extra };
}

function wall(a: { x: number; y: number }, b: { x: number; y: number }, from?: ShapeElement) {
  const w = createWallLine(a, b, from);
  if (!w) throw new Error('no wall');
  return w;
}

describe('the Wall element', () => {
  it('boxes its ends with half a wall to spare and keeps them as fractions', () => {
    const w = wall({ x: 200, y: 295 }, { x: 200, y: 100 });
    expect(w.shape).toBe('wall');
    expect(w.x).toBe(200 - ROOM_WALL / 2);
    expect(w.width).toBe(ROOM_WALL);
    expect(w.height).toBe(195 + ROOM_WALL);
    expect(isWallEnds(w.wallEnds)).toBe(true);
    expect(isValidElement(w)).toBe(true);
    // Upright: stretched freely along its run.
    expect(w.aspectLocked).toBeUndefined();
    const line = wallLineSegment(w)!;
    expect(line.a).toEqual({ x: 200, y: 295 });
    expect(line.b).toEqual({ x: 200, y: 100 });
  });

  it('locks a slanted wall so it keeps its angle', () => {
    expect(wall({ x: 0, y: 0 }, { x: 100, y: 100 }).aspectLocked).toBe(true);
  });

  it('refuses one shorter than a wall is thick', () => {
    expect(createWallLine({ x: 0, y: 0 }, { x: ROOM_WALL - 1, y: 0 })).toBeNull();
  });

  it('moves and stretches with its box, and turns with its rotation', () => {
    const w = wall({ x: 100, y: 50 }, { x: 300, y: 50 });
    const moved = { ...w, x: w.x + 10, y: w.y + 20, width: w.width * 2 };
    const line = wallLineSegment(moved)!;
    expect(line.a.y).toBe(70);
    expect(line.b.x - line.a.x).toBeCloseTo(400 + ROOM_WALL * 2 - ROOM_WALL * 2 * 1, 0);
    const turned = wallLineSegment({ ...w, rotation: 90 })!;
    expect(turned.a.x).toBeCloseTo(turned.b.x, 6);
  });

  it('runs across the middle of its box when it has no ends stored', () => {
    const w = { ...createShape('wall', 0, 0), width: 200, height: 10 };
    expect(wallLineSegment(w)).toEqual({ a: { x: 0, y: 5 }, b: { x: 200, y: 5 } });
  });

  it('refuses ends that are not two points inside its box', () => {
    const w = wall({ x: 0, y: 0 }, { x: 100, y: 0 });
    expect(isValidElement({ ...w, wallEnds: [{ x: 0, y: 0.5 }] })).toBe(false);
    expect(
      isValidElement({
        ...w,
        wallEnds: [
          { x: 0, y: 0.5 },
          { x: 1.5, y: 0.5 },
        ],
      }),
    ).toBe(false);
  });

  it("takes its room's look: glass from a glass room, and its floor colour", () => {
    const glass = room({ variant: 'glass', fillColor: '#abcdef' });
    const w = wall({ x: 200, y: 295 }, { x: 200, y: 100 }, glass);
    expect(isGlassWall(w)).toBe(true);
    expect(w.fillColor).toBe('#abcdef');
    expect(isGlassWall(wall({ x: 200, y: 295 }, { x: 200, y: 100 }, room()))).toBe(false);
    // A Wall drawn from a glass Wall is glass too.
    expect(isGlassWall(wall({ x: 200, y: 200 }, { x: 395, y: 200 }, w))).toBe(true);
  });

  it('draws a plaster run, or glass with mullions, in the export', () => {
    const w = wall({ x: 200, y: 295 }, { x: 200, y: 5 });
    expect(wallLineArt(w).line).toBe('M5 295L5 5');
    expect(wallLineArt(w).mullions).not.toBe('');
    const svg = renderElementsToSvg({ id: 't', name: 'T', elements: [room(), w] });
    expect(svg).toContain('M5 295L5 5');
  });

  it('paints after the floors it splits and before the Windows and the furniture', () => {
    const w = wall({ x: 200, y: 295 }, { x: 200, y: 5 });
    const chair = createShape('chair', 50, 50);
    const win = createShape('window', 0, 0);
    const order = paintOrder([chair, win, w, room()]).map((el) =>
      el.type === 'shape' ? el.shape : el.type,
    );
    expect(order).toEqual(['room', 'wall', 'window', 'chair']);
  });
});

describe('the Wall tool', () => {
  const board: Element[] = [room()];

  it('starts only on a wall, at the nearest point of its centre line', () => {
    const start = wallLineStart({ x: 200, y: 290 }, board, 16)!;
    expect(start.at).toEqual({ x: 200, y: 295 });
    expect(start.from.shape).toBe('room');
    // In the middle of the floor: nothing.
    expect(wallLineStart({ x: 200, y: 150 }, board, 16)).toBeNull();
  });

  it('starts on a drawn Wall too', () => {
    const w = wall({ x: 200, y: 295 }, { x: 200, y: 100 });
    const start = wallLineStart({ x: 205, y: 200 }, [...board, w], 16)!;
    expect(start.from.id).toBe(w.id);
    expect(start.at).toEqual({ x: 200, y: 200 });
  });

  it('runs square to its wall, on a 45-degree direction, or freely with Cmd / Ctrl', () => {
    const start = wallLineStart({ x: 200, y: 295 }, board, 16)!;
    // A pointer slightly off square still runs square.
    expect(wallLineEnd(start, { x: 210, y: 150 }, board, 16)).toEqual({ x: 200, y: 150 });
    // Near the diagonal it runs at 45 degrees.
    const diag = wallLineEnd(start, { x: 290, y: 200 }, board, 16);
    expect(diag.x - 200).toBeCloseTo(295 - diag.y, 6);
    // Free.
    expect(wallLineEnd(start, { x: 210, y: 150 }, board, 16, true)).toEqual({ x: 210, y: 150 });
  });

  it('comes off a slanted wall square to it', () => {
    const tri = {
      ...createShape('room', 0, 0),
      width: 400,
      height: 400,
      roomOutline: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
    };
    const start = wallLineStart({ x: 200, y: 200 }, [tri], 16)!;
    // Square to the 45-degree wall is the other diagonal.
    const end = wallLineEnd(start, { x: 120, y: 290 }, [tri], 16);
    expect(end.x - start.at.x).toBeCloseTo(-(end.y - start.at.y), 6);
  });

  it('ends on another wall where its run meets it', () => {
    const start = wallLineStart({ x: 200, y: 295 }, board, 16)!;
    // The back wall's centre line: within reach of the pointer, the end lands on it.
    const back = wallsOf(board).find((w) => w.a.y === w.b.y && w.a.y < 100)!;
    const end = wallLineEnd(start, { x: 203, y: back.a.y + 10 }, board, 16);
    expect(end).toEqual({ x: 200, y: back.a.y });
    // Free, it lands on the nearest point.
    const free = wallLineEnd(start, { x: 230, y: back.a.y + 10 }, board, 16, true);
    expect(free).toEqual({ x: 230, y: back.a.y });
  });
});

describe('what stands on a Wall', () => {
  const r = room();
  const w = wall({ x: 200, y: 295 }, { x: 200, y: 5 }, r);

  it('takes a Door, which cuts it and rides it', () => {
    const d = createShape('door', 0, 0);
    const snapped = snapDoorToWall({ ...d, x: 210 - d.width / 2, y: 150 - d.height / 2 }, [w]);
    expect(snapped.rotation).toBe(90);
    expect(snapped.x + snapped.width / 2).toBe(200);
    expect(withAttachedDoors([w, snapped], new Set([w.id])).has(snapped.id)).toBe(true);
    // Stretched, the door keeps its place along it.
    const after = doorsFollowRooms([w, snapped], [{ ...w, x: w.x + 50 }, snapped]);
    const moved = after[1] as ShapeElement;
    expect(moved.x + moved.width / 2).toBe(250);
  });

  it('hangs a wall piece on either face', () => {
    const screen = createShape('screen', 210, 140);
    const hung = snapToWallFace(screen, [w]);
    expect(mountedFace(hung, [w])?.line).toBe(200);
    const left = snapToWallFace({ ...screen, x: 120 }, [w]);
    expect(mountedFace(left, [w])?.line).toBe(200);
    expect(left.x).not.toBe(hung.x);
  });

  it('is carried by its room, and carries what hangs on it', () => {
    const screen = snapToWallFace(createShape('screen', 210, 140), [r, w]);
    const board: Element[] = [r, w, screen];
    const byRoom = withCarriedContents(board, new Set([r.id]));
    expect(byRoom.carried.has(w.id)).toBe(true);
    expect(byRoom.carried.has(screen.id)).toBe(true);
    const byWall = withCarriedContents(board, new Set([w.id]));
    expect(byWall.carried.has(screen.id)).toBe(true);
    expect(byWall.carried.has(r.id)).toBe(false);
  });
});
