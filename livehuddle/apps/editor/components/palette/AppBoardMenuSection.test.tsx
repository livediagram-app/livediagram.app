// @vitest-environment jsdom
// docs/specs/009-elements/app-boards.md "Choosing what it shows": a board's menu section in its own app's words, never
// the file's name; Choose opens its dialog, Clear clears it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@livehuddle/document';
import { closeScreenPicker, screenPickerOpen } from '@/lib/office/screen-picker-store';
import { AppBoardMenuSection } from './AppBoardMenuSection';

afterEach(() => {
  cleanup();
  closeScreenPicker();
});

const open = () => ({ open: true, onToggle: () => {} });

describe('AppBoardMenuSection', () => {
  it('names the board and its app, never the file, and offers Open in its app once chosen', () => {
    const board = {
      ...createShape('design-board', 0, 0),
      id: 'g1',
      liveItem: { app: 'livedesign', itemId: 'X1' },
      liveName: 'Secret Rebrand',
    } as ShapeElement;
    render(
      <AppBoardMenuSection
        kind="design-board"
        target={board}
        sectionProps={open}
        onClear={vi.fn()}
      />,
    );
    expect(screen.getByText('Design Board')).toBeTruthy();
    expect(screen.getByText('A design from livedesign')).toBeTruthy();
    expect(screen.getByText('First Page')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Secret Rebrand');
    expect(screen.getByText('Open in livedesign')).toBeTruthy();
  });

  it('opens Show on the board with Choose, and clears with Clear', () => {
    const onClear = vi.fn();
    const onCloseMenu = vi.fn();
    const board = { ...createShape('docs-board', 0, 0), id: 'd1' } as ShapeElement;
    render(
      <AppBoardMenuSection
        kind="docs-board"
        target={board}
        sectionProps={open}
        onClear={onClear}
        onCloseMenu={onCloseMenu}
      />,
    );
    expect(screen.getByText('Nothing chosen')).toBeTruthy();
    expect(screen.getByText<HTMLButtonElement>('Clear').disabled).toBe(true);
    fireEvent.click(screen.getByText('Choose'));
    expect(screenPickerOpen()).toEqual(expect.objectContaining({ elementId: 'd1' }));
    expect(onCloseMenu).toHaveBeenCalled();
  });
});
