// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@livehuddle/document';
import { WindowViewMenuSection } from './WindowViewMenuSection';

// docs/specs/009-elements/room-builder.md "Its View": six picture tiles, the window's own marked, each with a hover card.
const win = (windowView?: string): ShapeElement =>
  ({
    ...createShape('window', 0, 0),
    id: 'w',
    ...(windowView ? { windowView } : {}),
  }) as ShapeElement;
const open = () => ({ open: true, onToggle: () => {} });

afterEach(cleanup);

describe('WindowViewMenuSection', () => {
  it('marks Auto on a window that stores nothing, and picks a view on a click', () => {
    const onSetView = vi.fn();
    render(<WindowViewMenuSection target={win()} sectionProps={open} onSetView={onSetView} />);
    const tiles = ['Auto', 'City', 'Countryside', 'Sea', 'Mountains', 'See Through'].map((name) =>
      screen.getByRole('button', { name }),
    );
    expect(tiles[0]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'See Through' }));
    expect(onSetView).toHaveBeenCalledWith('see-through');
  });

  it("marks the window's stored view", () => {
    render(<WindowViewMenuSection target={win('sea')} sectionProps={open} onSetView={() => {}} />);
    expect(screen.getByRole('button', { name: 'Sea' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Auto' }).getAttribute('aria-pressed')).toBe('false');
  });
});
