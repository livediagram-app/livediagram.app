import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import { doorsFollowRooms } from './room-builder';
import { mountedFace, snapToWallFace } from './wall-mounted';
import type { Element, ShapeElement } from './index';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/009-elements/wall-pieces.md "It rides its wall".
const room = {
  ...createShape('room', 0, 0),
  id: 'r',
  width: 600,
  height: 400,
  roomDoor: 'none',
} as ShapeElement;
const hung = (kind: string, id: string, x: number, y: number, extra: Partial<ShapeElement> = {}) =>
  snapToWallFace({ ...createShape(kind as never, x, y), id, ...extra } as ShapeElement, [room]);

describe('hung pieces ride a resized room', () => {
  // QA 2026-11-29: a Screen on a room's right wall stood in the middle of the room once the room was widened.
  it('carries a piece on a moved side wall across with it', () => {
    const clock = hung('world-clock', 'c', 560, 180, { width: 40, height: 40 });
    const before = [room, clock] as Element[];
    const wider = { ...room, width: 800 };
    const after = doorsFollowRooms(before, [wider, clock]);
    const moved = after[1] as ShapeElement;
    expect(moved.x).toBe(clock.x + 200);
    // Still on the wall, the same face.
    const face = mountedFace(moved, after)!;
    expect(face).toMatchObject({ vertical: true, dir: -1 });
  });

  it('keeps a back-wall piece at its fraction along the wall, and leaves a piece on a wall that stays', () => {
    const poster = hung('poster', 'p', 260, 10, { width: 80, height: 28 });
    const left = hung('world-clock', 'l', 2, 180, { width: 40, height: 40 });
    const before = [room, poster, left] as Element[];
    const wider = { ...room, width: 1200 };
    const after = doorsFollowRooms(before, [wider, poster, left]);
    const p = after[1] as ShapeElement;
    expect(p.y).toBe(poster.y);
    expect(p.x + p.width / 2).toBeCloseTo((poster.x + poster.width / 2) * 2, 5);
    expect(after[2]).toBe(left);
  });

  it('changes nothing when no room changed size', () => {
    const clock = hung('world-clock', 'c', 560, 180, { width: 40, height: 40 });
    const after: Element[] = [room, clock];
    expect(doorsFollowRooms([room, clock], after)).toBe(after);
  });

  // Runs every frame of a resize.
  it('stays cheap on a busy board', () => {
    const many: Element[] = [];
    for (let i = 0; i < 40; i++) {
      const r = { ...room, id: `r${i}`, x: i * 700 } as ShapeElement;
      many.push(r);
      for (let k = 0; k < 5; k++)
        many.push(
          snapToWallFace(
            {
              ...createShape('poster', r.x + 40 + k * 100, 10),
              id: `p${i}-${k}`,
              width: 80,
              height: 28,
            } as ShapeElement,
            [r],
          ),
        );
    }
    const after = many.map((el) => (el.id === 'r0' ? { ...el, width: 650 } : el)) as Element[];
    const ms = cpuMsOf(() => doorsFollowRooms(many, after));
    expect(ms).toBeLessThan(cpuBudgetMs(20));
  });
});
