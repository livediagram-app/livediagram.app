// A Chess Table's game (docs/specs/009-elements/gathering-pieces.md "Chess Table"; blueprint "Stored state", "Acts"):
// what is stored (the rules, the moves, who claimed each side, how it ended), the position those moves reach, and the
// pure rules every move, resignation and new game is applied by, on every screen and in the room's ledger alike.
// A LEAF module: imports only the rules.

import {
  chessMoveString,
  chessMoves,
  chessStart,
  inCheck,
  makeChessMove,
  parseChessMove,
  type ChessPosition,
} from './board-rules/chess';
import {
  draughtsMoveString,
  draughtsMoves,
  draughtsStart,
  makeDraughtsMove,
  type DraughtsPosition,
} from './board-rules/draughts';

export type BoardRules = 'chess' | 'draughts';
/** The two sides: `white` is the left seat's (chess White, draughts Dark), `black` the right seat's. */
export type BoardSide = 'white' | 'black';
export type BoardPlayer = { by: string; name: string };
export type BoardEnd = {
  winner: BoardSide | null;
  why: 'mate' | 'stalemate' | 'resign' | 'no-moves';
};

export type BoardGame = {
  rules: BoardRules;
  /** This game's id: a new game has a new one, so an act for an old game never lands on the new. */
  id: string;
  moves: string[];
  white?: BoardPlayer;
  black?: BoardPlayer;
  end?: BoardEnd;
  /** The last act's time, on its sender's clock (ms). */
  at: number;
};

/** The most moves a stored game holds: a long chess game is under 300. */
export const BOARD_MOVES_MAX = 600;
/** A game with no move for this long may be replaced by anyone taking part. */
export const BOARD_ABANDON_MS = 10 * 60 * 1000;
export const BOARD_NAME_MAX = 40;
const ID_MAX = 64;
const KEY_MAX = 200;

/** A board's position, whichever game: the chess or draughts position, tagged. */
export type BoardPosition =
  { rules: 'chess'; pos: ChessPosition } | { rules: 'draughts'; pos: DraughtsPosition };

/** The game a table shows before anyone has started one: chess, no moves. */
export const IDLE_BOARD_GAME: BoardGame = Object.freeze({
  rules: 'chess',
  id: '',
  moves: [],
  at: 0,
}) as BoardGame;

const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

function isPlayer(v: unknown): v is BoardPlayer {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return isStr(p.by, KEY_MAX) && p.by !== '' && isStr(p.name, BOARD_NAME_MAX);
}

export function isBoardGame(v: unknown): v is BoardGame {
  if (!v || typeof v !== 'object') return false;
  const g = v as Record<string, unknown>;
  if (g.rules !== 'chess' && g.rules !== 'draughts') return false;
  if (!isStr(g.id, ID_MAX) || typeof g.at !== 'number' || !Number.isFinite(g.at)) return false;
  if (!Array.isArray(g.moves) || g.moves.length > BOARD_MOVES_MAX) return false;
  if (!g.moves.every((m) => isStr(m, 26))) return false;
  if (g.white !== undefined && !isPlayer(g.white)) return false;
  if (g.black !== undefined && !isPlayer(g.black)) return false;
  if (g.end !== undefined) {
    const e = g.end as Record<string, unknown> | null;
    if (!e || typeof e !== 'object') return false;
    if (e.winner !== null && e.winner !== 'white' && e.winner !== 'black') return false;
    if (!['mate', 'stalemate', 'resign', 'no-moves'].includes(e.why as string)) return false;
  }
  return true;
}

const start = (rules: BoardRules): BoardPosition =>
  rules === 'chess' ? { rules, pos: chessStart() } : { rules, pos: draughtsStart() };

/** Every legal move from a position, written as a game stores them. */
export function legalMoveStrings(p: BoardPosition): string[] {
  return p.rules === 'chess'
    ? chessMoves(p.pos).map(chessMoveString)
    : draughtsMoves(p.pos).map(draughtsMoveString);
}

// The position after one more move, or null when it is not legal there.
function stepPosition(p: BoardPosition, move: string): BoardPosition | null {
  if (p.rules === 'chess') {
    const m = parseChessMove(move);
    if (!m) return null;
    const legal = chessMoves(p.pos).find(
      (l) => l.from === m.from && l.to === m.to && (l.promo ?? '') === (m.promo ?? ''),
    );
    return legal ? { rules: 'chess', pos: makeChessMove(p.pos, legal) } : null;
  }
  const legal = draughtsMoves(p.pos).find((m) => draughtsMoveString(m) === move);
  return legal ? { rules: 'draughts', pos: makeDraughtsMove(p.pos, legal) } : null;
}

// Positions kept by the game object they were reached for, so a game one move on from a cached one is a single step.
const positions = new WeakMap<BoardGame, BoardPosition>();

/**
 * The position a game's moves reach (null when a stored move is not legal, a game no screen can have made). Cached by
 * game object; a move appended by `withBoardMove` seeds the cache, so play never replays the game.
 */
