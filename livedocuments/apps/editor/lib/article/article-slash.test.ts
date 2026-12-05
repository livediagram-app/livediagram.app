// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorState, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import type { ArticleBlock } from '@livedocuments/document';
import { blocksToDoc } from './article-convert';
import { articleKeymap } from './article-keys';
import { removeSlashQuery, slashKey, slashPlugin, type SlashBridge } from './article-slash';

// docs/specs/007-editor/article-pages.md "The slash menu": while open the menu takes Up, Down, Enter, Tab and Escape;
// every other key is the writing's. Escape closes the menu and nothing else: the caret stays in the writing.
const views: EditorView[] = [];
afterEach(() => {
  views.splice(0).forEach((v) => v.destroy());
  document.body.replaceChildren();
});

function open(onEscape = vi.fn()) {
  const bridge: SlashBridge & { onKey: ReturnType<typeof vi.fn> } = {
    onChange: vi.fn(),
    onKey: vi.fn(() => true),
  };
  const blocks = [{ id: 'a', type: 'paragraph', runs: [{ text: '' }] }] as ArticleBlock[];
  const mount = document.createElement('div');
  document.body.append(mount);
  // As the writing has them: the menu's keys first, then the writing's own (whose Escape leaves the writing).
  const view = new EditorView(mount, {
    state: EditorState.create({
      doc: blocksToDoc(blocks),
      plugins: [
        slashPlugin(bridge),
        ...articleKeymap({
          undo: vi.fn(),
          redo: vi.fn(),
          onLink: vi.fn(),
          onComment: vi.fn(),
          onFootnote: () => false,
          onEscape,
        }),
      ],
    }),
  });
  views.push(view);
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1)));
  view.dispatch(view.state.tr.insertText('/'));
  view.dispatch(view.state.tr.insertText('ta'));
  return { view, bridge, onEscape };
}

const press = (view: EditorView, key: string) => {
  const event = new KeyboardEvent('keydown', { key, cancelable: true });
  return view.someProp('handleKeyDown', (f) => f(view, event)) ?? false;
};

describe('the slash menu’s keys', () => {
  it('opens on a typed `/` with what follows as its query', () => {
    const { view, bridge } = open();
    expect(slashKey.getState(view.state)).toEqual({ active: true, from: 1, query: 'ta' });
    expect(bridge.onChange).toHaveBeenCalled();
  });

  it('hands the menu its moves: arrows, and Enter or Tab to choose', () => {
    const { view, bridge } = open();
    for (const [key, sent] of [
      ['ArrowDown', 'down'],
      ['ArrowUp', 'up'],
      ['Enter', 'enter'],
      ['Tab', 'enter'],
    ] as const) {
      expect(press(view, key)).toBe(true);
      expect(bridge.onKey).toHaveBeenLastCalledWith(sent);
    }
    expect(press(view, 'a')).toBe(false);
  });

  it('closes on Escape without leaving the writing, its text kept, and takes no key once closed', () => {
    const { view, bridge, onEscape } = open();
    expect(press(view, 'Escape')).toBe(true);
    expect(slashKey.getState(view.state)?.active).toBe(false);
    // The writing's own Escape (leave the writing) never runs for the press that closed the menu.
    expect(onEscape).not.toHaveBeenCalled();
    expect(view.state.doc.textContent).toBe('/ta');
    bridge.onKey.mockClear();
    // Tab is the writing's again (an indent), never the shut menu's.
    press(view, 'Tab');
    expect(bridge.onKey).not.toHaveBeenCalled();
    // A second Escape, the menu shut, is the writing's.
    press(view, 'Escape');
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('takes the `/` and its query out of the block when an entry is chosen', () => {
    const { view } = open();
    removeSlashQuery(view);
    expect(view.state.doc.textContent).toBe('');
    expect(slashKey.getState(view.state)?.active).toBe(false);
  });
});
