// The gathering pieces' screen-side rules (docs/specs/009-elements/gathering-pieces.md): who moves on the Chess Table,
// where a piece may go, when a crowd sets the Balloons off, and which Screen carries the lyrics.
import { describe, expect, it } from 'vitest';
import {
  applyPlayAct,
  BOARD_ABANDON_MS,
  idlePlay,
  type BoardGame,
  type BoardPlay,
} from '@livehuddle/document';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  balloonsFoot,
  checkedKing,
  CROWD_GAP_MS,
  crowdAt,
  crowdBursts,
  lyricsScreen,
  LYRICS_SCREEN_REACH,
  mayStartNew,
  movesFrom,
  moveTarget,
  movingSide,
  pieceIsSide,
  resigningSide,
  seatSide,
  squareLabel,
} from './gathering-logic';

const idle = () => (idlePlay('chess-table') as BoardPlay).game;
function play(game: BoardGame, moves: string[], who = ['A', 'B']): BoardGame {
  let p: BoardPlay = { piece: 'board', game };
  for (const m of moves) {
    const by = who[p.game.moves.length % 2]!;
    const next = applyPlayAct(p, {
      do: 'board-move',
      game: p.game.id,
      ply: p.game.moves.length,
      move: m,
      by,
      name: by,
      at: 1,
    });
    if (next === p) throw new Error(`${m} did not apply`);
    p = next as BoardPlay;
  }
  return p.game;
}

