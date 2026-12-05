// @vitest-environment jsdom

import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { articleKeymap } from '@/lib/article/article-keys';
import { articleSchema } from '@/lib/article/article-schema';
import { pageEditKeyAction } from './page-edit-keys';

// docs/specs/030-knowledgebase/blueprints/editing.md "Presentation and UX" "Keys".

const key = (k: string, extra: Partial<KeyboardEvent> = {}) =>
  ({
    key: k,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    defaultPrevented: false,
    target: document.body,
    ...extra,
  }) as KeyboardEvent;
const reading = { editing: false, mayEdit: true };
const editing = { editing: true, mayEdit: true };

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the edit keys', () => {
  it('E edits while reading, never in a field, with a modifier, held, or over a dialog', () => {
    expect(pageEditKeyAction(key('e'), reading)).toBe('edit');
    expect(pageEditKeyAction(key('E'), reading)).toBe('edit');
    expect(pageEditKeyAction(key('e'), editing)).toBeNull();
    expect(pageEditKeyAction(key('e', { metaKey: true }), reading)).toBeNull();
    expect(pageEditKeyAction(key('e', { repeat: true }), reading)).toBeNull();
    const input = document.createElement('input');
    document.body.append(input);
    expect(pageEditKeyAction(key('e', { target: input }), reading)).toBeNull();
    const writing = document.createElement('div');
    writing.setAttribute('contenteditable', 'true');
    document.body.append(writing);
    expect(pageEditKeyAction(key('e', { target: writing }), reading)).toBeNull();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);
    expect(pageEditKeyAction(key('e'), reading)).toBeNull();
  });

  it('Mod-S saves while editing, with either modifier, and not while reading', () => {
    expect(pageEditKeyAction(key('s', { metaKey: true }), editing)).toBe('save');
    expect(pageEditKeyAction(key('S', { ctrlKey: true }), editing)).toBe('save');
    expect(pageEditKeyAction(key('s', { ctrlKey: true, shiftKey: true }), editing)).toBeNull();
    expect(pageEditKeyAction(key('s', { metaKey: true }), reading)).toBeNull();
    expect(pageEditKeyAction(key('s'), editing)).toBeNull();
  });

  it('Escape cancels while editing unless a menu or dialog has it', () => {
    expect(pageEditKeyAction(key('Escape'), editing)).toBe('cancel');
    expect(pageEditKeyAction(key('Escape'), reading)).toBeNull();
    expect(pageEditKeyAction(key('Escape', { defaultPrevented: true }), editing)).toBeNull();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.append(menu);
    expect(pageEditKeyAction(key('Escape'), editing)).toBeNull();
    menu.remove();
  });

  it("Escape is the drawing palette flyout's while it is open", () => {
    const tile = document.createElement('button');
    tile.setAttribute('data-flyout-item', '');
    document.body.append(tile);
    expect(pageEditKeyAction(key('Escape'), editing)).toBeNull();
    tile.remove();
    expect(pageEditKeyAction(key('Escape'), editing)).toBe('cancel');
    // Closed by its own Escape before this saw the key: the open it had as the key went down still counts.
    expect(pageEditKeyAction(key('Escape'), { ...editing, overlayAtKeyDown: true })).toBeNull();
  });

  it('does nothing for someone who may not edit, or with no target', () => {
    expect(pageEditKeyAction(key('e'), { editing: false, mayEdit: false })).toBeNull();
    expect(pageEditKeyAction(key('e', { target: null }), reading)).toBe('edit');
  });
});

describe('Escape in the writing', () => {
  // docs/specs/007-editor/article-pages.md: Escape leaves the writing (the caret goes); one Escape does one thing, so
  // the first press with the caret in the writing only leaves it, and the next asks to Cancel.
  it('the first leaves the writing and is taken; the next, from outside it, asks to Cancel', () => {
    const onEscape = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const view = new EditorView(host, {
      state: EditorState.create({
        doc: articleSchema.topNodeType.createAndFill()!,
        plugins: articleKeymap({
          undo: () => {},
          redo: () => {},
          onLink: () => {},
          onComment: () => {},
          onEscape,
        }),
      }),
    });
    const inWriting = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    view.dom.dispatchEvent(inWriting);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(inWriting.defaultPrevented).toBe(true);
    expect(pageEditKeyAction(inWriting, editing)).toBeNull();
    const after = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.dispatchEvent(after);
    expect(pageEditKeyAction(after, editing)).toBe('cancel');
    view.destroy();
  });
});
