import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import { freeWallSpot, overHungPiece, WALL_SPOT_GAP } from './wall-free-spot';
import type { Element, ShapeElement } from './index';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/009-elements/wall-pieces.md "Never over another".
const at = (kind: string, id: string, x: number, y: number, more: Partial<ShapeElement> = {}) =>
  ({ ...createShape(kind as ShapeElement['shape'], x, y), id, x, y, ...more }) as ShapeElement;

const room = at('room', 'room', 0, 0, { width: 600, height: 400, roomDoor: 'none' });
// Hung on the back wall's standing face.
const poster = (id: string, x: number) => at('poster', id, x, 4, { width: 80, height: 28 });

describe('freeWallSpot', () => {
  // QA 2026-11-29: a Screen dropped on a back wall hung over the room's door.
  it('slides a piece off a Door or a Window in its wall', () => {
    // In the back wall (its line at y 31), 250 to 370 along it.
    const window = at('window', 'w', 250, 19, { width: 120, height: 24 });
    const moved = freeWallSpot(poster('p', 280), [room, window]);
    expect(moved.x).toBe(370 + WALL_SPOT_GAP);
    expect(overHungPiece(moved, [room, window])).toBe(false);
    // One in another wall leaves it be.
    const elsewhere = at('door', 'd', 250, 383, { width: 120, height: 24 });
    expect(freeWallSpot(poster('q', 280), [room, elsewhere]).x).toBe(280);
  });

  it('slides a piece over another along the wall to the nearest free spot', () => {
    const a = poster('a', 200);
    const moved = freeWallSpot(poster('b', 230), [room, a]);
    expect(moved).toMatchObject({ x: 280 + WALL_SPOT_GAP, y: 4 });
    const left = freeWallSpot(poster('c', 170), [room, a]);
    expect(left.x).toBe(200 - 80 - WALL_SPOT_GAP);
  });

  it('passes over a run of pieces to the first free gap', () => {
    const els: Element[] = [room, poster('a', 200), poster('b', 292), poster('c', 384)];
    const moved = freeWallSpot(poster('d', 300), els);
    expect(overHungPiece(moved, els)).toBe(false);
    expect(moved.x).toBe(476);
  });

  it('works on a side wall, along y', () => {
    const clock = (id: string, y: number) =>
      at('world-clock', id, 15, y, { width: 40, height: 40 });
    const moved = freeWallSpot(clock('b', 110), [room, clock('a', 100)]);
    expect(moved.x).toBe(15);
    expect(moved.y).toBe(140 + WALL_SPOT_GAP);
  });

  it('keeps inside the wall run, and stays put with no free spot', () => {
    const a = poster('a', 0);
    const b = freeWallSpot(poster('b', 10), [room, a]);
    expect(b.x).toBe(80 + WALL_SPOT_GAP);
    const full = { ...room, id: 'small', width: 100 };
    const lone = poster('lone', 10);
    expect(freeWallSpot(lone, [full, poster('x', 0)])).toBe(lone);
  });

  it('leaves a piece over nothing, one on no wall, any other kind, and a piece on another face', () => {
    const a = poster('a', 200);
    const clear = poster('b', 400);
    expect(freeWallSpot(clear, [room, a])).toBe(clear);
    const floating = at('poster', 'f', 2000, 2000);
    expect(freeWallSpot(floating, [room, at('poster', 'g', 2000, 2000)])).toBe(floating);
    const desk = at('desk', 'd', 200, 4);
    expect(freeWallSpot(desk, [room, a])).toBe(desk);
  });

  it('runs well inside a frame for a wall of 2,000 pieces', () => {
    const big = { ...room, width: 200_000 };
    const els: Element[] = [big];
    for (let i = 0; i < 2000; i++) els.push(poster(`p${i}`, i * 92));
    const ms = cpuMsOf(() => {
      freeWallSpot(poster('new', 100), els);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
