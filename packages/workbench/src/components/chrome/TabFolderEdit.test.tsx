// @vitest-environment jsdom
// The folder editor in Organise in Tab Folder (docs/specs/006-document/tab-folders.md "Membership UX", Work Tracker
// 1566): a folder row's Edit button turns the row into New Folder's editor with the folder's name and colour, Save or
// Enter renames (and recolours) it in one change without moving the tab, Cancel or Esc puts the row back, and without
// a rename handler the row keeps its colour button alone.

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TabFolderSummary } from '@liveworkspace/element-model/tab-folders';
import { AddTabToFolderDialog } from './TabFolderDialog';

const FOLDERS: TabFolderSummary[] = [
  { name: 'Research', count: 3, colour: 'emerald' },
  { name: 'Plans', count: 1, colour: null },
];

function setup(folders: TabFolderSummary[] = FOLDERS) {
  const calls = {
    onMoveToFolder: vi.fn(),
    onRemoveFromFolder: vi.fn(),
    onSetFolderColour: vi.fn(),
    onRenameFolder: vi.fn(),
    onClose: vi.fn(),
  };
  const view = render(<AddTabToFolderDialog folders={folders} currentFolder="Plans" {...calls} />);
  const rerender = (next: TabFolderSummary[]) =>
    view.rerender(<AddTabToFolderDialog folders={next} currentFolder="Plans" {...calls} />);
  return { calls, rerender };
}

const frames = (): void => {
  void act(() => {
    vi.advanceTimersByTime(50);
  });
};
const editButton = (name: string) =>
  screen.getByRole('button', { name: `Edit Folder ${name}: name and colour` });
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Folder name' });
const editor = (name: string) => screen.getByRole('form', { name: `Edit Folder ${name}` });
const open = (name: string) => {
  fireEvent.click(editButton(name));
  frames();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the Edit button', () => {
  it("is each folder's one editing control, in place of the colour button", () => {
    setup();
    expect(editButton('Research')).toBeTruthy();
    expect(editButton('Plans')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Folder Colour for/ })).toBeNull();
  });

  it('is left out without a rename handler: the row keeps its colour button (an app that cannot rename here)', () => {
    render(
      <AddTabToFolderDialog
        folders={FOLDERS}
        currentFolder={null}
        onMoveToFolder={vi.fn()}
        onRemoveFromFolder={vi.fn()}
        onSetFolderColour={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /^Edit Folder/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Folder Colour for Plans/ })).toBeTruthy();
  });

  it("opens the row's editor with its name selected, never moving the tab", () => {
    const { calls } = setup();
    open('Research');
    expect(editor('Research')).toBeTruthy();
    expect(field().value).toBe('Research');
    expect(document.activeElement).toBe(field());
    expect(
      screen.getByRole('button', { name: /^Folder Colour for Research: Emerald/ }),
    ).toBeTruthy();
    expect(calls.onMoveToFolder).not.toHaveBeenCalled();
    expect(calls.onClose).not.toHaveBeenCalled();
    // The other folder keeps its Edit button.
    expect(editButton('Plans')).toBeTruthy();
  });
});

