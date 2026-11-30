import { describe, expect, it } from 'vitest';
import {
  applyShapeVariant,
  createShape,
  isTvScreen,
  mountedFace,
  mountsOnWall,
  pieceFacing,
  retypePiece,
  snapMovedWallPieces,
  snapToWallFace,
  turnPiece,
  turnPieceBy,
  TV_VARIANT,
  WALL_MOUNT_GAP,
  type Element,
  type ShapeElement,
} from './index';
import { screenSvg } from './svg-render-meeting';
import { TV_ART } from './tv-screen';

// docs/specs/009-elements/screen-and-room-sign.md "TV": the one Screen type that stands free on the floor, never on
// a wall, and faces a way, turning a quarter at a time as a Rug does.

// A plain room 400 x 300 at the origin: back wall line at y 31, front at 295, sides at 5 and 395.
const room = {
  ...createShape('room', 0, 0),
  id: 'r',
  width: 400,
  height: 300,
  roomDoor: 'none',
} as ShapeElement;
const tvAt = (x: number, y: number, extra: Partial<ShapeElement> = {}) =>
  ({
    ...applyShapeVariant(createShape('screen', x, y), TV_VARIANT),
    id: 'tv',
    ...extra,
  }) as ShapeElement;

describe('the TV', () => {
  it('is placed at 120 by 80, aspect locked, as a Screen of type tv', () => {
    const tv = tvAt(0, 0);
    expect(isTvScreen(tv)).toBe(true);
    expect([tv.width, tv.height]).toEqual([120, 80]);
    expect(tv.aspectLocked).toBe(true);
    expect(isTvScreen(createShape('screen', 0, 0))).toBe(false);
    expect(isTvScreen({ shape: 'rug', variant: 'tv' })).toBe(false);
  });

  it('is no wall piece, though every other Screen is', () => {
    expect(mountsOnWall('screen', 'tv')).toBe(false);
    expect(mountsOnWall('screen')).toBe(true);
    expect(mountsOnWall('screen', 'cinema')).toBe(true);
    expect(mountsOnWall('poster', 'tv')).toBe(true);
  });

  it('never snaps to, rides or hangs on a wall', () => {
    // Near the back wall, where a wall Screen would jump onto it.
    const tv = tvAt(150, 40);
    const board: Element[] = [room, tv];
    expect(snapToWallFace(tv, board)).toBe(tv);
    expect(mountedFace(tv, board)).toBeNull();
    expect(snapMovedWallPieces(board, new Set([tv.id]))).toBe(board);
  });

  it('faces Down by default and turns a quarter at a time, its box swapping about its middle', () => {
    const tv = tvAt(100, 100);
    expect(pieceFacing(tv)).toBe('n');
    const right = turnPieceBy(tv, 1);
    expect(right.chairFacing).toBe('e');
    expect([right.width, right.height]).toEqual([80, 120]);
    expect(right.x + right.width / 2).toBe(tv.x + tv.width / 2);
    expect(right.y + right.height / 2).toBe(tv.y + tv.height / 2);
    const back = turnPieceBy(right, 1);
    expect(pieceFacing(back)).toBe('s');
    expect([back.width, back.height]).toEqual([120, 80]);
    expect(turnPieceBy(turnPieceBy(back, 1), 1).chairFacing).toBe('n');
    expect(turnPiece(tv, 'w').chairFacing).toBe('w');
    // A wall Screen never turns.
    const wall = { ...createShape('screen', 0, 0), id: 's' } as ShapeElement;
    expect(turnPieceBy(wall, 1)).toBe(wall);
    expect(pieceFacing({ ...wall, chairFacing: 'e' })).toBe('n');
  });

  it('retyped from a wall Screen stands on the floor where it hung, its back to that wall', () => {
    // On the room's left wall (the line at x 5), facing into the room.
    const onSide = snapToWallFace({ ...createShape('screen', 10, 120), id: 's' }, [room]);
    const face = mountedFace(onSide, [room, onSide])!;
    expect(face.vertical).toBe(true);
    const tv = retypePiece(onSide, 'tv', [room, onSide]);
    expect(tv.variant).toBe('tv');
    expect(tv.chairFacing).toBe('w');
    expect([tv.width, tv.height]).toEqual([80, 120]);
    expect(tv.x).toBeCloseTo(face.line + WALL_MOUNT_GAP);
    expect(tv.y + tv.height / 2).toBeCloseTo(onSide.y + onSide.height / 2);
  });

  it('retyped to a wall size goes on the nearest wall and drops its facing', () => {
    const tv = tvAt(150, 50, { chairFacing: 'e', width: 80, height: 120 });
    const wall = retypePiece(tv, 'medium', [room, tv]);
    expect(wall.variant).toBeUndefined();
    expect(wall.chairFacing).toBeUndefined();
    expect(mountedFace(wall, [room, wall])).not.toBeNull();
  });

  it("exports on its cabinet: the Screen's face facing Down, its plain back facing Up", () => {
    const front = screenSvg(tvAt(0, 0));
    expect(front).toContain(TV_ART.tones.cabinet);
    expect(front).toContain('No one is sharing');
    const away = screenSvg(turnPiece(tvAt(0, 0), 's'));
    expect(away).toContain(TV_ART.tones.cabinet);
    expect(away).not.toContain('No one is sharing');
    expect(screenSvg({ ...createShape('screen', 0, 0), id: 's' })).not.toContain(
      TV_ART.tones.cabinet,
    );
  });
});

describe('its name', () => {
  it('is TV, where a wall Screen is a Screen', async () => {
    const { createShape, elementKindLabel } = await import('./index');
    const screen = createShape('screen', 0, 0);
    expect(elementKindLabel(screen)).toBe('Screen');
    expect(elementKindLabel({ ...screen, variant: 'tv' } as typeof screen)).toBe('TV');
  });
});
