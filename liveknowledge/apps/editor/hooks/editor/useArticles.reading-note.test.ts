// @vitest-environment jsdom
// docs/specs/030-knowledgebase/page-comments.md "Comments on the writing": a note on words picked while the page is
// read goes straight into the page as saved, though the read lens locks the tab; a locked page, and a session that may
// not write, still refuse it. The note's marker lands beside the words and its thread or action opens.
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { articlesOf, type ArticleBlock, type Tab } from '@liveknowledge/document';
import { useArticles } from './useArticles';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
const handle = vi.hoisted(() => ({ flow: 'a', markNote: vi.fn() }));
vi.mock('@/lib/article/article-editor-store', () => ({
  articleHandleOf: () => handle,
  markZoneReleased: vi.fn(),
  takeZoneReleased: () => false,
  forgetZonesReleased: vi.fn(),
}));

const blocks: ArticleBlock[] = [{ id: 'p', type: 'paragraph', runs: [{ text: 'Ships Tuesday' }] }];
const marked: ArticleBlock[] = [
  { id: 'p', type: 'paragraph', runs: [{ text: 'Ships ' }, { text: 'Tuesday', note: 'n' }] },
];
// The page as the read lens draws it: locked, so nothing else of it changes.
const page = (pageLocked = false): Tab =>
  ({
    id: 't',
    name: 'Page',
    elements: [],
    locked: true,
    pages: [
      {
        id: 'a1',
        orientation: 'portrait',
        kind: 'article',
        flow: 'a',
        ...(pageLocked ? { locked: true } : {}),
      },
    ],
    articles: { a: { blocks } },
  }) as unknown as Tab;

function setup(tab: Tab, canEdit = true) {
  const commitTabs = vi.fn<(map: (ts: Tab[]) => Tab[]) => void>();
  const openNote = vi.fn();
  const { result, rerender } = renderHook(
    ({ activeTab, openNoteId }: { activeTab: Tab; openNoteId: string | null }) =>
      useArticles({
        activeTab,
        openNoteId,
        on: true,
        pages: null,
        localEditSeq: { current: 0 },
        placeAt: vi.fn(),
        canEdit,
        canWrite: canEdit,
        commitTabs,
        tickTabs: vi.fn(),
        undo: vi.fn(),
        redo: vi.fn(),
        clearSelection: vi.fn(),
        openNote,
        reveal: vi.fn(),
      }),
    { initialProps: { activeTab: tab, openNoteId: null as string | null } },
  );
  return { view: result.current!, commitTabs, openNote, rerender };
}

beforeEach(() => {
  track.mockClear();
  handle.markNote.mockReset();
  handle.markNote.mockReturnValue({
    blocks: marked,
    place: { id: 'n', index: 0, y: 40, height: 20 },
  });
});

describe('a note put on words while reading', () => {
  it('writes the mark and the marker into the page as saved, and opens the thread', () => {
    const { view, commitTabs, openNote } = setup(page());
    let done = false;
    act(() => {
      done = view.addReadingNote('a', 'comment');
    });
    expect(done).toBe(true);
    const id = String(handle.markNote.mock.calls[0]![0]);
    const next = commitTabs.mock.calls[0]![0]([{ ...page(), locked: undefined }]);
    expect(articlesOf(next[0]).a!.blocks).toEqual(marked);
    expect(next[0]!.elements).toMatchObject([{ id, type: 'article-note', articleNote: 'comment' }]);
    expect(openNote).toHaveBeenCalledWith(id, 'comment');
    expect(track).toHaveBeenCalledWith('Element', 'Added', 'ArticleComment');
  });

  it('is refused while editing the locked lens, as every edit is', () => {
    const { view } = setup(page());
    act(() => view.addNote('a', 'action'));
    expect(handle.markNote).not.toHaveBeenCalled();
  });

  it('is refused on a locked page, for a session that may not write, and with no words picked', () => {
    for (const { tab, canEdit } of [
      { tab: page(true), canEdit: true },
      { tab: page(), canEdit: false },
    ]) {
      const { view, commitTabs } = setup(tab, canEdit);
      expect(view.addReadingNote('a', 'action')).toBe(false);
      expect(commitTabs).not.toHaveBeenCalled();
    }
    handle.markNote.mockReturnValue(null);
    const { view, commitTabs } = setup(page());
    expect(view.addReadingNote('a', 'comment')).toBe(false);
    expect(commitTabs).not.toHaveBeenCalled();
  });
});

