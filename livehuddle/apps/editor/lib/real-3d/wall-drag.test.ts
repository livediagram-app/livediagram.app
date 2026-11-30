import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { wallMoves, wallOwner } from './wall-drag';

// 3d-view.md "Dragging is smooth": a moved room's walls ride the move; a resize builds them again.
const shape = (kind: string, x: number, y: number, w: number, h: number, extra = {}) =>
  ({ ...createShape(kind as never, x, y), x, y, width: w, height: h, ...extra }) as Element;

describe('wallMoves', () => {
  const room = shape('room', 100, 100, 400, 300);
  const door = shape('door', 200, 380, 96, 30);
  const chair = shape('chair', 150, 150, 40, 40);
  const board = [room, door, chair];

  it('reads a moved room and its door as moves, by id, and ignores pieces', () => {
    const now = [
      { ...room, x: 140, y: 90 },
      { ...door, x: 240, y: 370 },
      { ...chair, x: 0 },
    ] as Element[];
    const moves = wallMoves(board, now)!;
    expect(moves.get(room.id)).toEqual({ dx: 40, dy: -10 });
    expect(moves.get(door.id)).toEqual({ dx: 40, dy: -10 });
    expect(moves.has(chair.id)).toBe(false);
  });

  it('answers no moves for an untouched board', () => {
    expect(wallMoves(board, board)!.size).toBe(0);
  });

  it('gives up (null) on a resize, a turn, a changed door side or a room gone', () => {
    expect(wallMoves(board, [{ ...room, width: 500 } as Element, door, chair])).toBeNull();
    expect(wallMoves(board, [{ ...room, rotation: 10 } as Element, door, chair])).toBeNull();
    expect(wallMoves(board, [{ ...room, roomDoor: 'n' } as Element, door, chair])).toBeNull();
    expect(wallMoves(board, [door, chair])).toBeNull();
  });
});

describe('wallOwner', () => {
  it('names a doorway by its Door, a window by its Window, else the id before the last colon', () => {
    expect(wallOwner({ id: 'door:3', doorId: 'd1' })).toBe('d1');
    expect(wallOwner({ id: 'window:0', windowId: 'w1' })).toBe('w1');
    expect(wallOwner({ id: 'room-1:2' })).toBe('room-1');
    expect(wallOwner({ id: 'room-1:2.1' })).toBe('room-1');
  });

  // The owner, 2026-11-30: a window dragged along its wall left a gap where it started until the drop.
  it('builds from now when a door or a window moves on its own, its room still', () => {
    const room = shape('room', 100, 100, 400, 300);
    const door = shape('door', 200, 380, 96, 30);
    expect(wallMoves([room, door], [room, { ...door, x: 260 } as Element])).toBeNull();
  });
});
