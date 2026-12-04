// @vitest-environment jsdom

// An idle app board pressed (docs/specs/009-elements/app-boards.md "The face", "Share roles"): an Editor's press,
// editing or walking, opens Show on the <Board> for that board, where New <File> and the file list are; a
// Participant's or a Viewer's idle board has no press, so walking it opens the reader with its line instead.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@livehuddle/document';
import { avatarPressOutcome, pressPieceMain } from '@/lib/avatar-click-intent';
import { closeScreenPicker, screenPickerOpen } from '@/lib/office/screen-picker-store';
import { setTimerPieceControls } from '@/lib/timer-piece-controls';

vi.mock('@liveworkspace/workbench/components/live-embed/useLiveEmbedSlot', () => ({
  useLiveEmbedSlot: () => true,
}));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

import { AppBoardFace } from './AppBoardFace';

const board = (kind: 'plan-board' | 'diagram-board' = 'diagram-board'): ShapeElement => ({
  ...createShape(kind, 0, 0),
  id: 'db',
});

// The editor host's write (EditorCanvasHost): `edits` is `can.level === 'edit'`, `takePart` the role's own.
const ROLES = {
  Editor: { takePart: true, edits: true },
  Participant: { takePart: true, edits: false },
  Viewer: { takePart: false, edits: false },
} as const;

function as(role: keyof typeof ROLES, element = board()) {
  act(() => setTimerPieceControls({ ...ROLES[role], send: vi.fn() }));
  return render(
    <div data-element-id={element.id}>
      <AppBoardFace element={element} />
    </div>,
  );
}

afterEach(() => {
  cleanup();
  track.mockClear();
  act(() => {
    setTimerPieceControls(null);
    closeScreenPicker();
  });
});

describe('an idle app board pressed, by role', () => {
  it("opens an Editor's Show on the Diagram Board for this board, and counts it", () => {
    as('Editor');
    const press = screen.getByRole('button', { name: 'Choose a Canvas for the Diagram Board' });
    fireEvent.pointerDown(press, { clientX: 10, clientY: 10 });
    fireEvent.click(press, { clientX: 10, clientY: 10 });
    expect(screenPickerOpen()).toEqual({ elementId: 'db', tab: 'file' });
    expect(track).toHaveBeenCalledWith('Canvas', 'Used', 'BoardChoose');
    // Still the logo underneath: the press is laid over the idle face, never in place of it.
    expect(screen.getByRole('img', { name: 'No canvas chosen' })).toBeTruthy();
  });

  it("never opens an Editor's dialog on a drag (the board moves instead)", () => {
    as('Editor');
    const press = screen.getByRole('button', { name: 'Choose a Canvas for the Diagram Board' });
    fireEvent.pointerDown(press, { clientX: 10, clientY: 10 });
    fireEvent.click(press, { clientX: 60, clientY: 10 });
    expect(screenPickerOpen()).toBeNull();
  });

  it("is an Editor's walking press: the board's main action opens the dialog", () => {
    as('Editor', board('plan-board'));
    const pressed = pressPieceMain('db');
    expect(pressed).toBe(true);
    expect(avatarPressOutcome('plan-board', pressed)).toBe('press');
    expect(screenPickerOpen()).toEqual({ elementId: 'db', tab: 'file' });
  });

  it.each(['Participant', 'Viewer'] as const)(
    'gives a %s no press: walking, it opens the reader with its line instead',
    (role) => {
      as(role);
      expect(screen.queryByRole('button')).toBeNull();
      const pressed = pressPieceMain('db');
      expect(pressed).toBe(false);
      expect(avatarPressOutcome('diagram-board', pressed)).toBe('read');
      expect(screenPickerOpen()).toBeNull();
      expect(track).not.toHaveBeenCalled();
    },
  );

  it('takes the press away when the role drops from Editor', () => {
    as('Editor');
    expect(screen.getByRole('button', { name: /Choose a Canvas/ })).toBeTruthy();
    act(() => setTimerPieceControls({ ...ROLES.Viewer, send: vi.fn() }));
    expect(screen.queryByRole('button')).toBeNull();
  });
});
