// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from '@liveworkspace/ui';
import { describe, expect, it, vi } from 'vitest';
import { LibraryItemMenu } from './LibraryItemMenu';

function Tile(props: { onRename?: () => void; onDelete?: () => void }) {
  return (
    <LibraryItemMenu
      title="Badge"
      className=""
      buttonClassName={() => ''}
      onRename={props.onRename ?? (() => {})}
      onDelete={props.onDelete ?? (() => {})}
    />
  );
}

const more = () => screen.getByRole('button', { name: 'More for Badge' });
const item = (name: RegExp) => screen.getByRole('menuitem', { name });
const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k });

describe('LibraryItemMenu', () => {
  it('moves focus into the menu on open, and the arrows, Home and End walk it', () => {
    render(<Tile />);
    act(() => more().focus());
    fireEvent.click(more());
    expect(screen.getByRole('menu', { name: 'Badge actions' })).toBeTruthy();
    expect(document.activeElement).toBe(item(/Rename/));
    key('ArrowDown');
    expect(document.activeElement).toBe(item(/Delete/));
    key('ArrowDown');
    expect(document.activeElement).toBe(item(/Rename/));
    key('End');
    expect(document.activeElement).toBe(item(/Delete/));
    key('Home');
    expect(document.activeElement).toBe(item(/Rename/));
  });

  it('opens on Up Arrow at the last row', () => {
    render(<Tile />);
    act(() => more().focus());
    fireEvent.keyDown(more(), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(item(/Delete/));
  });

  it('Escape closes it and hands focus back to More', () => {
    render(<Tile />);
    act(() => more().focus());
    fireEvent.click(more());
    key('Escape');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(more());
  });

  it('Escape in the menu leaves the dialog it sits in open', () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} ariaLabel="Page Design">
        <Tile />
      </Dialog>,
    );
    act(() => more().focus());
    fireEvent.click(more());
    key('Escape');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Page Design' })).toBeTruthy();
  });

  it('Enter on a row runs it and closes the menu', () => {
    const onDelete = vi.fn();
    render(<Tile onDelete={onDelete} />);
    act(() => more().focus());
    fireEvent.click(more());
    key('End');
    key('Enter');
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('a press outside closes it', () => {
    render(<Tile />);
    fireEvent.click(more());
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
