// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { useEditorKeyboardShortcuts } from './useEditorKeyboardShortcuts';
import { modalClosed, modalOpened } from '@liveworkspace/workbench/lib/modal-guard';
import type { EditorKeyboardShortcutsDeps } from './editor-shortcut-keys';

// The listener itself, in a DOM: Delete AND Backspace delete the selection
// (docs/specs/008-canvas/canvas-and-palette.md#selection-popover).

// A case states the selection as values; the hook reads it through readSelection.
type Overrides = Partial<EditorKeyboardShortcutsDeps> & {
  selectedId?: string | null;
  multiSelectedIds?: ReadonlySet<string>;
};

function deps(overrides: Overrides = {}) {
  const spies = {
    deleteSelected: vi.fn(),
    deleteMultiSelected: vi.fn(),
    setCanvasTool: vi.fn(),
  };
  const target: Record<string, unknown> = {
    formatSourceId: null,
    pendingDraw: null,
    selectedId: 'a',
    multiSelectedIds: new Set<string>(),
    editingId: null,
    isReadOnly: false,
    participant: false,
    canvasTool: 'select',
    enabled: true,
    zenMode: false,
    // An ordinary diagram tab unless a test says otherwise.
    ...spies,
    ...overrides,
  };
  // The hook reads the selection when a key is pressed (docs/specs/008-canvas/blueprints/selection-store.md).
  target.readSelection = () => ({
    selectedId: target.selectedId,
    multiSelectedIds: target.multiSelectedIds,
  });
  const base = new Proxy(
    target,
    // Every other callback in the bag is a harmless no-op.
    { get: (t, k: string) => (k in t ? t[k] : () => {}) },
  );
  return { bag: base as unknown as EditorKeyboardShortcutsDeps, spies };
}

function press(key: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(e);
  return e;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Delete and Backspace', () => {
  it('both delete the single selection', () => {
    const { bag, spies } = deps();
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('Delete');
    press('Backspace');
    expect(spies.deleteSelected).toHaveBeenCalledTimes(2);
  });

  it('both delete a multi-selection', () => {
    const { bag, spies } = deps({ multiSelectedIds: new Set(['a', 'b']) });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('Delete');
    press('Backspace');
    expect(spies.deleteMultiSelected).toHaveBeenCalledTimes(2);
    expect(spies.deleteSelected).not.toHaveBeenCalled();
  });

  it('leave a view-only session and a text edit alone', () => {
    const readOnly = deps({ isReadOnly: true });
    renderHook(() => useEditorKeyboardShortcuts(readOnly.bag));
    expect(press('Backspace').defaultPrevented).toBe(false);
    expect(readOnly.spies.deleteSelected).not.toHaveBeenCalled();
    cleanup();
    const editing = deps({ editingId: 'a' });
    renderHook(() => useEditorKeyboardShortcuts(editing.bag));
    press('Delete');
    expect(editing.spies.deleteSelected).not.toHaveBeenCalled();
  });

  // docs/specs/013-workspace/share-roles.md: a Participant edits text only, so it deletes nothing.
  it("never reach a Participant's delete", () => {
    const participant = deps({ isReadOnly: true, participant: true });
    renderHook(() => useEditorKeyboardShortcuts(participant.bag));
    press('Delete');
    press('Backspace');
    expect(participant.spies.deleteSelected).not.toHaveBeenCalled();
  });
});

// A Viewer's or Participant's canvas chord is the canvas's even when it may not run it (share-roles.md): the browser's
// select-all highlighted the whole page and Cmd+D opened the bookmark dialog.
describe('a canvas chord a role may not run', () => {
  it.each([{ participant: true }, { participant: false }])(
    'is swallowed, not left to the browser (%o)',
    ({ participant }) => {
      const { bag } = deps({ isReadOnly: true, participant });
      renderHook(() => useEditorKeyboardShortcuts(bag));
      expect(press('a', { metaKey: true }).defaultPrevented).toBe(true);
      expect(press('d', { metaKey: true }).defaultPrevented).toBe(true);
      // Copy stays the browser's: a Viewer copies text off the page.
      expect(press('c', { metaKey: true }).defaultPrevented).toBe(false);
    },
  );
});

