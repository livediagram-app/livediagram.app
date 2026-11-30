// @vitest-environment jsdom

// The TV on the flat canvas (docs/specs/009-elements/screen-and-room-sign.md "TV"): facing Down the Screen's face on
// its panel over its cabinet; any other way its plain back or side.

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { applyShapeVariant, createShape, turnPiece, type ShapeElement } from '@livehuddle/document';
import { resetMeetingLive } from '@/lib/office/meeting-live';
import { PieceArt } from '@/components/canvas/PieceArt';

afterEach(() => {
  cleanup();
  act(() => resetMeetingLive());
});

const tv = () =>
  ({ ...applyShapeVariant(createShape('screen', 0, 0), 'tv'), id: 'tv' }) as ShapeElement;

describe('TvView', () => {
  it("shows the Screen's face on its panel while it faces Down", () => {
    const { container } = render(<PieceArt element={tv()} stroke="#334155" fill="#fff" />);
    expect(screen.getByRole('img', { name: 'Screen: No one is sharing' })).toBeTruthy();
    expect(container.querySelector('[data-screen-idle-logo]')).toBeTruthy();
  });

  it('shows its plain back or side, nothing on show, when it faces away', () => {
    for (const facing of ['s', 'e', 'w'] as const) {
      const { container, unmount } = render(
        <PieceArt element={turnPiece(tv(), facing)} stroke="#334155" fill="#fff" />,
      );
      expect(screen.getByRole('img', { name: 'TV' })).toBeTruthy();
      expect(container.querySelector('[data-screen-face]')).toBeNull();
      unmount();
    }
  });

  it('leaves a wall Screen drawn as before', () => {
    const wall = { ...createShape('screen', 0, 0), id: 's' } as ShapeElement;
    render(<PieceArt element={wall} stroke="#334155" fill="#fff" />);
    expect(screen.queryByRole('img', { name: 'TV' })).toBeNull();
    expect(screen.getByRole('img', { name: 'Screen: No one is sharing' })).toBeTruthy();
  });
});
