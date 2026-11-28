import { describe, expect, it } from 'vitest';
import { BOARD_INK_POINTS_MAX, parseBoardInk } from './board-ink';

const ok = {
  kind: 'board-ink',
  tabId: 't',
  boardId: 'b',
  x: 10,
  y: 20,
  down: true,
  tool: 'pen',
  ink: 'red',
  size: 1,
  pts: [1, 2, 3, 4],
};

describe('parseBoardInk', () => {
  it('takes a well-formed op and only its own fields', () => {
    expect(parseBoardInk({ ...ok, extra: 'x' })).toEqual(ok);
    const { pts: _p, ...still } = ok;
    expect(parseBoardInk(still)).toEqual(still);
    expect(parseBoardInk({ ...ok, x: -1, y: -1, down: false })).not.toBeNull();
  });

  it.each([
    ['another kind', { ...ok, kind: 'cursor' }],
    ['no board', { ...ok, boardId: '' }],
    ['a place off the board', { ...ok, x: 641 }],
    ['NaN', { ...ok, y: Number.NaN }],
    ['an unknown tool', { ...ok, tool: 'laser' }],
    ['an unknown ink', { ...ok, ink: 'gold' }],
    ['a size of three', { ...ok, size: 3 }],
    ['odd points', { ...ok, pts: [1, 2, 3] }],
    ['too many points', { ...ok, pts: Array.from({ length: BOARD_INK_POINTS_MAX + 2 }, () => 1) }],
    ['a point off the board', { ...ok, pts: [1, 401] }],
    ['a missing down', { ...ok, down: undefined }],
  ])('refuses %s', (_, op) => {
    expect(parseBoardInk(op)).toBeNull();
  });

  it('refuses nothing at all', () => {
    expect(parseBoardInk(null)).toBeNull();
  });
});
