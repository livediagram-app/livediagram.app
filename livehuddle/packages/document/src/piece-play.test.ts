// docs/specs/009-elements/gathering-pieces.md "The wire", "Chess Table", "Balloons", "Karaoke Mic", "Team Garden";
// blueprint "Acts", "The room and the ledger", "Testing".
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createShape } from './shape-factory';
import {
  applyElementDelta,
  elementChangeIsDeltaOnly,
  mergeIncomingElement,
} from './element-deltas';
import { mergeLedgerIntoTab, recordInLedger, type ElementLedger } from './collab-ledger';
import {
  applyPlayAct,
  BURST_GAP_MS,
  idlePlay,
  isPiecePlay,
  isPlayAct,
  piecePlayOf,
  playActIsEditors,
  playActSigner,
  type BoardPlay,
  type PiecePlay,
  type PlayAct,
} from './piece-play';
import {
  BOARD_ABANDON_MS,
  boardEndLine,
  boardPosition,
  boardSquares,
  lastMoveSquares,
  legalMoveStrings,
  sideToMove,
  type BoardGame,
} from './board-game';
import { KARAOKE_SONGS, karaokeAt, karaokeLines, KARAOKE_LINE_MS } from './karaoke-songs';
import { gardenStage, gardenWilted, GARDEN_WILT_MS, WATER_GAP_MS } from './team-garden';
import type { ShapeElement, Tab } from './index';

const A = 'key-a';
const B = 'key-b';

const fresh = (rules: 'chess' | 'draughts' = 'chess', id = 'g1'): BoardPlay =>
  applyPlayAct(idlePlay('chess-table'), {
    do: 'board-new',
    game: id,
    rules,
    by: A,
    at: 1,
  }) as BoardPlay;

const move = (
  game: BoardGame,
  m: string,
  by: string,
  at = 2,
): Extract<PlayAct, { do: 'board-move' }> => ({
  do: 'board-move',
  game: game.id,
  ply: game.moves.length,
  move: m,
  by,
  name: by === A ? 'Sam' : 'Jo',
  at,
});

function playMoves(start: BoardPlay, moves: string[]): BoardPlay {
  let p = start;
  moves.forEach((m, i) => {
    const next = applyPlayAct(p, move(p.game, m, i % 2 === 0 ? A : B)) as BoardPlay;
    if (next === p) throw new Error(`refused ${m}`);
    p = next;
  });
  return p;
}