// docs/specs/013-workspace/share-roles.md: a Participant adds nothing, so no add key reaches it.
describe('the add keys', () => {
  it.each([{ participant: true }, { participant: false }])(
    'add nothing for a read-only session (%o)',
    ({ participant }) => {
      const addSticky = vi.fn();
      const addText = vi.fn();
      const addShape = vi.fn();
      const { bag } = deps({
        selectedId: null,
        isReadOnly: true,
        participant,
        addSticky,
        addText,
        addShape,
      });
      renderHook(() => useEditorKeyboardShortcuts(bag));
      expect(press('n').defaultPrevented).toBe(false);
      press('t');
      press('r');
      expect(addSticky).not.toHaveBeenCalled();
      expect(addText).not.toHaveBeenCalled();
      expect(addShape).not.toHaveBeenCalled();
    },
  );
});

// docs/specs/004-interface-design/menus.md: while focus is inside a menu of either kind the
// canvas's shortcuts stand down.
describe('inside a menu', () => {
  it('leaves Delete, the arrows and Escape to the menu', () => {
    const { bag, spies } = deps();
    renderHook(() => useEditorKeyboardShortcuts(bag));
    const menu = document.createElement('div');
    menu.setAttribute('data-menu-surface', 'control');
    const row = document.createElement('button');
    menu.append(row);
    document.body.append(menu);
    for (const key of ['Delete', 'Backspace', 'ArrowDown', 'Escape']) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      row.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(false);
    }
    expect(spies.deleteSelected).not.toHaveBeenCalled();
    menu.remove();
  });
});

// Text highlighted on the page is the browser's to copy, never the canvas's element copy.
describe('Cmd+C', () => {
  it('leaves Cmd+C to the browser while text on the page is highlighted', () => {
    const copySelection = vi.fn();
    const { bag } = deps({ copySelection });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    const p = document.createElement('p');
    p.textContent = 'https://liveknowledge.app/s/abc';
    document.body.appendChild(p);
    window.getSelection()!.selectAllChildren(p);
    expect(press('c', { metaKey: true }).defaultPrevented).toBe(false);
    expect(copySelection).not.toHaveBeenCalled();
    window.getSelection()!.removeAllRanges();
    expect(press('c', { metaKey: true }).defaultPrevented).toBe(true);
    expect(copySelection).toHaveBeenCalledOnce();
    p.remove();
  });
});

// Space taps a label edit on the selected shape, unless a dialog is open over the canvas: then Space is
// the dialog's (pressing its toggle), never an edit on the shape behind it.
describe('Space tap', () => {
  const tap = () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }),
    );
    document.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
  };

  it('edits the selected shape, but not while a dialog is open', () => {
    const onBeginEditSelected = vi.fn();
    const { bag } = deps({ onBeginEditSelected });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    tap();
    expect(onBeginEditSelected).toHaveBeenCalledWith('a');
    onBeginEditSelected.mockClear();
    modalOpened();
    try {
      tap();
    } finally {
      modalClosed();
    }
    expect(onBeginEditSelected).not.toHaveBeenCalled();
  });
});

