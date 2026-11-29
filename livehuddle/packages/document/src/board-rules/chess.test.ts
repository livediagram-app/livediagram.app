// docs/specs/009-elements/gathering-pieces.md "Chess Table" "The rules"; blueprint "Testing".
import { describe, expect, it } from 'vitest';
import {
  chessMoveString,
  chessMoves,
  chessOutcome,
  chessStart,
  inCheck,
  makeChessMove,
  playChess,
  type ChessPosition,
} from './chess';

function perft(pos: ChessPosition, depth: number): number {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of chessMoves(pos)) n += perft(makeChessMove(pos, m), depth - 1);
  return n;
}

function play(...moves: string[]): ChessPosition {
  let pos = chessStart();
  for (const m of moves) {
    const next = playChess(pos, m);
    if (!next) throw new Error(`illegal ${m}`);
    pos = next;
  }
  return pos;
}

describe('chess rules', () => {
  it('counts the known move trees from the start (perft 1 to 3)', () => {
    const start = chessStart();
    expect(perft(start, 1)).toBe(20);
    expect(perft(start, 2)).toBe(400);
    expect(perft(start, 3)).toBe(8902);
  });

  it('refuses a move that is not legal', () => {
    expect(playChess(chessStart(), 'e2e5')).toBeNull();
    expect(playChess(chessStart(), 'e7e5')).toBeNull();
    expect(playChess(chessStart(), 'zz')).toBeNull();
    expect(playChess(chessStart(), 'e2e4x')).toBeNull();
  });

  it("finds fool's mate", () => {
    const pos = play('f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(inCheck(pos)).toBe(true);
    expect(chessOutcome(pos)).toBe('mate');
  });

  it('finds a stalemate', () => {
    // White: Kf7, Qg6... Black king h8 to move with no moves and not in check.
    const board = Array.from({ length: 64 }, () => '');
    board[63] = 'k'; // h8
    board[53] = 'K'; // f7
    board[46] = 'Q'; // g6
    const pos: ChessPosition = { board, turn: 'b', castling: '', ep: -1 };
    expect(inCheck(pos)).toBe(false);
    expect(chessOutcome(pos)).toBe('stalemate');
  });

  it('castles both ways, never through check, and loses the right once the king moves', () => {
    const pos = play('e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6');
    const castled = playChess(pos, 'e1g1');
    expect(castled?.board[6]).toBe('K');
    expect(castled?.board[5]).toBe('R');
    expect(castled?.castling).toBe('kq');
    const q = play('d2d4', 'd7d5', 'b1c3', 'b8c6', 'c1f4', 'c8f5', 'd1d2', 'd8d7');
    const long = playChess(q, 'e1c1');
    expect(long?.board[2]).toBe('K');
    expect(long?.board[3]).toBe('R');
    // Through check: a bishop on c4 eyes f1... use a rook on the f file instead.
    const board = Array.from({ length: 64 }, () => '');
    board[4] = 'K';
    board[7] = 'R';
    board[61] = 'r'; // f8 covers f1
    board[60] = 'k';
    const through: ChessPosition = { board, turn: 'w', castling: 'K', ep: -1 };
    expect(chessMoves(through).map(chessMoveString)).not.toContain('e1g1');
  });

  it('takes en passant', () => {
    const pos = play('e2e4', 'a7a6', 'e4e5', 'd7d5');
    expect(pos.ep).toBe(43); // d6
    const taken = playChess(pos, 'e5d6');
    expect(taken?.board[43]).toBe('P');
    expect(taken?.board[35]).toBe(''); // d5's pawn gone
  });

  it('promotes to the piece chosen', () => {
    const board = Array.from({ length: 64 }, () => '');
    board[52] = 'P'; // e7
    board[0] = 'K';
    board[63] = 'k';
    const pos: ChessPosition = { board, turn: 'w', castling: '', ep: -1 };
    expect(
      chessMoves(pos)
        .filter((m) => m.to === 60)
        .map((m) => m.promo),
    ).toEqual(['q', 'r', 'b', 'n']);
    expect(playChess(pos, 'e7e8n')?.board[60]).toBe('N');
    expect(playChess(pos, 'e7e8')).toBeNull();
  });
});
