// Chess, the rules the Chess Table plays (docs/specs/009-elements/gathering-pieces.md "Chess Table"; blueprint
// "Acts"): the standard game's legal moves (castling, en passant, promotion), check, checkmate and stalemate. The
// fifty move rule, repetition and too little material are not called. Pure and small: no dependency, a mailbox
// board of 64 squares and a move generator that tries each pseudo-legal move and keeps those that leave the mover's
// king safe.
//
// Squares are 0..63, a1 = 0, h1 = 7, a8 = 56. A piece is a letter, White upper case (PNBRQK), Black lower; '' empty.
// A move is written `e2e4`, a promotion with its piece's letter last (`e7e8q`).

export type ChessSide = 'w' | 'b';

export type ChessPosition = {
  readonly board: readonly string[];
  readonly turn: ChessSide;
  /** The castling rights still held: any of K, Q (White's king and queen side), k, q. */
  readonly castling: string;
  /** The square a pawn may capture onto en passant, or -1. */
  readonly ep: number;
};

export type ChessMove = { from: number; to: number; promo?: 'q' | 'r' | 'b' | 'n' };

const FILES = 'abcdefgh';

export const squareName = (sq: number): string => `${FILES[sq % 8]}${Math.floor(sq / 8) + 1}`;

export function squareOf(name: string): number {
  if (name.length !== 2) return -1;
  const f = FILES.indexOf(name[0]!);
  const r = name.charCodeAt(1) - 49;
  return f < 0 || r < 0 || r > 7 ? -1 : r * 8 + f;
}

const BACK_RANK = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

/** The game's first position. */
export function chessStart(): ChessPosition {
  const board: string[] = Array.from({ length: 64 }, () => '');
  for (let f = 0; f < 8; f++) {
    board[f] = BACK_RANK[f]!.toUpperCase();
    board[8 + f] = 'P';
    board[48 + f] = 'p';
    board[56 + f] = BACK_RANK[f]!;
  }
  return { board, turn: 'w', castling: 'KQkq', ep: -1 };
}

export const sideOf = (piece: string): ChessSide | null =>
  piece === '' ? null : piece === piece.toUpperCase() ? 'w' : 'b';

const other = (s: ChessSide): ChessSide => (s === 'w' ? 'b' : 'w');

const KNIGHT = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
] as const;
const KING = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
] as const;
const ROOK_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const BISHOP_DIRS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

const at = (f: number, r: number): number => (f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f);

/** Whether `sq` is attacked by `by`'s pieces. */
export function attacked(board: readonly string[], sq: number, by: ChessSide): boolean {
  const f = sq % 8;
  const r = Math.floor(sq / 8);
  const own = (p: string, letter: string) => p === (by === 'w' ? letter.toUpperCase() : letter);
  // Pawns attack diagonally forward: a White pawn below the square, a Black one above.
  const pr = by === 'w' ? r - 1 : r + 1;
  for (const df of [-1, 1]) {
    const s = at(f + df, pr);
    if (s >= 0 && own(board[s]!, 'p')) return true;
  }
  for (const [df, dr] of KNIGHT) {
    const s = at(f + df, r + dr);
    if (s >= 0 && own(board[s]!, 'n')) return true;
  }
  for (const [df, dr] of KING) {
    const s = at(f + df, r + dr);
    if (s >= 0 && own(board[s]!, 'k')) return true;
  }
  const ray = (dirs: readonly (readonly [number, number])[], a: string, b: string) => {
    for (const [df, dr] of dirs) {
      let s = at(f + df, r + dr);
      let k = 1;
      while (s >= 0) {
        const p = board[s]!;
        if (p !== '') {
          if (own(p, a) || own(p, b)) return true;
          break;
        }
        k++;
        s = at(f + df * k, r + dr * k);
      }
    }
    return false;
  };
  return ray(ROOK_DIRS, 'r', 'q') || ray(BISHOP_DIRS, 'b', 'q');
}

const kingOf = (board: readonly string[], side: ChessSide): number =>
  board.indexOf(side === 'w' ? 'K' : 'k');

/** Whether the side to move is in check. */
export function inCheck(pos: ChessPosition, side: ChessSide = pos.turn): boolean {
  const k = kingOf(pos.board, side);
  return k >= 0 && attacked(pos.board, k, other(side));
}