describe('saving', () => {
  it('renames on Enter, keeping the colour, and hands focus back to the Edit button', () => {
    const { calls, rerender } = setup();
    open('Plans');
    fireEvent.change(field(), { target: { value: '  Roadmap  ' } });
    fireEvent.submit(editor('Plans'));
    expect(calls.onRenameFolder).toHaveBeenCalledWith('Plans', 'Roadmap', undefined);
    expect(calls.onSetFolderColour).not.toHaveBeenCalled();
    expect(calls.onMoveToFolder).not.toHaveBeenCalled();
    expect(calls.onClose).not.toHaveBeenCalled();
    rerender([FOLDERS[0]!, { name: 'Roadmap', count: 1, colour: null }]);
    frames();
    expect(document.activeElement).toBe(editButton('Roadmap'));
  });

  it('renames and recolours in one change', () => {
    const { calls } = setup();
    open('Plans');
    fireEvent.change(field(), { target: { value: 'Roadmap' } });
    fireEvent.click(screen.getByRole('button', { name: /^Folder Colour for Roadmap/ }));
    frames();
    fireEvent.click(screen.getByRole('radio', { name: 'Violet' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls.onRenameFolder).toHaveBeenCalledTimes(1);
    expect(calls.onRenameFolder).toHaveBeenCalledWith('Plans', 'Roadmap', 'violet');
    expect(calls.onSetFolderColour).not.toHaveBeenCalled();
  });

  it('sets only the colour when the name is unchanged, and writes nothing when neither changed', () => {
    const { calls } = setup();
    open('Research');
    fireEvent.click(screen.getByRole('button', { name: /^Folder Colour for Research/ }));
    frames();
    fireEvent.click(screen.getByRole('radio', { name: /^Automatic/ }));
    fireEvent.submit(editor('Research'));
    expect(calls.onSetFolderColour).toHaveBeenCalledWith('Research', null);
    expect(calls.onRenameFolder).not.toHaveBeenCalled();
    frames();
    open('Research');
    fireEvent.submit(editor('Research'));
    expect(calls.onSetFolderColour).toHaveBeenCalledTimes(1);
    expect(calls.onRenameFolder).not.toHaveBeenCalled();
    expect(screen.queryByRole('form')).toBeNull();
  });

  it("joins another folder by its name, in that folder's colour", () => {
    const { calls } = setup();
    open('Plans');
    fireEvent.change(field(), { target: { value: 'Research' } });
    expect(screen.getByText('Joins the existing folder, in its colour')).toBeTruthy();
    const colour = screen.getByRole<HTMLButtonElement>('button', {
      name: /^Folder Colour for Research: Emerald/,
    });
    expect(colour.disabled).toBe(true);
    fireEvent.submit(editor('Plans'));
    expect(calls.onRenameFolder).toHaveBeenCalledWith('Plans', 'Research', undefined);
  });

  it('saves nothing for a blank name', () => {
    const { calls } = setup();
    open('Plans');
    fireEvent.change(field(), { target: { value: '   ' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
    fireEvent.submit(editor('Plans'));
    expect(calls.onRenameFolder).not.toHaveBeenCalled();
    expect(editor('Plans')).toBeTruthy();
  });
});

describe('cancelling', () => {
  it('puts the row back on Escape, the dialog staying open, focus on Edit', () => {
    const { calls } = setup();
    open('Plans');
    fireEvent.change(field(), { target: { value: 'Roadmap' } });
    fireEvent.keyDown(field(), { key: 'Escape' });
    frames();
    expect(screen.queryByRole('form')).toBeNull();
    expect(calls.onRenameFolder).not.toHaveBeenCalled();
    expect(calls.onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(editButton('Plans'));
    // The editor no longer holds Escape: the next one closes the dialog.
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    expect(calls.onClose).toHaveBeenCalled();
  });

  it('ignores an Escape that ends an input method composition, and other keys', () => {
    setup();
    open('Plans');
    fireEvent.keyDown(field(), { key: 'Escape', isComposing: true });
    fireEvent.keyDown(field(), { key: 'a' });
    expect(editor('Plans')).toBeTruthy();
  });

  it('puts the row back from Cancel', () => {
    const { calls } = setup();
    open('Research');
    fireEvent.click(within(editor('Research')).getByRole('button', { name: 'Cancel' }));
    frames();
    expect(screen.queryByRole('form')).toBeNull();
    expect(calls.onRenameFolder).not.toHaveBeenCalled();
    expect(calls.onSetFolderColour).not.toHaveBeenCalled();
  });

  it('closes when the folder goes while it is open (a collaborator renamed it)', () => {
    const { calls, rerender } = setup();
    open('Plans');
    rerender([FOLDERS[0]!, { name: 'Elsewhere', count: 1, colour: null }]);
    frames();
    expect(screen.queryByRole('form')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    expect(calls.onClose).toHaveBeenCalled();
  });
});
