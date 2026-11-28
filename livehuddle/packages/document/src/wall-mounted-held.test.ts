import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import { snapMovedWallPieces, snapToWallFace, WALL_HOLD_PX, WALL_MOUNT_GAP } from './wall-mounted';
import type { ShapeElement } from './index';

// wall-pieces.md "Held on its wall" (the owner, 2026-11-28: "as I move my cursor it follows but still connected to
// wall, IE Poster can easily be put behind the wall I am facing by accident").
// A plain room 400 x 300 at the origin: back wall line at y 31, front at 295, sides at 5 and 395.
const room = {
  ...createShape('room', 0, 0),
  width: 400,
  height: 300,
  roomDoor: 'none',
} as ShapeElement;
const shelf = (x: number, y: number) =>
  ({ ...createShape('bookshelf', 0, 0), x, y }) as ShapeElement;
const mid = (p: ShapeElement) => ({ x: p.x + p.width / 2, y: p.y + p.height / 2 });
const LINES = { level: [31, 295], upright: [5, 175, 395] };

// The wall face a placed piece stands on: its line, which way, and the side it is on (+1 below or right of it).
function faceOf(p: ShapeElement): { vertical: boolean; line: number; dir: 1 | -1 } {
  for (const line of LINES.level) {
    if (Math.abs(p.y - (line + WALL_MOUNT_GAP)) < 0.5) return { vertical: false, line, dir: 1 };
    if (Math.abs(p.y + p.height - (line - WALL_MOUNT_GAP)) < 0.5)
      return { vertical: false, line, dir: -1 };
  }
  for (const line of LINES.upright) {
    if (Math.abs(p.x - (line + WALL_MOUNT_GAP)) < 0.5) return { vertical: true, line, dir: 1 };
    if (Math.abs(p.x + p.width - (line - WALL_MOUNT_GAP)) < 0.5)
      return { vertical: true, line, dir: -1 };
  }
  throw new Error(`not on a wall: ${p.x},${p.y} ${p.width}x${p.height}`);
}

describe('a wall piece held on its wall', () => {
  // The camera south of the room, looking in.
  const camera = { x: 200, y: 2000 };

  it('slides along the wall it is on with the pointer', () => {
    let held = snapToWallFace(shelf(60, 40), [room], camera);
    expect(faceOf(held)).toEqual({ vertical: false, line: 31, dir: 1 });
    for (const x of [80, 120, 160, 200]) {
      // The pointer 30 px into the room off the wall, moving along it.
      const next = snapToWallFace(shelf(x, held.y + 30), [room], camera, held);
      expect(faceOf(next)).toEqual({ vertical: false, line: 31, dir: 1 });
      expect(next.x).toBe(x);
      held = next;
    }
  });

  it('goes round a corner only once the pointer is clearly at the next wall', () => {
    // On the back wall, slid into its right-hand corner.
    const onBack = snapToWallFace(shelf(270, 40), [room], camera);
    expect(faceOf(onBack).line).toBe(31);
    // Past its end, toward the right wall: held on the back wall, at its end.
    const near = snapToWallFace(shelf(300, 40), [room], camera, onBack);
    expect(faceOf(near)).toMatchObject({ vertical: false, line: 31 });
    // Without the hold the same pointer would already go to the right wall.
    expect(faceOf(snapToWallFace(shelf(300, 40), [room], camera))).toMatchObject({
      vertical: true,
      line: 395,
    });
    // Well down the right wall: it goes over, its back to that wall, inside.
    const far = snapToWallFace(shelf(300, 140), [room], camera, near);
    expect(faceOf(far)).toEqual({ vertical: true, line: 395, dir: -1 });
  });

  it('never stands on a face turned away from the camera, at any turn of the view', () => {
    for (let a = 0; a < 360; a += 15) {
      const t = (a * Math.PI) / 180;
      const toward = { x: 200 + Math.cos(t) * 3000, y: 150 + Math.sin(t) * 3000 };
      for (const [x, y] of [
        [150, 10],
        [150, 40],
        [-30, 120],
        [20, 120],
        [380, 120],
        [420, 120],
        [150, 280],
        [150, 320],
      ] as const) {
        const p = snapToWallFace(shelf(x, y), [room], toward);
        const f = faceOf(p);
        const seen = ((f.vertical ? toward.x : toward.y) - f.line) * f.dir;
        expect(seen, `turn ${a}, at ${x},${y}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps the face it is on until another is WALL_HOLD_PX nearer, so it never flickers', () => {
    // A small room's two side walls 150 apart: half way between them the two faces are as near.
    const narrow = { ...room, width: 180 } as ShapeElement;
    const onLeft = snapToWallFace(shelf(-20, 120), [narrow], camera);
    expect(faceOf(onLeft).line).toBe(5);
    // Wobbling about the middle: held on the left wall throughout.
    for (const x of [40, 60, 50, 70, 45]) {
      const p = snapToWallFace(shelf(x, 120), [narrow], camera, onLeft);
      expect(faceOf(p).line, `x ${x}`).toBe(5);
    }
    // Pushed clearly to the right wall (beyond the hold): it goes.
    const p = snapToWallFace(shelf(150, 120), [narrow], camera, onLeft);
    expect(faceOf(p).line).toBe(175);
    expect(WALL_HOLD_PX).toBeGreaterThan(0);
  });

  // QA 2026-11-28: a Room Sign dragged toward the front of a room jumped onto the front wall's outside face, which the
  // view had cut down, and vanished with it. A face the caller rules out (`faceOk`) is never taken while another is.
  it('never takes a face the caller rules out, but keeps a piece on a wall when every face is', () => {
    const sign = (x: number, y: number) =>
      ({ ...createShape('room-sign', 0, 0), x, y }) as ShapeElement;
    const nearFront = sign(150, 260);
    expect(faceOf(snapToWallFace(nearFront, [room], camera)).line).toBe(295);
    const notFront = (face: { line: number; vertical: boolean }) =>
      face.vertical || face.line !== 295;
    const kept = snapToWallFace(nearFront, [room], camera, undefined, notFront);
    expect(faceOf(kept).line).not.toBe(295);
    // Ruling out every face leaves the plain snap.
    const none = snapToWallFace(nearFront, [room], camera, undefined, () => false);
    expect(faceOf(none).line).toBe(295);
    // Through snapMovedWallPieces' aim.
    const aim = () => ({ at: mid(nearFront), toward: camera, faceOk: notFront });
    const [, moved] = snapMovedWallPieces([room, nearFront], new Set([nearFront.id]), aim);
    expect(faceOf(moved as ShapeElement).line).not.toBe(295);
  });

  it('holds each dragged piece by where it stood a moment ago (snapMovedWallPieces `before`)', () => {
    const onBack = snapToWallFace(shelf(270, 40), [room], camera);
    const moved = { ...onBack, x: 300, y: 40 };
    const aim = () => ({ at: mid(moved), toward: camera });
    const [, kept] = snapMovedWallPieces([room, moved], new Set([moved.id]), aim, [room, onBack]);
    expect(faceOf(kept as ShapeElement).line).toBe(31);
    const [, free] = snapMovedWallPieces([room, moved], new Set([moved.id]), aim);
    expect(faceOf(free as ShapeElement).line).toBe(395);
  });
});
