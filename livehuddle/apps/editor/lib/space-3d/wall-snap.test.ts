import { describe, expect, it } from 'vitest';
import { buildTemplate } from '@livehuddle/templates';
import type { Element } from '@livehuddle/document';
import { spaceWalls } from './space-3d-walls';
import { WALL_RELEASE_PX, WALL_SNAP_PX, snapsToWalls, wallSnap } from './wall-snap';

// docs/specs/008-canvas/3d-view.md "Editing in 3D": furniture snaps flush to a wall it comes near.
const room = {
  id: 'r',
  type: 'shape',
  shape: 'room',
  x: 0,
  y: 0,
  width: 400,
  height: 300,
} as unknown as Element;

describe('wallSnap', () => {
  const back = spaceWalls([room]).find(
    (w) => w.id.startsWith('r:') && w.a.y === w.b.y && w.a.y < 100,
  )!;

  it('sets a piece near the back wall flush against its face', () => {
    const box = { x: 100, y: back.a.y + 5 + 10, width: 60, height: 40 };
    const { dx, dy } = wallSnap(box, [room], new Set());
    expect(dy).toBeCloseTo(-10, 6);
    expect(dx).toBeNull();
  });

  // The owner, 2026-11-27: "snap to walls, but on the inside not the outside unless I am facing the outside".
  it('snaps to the inside face, or the outside face when the view looks at the room from outside', () => {
    // Straddling the back wall, a little more outside than in: inside still wins while you look into the room.
    const box = { x: 100, y: back.a.y - 30, width: 60, height: 40 };
    const inside = wallSnap(box, [room], new Set(), 40, { x: 200, y: 150 });
    expect(box.y + inside.dy!).toBeCloseTo(back.a.y + 5, 6);
    const outside = wallSnap(box, [room], new Set(), 40, { x: 200, y: -200 });
    expect(box.y + box.height + outside.dy!).toBeCloseTo(back.a.y - 5, 6);
  });

  it('leaves a piece alone past the snap distance, or one beside no wall', () => {
    const far = { x: 100, y: back.a.y + 5 + WALL_SNAP_PX + 1, width: 60, height: 40 };
    expect(wallSnap(far, [room], new Set()).dy).toBeNull();
    const outside = { x: 900, y: back.a.y + 8, width: 60, height: 40 };
    expect(wallSnap(outside, [room], new Set()).dy).toBeNull();
  });

  it('never snaps a dragged room to its own walls', () => {
    const box = { x: 100, y: back.a.y + 8, width: 60, height: 40 };
    expect(wallSnap(box, [room], new Set(['r'])).dy).toBeNull();
  });

  it('is for furniture: a sofa snaps, a room and a note do not', () => {
    const office = buildTemplate('virtual-office', 0, 0);
    expect(office.some((el) => snapsToWalls(el))).toBe(true);
    expect(snapsToWalls(room)).toBe(false);
    expect(snapsToWalls({ id: 'n', type: 'sticky' } as unknown as Element)).toBe(false);
  });

  // The owner, 2026-11-28: "bars aren't attaching to walls properly, back of the bar goes through wall".
  it("sets a Kitchen Counter's model back, not its box, flush on the face, at either facing of the wall", () => {
    const face = back.a.y + 5;
    const counter = { shape: 'kitchen-counter', chairFacing: 'n' as const, width: 112, height: 88 };
    // Its model's back stands 44 px down its box: that goes on the face, its box's top 44 px past it.
    const box = { x: 100, y: face - 44 + 10, width: 112, height: 88 };
    const { dy } = wallSnap(box, [room], new Set(), undefined, null, { piece: counter });
    expect(box.y + dy! + 44).toBeCloseTo(face, 6);
    // Side on against the right wall: its model keeps its front-on proportions with its back on its turned box's
    // right edge (3d-engine.md "A turned piece is the same piece, turned"), so that edge goes on the face.
    const right = spaceWalls([room]).find((w) => w.a.x === w.b.x && w.a.x > 200)!;
    const side = { shape: 'kitchen-counter', chairFacing: 'e' as const, width: 64, height: 112 };
    const box2 = { x: right.a.x - 5 - 64 - 6, y: 100, width: 64, height: 112 };
    const snap = wallSnap(box2, [room], new Set(), undefined, null, { piece: side });
    expect(box2.x + snap.dx! + 64).toBeCloseTo(right.a.x - 5, 6);
  });

  // The owner, 2026-11-28: "it should when near a wall always be snapped onto the wall and as I move my cursor it
  // follows but still connected to wall".
  it('holds a piece on the face it is flush on to the release distance, never flickering off', () => {
    const face = back.a.y + 5;
    const held = { x: 100, y: face, width: 60, height: 40 };
    // Pulled 30 px off (past the catch) and along: still held, slid along with the pointer.
    const pulled = { ...held, x: 160, y: face + 30 };
    expect(wallSnap(pulled, [room], new Set()).dy).toBeNull();
    const kept = wallSnap(pulled, [room], new Set(), undefined, null, { held });
    expect(kept.dy).toBeCloseTo(-30, 6);
    expect(kept.dx).toBeNull();
    // Well away: it comes off.
    const away = { ...held, y: face + WALL_RELEASE_PX + 2 };
    expect(wallSnap(away, [room], new Set(), undefined, null, { held }).dy).toBeNull();
    // Once off, it is caught again only within the snap distance.
    const off = { ...held, y: face + 40 };
    const back2 = { ...held, y: face + 30 };
    expect(wallSnap(back2, [room], new Set(), undefined, null, { held: off }).dy).toBeNull();
  });
});
