'use client';

// Comment and Add Action on words picked while reading (docs/specs/030-knowledgebase/page-comments.md "Comments on the
// writing", Work Tracker 1484, 1597): an Editor or a Participant gets them as rows of the one selection menu, grouped
// with Send to Plan, registered here (setSelectionNoteEntry); the menu opens by itself as a mouse's press that picked
// the words lets go, on a right-click, and docked on a touch screen (@liveworkspace/workbench article-selection-menu).
// ⌘⌥M and ⌘⌥A do the same without it. Listens only for the two keys, and only while this session may note; nothing
// runs as the writing is typed in. Draws nothing.
import { useEffect } from 'react';
import { closeSelectionMenu } from '@liveworkspace/workbench/components/selection-menu/selection-menu-store';
import { setSelectionNoteEntry } from '@liveworkspace/workbench/components/selection-menu/selection-note-entry';
import { useEditorChrome, useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { noNoteWhy, noteKeyOf, readingPick, readWritingOf } from '@/lib/page-notes/reading-pick';

type NoteKind = 'comment' | 'action';

const apple = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

// The range picked now, if any.
const pickedRange = (): Range | null => {
  const sel = document.getSelection();
  return sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
};

export function ReadingNoteEntry() {
  const store = useEditorChromeStore();
  const takePart = useEditorChrome((s) => s.can.takePart);

  useEffect(() => {
    if (!takePart) return;
    // A note on the words picked in `writing`, through the editor's own writing (useArticles addReadingNote).
    const note = (kind: NoteKind, writing: HTMLElement, from: 'menu' | 'key'): void => {
      const flow = writing.dataset.articleFlow;
      const add = store.get().pagesMode.articles?.addReadingNote;
      if (!flow || !add || !add(flow, kind)) return;
      track('UI', 'Used', from === 'menu' ? 'ReadingNoteMenu' : 'ReadingNoteKey');
    };
    // The words are in this writing as it is read.
    const readHere = (writing: HTMLElement): Range | null => {
      const range = pickedRange();
      if (!store.get().can.takePart || !range || readWritingOf(range) !== writing) return null;
      return range;
    };
    const unregister = setSelectionNoteEntry({
      canNote: (writing) => {
        const range = readHere(writing);
        return !!range && !noNoteWhy(range);
      },
      whyNot: (writing) => {
        const range = readHere(writing);
        return range ? noNoteWhy(range) : null;
      },
      note: (kind, writing) => note(kind, writing, 'menu'),
    });

    const onKey = (e: KeyboardEvent) => {
      const kind = noteKeyOf(e, apple());
      if (!kind) return;
      const pick = readingPick(document.getSelection());
      if (!pick) return;
      e.preventDefault();
      closeSelectionMenu();
      note(kind, pick.writing, 'key');
    };
    document.addEventListener('keydown', onKey);
    return () => {
      unregister();
      document.removeEventListener('keydown', onKey);
    };
  }, [takePart, store]);

  return null;
}
