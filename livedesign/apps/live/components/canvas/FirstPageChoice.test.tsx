// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FirstPageChoice } from './FirstPageChoice';

// docs/specs/007-editor/pages-mode.md "Page kinds": the first page's own choice.
afterEach(() => cleanup());

describe('FirstPageChoice', () => {
  it('moves between the four cards with the arrow keys, two by two', () => {
    const onChoose = vi.fn();
    render(<FirstPageChoice zoom={1} onChoose={onChoose} />);
    const cards = screen.getAllByRole('button');
    expect(cards).toHaveLength(4);
    cards[0]!.focus();
    fireEvent.keyDown(cards[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(cards[1]);
    // Two a row: down from the second card is the fourth (3D Model), and right from it wraps to the first.
    fireEvent.keyDown(cards[1]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(cards[3]);
    fireEvent.keyDown(cards[3]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(cards[0]);
    fireEvent.click(cards[0]!);
    expect(onChoose).toHaveBeenCalledWith('logo');
    fireEvent.click(cards[2]!);
    expect(onChoose).toHaveBeenCalledWith('photo');
    fireEvent.click(cards[3]!);
    expect(onChoose).toHaveBeenCalledWith('model');
  });

  it('turns to Choose a Device for a wireframe, and back', () => {
    // docs/specs/007-editor/wireframe-pages.md "Choosing the device".
    const onChoose = vi.fn();
    render(<FirstPageChoice zoom={1} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole('button', { name: /Wireframe/ }));
    expect(screen.getByText('Choose a Device')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /All Kinds/ }));
    expect(screen.getByText('What Is This Page For?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Wireframe/ }));
    fireEvent.click(document.querySelector('[data-device-tile="android"]')!);
    expect(onChoose).toHaveBeenCalledWith('wireframe', 'android');
  });

  it('is its own scroll box, capped to the window, so the back bar pins to its top', () => {
    // Without one the sticky All Kinds bar pinned to the editor's frame, outside the canvas's transform,
    // and floated over the device tiles.
    render(<FirstPageChoice zoom={1} onChoose={vi.fn()} />);
    const card = document.querySelector('[data-first-page-choice]')!;
    expect(card.className).toContain('overflow-y-auto');
    expect(card.className).toContain('max-h-[max(12rem,calc(100dvh-20rem))]');
    expect(card.className).toContain('w-[min(420px,calc(100vw-1.5rem))]');
  });
});