describe('Escape with a selection', () => {
  it('deselects', () => {
    const onDeselect = vi.fn();
    const { bag } = deps({ onDeselect });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('Escape');
    expect(onDeselect).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/007-editor/start-diagramming.md "Undo and redo reach the editor through an empty search".
// docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Add": a new page opens with the caret in its title, and
// Cmd or Ctrl . still opens the command search from there.
describe('the command search from the writing', () => {
  it('opens on Cmd or Ctrl . with the caret in the writing or a field, and leaves Cmd K to the text', () => {
    const onOpenSearch = vi.fn();
    renderHook(() => useEditorKeyboardShortcuts(deps({ onOpenSearch }).bag));
    const writing = document.createElement('div');
    writing.contentEditable = 'true';
    const field = document.createElement('input');
    document.body.append(writing, field);
    for (const [el, init] of [
      [writing, { metaKey: true }],
      [field, { ctrlKey: true }],
    ] as const) {
      const e = new KeyboardEvent('keydown', {
        key: '.',
        bubbles: true,
        cancelable: true,
        ...init,
      });
      el.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    }
    // jsdom has no isContentEditable, so the field stands in for the writing's own Cmd K.
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
    expect(onOpenSearch).toHaveBeenCalledTimes(2);
    writing.remove();
    field.remove();
  });
});

describe('undo and redo from the start search', () => {
  function pressIn(input: HTMLInputElement, key: string, init: KeyboardEventInit = {}) {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    input.dispatchEvent(e);
    return e;
  }
  function searchBox(value: string, optIn = true) {
    const input = document.createElement('input');
    if (optIn) input.dataset.editorHistory = '';
    input.value = value;
    document.body.appendChild(input);
    return input;
  }

  it('hands Cmd+Z, Cmd+Shift+Z and Ctrl+Y on while the search is empty', () => {
    const undo = vi.fn();
    const redo = vi.fn();
    renderHook(() => useEditorKeyboardShortcuts(deps({ undo, redo }).bag));
    const input = searchBox('');
    expect(pressIn(input, 'z', { metaKey: true }).defaultPrevented).toBe(true);
    pressIn(input, 'z', { metaKey: true, shiftKey: true });
    pressIn(input, 'y', { ctrlKey: true });
    expect(undo).toHaveBeenCalledTimes(1);
    expect(redo).toHaveBeenCalledTimes(2);
    input.remove();
  });

  it('leaves them to the box once something is typed, and to any box that has not opted in', () => {
    const undo = vi.fn();
    const redo = vi.fn();
    renderHook(() => useEditorKeyboardShortcuts(deps({ undo, redo }).bag));
    const typed = searchBox('flow');
    expect(pressIn(typed, 'z', { metaKey: true }).defaultPrevented).toBe(false);
    const other = searchBox('', false);
    pressIn(other, 'z', { metaKey: true, shiftKey: true });
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
    typed.remove();
    other.remove();
  });

  it('keeps every other chord out of the empty search', () => {
    const copySelection = vi.fn();
    renderHook(() => useEditorKeyboardShortcuts(deps({ copySelection }).bag));
    const input = searchBox('');
    pressIn(input, 'c', { metaKey: true });
    expect(copySelection).not.toHaveBeenCalled();
    input.remove();
  });
});

// docs/specs/007-editor/pages-mode.md "Getting around the pages": with nothing selected, the arrows
// go between pages.
describe('arrow keys between pages', () => {
  it('steps forward on Right and Down, back on Left and Up, for every role', () => {
    const onStepPage = vi.fn(() => true);
    const { bag } = deps({ selectedId: null, isReadOnly: true, onStepPage });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('ArrowRight').defaultPrevented).toBe(true);
    press('ArrowDown');
    press('ArrowLeft');
    press('ArrowUp');
    expect(onStepPage.mock.calls.map((c) => (c as unknown[])[0])).toEqual([1, 1, -1, -1]);
  });

  it('lets the key be at either end of the row', () => {
    const { bag } = deps({ selectedId: null, onStepPage: () => false });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('ArrowRight').defaultPrevented).toBe(false);
  });

  it('nudges a selection instead', () => {
    const onStepPage = vi.fn(() => true);
    const onNudgeSelection = vi.fn();
    const { bag } = deps({ onStepPage, onNudgeSelection });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    press('ArrowRight');
    expect(onNudgeSelection).toHaveBeenCalledWith(1, 0);
    expect(onStepPage).not.toHaveBeenCalled();
  });
});

describe('Alt with a plain key (docs/specs/008-canvas/canvas-and-palette.md "Navigate & select")', () => {
  it('runs no plain-key shortcut and types nothing, but a character Alt composes still types', () => {
    const onToggleZen = vi.fn();
    const addShape = vi.fn();
    const { bag } = deps({ selectedId: null, onToggleZen, addShape });
    renderHook(() => useEditorKeyboardShortcuts(bag));
    expect(press('r', { code: 'KeyR', altKey: true }).defaultPrevented).toBe(false);
    expect(press('z', { code: 'KeyZ', altKey: true }).defaultPrevented).toBe(false);
    expect(addShape).not.toHaveBeenCalled();
    expect(onToggleZen).not.toHaveBeenCalled();
    cleanup();

    const onTypeIntoSelected = vi.fn(() => true);
    const typed = deps({ onTypeIntoSelected });
    renderHook(() => useEditorKeyboardShortcuts(typed.bag));
    press('r', { code: 'KeyR', altKey: true });
    expect(onTypeIntoSelected).not.toHaveBeenCalled();
    // A Mac's Option+3 composes £.
    press('£', { code: 'Digit3', altKey: true });
    expect(onTypeIntoSelected).toHaveBeenCalledWith('a', '£');
  });
});