describe('a note put while reading, then left', () => {
  const putOne = (kind: 'comment' | 'action' = 'comment') => {
    handle.markNote.mockImplementation((id: string) => ({
      blocks: [
        { id: 'p', type: 'paragraph', runs: [{ text: 'Ships ' }, { text: 'Tuesday', note: id }] },
      ],
      place: { id, index: 0, y: 40, height: 20 },
    }));
    const s = setup(page());
    act(() => void s.view.addReadingNote('a', kind));
    const id = String(handle.markNote.mock.calls[0]![0]);
    const written = s.commitTabs.mock.calls[0]![0]([{ ...page(), locked: undefined }])[0]!;
    return { ...s, id, written };
  };

  it('goes, mark and marker, when its thread closes with nothing posted', () => {
    const { id, written, commitTabs, rerender } = putOne();
    rerender({ activeTab: written, openNoteId: id });
    expect(commitTabs).toHaveBeenCalledTimes(1);
    rerender({ activeTab: written, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(2);
    const next = commitTabs.mock.calls[1]![0]([written])[0]!;
    expect(next.elements).toEqual([]);
    expect(articlesOf(next).a!.blocks).toEqual(blocks);
    // Once only: a later close leaves the page alone.
    rerender({ activeTab: written, openNoteId: id });
    rerender({ activeTab: written, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(2);
  });

  it('stays once it holds a comment', () => {
    const { id, written, commitTabs, rerender } = putOne();
    rerender({ activeTab: written, openNoteId: id });
    const talked = {
      ...written,
      elements: written.elements.map((e) => ({
        ...e,
        commentThread: {
          comments: [
            { id: 'c', text: 'Sure?', createdAt: 1, authorName: 'Sam', authorColor: '#000' },
          ],
          resolved: false,
        },
      })),
    } as Tab;
    rerender({ activeTab: talked, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(1);
  });

  it('waits until its thread or dialog has opened', () => {
    const { written, commitTabs, rerender } = putOne();
    rerender({ activeTab: written, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(1);
  });

  it('goes when the Assign Action dialog is cancelled with no one assigned', () => {
    const { id, written, commitTabs, openNote, rerender } = putOne('action');
    expect(openNote).toHaveBeenCalledWith(id, 'action');
    rerender({ activeTab: written, openNoteId: id });
    rerender({ activeTab: written, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(2);
    const next = commitTabs.mock.calls[1]![0]([written])[0]!;
    expect(next.elements).toEqual([]);
    expect(articlesOf(next).a!.blocks).toEqual(blocks);
  });

  it('drops the first too when a second note opens over its empty thread, once both are left', () => {
    const { id, written, commitTabs, view, rerender } = putOne();
    rerender({ activeTab: written, openNoteId: id });
    act(() => void view.addReadingNote('a', 'comment'));
    const second = String(handle.markNote.mock.calls[1]![0]);
    expect(second).not.toBe(id);
    const both = commitTabs.mock.calls[1]![0]([written])[0]!;
    // The thread moves on to the second note: the first, holding nothing, goes then.
    rerender({ activeTab: both, openNoteId: second });
    expect(commitTabs).toHaveBeenCalledTimes(3);
    const firstGone = commitTabs.mock.calls[2]![0]([both])[0]!;
    expect(firstGone.elements.map((e) => e.id)).toEqual([second]);
    rerender({ activeTab: firstGone, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(4);
    expect(commitTabs.mock.calls[3]![0]([firstGone])[0]!.elements).toEqual([]);
  });

  it('drops it from its own page when another page is open by the time it is left', () => {
    const { id, written, commitTabs, rerender } = putOne();
    rerender({ activeTab: written, openNoteId: id });
    const other = { ...page(), id: 'other' };
    rerender({ activeTab: other, openNoteId: null });
    expect(commitTabs).toHaveBeenCalledTimes(2);
    const [mine, theirs] = commitTabs.mock.calls[1]![0]([written, other]);
    expect(mine!.elements).toEqual([]);
    expect(theirs).toBe(other);
    // A tab list with no change to make is handed back as it was.
    const untouched = [other];
    expect(commitTabs.mock.calls[1]![0](untouched)).toBe(untouched);
  });
});