// Every move the side to move's pieces could make, before the king's safety is checked.
function pseudoMoves(pos: ChessPosition): ChessMove[] {
  const { board, turn } = pos;
  const out: ChessMove[] = [];
  const mine = (p: string) => sideOf(p) === turn;
  const theirs = (p: string) => sideOf(p) === other(turn);
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq]!;
    if (!mine(p)) continue;
    const f = sq % 8;
    const r = Math.floor(sq / 8);
    const kind = p.toLowerCase();
    if (kind === 'p') {
      const dir = turn === 'w' ? 1 : -1;
      const start = turn === 'w' ? 1 : 6;
      const last = turn === 'w' ? 7 : 0;
      const push = (to: number) => {
        if (Math.floor(to / 8) === last)
          for (const promo of ['q', 'r', 'b', 'n'] as const) out.push({ from: sq, to, promo });
        else out.push({ from: sq, to });
      };
      const one = at(f, r + dir);
      if (one >= 0 && board[one] === '') {
        push(one);
        const two = at(f, r + 2 * dir);
        if (r === start && board[two] === '') out.push({ from: sq, to: two });
      }
      for (const df of [-1, 1]) {
        const s = at(f + df, r + dir);
        if (s < 0) continue;
        if (theirs(board[s]!)) push(s);
        else if (s === pos.ep) out.push({ from: sq, to: s });
      }
      continue;
    }
    const steps = (dirs: readonly (readonly [number, number])[], slide: boolean) => {
      for (const [df, dr] of dirs) {
        let k = 1;
        let s = at(f + df, r + dr);
        while (s >= 0) {
          const q = board[s]!;
          if (mine(q)) break;
          out.push({ from: sq, to: s });
          if (q !== '' || !slide) break;
          k++;
          s = at(f + df * k, r + dr * k);
        }
      }
    };
    if (kind === 'n') steps(KNIGHT, false);
    else if (kind === 'b') steps(BISHOP_DIRS, true);
    else if (kind === 'r') steps(ROOK_DIRS, true);
    else if (kind === 'q') {
      steps(ROOK_DIRS, true);
      steps(BISHOP_DIRS, true);
    } else if (kind === 'k') {
      steps(KING, false);
      // Castling: the rook and king unmoved (the right still held), the squares between empty, and the king never
      // in, through or into check.
      const home = turn === 'w' ? 4 : 60;
      if (sq === home && !attacked(board, home, other(turn))) {
        const [kSide, qSide] = turn === 'w' ? ['K', 'Q'] : ['k', 'q'];
        if (
          pos.castling.includes(kSide) &&
          board[home + 1] === '' &&
          board[home + 2] === '' &&
          !attacked(board, home + 1, other(turn))
        )
          out.push({ from: home, to: home + 2 });
        if (
          pos.castling.includes(qSide) &&
          board[home - 1] === '' &&
          board[home - 2] === '' &&
          board[home - 3] === '' &&
          !attacked(board, home - 1, other(turn))
        )
          out.push({ from: home, to: home - 2 });
      }
    }
  }
  return out;
}

// The castling rights a move touching `sq` takes away (a king or rook moving off, or a rook taken on its corner).
const RIGHTS_LOST: Record<number, string> = { 0: 'Q', 7: 'K', 4: 'KQ', 56: 'q', 63: 'k', 60: 'kq' };

/** The position after `m`, which must be pseudo-legal (no safety check). */
export function makeChessMove(pos: ChessPosition, m: ChessMove): ChessPosition {
  const board = pos.board.slice();
  const p = board[m.from]!;
  const kind = p.toLowerCase();
  board[m.to] = m.promo ? (pos.turn === 'w' ? m.promo.toUpperCase() : m.promo) : p;
  board[m.from] = '';
  // En passant takes the pawn beside the square moved to.
  if (kind === 'p' && m.to === pos.ep) board[m.to + (pos.turn === 'w' ? -8 : 8)] = '';
  // Castling brings the rook round the king.
  if (kind === 'k' && Math.abs(m.to - m.from) === 2) {
    const kingSide = m.to > m.from;
    const rookFrom = kingSide ? m.from + 3 : m.from - 4;
    const rookTo = kingSide ? m.from + 1 : m.from - 1;
    board[rookTo] = board[rookFrom]!;
    board[rookFrom] = '';
  }
  let castling = pos.castling;
  for (const sq of [m.from, m.to]) {
    const lost = RIGHTS_LOST[sq];
    if (lost) for (const c of lost) castling = castling.replace(c, '');
  }
  const ep = kind === 'p' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1;
  return { board, turn: other(pos.turn), castling, ep };
}

/** Every legal move for the side to move. */
export function chessMoves(pos: ChessPosition): ChessMove[] {
  const side = pos.turn;
  return pseudoMoves(pos).filter((m) => !inCheck(makeChessMove(pos, m), side));
}

export const chessMoveString = (m: ChessMove): string =>
  `${squareName(m.from)}${squareName(m.to)}${m.promo ?? ''}`;

export function parseChessMove(s: string): ChessMove | null {
  if (typeof s !== 'string' || (s.length !== 4 && s.length !== 5)) return null;
  const from = squareOf(s.slice(0, 2));
  const to = squareOf(s.slice(2, 4));
  const promo = s[4];
  if (from < 0 || to < 0) return null;
  if (promo !== undefined && !'qrbn'.includes(promo)) return null;
  return promo ? { from, to, promo: promo as ChessMove['promo'] } : { from, to };
}

/** The position after the move written `s`, or null when it is not legal there. */
export function playChess(pos: ChessPosition, s: string): ChessPosition | null {
  const m = parseChessMove(s);
  if (!m) return null;
  const legal = chessMoves(pos).find(
    (l) => l.from === m.from && l.to === m.to && (l.promo ?? '') === (m.promo ?? ''),
  );
  return legal ? makeChessMove(pos, legal) : null;
}

/** How a position stands for the side to move: playing on, mated or stalemated. */
export function chessOutcome(pos: ChessPosition): 'play' | 'mate' | 'stalemate' {
  if (chessMoves(pos).length > 0) return 'play';
  return inCheck(pos) ? 'mate' : 'stalemate';
}
