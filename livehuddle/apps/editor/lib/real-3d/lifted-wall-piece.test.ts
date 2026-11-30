// A wall piece lifted out for a drag is built against the whole board, so it hangs where the full scene draws it
// (useLiftedPieces.ts; QA 2026-11-30: a Room Sign dragged along its wall vanished until the drop).
import { createShape, freeWallSpot, type Element } from '@livehuddle/document';
import { describe, expect, it } from 'vitest';
import { piecesMesh } from './scene-pieces';

describe('a lifted wall piece', () => {
  it('is built where the whole scene builds it', () => {
    const room = { ...createShape('room', 0, 0), width: 600, height: 400 } as Element;
    const raw = createShape('room-sign', 200, -10);
    const sign = freeWallSpot(raw as never, [room, raw]) as Element;
    const board = [room, sign];
    const full = piecesMesh(board);
    const range = full.ranges.get(sign.id)!;
    const whole = Array.from(full.positions.slice(range.from * 3, range.to * 3));
    const lifted = piecesMesh([sign], board, board);
    expect(Array.from(lifted.positions.slice(0, whole.length))).toEqual(whole);
  });
});
