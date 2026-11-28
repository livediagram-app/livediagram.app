// The gathering pieces' models (docs/specs/009-elements/gathering-pieces.md; blueprint "3D"): the Chess Table shows the
// game's position, the Team Garden its stage and its wilt, and building one is cheap, since a move or a stage rebuilds
// only that piece's model.
import { describe, expect, it } from 'vitest';
import {
  applyPlayAct,
  createShape,
  idlePlay,
  type BoardPlay,
  type ShapeKind,
} from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildModel } from '.';
import { pieceFrame } from '../piece-frame';
import { pieceTones } from '../piece-tones';

function build(kind: ShapeKind, play?: unknown, wilted?: boolean) {
  const el = { ...createShape(kind, 0, 0), id: kind };
  return buildModel(kind, {
    f: pieceFrame(el),
    t: pieceTones(null, '#e6e9ee', '#334155'),
    seats: [],
    play,
    wilted,
  });
}
const size = (play?: unknown, kind: ShapeKind = 'chess-table', wilted?: boolean) =>
  build(kind, play, wilted).positions.length;

describe('the gathering models', () => {
  it('sets the Chess Table with its game, draughts as discs', () => {
    const start = idlePlay('chess-table') as BoardPlay;
    const moved = applyPlayAct(start, {
      do: 'board-move',
      game: '',
      ply: 0,
      move: 'e2e4',
      by: 'a',
      name: 'A',
      at: 1,
    }) as BoardPlay;
    const empty: BoardPlay = { piece: 'board', game: { ...start.game, moves: [] } };
    expect(size(start)).toBe(size(empty));
    // The same pieces stand elsewhere: the model changes but holds as many triangles.
    expect(Array.from(build('chess-table', moved).positions)).not.toEqual(
      Array.from(build('chess-table', start).positions),
    );
    const draughts: BoardPlay = { piece: 'board', game: { ...start.game, rules: 'draughts' } };
    expect(size(draughts)).not.toBe(size(start));
  });

  it('grows the Team Garden by its stage, and droops it wilted', () => {
    const at = (minutes: number) => ({
      piece: 'garden',
      minutes,
      lastVisit: 1,
      lastWater: 0,
      ids: [],
    });
    const seeds = size(at(0), 'garden-bed');
    const flowers = size(at(1800), 'garden-bed');
    expect(flowers).toBeGreaterThan(seeds);
    expect(Array.from(build('garden-bed', at(1800), true).colours)).not.toEqual(
      Array.from(build('garden-bed', at(1800), false).colours),
    );
  });

  it('builds a set board within budget', () => {
    const start = idlePlay('chess-table');
    build('chess-table', start);
    const ms = Math.min(...[0, 1, 2].map(() => cpuMsOf(() => void build('chess-table', start))));
    expect(ms).toBeLessThan(cpuBudgetMs(8));
  });
});
