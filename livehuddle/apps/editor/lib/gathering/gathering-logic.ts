// What the gathering pieces' faces and layer work out on each screen (docs/specs/009-elements/gathering-pieces.md;
// blueprint "The editor"): who may move on the Chess Table and where a piece may go, when a crowd round the Balloons
// sets them off, which Screen carries the karaoke lyrics, and the Team Garden's minutes waiting to be counted. Pure:
// no React, no DOM, read from the stored state and the clock.

import {
  boardPosition,
  inCheck,
  legalMoveStrings,
  mayStartNewBoard,
  sideToMove,
  type BoardGame,
  type BoardSide,
} from '@livehuddle/document';

type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

// --- Chess Table ----------------------------------------------------------------------------------------------

/** The side a seat plays: the left seat (0) White or Dark, the right (1) Black or Light. */
export const seatSide = (seat: number | null): BoardSide | null =>
  seat === 0 ? 'white' : seat === 1 ? 'black' : null;

/**
 * The side `key` may move now, or null: the side to move's recorded player, or, while that side is unclaimed, its
 * seat's sitter (gathering-pieces.md "A side is claimed by its first move").
 */
export function movingSide(
  game: BoardGame,
  seat: number | null,
  key: string | null,
): BoardSide | null {
  if (!key || game.end) return null;
  const side = sideToMove(game);
  const player = game[side];
  if (player) return player.by === key ? side : null;
  return seatSide(seat) === side ? side : null;
}

/** The side `key` may resign for, or null: theirs as a recorded player, else their seat's while it is unclaimed. */
export function resigningSide(
  game: BoardGame,
  seat: number | null,
  key: string | null,
): BoardSide | null {
  if (!key || game.end) return null;
  if (game.white?.by === key) return 'white';
  if (game.black?.by === key) return 'black';
  const side = seatSide(seat);
  return side && !game[side] ? side : null;
}

/** Whether `key` may start a new game now: a sitter or a player, as New Game allows. */
export function mayStartNew(
  game: BoardGame,
  seat: number | null,
  key: string | null,
  now: number,
): boolean {
  if (!key) return false;
  const player = game.white?.by === key || game.black?.by === key;
  return (seat !== null || player) && mayStartNewBoard(game, key, now);
}

/** The legal moves from a square, as stored (chess `e2e4`, a promotion with its letter; draughts its path). */
export function movesFrom(game: BoardGame, square: string): string[] {
  const p = boardPosition(game);
  if (!p) return [];
  return legalMoveStrings(p).filter((m) => m.startsWith(square));
}

/** Where a stored move lands: chess its second square, draughts its last. */
export const moveTarget = (game: BoardGame, move: string): string =>
  game.rules === 'chess' ? move.slice(2, 4) : move.slice(-2);

/** The square of the king in check for the side to move, or null (chess only). */
export function checkedKing(game: BoardGame): number | null {
  const p = boardPosition(game);
  if (!p || p.rules !== 'chess' || !inCheck(p.pos)) return null;
  return p.pos.board.indexOf(p.pos.turn === 'w' ? 'K' : 'k');
}

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

/** A square's name for a screen reader: "e4, white knight", "d5, empty, a legal move". */
export function squareLabel(
  game: BoardGame,
  square: string,
  piece: string,
  legal: boolean,
): string {
  let what = 'empty';
  if (piece !== '') {
    if (game.rules === 'chess') {
      const colour = piece === piece.toUpperCase() ? 'white' : 'black';
      what = `${colour} ${PIECE_NAMES[piece.toLowerCase()] ?? 'piece'}`;
    } else {
      const colour = piece.toLowerCase() === 'd' ? 'dark' : 'light';
      what = `${colour} ${piece === piece.toUpperCase() ? 'king' : 'man'}`;
    }
  }
  return `${square}, ${what}${legal ? ', a legal move' : ''}`;
}

/** Whether a piece on the board is `side`'s. */
export function pieceIsSide(rules: BoardGame['rules'], piece: string, side: BoardSide): boolean {
  if (piece === '') return false;
  const white = rules === 'chess' ? piece === piece.toUpperCase() : piece.toLowerCase() === 'd';
  return white === (side === 'white');
}

// --- Balloons -------------------------------------------------------------------------------------------------

/** How near the weight a character counts in the crowd, how many make one, and the least time between its bursts. */
export const CROWD_RADIUS = 120;
export const CROWD_MIN = 3;
export const CROWD_GAP_MS = 2 * 60 * 1000;
/** How long the banner shows after a burst. */
export const BANNER_MS = 6000;

/** The foot of the balloons' weight: the bottom middle of the piece's box. */
export const balloonsFoot = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height * 0.95 });

/** How many of `feet` stand within CROWD_RADIUS of a bunch's weight. */
export function crowdAt(b: Box, feet: readonly Point[]): number {
  const f = balloonsFoot(b);
  let n = 0;
  for (const p of feet) if (Math.hypot(p.x - f.x, p.y - f.y) <= CROWD_RADIUS) n++;
  return n;
}

/**
 * The bunches a crowd sets off now: those with CROWD_MIN or more round them that were not crowded at the last look
 * (`wasCrowded`, updated in place) and whose last burst is CROWD_GAP_MS gone. Once per gathering: the crowd must thin
 * below CROWD_MIN before it sets them off again.
 */
export function crowdBursts(
  bunches: readonly (Box & { id: string; lastBurst: number })[],
  feet: readonly Point[],
  wasCrowded: Map<string, boolean>,
  now: number,
): string[] {
  const out: string[] = [];
  for (const b of bunches) {
    const crowded = crowdAt(b, feet) >= CROWD_MIN;
    const was = wasCrowded.get(b.id) ?? false;
    wasCrowded.set(b.id, crowded);
    if (crowded && !was && now - b.lastBurst >= CROWD_GAP_MS) out.push(b.id);
  }
  return out;
}

// --- Karaoke Mic ----------------------------------------------------------------------------------------------

/** How far from the mic a Screen carries its lyrics. */
export const LYRICS_SCREEN_REACH = 800;

const middle = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** The Screen nearest the mic within LYRICS_SCREEN_REACH, the lower id on a tie; null for none. */
export function lyricsScreen<S extends Box & { id: string }>(
  mic: Box,
  screens: readonly S[],
): S | null {
  const m = middle(mic);
  let best: S | null = null;
  let bestD = Infinity;
  for (const s of screens) {
    const c = middle(s);
    const d = Math.hypot(c.x - m.x, c.y - m.y);
    if (d > LYRICS_SCREEN_REACH) continue;
    if (d < bestD || (d === bestD && best && s.id < best.id)) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

// --- Team Garden ----------------------------------------------------------------------------------------------

/** How often a screen counts its minutes on a garden's tab, and how many it adds each time. */
export const GARDEN_FLUSH_MS = 10 * 60 * 1000;
