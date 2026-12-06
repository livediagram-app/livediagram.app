// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  NO_NOTE_IN_TABLE,
  NO_NOTE_IN_TITLE,
  inNoNoteSpot,
  noNoteWhy,
  noteKeyOf,
  readWritingOf,
  readingPick,
} from './reading-pick';

afterEach(() => {
  document.body.innerHTML = '';
});

function writing(editable: boolean) {
  document.body.innerHTML = `<div class="article-flow" ${editable ? 'contenteditable="true"' : 'data-readonly=""'}
    data-article-flow="f"><h1>Title</h1><p id="p">Some words to note</p>
    <table><tbody><tr><td id="cell">In a cell</td></tr></tbody></table></div><p id="out">Outside</p>`;
}
const textOf = (id: string) => document.getElementById(id)!.firstChild!;
function pick(startId: string, endId = startId) {
  const range = document.createRange();
  range.setStart(textOf(startId), 0);
  range.setEnd(textOf(endId), 4);
  return range;
}

describe('the words a reader picked', () => {
  it('finds the writing being read that holds them, and none while it is edited', () => {
    writing(false);
    expect(readWritingOf(pick('p'))?.dataset.articleFlow).toBe('f');
    expect(readWritingOf(pick('p', 'out'))).toBeNull();
    writing(true);
    expect(readWritingOf(pick('p'))).toBeNull();
  });

  it('takes no note in the Title or a table’s cell', () => {
    writing(false);
    expect(inNoNoteSpot(pick('p'))).toBe(false);
    expect(inNoNoteSpot(pick('cell'))).toBe(true);
    const title = document.createRange();
    title.selectNodeContents(document.querySelector('h1')!);
    expect(inNoNoteSpot(title)).toBe(true);
    expect(noNoteWhy(title)).toBe(NO_NOTE_IN_TITLE);
    expect(noNoteWhy(pick('cell'))).toBe(NO_NOTE_IN_TABLE);
    expect(noNoteWhy(pick('p'))).toBeNull();
  });

  it('finds the writing for words picked where a note may go, and none in a cell', () => {
    writing(false);
    const sel = document.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(pick('p'));
    expect(readingPick(sel)?.writing.dataset.articleFlow).toBe('f');
    sel.removeAllRanges();
    sel.addRange(pick('cell'));
    expect(readingPick(sel)).toBeNull();
    sel.removeAllRanges();
  });

  it('is nothing with no words picked', () => {
    expect(readingPick(null)).toBeNull();
    expect(readingPick(document.getSelection())).toBeNull();
    // Only spaces picked.
    document.body.innerHTML =
      '<div class="article-flow" data-readonly=""><p id="s">      </p></div>';
    const sel = document.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(pick('s', 's'));
    expect(readingPick(sel)).toBeNull();
    sel.removeAllRanges();
  });
});

describe('the keys', () => {
  const key = (code: string, mods: Partial<KeyboardEvent>) =>
    ({
      code,
      altKey: false,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      ...mods,
    }) as KeyboardEvent;
  it('reads ⌘⌥M and ⌘⌥A on a Mac by the key’s place, Ctrl+Alt elsewhere', () => {
    expect(noteKeyOf(key('KeyM', { metaKey: true, altKey: true }), true)).toBe('comment');
    expect(noteKeyOf(key('KeyA', { metaKey: true, altKey: true }), true)).toBe('action');
    expect(noteKeyOf(key('KeyM', { ctrlKey: true, altKey: true }), false)).toBe('comment');
    expect(noteKeyOf(key('KeyM', { ctrlKey: true, altKey: true }), true)).toBeNull();
    expect(noteKeyOf(key('KeyM', { metaKey: true }), true)).toBeNull();
    expect(
      noteKeyOf(key('KeyM', { metaKey: true, altKey: true, shiftKey: true }), true),
    ).toBeNull();
    expect(noteKeyOf(key('KeyB', { metaKey: true, altKey: true }), true)).toBeNull();
  });
});
