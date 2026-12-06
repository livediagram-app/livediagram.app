// @vitest-environment jsdom
// docs/specs/030-knowledgebase/page-comments.md "Comments on the writing": the notes' style sheet drawn from the page
// as this editor draws it, a card's press bringing the words into view and opening the note, and no bar of its own
// over picked words: their Comment and Add Action are the selection menu's rows (Work Tracker 1597), told apart in
// telemetry from the keys.
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  selectionNoteVerb,
  selectionNoteWhyNot,
} from '@liveworkspace/workbench/components/selection-menu/selection-note-entry';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newArticleNote, type Element } from '@liveknowledge/document';
import {
  EditorChromeContext,
  createEditorChromeStore,
  type EditorContextValue,
} from '@/app/document/[id]/EditorContext';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import { PageNotesLook } from './PageNotesLook';
import { usePageNotes } from './usePageNotes';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

const resolved = {
  ...newArticleNote('done', 'comment', { x: 0, y: 0 }),
  commentThread: {
    comments: [{ id: 'c', text: 'Fixed.', createdAt: 1, authorName: 'Sam', authorColor: '#000' }],
    resolved: true,
  },
} as unknown as Element;
const activeTab = {
  id: 't',
  elements: [resolved],
  articles: {
    f: { blocks: [{ id: 'b', type: 'paragraph', runs: [{ text: 'Done', note: 'done' }] }] },
  },
};
const rect = (top: number) =>
  ({ left: 400, top, width: 100, height: 20, right: 500, bottom: top + 20 }) as DOMRect;
let wordsTop = 300;

beforeEach(() => {
  wordsTop = 300;
  Range.prototype.getClientRects = function () {
    return [rect(wordsTop)] as unknown as DOMRectList;
  };
  Range.prototype.getBoundingClientRect = () => rect(wordsTop);
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
    f(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.getSelection()?.removeAllRanges();
  document.body.innerHTML = '';
});

function storeWith(openNote = vi.fn(), addReadingNote = vi.fn(() => true)) {
  return createEditorChromeStore({
    activeTab,
    can: resolveEditorCapabilities('edit'),
    pagesMode: { articles: { addReadingNote, openNote } },
  } as unknown as EditorContextValue);
}

function OpenFirst() {
  const { notes, open } = usePageNotes();
  return (
    <button type="button" onClick={() => open(notes[0]!)}>
      {notes.length} notes
    </button>
  );
}

describe('the notes around the writing', () => {
  it('draws the style sheet that takes a resolved note’s tint off', () => {
    render(
      <EditorChromeContext.Provider value={storeWith()}>
        <PageNotesLook />
      </EditorChromeContext.Provider>,
    );
    expect(document.querySelector('style[data-note-marks]')?.textContent).toContain(
      '[data-note-id="done"]',
    );
  });

  it('brings a note’s words into view and opens it from its card', () => {
    const openNote = vi.fn();
    const words = document.createElement('span');
    words.className = 'article-flow';
    words.innerHTML = '<span data-note-id="done">Done</span>';
    document.body.append(words);
    render(
      <EditorChromeContext.Provider value={storeWith(openNote)}>
        <OpenFirst />
      </EditorChromeContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '1 notes' }));
    expect(words.firstElementChild!.scrollIntoView).toHaveBeenCalled();
    expect(openNote).toHaveBeenCalledWith('done', 'comment');
    expect(track).toHaveBeenCalledWith('UI', 'Used', 'OpenNoteFromComments');
  });

  it('floats no bar over picked words; the menu’s rows and the keys note them, each counted', () => {
    track.mockClear();
    document.body.innerHTML =
      '<div class="article-flow" data-readonly="" data-article-flow="f"><p id="p">Some words here</p></div>';
    const addReadingNote = vi.fn(() => true);
    render(
      <EditorChromeContext.Provider value={storeWith(vi.fn(), addReadingNote)}>
        <PageNotesLook />
      </EditorChromeContext.Provider>,
    );
    const writing = document.querySelector<HTMLElement>('.article-flow')!;
    // Nothing picked: no verb and no reason.
    expect(selectionNoteVerb(writing, 'comment')).toBeNull();
    expect(selectionNoteWhyNot(writing)).toBeNull();
    const range = document.createRange();
    range.setStart(document.getElementById('p')!.firstChild!, 0);
    range.setEnd(document.getElementById('p')!.firstChild!, 4);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    act(() => {
      document.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse' }));
    });
    expect(screen.queryByRole('toolbar')).toBeNull();
    selectionNoteVerb(writing, 'comment')!();
    expect(addReadingNote).toHaveBeenCalledWith('f', 'comment');
    expect(track).toHaveBeenCalledWith('UI', 'Used', 'ReadingNoteMenu');
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    fireEvent.keyDown(document, { code: 'KeyA', altKey: true, metaKey: mac, ctrlKey: !mac });
    expect(addReadingNote).toHaveBeenLastCalledWith('f', 'action');
    expect(track).toHaveBeenCalledWith('UI', 'Used', 'ReadingNoteKey');
    // Another key, or the keys with nothing picked, do nothing.
    fireEvent.keyDown(document, { code: 'KeyB', altKey: true, metaKey: mac, ctrlKey: !mac });
    document.getSelection()!.removeAllRanges();
    fireEvent.keyDown(document, { code: 'KeyM', altKey: true, metaKey: mac, ctrlKey: !mac });
    expect(addReadingNote).toHaveBeenCalledTimes(2);
  });

  it('counts nothing when the writing refuses the note (a page locked since)', () => {
    track.mockClear();
    document.body.innerHTML =
      '<div class="article-flow" data-readonly=""><p id="p">Some words here</p></div>';
    render(
      <EditorChromeContext.Provider
        value={storeWith(
          vi.fn(),
          vi.fn(() => false),
        )}
      >
        <PageNotesLook />
      </EditorChromeContext.Provider>,
    );
    const range = document.createRange();
    range.setStart(document.getElementById('p')!.firstChild!, 0);
    range.setEnd(document.getElementById('p')!.firstChild!, 4);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    const writing = document.querySelector<HTMLElement>('.article-flow')!;
    // No flow named on the writing: nothing written, nothing counted.
    selectionNoteVerb(writing, 'comment')!();
    writing.dataset.articleFlow = 'f';
    selectionNoteVerb(writing, 'action')!();
    expect(track).not.toHaveBeenCalledWith('UI', 'Used', 'ReadingNoteMenu');
  });
});
