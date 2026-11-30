// @vitest-environment jsdom

// A solid room's Paint and Wallpaper rows in its Walls section (docs/specs/009-elements/office.md "Wall paint and
// wallpaper"): shown only while Solid is chosen, a pick calling the setter, the room's own choice shown as chosen.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, ROOM_WALL_PAINTS, type ShapeElement } from '@livehuddle/document';
import { RoomWallsMenuSection } from './CollabMenuSections';

afterEach(cleanup);

const room = (over: Partial<ShapeElement> = {}) =>
  ({ ...createShape('room', 0, 0), id: 'room', ...over }) as ShapeElement;

function showSection(target: ShapeElement, withLook = true) {
  const onSetWallLook = vi.fn();
  render(
    <RoomWallsMenuSection
      target={target}
      sectionProps={() => ({ open: true, onToggle: () => {} })}
      onSetWalls={vi.fn()}
      onSetWallLook={withLook ? onSetWallLook : undefined}
    />,
  );
  return onSetWallLook;
}

const group = (name: string) => screen.queryByRole('group', { name });
const button = (name: string) =>
  screen
    .getAllByRole('button')
    .find((b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name)!;

describe('a room’s Paint and Wallpaper', () => {
  it('shows a swatch per paint and a tile per wallpaper under Solid', () => {
    showSection(room());
    const paint = group('Paint')!;
    expect(paint).toBeTruthy();
    expect(paint.querySelectorAll('button')).toHaveLength(ROOM_WALL_PAINTS.length);
    expect(paint.textContent).toContain('Default');
    const paper = group('Wallpaper')!;
    expect([...paper.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'None',
      'Stripes',
      'Damask',
      'Wood Panel',
      'Brick',
    ]);
    expect(button('Default').getAttribute('aria-pressed')).toBe('true');
    expect(button('None').getAttribute('aria-pressed')).toBe('true');
  });

  it('hides both rows for a glass room', () => {
    showSection(room({ variant: 'glass', wallPaint: 'sage', wallpaper: 'brick' }));
    expect(group('Paint')).toBeNull();
    expect(group('Wallpaper')).toBeNull();
  });

  it('hides both rows where the host passes no setter', () => {
    showSection(room(), false);
    expect(group('Paint')).toBeNull();
  });

  it('a pick calls the setter', () => {
    const onSetWallLook = showSection(room());
    fireEvent.click(button('Sage'));
    expect(onSetWallLook).toHaveBeenLastCalledWith({ wallPaint: 'sage' });
    fireEvent.click(button('Brick'));
    expect(onSetWallLook).toHaveBeenLastCalledWith({ wallpaper: 'brick' });
  });

  it('shows the room’s own paint and wallpaper as chosen, the paint named by its heading', () => {
    showSection(room({ wallPaint: 'navy', wallpaper: 'damask' }));
    expect(button('Navy').getAttribute('aria-pressed')).toBe('true');
    expect(button('Damask').getAttribute('aria-pressed')).toBe('true');
    expect(button('Default').getAttribute('aria-pressed')).toBe('false');
    expect(group('Paint')!.textContent).toContain('Navy');
    expect(
      document.querySelector('[data-wallpaper-picture="damask"] path[fill="#3f5373"]'),
    ).toBeTruthy();
  });
});
