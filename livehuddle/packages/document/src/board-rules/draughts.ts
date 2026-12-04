// English draughts (checkers), the Chess Table's second game (docs/specs/009-elements/gathering-pieces.md "Chess
// Table" "The rules"): on the dark squares of an 8 by 8 board, men step diagonally forward, capture by jumping and
// must capture when they can, a capture goes on jumping while it can, a man reaching the far row is crowned and its
// move ends there, kings step and jump both ways; a side with no legal move has lost. Pure, no dependency.
//
// Squares are the chess board's (a1 = 0, h8 = 63), a1 dark. Dark ('d' a man, 'D' a king) starts on ranks 1 to 3 and
// moves first, up the board; Light ('l', 'L') on ranks 6 to 8. A move is every square the piece lands on, in order:
// `c3d4`, a double jump `c3e5g7`.

import { squareName, squareOf } from './chess';

export type DraughtsSide = 'd' | 'l';

export type DraughtsPosition = { readonly board: readonly string[]; readonly turn: DraughtsSide };

/** A move: the squares the piece stands on, from its start to where it stops, and what it took on the way. */
export type DraughtsMove = { path: readonly number[]; taken: readonly number[] };

const dark = (sq: number) => (Math.floor(sq / 8) + (sq % 8)) % 2 === 0;

export function draughtsStart(): DraughtsPosition {
  const board: string[] = Array.from({ length: 64 }, () => '');
  for (let sq = 0; sq < 64; sq++) {
    if (!dark(sq)) continue;
    const r = Math.floor(sq / 8);
    if (r <= 2) board[sq] = 'd';
    else if (r >= 5) board[sq] = 'l';
  }
  return { board, turn: 'd' };
}

export const draughtsSideOf = (p: string): DraughtsSide | null =>
  p === '' ? null : p.toLowerCase() === 'd' ? 'd' : 'l';

const at = (f: number, r: number): number => (f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f);

// The directions a piece may go: a man forward only (Dark up the board, Light down), a king both ways.
function dirsOf(p: string): readonly (readonly [number, number])[] {
  const up = [
    [1, 1],
    [-1, 1],
  ] as const;
  const down = [
    [1, -1],
    [-1, -1],
  ] as const;
  if (p === 'D' || p === 'L') return [...up, ...down];
  return p === 'd' ? up : down;
}

const farRow = (p: string, sq: number) =>
  (p === 'd' && Math.floor(sq / 8) === 7) || (p === 'l' && Math.floor(sq / 8) === 0);

// Every capture sequence from `from` for the piece `p` on `board`, each jumping on while it can (a crowning stops it).
function jumps(
  board: readonly string[],
  from: number,
  p: string,
  side: DraughtsSide,
): DraughtsMove[] {
  const out: DraughtsMove[] = [];
  const walk = (sq: number, path: number[], taken: number[]) => {
    let extended = false;
    const f = sq % 8;
    const r = Math.floor(sq / 8);
    for (const [df, dr] of dirsOf(p)) {
      const over = at(f + df, r + dr);
      const land = at(f + 2 * df, r + 2 * dr);
      if (over < 0 || land < 0) continue;
      const q = board[over]!;
      if (q === '' || draughtsSideOf(q) === side || taken.includes(over)) continue;
      // The square landed on is empty, or is where the piece set out from (a king's loop back to its start).
      if (board[land] !== '' && land !== from) continue;
      extended = true;
      const nextPath = [...path, land];
      const nextTaken = [...taken, over];
      // A man crowned ends its move.
      if (farRow(p, land)) out.push({ path: nextPath, taken: nextTaken });
      else walk(land, nextPath, nextTaken);
    }
    if (!extended && taken.length > 0) out.push({ path, taken });
  };
  walk(from, [from], []);
  return out;
}

/** Every legal move for the side to move: its captures when it has any, else its steps. */
export function draughtsMoves(pos: DraughtsPosition): DraughtsMove[] {
  const { board, turn } = pos;
  const captures: DraughtsMove[] = [];
  const steps: DraughtsMove[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq]!;
    if (draughtsSideOf(p) !== turn) continue;
    captures.push(...jumps(board, sq, p, turn));
    if (captures.length > 0) continue;
    const f = sq % 8;
    const r = Math.floor(sq / 8);
    for (const [df, dr] of dirsOf(p)) {
      const to = at(f + df, r + dr);
      if (to >= 0 && board[to] === '') steps.push({ path: [sq, to], taken: [] });
    }
  }
  return captures.length > 0 ? captures : steps;
}

export const draughtsMoveString = (m: DraughtsMove): string => m.path.map(squareName).join('');

function parsePath(s: string): number[] | null {
  if (typeof s !== 'string' || s.length < 4 || s.length > 26 || s.length % 2 !== 0) return null;
  const path: number[] = [];
  for (let i = 0; i < s.length; i += 2) {
    const sq = squareOf(s.slice(i, i + 2));
    if (sq < 0) return null;
    path.push(sq);
  }
  return path;
}

export function makeDraughtsMove(pos: DraughtsPosition, m: DraughtsMove): DraughtsPosition {
  const board = pos.board.slice();
  const from = m.path[0]!;
  const to = m.path[m.path.length - 1]!;
  const p = board[from]!;
  board[from] = '';
  for (const t of m.taken) board[t] = '';
  board[to] = farRow(p, to) ? p.toUpperCase() : p;
  return { board, turn: pos.turn === 'd' ? 'l' : 'd' };
}

/** The position after the move written `s`, or null when it is not legal there. */
export function playDraughts(pos: DraughtsPosition, s: string): DraughtsPosition | null {
  const path = parsePath(s);
  if (!path) return null;
  const legal = draughtsMoves(pos).find(
    (m) => m.path.length === path.length && m.path.every((sq, i) => sq === path[i]),
  );
  return legal ? makeDraughtsMove(pos, legal) : null;
}
