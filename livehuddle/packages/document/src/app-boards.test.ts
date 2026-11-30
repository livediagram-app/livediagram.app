// The app boards (docs/specs/009-elements/app-boards.md): one kind per app, four sizes, bounds, and a board that keeps
// no file's name and never shows another app's file.
import { describe, expect, it } from 'vitest';
import {
  APP_BOARD_APP,
  APP_BOARD_KINDS,
  APP_BOARD_MAX,
  APP_BOARD_MIN,
  appBoardFile,
  appBoardSourcePatch,
  changesType,
  clampPieceBox,
  createShape,
  isAppBoardShape,
  isFixedSizeElement,
  mountsOnWall,
  PIECE_VARIANT_SIZES,
  SHAPE_DEFAULT_SIZE,
  variantsOf,
  withPieceType,
  type ShapeElement,
} from './index';

const item = (app: string) => ({ app, itemId: 'i1' }) as ShapeElement['liveItem'];

describe('the app boards', () => {
  it('are one kind per app, the Plan Board among them', () => {
    expect(APP_BOARD_KINDS).toEqual([
      'diagram-board',
      'plan-board',
      'docs-board',
      'design-board',
      'knowledge-board',
    ]);
    expect(APP_BOARD_APP['diagram-board']).toBe('livediagram');
    expect(APP_BOARD_APP['knowledge-board']).toBe('liveknowledge');
    expect(isAppBoardShape('whiteboard')).toBe(false);
  });

  it.each(APP_BOARD_KINDS)('%s hangs on a wall, resizes and takes four sizes', (kind) => {
    expect(SHAPE_DEFAULT_SIZE[kind]).toEqual({ width: 320, height: 200 });
    expect(mountsOnWall(kind)).toBe(true);
    expect(changesType(kind)).toBe(true);
    expect(variantsOf(kind)).toEqual(['medium', 'small', 'large', 'wall']);
    expect(PIECE_VARIANT_SIZES[kind]).toEqual({
      small: { width: 192, height: 120 },
      large: { width: 480, height: 300 },
      wall: { width: 640, height: 400 },
    });
    expect(isFixedSizeElement({ type: 'shape', shape: kind })).toBe(false);
  });

  it('retypes in place to a size, keeping its file and its middle', () => {
    const board = {
      ...createShape('diagram-board', 100, 100),
      liveItem: item('livediagram'),
      liveName: '',
    } as ShapeElement;
    const wall = withPieceType(board, 'wall');
    expect([wall.width, wall.height, wall.variant]).toEqual([640, 400, 'wall']);
    expect(wall.x + wall.width / 2).toBe(board.x + board.width / 2);
    expect(wall.liveItem).toEqual(board.liveItem);
    expect(withPieceType(wall, 'medium').variant).toBeUndefined();
  });

  it('resizes between its bounds, its proportions kept when locked', () => {
    expect(clampPieceBox('docs-board', { width: 40, height: 25 }, true)).toEqual({
      width: 160,
      height: 100,
    });
    expect(clampPieceBox('docs-board', { width: 4000, height: 100 }, false)).toEqual({
      width: APP_BOARD_MAX.width,
      height: APP_BOARD_MIN.height,
    });
    // Any other piece's box is left as it is.
    expect(clampPieceBox('desk', { width: 4000, height: 1 }, true)).toEqual({
      width: 4000,
      height: 1,
    });
  });

  it('stores no name of its file, and clears on anything but a file', () => {
    const patch = appBoardSourcePatch({
      kind: 'file',
      liveItem: item('livediagram')!,
      liveName: 'Secret roadmap',
      liveTab: { id: 't2', name: 'Secret tab' },
    });
    expect(patch.liveName).toBe('');
    expect(patch.liveTab).toEqual({ id: 't2', name: '' });
    expect(appBoardSourcePatch({ kind: 'video', url: 'https://youtu.be/x' })).toEqual({
      screenUrl: undefined,
      liveItem: undefined,
      liveName: undefined,
      liveTab: undefined,
    });
  });

  it("shows only its own app's file", () => {
    expect(appBoardFile({ shape: 'diagram-board', liveItem: item('livediagram') })).not.toBeNull();
    expect(appBoardFile({ shape: 'diagram-board', liveItem: item('liveplanner') })).toBeNull();
    expect(appBoardFile({ shape: 'screen', liveItem: item('livediagram') })).toBeNull();
    expect(appBoardFile({ shape: 'plan-board' })).toBeNull();
  });
});