describe('the Chess Table', () => {
  it('lets the seat whose side is to move play it while unclaimed, then only its recorded player', () => {
    const g = idle();
    expect(seatSide(0)).toBe('white');
    expect(seatSide(1)).toBe('black');
    expect(seatSide(null)).toBeNull();
    expect(movingSide(g, 0, 'A')).toBe('white');
    expect(movingSide(g, 1, 'B')).toBeNull();
    expect(movingSide(g, null, 'A')).toBeNull();
    expect(movingSide(g, 0, null)).toBeNull();
    const after = play(g, ['e2e4']);
    // White is A's now: B sitting on the left seat cannot take it back; A off the table still moves White.
    expect(movingSide(after, 1, 'B')).toBe('black');
    const two = play(after, ['e7e5']);
    expect(movingSide(two, 0, 'C')).toBeNull();
    expect(movingSide(two, null, 'A')).toBe('white');
  });

  it('resigns for your side, or your seat while it is unclaimed, never once it has ended', () => {
    const g = play(idle(), ['e2e4']);
    expect(resigningSide(g, null, 'A')).toBe('white');
    expect(resigningSide(g, 1, 'B')).toBe('black');
    expect(resigningSide(g, 0, 'C')).toBeNull();
    expect(resigningSide(g, null, null)).toBeNull();
    const mate = play(idle(), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    expect(mate.end?.why).toBe('mate');
    expect(resigningSide(mate, null, 'A')).toBeNull();
    expect(movingSide(mate, 0, 'A')).toBeNull();
  });

  it('starts a new game for a sitter or a player, as New Game allows', () => {
    const g = play(idle(), ['e2e4', 'e7e5']);
    expect(mayStartNew(g, null, 'A', 2)).toBe(true);
    expect(mayStartNew(g, 0, 'C', 2)).toBe(false);
    expect(mayStartNew(g, 0, 'C', 1 + BOARD_ABANDON_MS)).toBe(true);
    expect(mayStartNew(g, null, 'C', 1 + BOARD_ABANDON_MS)).toBe(false);
    expect(mayStartNew(idle(), 1, 'C', 0)).toBe(true);
    expect(mayStartNew(idle(), 1, null, 0)).toBe(false);
  });

  it('lists the legal moves from a square and where each lands', () => {
    const g = idle();
    expect(movesFrom(g, 'e2').sort()).toEqual(['e2e3', 'e2e4']);
    expect(movesFrom(g, 'e4')).toEqual([]);
    expect(moveTarget(g, 'e7e8q')).toBe('e8');
    const d: BoardGame = { ...g, rules: 'draughts' };
    expect(movesFrom(d, 'c3').sort()).toEqual(['c3b4', 'c3d4']);
    expect(moveTarget(d, 'c3e5g7')).toBe('g7');
    expect(movesFrom({ ...g, moves: ['e2e5'] }, 'e2')).toEqual([]);
  });

  it('rings the king in check, and names each square for a screen reader', () => {
    const g = idle();
    expect(checkedKing(g)).toBeNull();
    const check = play(g, ['e2e4', 'f7f6', 'd1h5']);
    expect(checkedKing(check)).toBe(60);
    expect(checkedKing({ ...g, rules: 'draughts' })).toBeNull();
    expect(squareLabel(g, 'g1', 'N', false)).toBe('g1, white knight');
    expect(squareLabel(g, 'e4', '', true)).toBe('e4, empty, a legal move');
    expect(squareLabel({ ...g, rules: 'draughts' }, 'a1', 'D', false)).toBe('a1, dark king');
    expect(squareLabel({ ...g, rules: 'draughts' }, 'b8', 'l', false)).toBe('b8, light man');
    expect(pieceIsSide('chess', 'N', 'white')).toBe(true);
    expect(pieceIsSide('chess', 'n', 'white')).toBe(false);
    expect(pieceIsSide('draughts', 'l', 'black')).toBe(true);
    expect(pieceIsSide('chess', '', 'white')).toBe(false);
  });
});

describe('the Balloons', () => {
  const bunch = { id: 'b', x: 100, y: 100, width: 56, height: 104, lastBurst: -Infinity };
  const foot = balloonsFoot(bunch);
  const near = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ x: foot.x + i * 10, y: foot.y }));

  it('counts who stands within reach of the weight', () => {
    expect(crowdAt(bunch, [...near(2), { x: foot.x + 500, y: foot.y }])).toBe(2);
  });

  it('bursts once per gathering, and never within two minutes of the last', () => {
    const was = new Map<string, boolean>();
    expect(crowdBursts([bunch], near(2), was, 0)).toEqual([]);
    expect(crowdBursts([bunch], near(3), was, 0)).toEqual(['b']);
    // Still crowded: no second burst.
    expect(crowdBursts([bunch], near(4), was, 1)).toEqual([]);
    // Thinned and back, but too soon after the last burst.
    crowdBursts([bunch], near(1), was, 2);
    expect(crowdBursts([{ ...bunch, lastBurst: 0 }], near(3), was, 1000)).toEqual([]);
    crowdBursts([bunch], near(1), was, 2);
    expect(crowdBursts([{ ...bunch, lastBurst: 0 }], near(3), was, CROWD_GAP_MS)).toEqual(['b']);
  });

  it('checks a big crowd round many bunches within budget', () => {
    const bunches = Array.from({ length: 40 }, (_, i) => ({ ...bunch, id: `b${i}`, x: i * 200 }));
    const feet = Array.from({ length: 200 }, (_, i) => ({ x: (i * 37) % 8000, y: 200 }));
    const was = new Map<string, boolean>();
    // Warmed once, so the measure is the check and not the first compile (measured about 0.15 ms).
    crowdBursts(bunches, feet, was, 0);
    const ms = cpuLeastMsOf(() => void crowdBursts(bunches, feet, was, 0), 7);
    expect(ms).toBeLessThan(cpuBudgetMs(3));
  });
});

describe('the Karaoke Mic', () => {
  const mic = { x: 0, y: 0, width: 40, height: 88 };
  it('picks the nearest Screen in reach, the lower id on a tie, and none out of reach', () => {
    const s = (id: string, x: number) => ({ id, x, y: 0, width: 40, height: 88 });
    expect(lyricsScreen(mic, [s('far', 600), s('near', 300)])?.id).toBe('near');
    expect(lyricsScreen(mic, [s('b', 300), s('a', 300)])?.id).toBe('a');
    expect(lyricsScreen(mic, [s('out', LYRICS_SCREEN_REACH + 1)])).toBeNull();
    expect(lyricsScreen(mic, [])).toBeNull();
  });
});