export function boardPosition(game: BoardGame): BoardPosition | null {
  const hit = positions.get(game);
  if (hit) return hit;
  let p: BoardPosition | null = start(game.rules);
  for (const m of game.moves) {
    p = stepPosition(p, m);
    if (!p) return null;
  }
  positions.set(game, p);
  return p;
}

/** Whose turn it is: the left seat's (`white`) on an even ply. */
export const sideToMove = (game: BoardGame): BoardSide =>
  game.moves.length % 2 === 0 ? 'white' : 'black';

export const otherSide = (s: BoardSide): BoardSide => (s === 'white' ? 'black' : 'white');

/** How the position stands for the side to move after `p`: still playing, or its end. */
function endAfter(p: BoardPosition, mover: BoardSide): BoardEnd | undefined {
  if (legalMoveStrings(p).length > 0) return undefined;
  if (p.rules === 'draughts') return { winner: mover, why: 'no-moves' };
  return inCheck(p.pos) ? { winner: mover, why: 'mate' } : { winner: null, why: 'stalemate' };
}

/** The game after `by` plays `move` at ply `ply`, or null when the act does not apply (blueprint "Acts"). */
export function withBoardMove(
  game: BoardGame,
  act: { game: string; ply: number; move: string; by: string; name: string; at: number },
): BoardGame | null {
  if (act.game !== game.id || act.ply !== game.moves.length || game.end) return null;
  if (game.moves.length >= BOARD_MOVES_MAX) return null;
  const side = sideToMove(game);
  const player = game[side];
  if (player && player.by !== act.by) return null;
  const before = boardPosition(game);
  if (!before) return null;
  const after = stepPosition(before, act.move);
  if (!after) return null;
  const next: BoardGame = {
    ...game,
    moves: [...game.moves, act.move],
    [side]: player ?? { by: act.by, name: act.name.slice(0, BOARD_NAME_MAX) },
    at: act.at,
  };
  const end = endAfter(after, side);
  if (end) next.end = end;
  positions.set(next, after);
  return next;
}

/** The game after `side` resigns, or null when it does not apply. */
export function withBoardResign(
  game: BoardGame,
  act: { game: string; side: BoardSide; by: string; at: number },
): BoardGame | null {
  if (act.game !== game.id || game.end) return null;
  const player = game[act.side];
  if (player && player.by !== act.by) return null;
  const next: BoardGame = {
    ...game,
    end: { winner: otherSide(act.side), why: 'resign' },
    at: act.at,
  };
  const p = positions.get(game);
  if (p) positions.set(next, p);
  return next;
}

/** Whether `by` may start a new game over `game` at `at` (gathering-pieces.md "New Game"). */
export function mayStartNewBoard(game: BoardGame, by: string, at: number): boolean {
  return (
    !!game.end ||
    game.moves.length === 0 ||
    game.white?.by === by ||
    game.black?.by === by ||
    at - game.at >= BOARD_ABANDON_MS
  );
}

/** A fresh game over `game`, or null when it does not apply. */
export function withNewBoard(
  game: BoardGame,
  act: { game: string; rules: BoardRules; by: string; at: number },
): BoardGame | null {
  if (act.game === game.id || !act.game) return null;
  if (!mayStartNewBoard(game, act.by, act.at)) return null;
  return { rules: act.rules, id: act.game, moves: [], at: act.at };
}

/** What stands on each of the 64 squares (a1 first): chess letters, or draughts' d, D, l, L; '' empty. */
export function boardSquares(game: BoardGame): readonly string[] {
  const p = boardPosition(game) ?? start(game.rules);
  return p.pos.board;
}

/** The last move's squares (from, to), for the board's outline; null before the first. */
export function lastMoveSquares(game: BoardGame): [string, string] | null {
  const m = game.moves[game.moves.length - 1];
  if (!m) return null;
  // A chess move's target is its second square (a promotion's letter follows it); draughts' is its last.
  return [m.slice(0, 2), game.rules === 'chess' ? m.slice(2, 4) : m.slice(-2)];
}

/** The line saying how a game ended (gathering-pieces.md "The Board"). */
export function boardEndLine(game: BoardGame): string | null {
  const e = game.end;
  if (!e) return null;
  const name = (s: BoardSide) =>
    game.rules === 'chess' ? (s === 'white' ? 'White' : 'Black') : s === 'white' ? 'Dark' : 'Light';
  if (e.why === 'stalemate') return 'Stalemate. A draw.';
  const w = e.winner ? name(e.winner) : '';
  if (e.why === 'mate') return `Checkmate. ${w} wins.`;
  if (e.why === 'no-moves')
    return `${name(otherSide(e.winner ?? 'white'))} has no moves. ${w} wins.`;
  return `${name(otherSide(e.winner ?? 'white'))} resigned. ${w} wins.`;
}

/** A side's name in a game's rules: White and Black, or Dark and Light. */
export const boardSideName = (rules: BoardRules, s: BoardSide): string =>
  rules === 'chess' ? (s === 'white' ? 'White' : 'Black') : s === 'white' ? 'Dark' : 'Light';
