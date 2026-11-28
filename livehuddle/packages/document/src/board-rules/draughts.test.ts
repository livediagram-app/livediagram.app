// docs/specs/009-elements/gathering-pieces.md "Chess Table" "The rules" (draughts); blueprint "Testing".
import { describe, expect, it } from 'vitest';
import { squareOf } from './chess';
import {
  draughtsMoveString,
  draughtsMoves,
  draughtsStart,
  playDraughts,
  type DraughtsPosition,
} from './draughts';

const empty = () => Array.from({ length: 64 }, () => '');

describe('draughts rules', () => {
  it('opens with seven steps for Dark, who moves first', () => {
    const start = draughtsStart();
    expect(start.turn).toBe('d');
    expect(draughtsMoves(start)).toHaveLength(7);
    expect(start.board.filter((p) => p === 'd')).toHaveLength(12);
    expect(start.board.filter((p) => p === 'l')).toHaveLength(12);
  });

  it('forces a capture when one is there', () => {
    const board = empty();
    board[squareOf('c3')] = 'd';
    board[squareOf('g3')] = 'd';
    board[squareOf('d4')] = 'l';
    const pos: DraughtsPosition = { board, turn: 'd' };
    expect(draughtsMoves(pos).map(draughtsMoveString)).toEqual(['c3e5']);
    expect(playDraughts(pos, 'g3h4')).toBeNull();
    const after = playDraughts(pos, 'c3e5');
    expect(after?.board[squareOf('d4')]).toBe('');
    expect(after?.turn).toBe('l');
  });

  it('jumps on while it can, in one move', () => {
    const board = empty();
    board[squareOf('a1')] = 'd';
    board[squareOf('b2')] = 'l';
    board[squareOf('d4')] = 'l';
    const pos: DraughtsPosition = { board, turn: 'd' };
    expect(draughtsMoves(pos).map(draughtsMoveString)).toEqual(['a1c3e5']);
  });

  it('crowns a man on the far row and ends its move there', () => {
    const board = empty();
    board[squareOf('b6')] = 'd';
    board[squareOf('c7')] = 'l';
    board[squareOf('e7')] = 'l';
    const pos: DraughtsPosition = { board, turn: 'd' };
    // Jumping c7 lands on d8 and is crowned: the jump over e7 from d8 is not taken in the same move.
    expect(draughtsMoves(pos).map(draughtsMoveString)).toEqual(['b6d8']);
    expect(playDraughts(pos, 'b6d8')?.board[squareOf('d8')]).toBe('D');
  });

  it('lets a king go both ways, a man only forward', () => {
    const board = empty();
    board[squareOf('d4')] = 'D';
    expect(draughtsMoves({ board, turn: 'd' })).toHaveLength(4);
    board[squareOf('d4')] = 'd';
    expect(draughtsMoves({ board, turn: 'd' })).toHaveLength(2);
  });

  it('has no moves for a side with no pieces', () => {
    const board = empty();
    board[squareOf('a1')] = 'd';
    expect(draughtsMoves({ board, turn: 'l' })).toHaveLength(0);
  });
});
