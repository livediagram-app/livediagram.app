// @vitest-environment jsdom
// docs/specs/030-knowledgebase/page-comments.md "Comments on the writing", "Share roles (comments on the writing)", as
// the editor draws them: an Editor, a Participant and an edit link's guest (each `can.takePart`) get Comment and Add
// Action in the one selection menu (opened by the press that picked the words, a right-click, a long press) and the
// keys; a Viewer and a view link's visitor get none of them, and read the notes listed under Comments like everyone.
// The room and the api gate the element threads as they always have.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bindSelectionMenu,
  type SelectionView,
} from '@liveworkspace/workbench/components/selection-menu/article-selection-menu';
import {
  closeSelectionMenu,
  currentSelectionMenu,
} from '@liveworkspace/workbench/components/selection-menu/selection-menu-store';
import { canNoteHere } from '@liveworkspace/workbench/components/selection-menu/selection-note-entry';
import { setSendSource } from '@liveworkspace/workbench/components/send-to-plan/send-store';
import { setSendHere } from '@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry';
import { createElementAction } from '@liveknowledge/document';
import {
  EditorChromeContext,
  createEditorChromeStore,
  type EditorContextValue,
} from '@/app/document/[id]/EditorContext';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import type { PageNote } from '@/lib/page-notes/page-notes';
import { PageCommentsView } from '@/components/page-comments/PageComments';
import { ReadingNoteEntry } from './ReadingNoteEntry';

const NOW = Date.UTC(2026, 10, 26, 12);
const LEVELS = {
  editor: 'edit',
  participant: 'participate',
  'edit-link guest': 'participate',
  viewer: 'view',
  'view-link visitor': 'view',
} as const;
type Who = keyof typeof LEVELS;
const WRITERS = ['editor', 'participant', 'edit-link guest'] as const;
const READERS = ['viewer', 'view-link visitor'] as const;

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  }) as DOMRect;

