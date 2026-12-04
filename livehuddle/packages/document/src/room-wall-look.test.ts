import { describe, expect, it } from 'vitest';
import {
  backFacePath,
  isRoomWallPaint,
  isRoomWallpaper,
  paintBackFaces,
  ROOM_WALL_PAINTS,
  ROOM_WALLPAPER_LABELS,
  ROOM_WALLPAPERS,
  roomWallLookPatch,
  roomWallPaintHex,
  roomWallPaintOf,
  roomWallpaperOf,
  WALLPAPER_TILES,
  wallEdgeOf,
  wallpaperSvg,
} from './room-wall-look';
import { createShape } from './shape-factory';
import { shapeValidationIssue } from './validate-shape';
import { isValidElement } from './validate';
import { ROOM_TONES, roomParts } from './office';
import { roomSvg } from './svg-render-office-art';
import { plasterWallsSvg } from './svg-render-doors';

// docs/specs/009-elements/office.md "Wall paint and wallpaper".
const room = (over: Record<string, unknown> = {}) =>
  ({ ...createShape('room', 0, 0), id: 'r1', ...over }) as ReturnType<typeof createShape> & {
    wallPaint?: string;
    wallpaper?: string;
  };

describe('wall paint and wallpaper', () => {
  it('offers eight paints, Default (the plaster) first, and five wallpapers, None first', () => {
    expect(ROOM_WALL_PAINTS).toHaveLength(8);
    expect(ROOM_WALL_PAINTS[0]).toEqual({
      id: 'default',
      name: 'Default',
      hex: ROOM_TONES.wallFace,
    });
    expect(new Set(ROOM_WALL_PAINTS.map((p) => p.hex)).size).toBe(8);
    expect(ROOM_WALLPAPERS.map((w) => ROOM_WALLPAPER_LABELS[w])).toEqual([
      'None',
      'Stripes',
      'Damask',
      'Wood Panel',
      'Brick',
    ]);
  });

  it('accepts a known paint and wallpaper and refuses others', () => {
    const r = room() as unknown as Record<string, unknown>;
    expect(shapeValidationIssue({ ...r, wallPaint: 'sage', wallpaper: 'brick' })).toBeNull();
    expect(shapeValidationIssue({ ...r, wallPaint: 'puce' })?.field).toBe('wallPaint');
    expect(shapeValidationIssue({ ...r, wallpaper: 'tartan' })?.field).toBe('wallpaper');
    expect(shapeValidationIssue({ ...r, wallpaper: 3 })?.field).toBe('wallpaper');
    expect(isValidElement(room({ wallPaint: 'navy', wallpaper: 'damask' }) as never)).toBe(true);
    expect(isValidElement(room({ wallPaint: '#ff0000' }) as never)).toBe(false);
    expect(isRoomWallPaint('default')).toBe(true);
    expect(isRoomWallpaper('none')).toBe(true);
  });

  it('reads absent and unknown as Default and None, and a glass room as neither', () => {
    expect(roomWallPaintOf(room())).toBe('default');
    expect(roomWallpaperOf(room())).toBe('none');
    expect(roomWallPaintOf(room({ wallPaint: 'puce' }))).toBe('default');
    expect(roomWallPaintOf(room({ wallPaint: 'sage' }))).toBe('sage');
    expect(roomWallpaperOf(room({ wallpaper: 'brick' }))).toBe('brick');
    const glass = room({ variant: 'glass', wallPaint: 'sage', wallpaper: 'brick' });
    expect(roomWallPaintOf(glass)).toBe('default');
    expect(roomWallpaperOf(glass)).toBe('none');
    expect(roomWallPaintHex(room({ wallPaint: 'navy' }))).toBe('#3f5373');
  });

  it('stores a pick, Default and None clearing their field', () => {
    expect(roomWallLookPatch({ wallPaint: 'sky' })).toEqual({ wallPaint: 'sky' });
    expect(roomWallLookPatch({ wallPaint: 'default' })).toEqual({ wallPaint: undefined });
    expect(roomWallLookPatch({ wallpaper: 'stripes' })).toEqual({ wallpaper: 'stripes' });
    expect(roomWallLookPatch({ wallpaper: 'none' })).toEqual({ wallpaper: undefined });
  });

  it('paints only the back wall faces, and papers them above the skirting', () => {
    const parts = roomParts(300, 200, 's');
    expect(paintBackFaces(parts, ROOM_TONES.wallFace)).toBe(parts);
    const painted = paintBackFaces(parts, '#3f5373');
    const faces = painted.filter((p) => p.role === 'face');
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.every((p) => p.fill === '#3f5373')).toBe(true);
    expect(painted.filter((p) => p.fill === ROOM_TONES.wallTop)).toHaveLength(
      parts.filter((p) => p.fill === ROOM_TONES.wallTop).length,
    );
    const d = backFacePath(parts);
    expect(d).toMatch(/^M0 9h300v23h-300Z$/);
    expect(backFacePath(painted)).toBe('');
  });

  it('exports a painted, papered room; plaster exactly as before', () => {
    const plain = roomSvg(room(), '#ccc', '#333');
    expect(plain).not.toContain('wallpaper-');
    const done = roomSvg(room({ wallPaint: 'navy', wallpaper: 'brick' }), '#ccc', '#333');
    expect(done).toContain('url(#wallpaper-r1)');
    expect(done).toContain(`width="${WALLPAPER_TILES.brick.w}"`);
    expect(done).not.toBe(plain);
    expect(wallpaperSvg('r', 'none', 'M0 0h1v1Z')).toBe('');
    expect(wallpaperSvg('r', 'stripes', '')).toBe('');
    // A glass room keeps its fields but draws neither.
    const glass = roomSvg(
      room({ variant: 'glass', wallPaint: 'navy', wallpaper: 'brick' }),
      '#ccc',
      '#333',
    );
    expect(glass).not.toContain('wallpaper-');
  });

  it('edges a drawn room’s walls in a deeper shade of its paint', () => {
    expect(wallEdgeOf(ROOM_TONES.wallFace)).toBe(ROOM_TONES.wallEdge);
    expect(wallEdgeOf('#3f5373')).not.toBe(ROOM_TONES.wallEdge);
    expect(plasterWallsSvg('M0 0H10')).toContain(`stroke="${ROOM_TONES.wallEdge}"`);
    const drawn = room({
      wallPaint: 'navy',
      roomOutline: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    });
    expect(roomSvg(drawn, '#ccc', '#333')).toContain(`stroke="${wallEdgeOf('#3f5373')}"`);
  });
});