describe('a board game', () => {
  it('starts a game and claims each side by its first move', () => {
    let p = fresh();
    expect(p.game.moves).toEqual([]);
    p = applyPlayAct(p, move(p.game, 'e2e4', A)) as BoardPlay;
    expect(p.game.white).toEqual({ by: A, name: 'Sam' });
    expect(sideToMove(p.game)).toBe('black');
    p = applyPlayAct(p, move(p.game, 'e7e5', B)) as BoardPlay;
    expect(p.game.black).toEqual({ by: B, name: 'Jo' });
    expect(lastMoveSquares(p.game)).toEqual(['e7', 'e5']);
  });

  it('refuses an illegal move, a stale ply, the wrong game, and the other player moving your side', () => {
    const p = playMoves(fresh(), ['e2e4']);
    expect(applyPlayAct(p, move(p.game, 'e2e4', B))).toBe(p);
    expect(applyPlayAct(p, { ...move(p.game, 'e7e5', B), ply: 0 })).toBe(p);
    expect(applyPlayAct(p, { ...move(p.game, 'e7e5', B), game: 'other' })).toBe(p);
    const q = playMoves(p, ['e7e5']);
    // White is A's: B may not move it.
    expect(applyPlayAct(q, move(q.game, 'g1f3', B))).toBe(q);
  });

  it('settles two moves racing for one ply in the order they arrive', () => {
    const p = playMoves(fresh(), ['e2e4']);
    const first = applyPlayAct(p, move(p.game, 'e7e5', B)) as BoardPlay;
    const second = applyPlayAct(first, move(p.game, 'c7c5', B));
    expect(second).toBe(first);
  });

  it('ends at checkmate and says so', () => {
    const p = playMoves(fresh(), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    expect(p.game.end).toEqual({ winner: 'black', why: 'mate' });
    expect(boardEndLine(p.game)).toBe('Checkmate. Black wins.');
    expect(applyPlayAct(p, move(p.game, 'a2a3', A))).toBe(p);
  });

  it('resigns only for your own side, once', () => {
    const p = playMoves(fresh(), ['e2e4', 'e7e5']);
    const resign = (side: 'white' | 'black', by: string): PlayAct => ({
      do: 'board-resign',
      game: p.game.id,
      side,
      by,
      at: 3,
    });
    expect(applyPlayAct(p, resign('white', B))).toBe(p);
    const r = applyPlayAct(p, resign('black', B)) as BoardPlay;
    expect(r.game.end).toEqual({ winner: 'white', why: 'resign' });
    expect(boardEndLine(r.game)).toBe('Black resigned. White wins.');
    expect(applyPlayAct(r, resign('white', A))).toBe(r);
  });

  it('lets a new game replace one only as New Game allows', () => {
    const p = playMoves(fresh(), ['e2e4', 'e7e5']);
    const next = (by: string, at: number): PlayAct => ({
      do: 'board-new',
      game: 'g2',
      rules: 'draughts',
      by,
      at,
    });
    // A stranger, mid-game, soon after a move: refused.
    expect(applyPlayAct(p, next('key-c', 3))).toBe(p);
    // A player: fine.
    expect((applyPlayAct(p, next(A, 3)) as BoardPlay).game.rules).toBe('draughts');
    // Anyone, once it has been left for ten minutes.
    expect((applyPlayAct(p, next('key-c', 2 + BOARD_ABANDON_MS)) as BoardPlay).game.id).toBe('g2');
    // The same game id twice is a replay: nothing.
    const g2 = applyPlayAct(p, next(A, 3));
    expect(applyPlayAct(g2, next(A, 4))).toBe(g2);
  });

  it('plays draughts through the same acts, Dark (the left seat) first', () => {
    let p = fresh('draughts');
    expect(legalMoveStrings(boardPosition(p.game)!)).toHaveLength(7);
    p = playMoves(p, ['c3d4']);
    expect(boardSquares(p.game)[27]).toBe('d');
    expect(p.game.white?.by).toBe(A);
  });

  it('applies a move to a long game within budget, cold and warm', () => {
    // A 300 ply game of knights shuffling, then a cold replay of it from a copy (no cache).
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    let p = fresh();
    for (let i = 0; i < 300; i++)
      p = applyPlayAct(p, move(p.game, shuffle[i % 4]!, i % 2 === 0 ? A : B)) as BoardPlay;
    expect(p.game.moves).toHaveLength(300);
    const warm = Math.min(
      ...[0, 1, 2].map(() => cpuMsOf(() => void applyPlayAct(p, move(p.game, 'g1f3', A)))),
    );
    expect(warm).toBeLessThan(cpuBudgetMs(2));
    const cold = Math.min(...[0, 1, 2].map(() => cpuMsOf(() => void boardPosition({ ...p.game }))));
    expect(cold).toBeLessThan(cpuBudgetMs(60));
  });
});

describe('the balloons', () => {
  it('numbers each burst, ten seconds apart at least, and lands a replay once', () => {
    let p = idlePlay('balloons');
    p = applyPlayAct(p, { do: 'celebrate', id: 'b1', at: 1000 });
    expect(p).toMatchObject({ seq: 1, at: 1000 });
    expect(applyPlayAct(p, { do: 'celebrate', id: 'b1', at: 50_000 })).toBe(p);
    expect(applyPlayAct(p, { do: 'celebrate', id: 'b2', at: 1000 + BURST_GAP_MS - 1 })).toBe(p);
    expect(applyPlayAct(p, { do: 'celebrate', id: 'b2', at: 1000 + BURST_GAP_MS })).toMatchObject({
      seq: 2,
    });
  });

  it('keeps a message, trimmed and cut, and clears it when empty', () => {
    let p = idlePlay('balloons');
    p = applyPlayAct(p, { do: 'celebrate-message', message: '  Happy Birthday Sam!  ' });
    expect(p).toMatchObject({ message: 'Happy Birthday Sam!' });
    p = applyPlayAct(p, { do: 'celebrate-message', message: 'x'.repeat(100) });
    expect((p as { message?: string }).message).toHaveLength(60);
    p = applyPlayAct(p, { do: 'celebrate-message', message: '' });
    expect((p as { message?: string }).message).toBeUndefined();
  });
});

describe('the karaoke mic', () => {
  it('keeps a picked song as the catalogue has it, a pasted one cut to bounds, and stops', () => {
    let p = idlePlay('karaoke-mic');
    p = applyPlayAct(p, { do: 'karaoke-sing', song: KARAOKE_SONGS[0]!, startedAt: 5, by: A });
    expect(p).toMatchObject({ song: KARAOKE_SONGS[0], startedAt: 5, by: A });
    const pasted = { title: 'Mine', lines: karaokeLines(`one\n\n${'x'.repeat(100)}\n`) };
    p = applyPlayAct(p, { do: 'karaoke-sing', song: pasted, startedAt: 9, by: B });
    expect(p).toMatchObject({ song: { lines: ['one', 'x'.repeat(80)] } });
    p = applyPlayAct(p, { do: 'karaoke-stop' });
    expect(p).toMatchObject({ song: null });
    expect(applyPlayAct(p, { do: 'karaoke-stop' })).toBe(p);
  });

  it('scrolls a line every few seconds, then thanks, then nothing', () => {
    const lines = ['a', 'b'];
    expect(karaokeAt(lines, 0)).toEqual({ index: 0, line: 'a', next: 'b' });
    expect(karaokeAt(lines, KARAOKE_LINE_MS)).toEqual({ index: 1, line: 'b', next: null });
    expect(karaokeAt(lines, KARAOKE_LINE_MS * 2)).toBe('thanks');
    expect(karaokeAt(lines, KARAOKE_LINE_MS * 2 + 5000)).toBeNull();
    expect(karaokeAt([], 0)).toBeNull();
  });
});

describe('the team garden', () => {
  it('grows with visits and waterings, a watering at most every ten minutes', () => {
    let p = idlePlay('garden-bed');
    p = applyPlayAct(p, { do: 'garden-visit', id: 'v1', minutes: 10, at: 100 });
    p = applyPlayAct(p, { do: 'garden-visit', id: 'v1', minutes: 10, at: 100 });
    expect(p).toMatchObject({ minutes: 10, lastVisit: 100 });
    // A visit claiming more than ten counts ten.
    p = applyPlayAct(p, { do: 'garden-visit', id: 'v2', minutes: 500, at: 200 });
    expect(p).toMatchObject({ minutes: 20 });
    p = applyPlayAct(p, { do: 'garden-water', id: 'w1', at: 300 });
    expect(p).toMatchObject({ minutes: 50, lastWater: 300 });
    expect(applyPlayAct(p, { do: 'garden-water', id: 'w2', at: 300 + WATER_GAP_MS - 1 })).toBe(p);
    expect(applyPlayAct(p, { do: 'garden-water', id: 'w2', at: 300 + WATER_GAP_MS })).toMatchObject(
      { minutes: 80 },
    );
  });

  it('names its stages and wilts after a week without a visit', () => {
    expect([0, 59, 60, 240, 719, 720, 1800, 99999].map(gardenStage)).toEqual([
      0, 0, 1, 2, 2, 3, 4, 4,
    ]);
    expect(gardenWilted(0, GARDEN_WILT_MS * 9)).toBe(false);
    expect(gardenWilted(10, 10 + GARDEN_WILT_MS - 1)).toBe(false);
    expect(gardenWilted(10, 10 + GARDEN_WILT_MS)).toBe(true);
  });
});

describe('the wire', () => {
  const board = (): ShapeElement => ({
    ...createShape('chess-table', 0, 0),
    id: 't',
  });

  it('validates acts and stored states per kind', () => {
    expect(isPlayAct({ do: 'nope' })).toBe(false);
    expect(isPlayAct({ do: 'celebrate', id: '', at: 1 })).toBe(false);
    expect(
      isPlayAct({ do: 'board-move', game: 'g', ply: 0, move: 'e2e4', by: '', name: '', at: 0 }),
    ).toBe(false);
    expect(isPiecePlay(idlePlay('balloons'), 'balloons')).toBe(true);
    expect(isPiecePlay(idlePlay('balloons'), 'garden-bed')).toBe(false);
    expect(
      isPiecePlay(
        { piece: 'garden', minutes: -1, lastVisit: 0, lastWater: 0, ids: [] },
        'garden-bed',
      ),
    ).toBe(false);
    expect(piecePlayOf({ piecePlay: { junk: 1 } }, 'karaoke-mic')).toEqual(idlePlay('karaoke-mic'));
  });

  it("names a signer for the acts a Participant signs, and keeps the message an Editor's", () => {
    expect(playActSigner({ do: 'board-new', game: 'g', rules: 'chess', by: A, at: 0 })).toBe(A);
    expect(playActSigner({ do: 'celebrate', id: 'x', at: 0 })).toBeNull();
    expect(playActIsEditors({ do: 'celebrate-message', message: 'hi' })).toBe(true);
    expect(playActIsEditors({ do: 'garden-water', id: 'x', at: 0 })).toBe(false);
  });

  it('applies through the element delta, only on its own kind, and keeps the field through a peer update', () => {
    const el = board();
    const act: PlayAct = { do: 'board-new', game: 'g1', rules: 'chess', by: A, at: 1 };
    const next = applyElementDelta(el, { kind: 'piece-play', act }) as ShapeElement;
    expect((next.piecePlay as BoardPlay).game.id).toBe('g1');
    const balloons = { ...createShape('balloons', 0, 0), id: 'b' };
    expect(applyElementDelta(balloons, { kind: 'piece-play', act })).toBe(balloons);
    expect(elementChangeIsDeltaOnly(el, next)).toBe(true);
    const moved = { ...el, x: 40 };
    expect((mergeIncomingElement(next, moved) as ShapeElement).piecePlay).toBe(next.piecePlay);
  });

  it('records acts in the ledger and replays those a save had not seen, the winner of a race only', () => {
    let entry: ElementLedger | undefined;
    const op = (act: PlayAct) => ({
      kind: 'el-delta',
      tabId: 'tab',
      elementId: 't',
      delta: { kind: 'piece-play', act },
    });
    const acts: PlayAct[] = [
      { do: 'board-new', game: 'g1', rules: 'chess', by: A, at: 1 },
      { do: 'board-move', game: 'g1', ply: 0, move: 'e2e4', by: A, name: 'Sam', at: 2 },
      // B's two tries at ply 1: the first lands, the second is refused live and must not win on replay.
      { do: 'board-move', game: 'g1', ply: 1, move: 'e7e5', by: B, name: 'Jo', at: 3 },
      { do: 'board-move', game: 'g1', ply: 1, move: 'c7c5', by: B, name: 'Jo', at: 4 },
    ];
    acts.forEach((a, i) => {
      entry = recordInLedger(entry, op(a), i + 1) ?? entry;
    });
    const tab = { id: 'tab', elements: [board()] } as unknown as Tab;
    const merged = mergeLedgerIntoTab(tab, { elements: { t: entry! } }, 0);
    const play = (merged.elements[0] as ShapeElement).piecePlay as PiecePlay & BoardPlay;
    expect(play.game.moves).toEqual(['e2e4', 'e7e5']);
    // A save that had seen it all changes nothing.
    expect(mergeLedgerIntoTab(merged, { elements: { t: entry! } }, 4)).toBe(merged);
  });
});

describe('the karaoke mic carries its singer', () => {
  it('counts the mic among the Podiums whose speaker carries three times as far', async () => {
    const { callLecterns, voiceReach, LECTERN_VOICE_REACH } = await import('./call-geometry');
    const mic = { ...createShape('karaoke-mic', 0, 0), id: 'mic' };
    const lecterns = callLecterns([mic]);
    expect(lecterns.has('mic')).toBe(true);
    expect(voiceReach({ x: 0, y: 0, seatedOn: 'mic' }, lecterns)).toBe(LECTERN_VOICE_REACH);
  });
});