beforeEach(() => {
  // jsdom lays nothing out: the words get boxes, a frame runs at once.
  Range.prototype.getClientRects = function () {
    return [rect(400, 300, 120, 20)] as unknown as DOMRectList;
  };
  Range.prototype.getBoundingClientRect = () => rect(400, 300, 120, 20);
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
    f(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  closeSelectionMenu();
  vi.unstubAllGlobals();
  document.getSelection()?.removeAllRanges();
  document.body.innerHTML = '';
});

function drawEntry(who: Who) {
  const addReadingNote = vi.fn(() => true);
  const store = createEditorChromeStore({
    can: resolveEditorCapabilities(LEVELS[who]),
    pagesMode: { articles: { addReadingNote } },
  } as unknown as EditorContextValue);
  const host = document.createElement('div');
  host.innerHTML =
    '<div class="article-flow" data-readonly="" data-article-flow="f"><h1 id="h">Release</h1><p id="p">The release train leaves on Tuesday.</p><table><tbody><tr><td id="td">A cell</td></tr></tbody></table></div>';
  document.body.appendChild(host);
  const view = render(
    <EditorChromeContext.Provider value={store}>
      <ReadingNoteEntry />
    </EditorChromeContext.Provider>,
  );
  const writing = host.querySelector<HTMLElement>('.article-flow')!;
  // The writing's view as the selection menu reads it (each block one id).
  const pmView = {
    dom: writing,
    isDestroyed: false,
    state: {
      doc: {
        content: { size: 100 },
        resolve: () => ({ depth: 1, node: () => ({ attrs: { id: 'b1' } }) }),
      },
      tr: { deleteSelection: vi.fn() },
    },
    posAtDOM: () => 1,
    dispatch: vi.fn(),
    focus: vi.fn(),
    pasteHTML: vi.fn(),
    pasteText: vi.fn(),
  } as unknown as SelectionView;
  const unbind = bindSelectionMenu(pmView, () => false);
  const pickWords = (id = 'p', to = 17) => {
    const text = document.getElementById(id)!.firstChild!;
    const range = document.createRange();
    range.setStart(text, id === 'p' ? 4 : 0);
    range.setEnd(text, to);
    const sel = document.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
  };
  return { ...view, addReadingNote, writing, pickWords, unbind };
}

// A mouse's press letting go, as the browser sends it.
const letGo = (pointerType = 'mouse') => {
  const e = new MouseEvent('pointerup', { bubbles: true, button: 0, clientX: 420 });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  act(() => {
    document.dispatchEvent(e);
  });
};

describe('Comment and Add Action in the selection menu, by role', () => {
  for (const who of WRITERS)
    it(`opens the menu with them for ${who === 'editor' ? 'an' : 'a'} ${who} once the press lets go`, () => {
      const { addReadingNote, pickWords, unbind } = drawEntry(who);
      pickWords();
      letGo();
      const menu = currentSelectionMenu()!;
      expect(menu.quiet).toBe(true);
      expect(menu.actions.comment).toBeTruthy();
      expect(menu.actions.noteWhy).toBeNull();
      menu.actions.addAction!();
      expect(addReadingNote).toHaveBeenCalledWith('f', 'action');
      unbind();
    });

  it('floats nothing over the words: no toolbar, the one menu carries the rows', () => {
    const { pickWords, unbind } = drawEntry('editor');
    pickWords();
    letGo();
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(document.querySelector('[data-reading-note-bar]')).toBeNull();
    unbind();
  });

  it('leaves a touch’s words to the docked menu, which carries the same rows', () => {
    const { pickWords, writing, unbind } = drawEntry('editor');
    pickWords();
    letGo('touch');
    expect(currentSelectionMenu()).toBeNull();
    expect(canNoteHere(writing)).toBe(true);
    unbind();
  });

  it('greys them with the reason in the Title and a table’s cell, and opens nothing by itself there', () => {
    // The menu a right-click opens there is the sends' (a session that may send).
    setSendSource('K', null, { planSends: vi.fn().mockResolvedValue({ sends: [] }) });
    setSendHere({ app: 'liveknowledge', tabId: 't1' });
    const { pickWords, writing, unbind } = drawEntry('editor');
    pickWords('td', 6);
    letGo();
    expect(currentSelectionMenu()).toBeNull();
    expect(canNoteHere(writing)).toBe(false);
    fireEvent.contextMenu(writing, { clientX: 410, clientY: 310, button: 2 });
    expect(currentSelectionMenu()!.actions.noteWhy).toBe('Not available in a table');
    expect(currentSelectionMenu()!.actions.comment).toBeNull();
    act(() => closeSelectionMenu());
    pickWords('h', 7);
    fireEvent.contextMenu(writing, { clientX: 410, clientY: 310, button: 2 });
    expect(currentSelectionMenu()!.actions.noteWhy).toBe('Not available in the Title');
    unbind();
    setSendHere(null);
    setSendSource(null);
  });

  it('puts a comment on the words with ⌘⌥M (Ctrl+Alt+M), and the menu goes', () => {
    const { addReadingNote, pickWords, unbind } = drawEntry('participant');
    pickWords();
    letGo();
    expect(currentSelectionMenu()).not.toBeNull();
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    fireEvent.keyDown(document, { code: 'KeyM', altKey: true, metaKey: mac, ctrlKey: !mac });
    expect(addReadingNote).toHaveBeenCalledWith('f', 'comment');
    expect(currentSelectionMenu()).toBeNull();
    unbind();
  });

  for (const who of READERS)
    it(`offers a ${who} nothing: no menu on the pick, no keys, no rows`, () => {
      const { addReadingNote, pickWords, writing, unbind } = drawEntry(who);
      pickWords();
      letGo();
      fireEvent.keyDown(document, { code: 'KeyM', altKey: true, metaKey: true, ctrlKey: true });
      expect(currentSelectionMenu()).toBeNull();
      expect(addReadingNote).not.toHaveBeenCalled();
      expect(canNoteHere(writing)).toBe(false);
      pickWords('td', 6);
      fireEvent.contextMenu(writing, { clientX: 410, clientY: 310, button: 2 });
      expect(currentSelectionMenu()).toBeNull();
      unbind();
    });
});

const COMMENT: PageNote = {
  id: 'n1',
  kind: 'comment',
  quote: 'release train',
  open: true,
  count: 2,
  latest: {
    id: 'c2',
    text: 'Moved to Wednesday.',
    createdAt: NOW - 60_000,
    authorName: 'Sam',
    authorColor: '#f97316',
  },
  action: null,
};
const ACTION: PageNote = {
  id: 'n2',
  kind: 'action',
  quote: 'Tuesday',
  open: true,
  count: 0,
  latest: null,
  action: {
    ...createElementAction({
      name: 'Confirm the date',
      description: '',
      assignee: { userId: 'u2', name: 'Sam Lee' },
      teamId: 't',
      assigner: { id: 'u1', name: 'Priya' },
    }),
    due: '2026-11-20',
  },
};
const DETACHED: PageNote = { ...COMMENT, id: 'n3', quote: null };
const RESOLVED: PageNote = { ...COMMENT, id: 'n4', open: false, quote: 'Ask Sam' };

function drawList(who: Who, notes: readonly PageNote[]) {
  const onOpenNote = vi.fn();
  render(
    <PageCommentsView
      status="ready"
      threads={[]}
      canWrite={resolveEditorCapabilities(LEVELS[who]).takePart}
      ownKey="key_me"
      now={NOW}
      change={vi.fn(async () => true)}
      notes={notes}
      onOpenNote={onOpenNote}
    />,
  );
  return onOpenNote;
}

describe('the notes listed under Comments', () => {
  for (const who of [...WRITERS, ...READERS])
    it(`lists them for ${who === 'editor' ? 'an' : 'a'} ${who}, counted with the open threads`, () => {
      const open = drawList(who, [COMMENT, ACTION, DETACHED, RESOLVED]);
      expect(screen.getByRole('heading', { name: /Comments/ }).textContent).toBe('Comments3');
      const card = screen.getByRole('button', { name: 'Comment on “release train”' });
      expect(card.textContent).toContain('Moved to Wednesday.');
      expect(card.textContent).toContain('2 comments');
      fireEvent.click(card);
      expect(open).toHaveBeenCalledWith(COMMENT);
    });

  it('shows an action’s assignee and a past due day, and a detached note as detached', () => {
    drawList('viewer', [ACTION, DETACHED]);
    const action = screen.getByRole('button', { name: 'Action on “Tuesday”' });
    expect(action.textContent).toContain('Sam Lee');
    expect(action.querySelector('[data-note-due="past"]')).not.toBeNull();
    const detached = screen.getByRole('button', { name: 'Comment, its words were deleted' });
    expect(detached.textContent).toContain('Detached');
  });

  it('folds a resolved note under Resolved, with the resolved threads', () => {
    drawList('editor', [RESOLVED]);
    expect(screen.getByText('1 Resolved')).toBeTruthy();
    expect(
      screen.queryByText('Questions, corrections and context for this page go here.'),
    ).toBeNull();
  });
});
