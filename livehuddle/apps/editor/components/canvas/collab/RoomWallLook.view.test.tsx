// @vitest-environment jsdom

// A room's paint and wallpaper on the canvas (docs/specs/009-elements/office.md "Wall paint and wallpaper"): a
// rectangular room's back wall face takes the paint and the wallpaper's pattern; a drawn room's edge lines the paint;
// plaster and glass draw as before.

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { partShade } from '@livehuddle/avatar/furniture-shading';
import { createShape, ROOM_TONES, wallEdgeOf, type ShapeElement } from '@livehuddle/document';
import { RoomView } from './RoomView';

afterEach(cleanup);

const room = (over: Partial<ShapeElement> = {}) =>
  ({ ...createShape('room', 0, 0), id: 'room', width: 400, height: 300, ...over }) as ShapeElement;

const draw = (el: ShapeElement) =>
  render(<RoomView element={el} stroke="#64748b" floor="#f5f0e6" />).container;

describe('a room’s paint and wallpaper on the canvas', () => {
  it('paints the back wall face, the plaster unchanged without one', () => {
    const navy = partShade('#3f5373', 'face').top;
    const plain = draw(room());
    expect(plain.innerHTML).not.toContain(navy);
    expect(plain.querySelector('[data-room-wallpaper]')).toBeNull();
    cleanup();
    const painted = draw(room({ wallPaint: 'navy' }));
    expect(painted.querySelector('[data-room-back]')!.innerHTML).toContain(navy);
  });

  it('lays the wallpaper over the back wall face', () => {
    const c = draw(room({ wallpaper: 'stripes' }));
    const paper = c.querySelector('[data-room-back] [data-room-wallpaper="stripes"]');
    expect(paper).toBeTruthy();
    expect(paper!.getAttribute('d')).toMatch(/^M0 9h400v23h-400Z$/);
  });

  it('draws neither on a glass room', () => {
    const c = draw(room({ variant: 'glass', wallPaint: 'navy', wallpaper: 'brick' }));
    expect(c.querySelector('[data-room-wallpaper]')).toBeNull();
  });

  it('edges a drawn room’s walls in its paint', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];
    expect(
      draw(room({ roomOutline: outline })).querySelector(
        `[data-wall-edge="${ROOM_TONES.wallEdge}"]`,
      ),
    ).toBeTruthy();
    cleanup();
    expect(
      draw(room({ roomOutline: outline, wallPaint: 'sage' })).querySelector(
        `[data-wall-edge="${wallEdgeOf('#b8c6a9')}"]`,
      ),
    ).toBeTruthy();
  });
});
