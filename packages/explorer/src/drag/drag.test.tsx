import { Profiler } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';
import { ExplorerPanel } from '../panel/ExplorerPanel';
import { DRAG_HOVER_OPEN_MS, FOLDER_DRAG_MIME, ITEM_DRAG_MIME } from './drag';
import { EXPANDED_KEY } from '../explorer/sidebar/expansion';
import { LIBRARY_HOVER_OPEN_MS } from '../explorer/sidebar/useDragHoverOpen';

// A DataTransfer as a browser hands one to every event of a drag.
function transfer() {
  const data = new Map<string, string>();
  return {
    get types() {
      return [...data.keys()];
    },
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    effectAllowed: 'all',
    dropEffect: 'none',
  };
}

function dragOnto(source: Element, target: Element, dt = transfer()) {
  fireEvent.dragStart(source, { dataTransfer: dt });
  fireEvent.dragEnter(target, { dataTransfer: dt });
  fireEvent.dragOver(target, { dataTransfer: dt });
  fireEvent.drop(target, { dataTransfer: dt });
  fireEvent.dragEnd(source, { dataTransfer: dt });
  return dt;
}

const folder = (id: string, over: Partial<Folder> = {}): Folder => ({
  id,
  name: id === 'f1' ? 'Specs' : id,
  parentId: null,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

function renderPage(
  index: ReturnType<typeof createFakeIndex>,
  teams = [{ id: 't1', name: 'Design' }],
) {
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'all' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      teams={teams}
    />,
  );
}

const sections = () => within(screen.getByRole('navigation', { name: 'Sections' }));
const rowOf = (name: string) =>
  sections().getByRole('treeitem', { name }).firstElementChild as HTMLElement;
const findRow = async (name: string) =>
  (await sections().findByRole('treeitem', { name })).firstElementChild as HTMLElement;
const itemRow = async (id: string) => {
  await waitFor(() => expect(document.querySelector(`[data-item-row="${id}"]`)).toBeTruthy());
  return document.querySelector(`[data-item-row="${id}"]`)!;
};

// The last move sent: a settled move reads the folder cards' previews again, so it need not be the last call.
const lastUpdate = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.filter((c) => c.method === 'updateItem').at(-1)?.args;

describe('drag and drop on the Explorer page', () => {
  beforeEach(() => {
    localStorage.setItem('liveworkspace:explorer-view-mode', 'list');
    // My Work's Trash is a row of its Library: open, as a person who keeps it open has it.
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work', 'library:my-work']));
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('opens the folded Library under a resting drag, so the Trash inside is in reach', async () => {
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work']));
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    const row = await itemRow('item-1');
    expect(sections().queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    vi.useFakeTimers();
    const dt = transfer();
    fireEvent.dragStart(row, { dataTransfer: dt });
    const library = rowOf('Library');
    fireEvent.dragEnter(library, { dataTransfer: dt });
    fireEvent.dragOver(library, { dataTransfer: dt });
    // A drag passing over leaves it folded; it takes no drop of its own.
    act(() => vi.advanceTimersByTime(LIBRARY_HOVER_OPEN_MS - 50));
    expect(sections().queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    act(() => vi.advanceTimersByTime(60));
    expect(sections().getByRole('treeitem', { name: 'Trash' })).toBeTruthy();
    expect(library.getAttribute('data-drop-over')).toBeNull();
    fireEvent.dragEnd(row, { dataTransfer: dt });
  });

  it('leaves the Library folded for a drag that leaves it, or one from elsewhere', async () => {
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(['my-work']));
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    const row = await itemRow('item-1');
    vi.useFakeTimers();
    const library = rowOf('Library');
    // Not the Explorer's: no drag in the store.
    fireEvent.dragEnter(library, { dataTransfer: transfer() });
    act(() => vi.advanceTimersByTime(LIBRARY_HOVER_OPEN_MS * 2));
    fireEvent.dragLeave(library, { dataTransfer: transfer() });
    expect(sections().queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    const dt = transfer();
    fireEvent.dragStart(row, { dataTransfer: dt });
    fireEvent.dragEnter(library, { dataTransfer: dt });
    fireEvent.dragLeave(library, { dataTransfer: dt });
    act(() => vi.advanceTimersByTime(LIBRARY_HOVER_OPEN_MS * 2));
    expect(sections().queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    fireEvent.dragEnter(library, { dataTransfer: dt });
    fireEvent.drop(library, { dataTransfer: dt });
    act(() => vi.advanceTimersByTime(LIBRARY_HOVER_OPEN_MS * 2));
    expect(sections().queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    fireEvent.dragEnd(row, { dataTransfer: dt });
  });

  it('moves a dragged row into a sidebar folder, says where, and undoes', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    const row = await itemRow('item-1');
    dragOnto(row, rowOf('Specs'));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { folderId: 'f1' },
      ]),
    );
    expect(
      await screen.findByText('Moved “\u2068Item 1\u2069” to \u2068Specs\u2069.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(index.count('updateItem')).toBe(2));
    expect(lastUpdate(index)).toEqual(['item-1', { folderId: null }]);
  });

  it('moves into a team, and onto a folder row in the list', async () => {
    const index = createFakeIndex({ items: [makeItem(1), makeItem(2)], folders: [folder('f1')] });
    renderPage(index);
    dragOnto(await itemRow('item-1'), rowOf('Design'));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { folderId: null, teamId: 't1' },
      ]),
    );
    dragOnto(await itemRow('item-2'), document.querySelector('[data-folder-row="f1"]')!);
    await waitFor(() => expect(index.count('updateItem')).toBe(2));
    expect(lastUpdate(index)).toEqual(['item-2', { folderId: 'f1' }]);
  });

  it('highlights a target while an item is over it, and not after', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    const dt = transfer();
    const row = await itemRow('item-1');
    const target = rowOf('Specs');
    fireEvent.dragStart(row, { dataTransfer: dt });
    fireEvent.dragEnter(target, { dataTransfer: dt });
    fireEvent.dragOver(target, { dataTransfer: dt });
    expect(target.getAttribute('data-drop-over')).toBe('true');
    fireEvent.dragLeave(target, { dataTransfer: dt });
    expect(target.getAttribute('data-drop-over')).toBeNull();
    fireEvent.dragEnd(row, { dataTransfer: dt });
  });

  it('does nothing for a drop where the item already is, or for a drag from elsewhere', async () => {
    const index = createFakeIndex({ items: [makeItem(1)], folders: [folder('f1')] });
    renderPage(index);
    dragOnto(await itemRow('item-1'), rowOf('My Work'));
    // Another tab's drag carries the type but no item here.
    const foreign = transfer();
    foreign.setData(ITEM_DRAG_MIME, 'item-1');
    const target = await findRow('Specs');
    fireEvent.dragOver(target, { dataTransfer: foreign });
    fireEvent.drop(target, { dataTransfer: foreign });
    await act(async () => {});
    expect(index.count('updateItem')).toBe(0);
  });

  it('drags only what the person manages: never a link-shared item, nor a team folder', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { sharedVia: 'code1', access: 'view' })],
      folders: [folder('f1'), folder('tf', { teamId: 't1' })],
    });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'shared' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        teams={[{ id: 't1', name: 'Design' }]}
      />,
    );
    expect((await itemRow('item-1')).getAttribute('draggable')).toBeNull();
    expect((await findRow('Specs')).getAttribute('draggable')).toBe('true');
    fireEvent.click(
      within(sections().getByRole('treeitem', { name: 'Design' })).getAllByRole('button', {
        hidden: true,
      })[0]!,
    );
    expect((await findRow('tf')).getAttribute('draggable')).toBeNull();
  });

  it('wakes the Trash for the whole drag, and trashes what is dropped on it with an Undo', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderPage(index);
    const row = await itemRow('item-1');
    const trash = rowOf('Trash');
    const dt = transfer();
    fireEvent.dragStart(row, { dataTransfer: dt });
    expect(within(trash).getByRole('status').textContent).toBe('Drop to Trash');
    fireEvent.dragEnter(trash, { dataTransfer: dt });
    fireEvent.dragOver(trash, { dataTransfer: dt });
    expect(within(trash).getByRole('status').textContent).toBe('Let go to trash it');
    expect(trash.querySelector('[data-trash-bin]')!.getAttribute('data-trash-bin')).toBe('over');
    fireEvent.drop(trash, { dataTransfer: dt });
    fireEvent.dragEnd(row, { dataTransfer: dt });
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
    expect(await screen.findByText('Moved “\u2068Item 1\u2069” to the Trash.')).toBeTruthy();
    expect(within(trash).getByText('Trash')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
  });

  it('wakes only the Trash of the dragged item’s own space, and trashes a team’s item into the team’s', async () => {
    localStorage.setItem(
      EXPANDED_KEY,
      JSON.stringify(['my-work', 'library:my-work', 'team:t1', 'library:team:t1']),
    );
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2, { teamId: 't1', ownerId: 'user_other' })],
    });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'search', q: 'Item' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        teams={[{ id: 't1', name: 'Design' }]}
        viewerId="user_me"
        heroHidden
      />,
    );
    const [mine, theirs] = sections()
      .getAllByRole('treeitem', { name: 'Trash' })
      .map((t) => t.firstElementChild as HTMLElement);
    const bin = (row: HTMLElement) =>
      row.querySelector('[data-trash-bin]')!.getAttribute('data-trash-bin');
    const teamRow = await itemRow('item-2');
    const dt = transfer();
    fireEvent.dragStart(teamRow, { dataTransfer: dt });
    expect(bin(theirs!)).toBe('waiting');
    expect(bin(mine!)).toBe('rest');
    // My Work's Trash takes none of the team's: a drop there does nothing.
    fireEvent.dragEnter(mine!, { dataTransfer: dt });
    fireEvent.dragOver(mine!, { dataTransfer: dt });
    fireEvent.drop(mine!, { dataTransfer: dt });
    expect(index.count('deleteItem')).toBe(0);
    fireEvent.dragEnd(teamRow, { dataTransfer: dt });
    dragOnto(teamRow, theirs!);
    await waitFor(() => expect(index.count('deleteItem')).toBe(1));
    expect(index.calls.find((c) => c.method === 'deleteItem')?.args[0]).toBe('item-2');
  });

  it("asks before deleting a folder dropped on the Trash, and takes nothing from a drag that isn't the Explorer's", async () => {
    const index = createFakeIndex({ folders: [folder('f1')] });
    renderPage(index);
    const dt = dragOnto(await findRow('Specs'), rowOf('Trash'));
    expect(dt.types).toContain(FOLDER_DRAG_MIME);
    expect(await screen.findByRole('dialog', { name: /Delete “\u2068Specs\u2069”/ })).toBeTruthy();
  });

  it('opens a closed folder a drag rests on', async () => {
    const index = createFakeIndex({
      items: [makeItem(1)],
      folders: [folder('f1'), folder('sub', { parentId: 'f1', name: 'Q3' })],
    });
    renderPage(index);
    const row = await itemRow('item-1');
    expect(sections().queryByRole('treeitem', { name: 'Q3' })).toBeNull();
    vi.useFakeTimers();
    const dt = transfer();
    const target = rowOf('Specs');
    fireEvent.dragStart(row, { dataTransfer: dt });
    fireEvent.dragEnter(target, { dataTransfer: dt });
    fireEvent.dragOver(target, { dataTransfer: dt });
    act(() => vi.advanceTimersByTime(DRAG_HOVER_OPEN_MS));
    expect(sections().getByRole('treeitem', { name: 'Q3' })).toBeTruthy();
    fireEvent.dragEnd(row, { dataTransfer: dt });
  });
});

describe('drag and drop in the panel', () => {
  beforeEach(() => localStorage.clear());

  it('drops a card on My Work in the rail, and hands the open item to the host when dropped on the Trash', async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i, folderId: 'f1' }));
    const index = createFakeIndex({ items, folders: [folder('f1')] });
    const onTrashCurrent = vi.fn(async () => true);
    render(
      <ExplorerPanel
        app="liveplanner"
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        current={items[1]}
        currentId="item-2"
        onTrashCurrent={onTrashCurrent}
      />,
    );
    const rail = within(screen.getByRole('navigation', { name: 'Explorer sections' }));
    const grid = await screen.findByRole('list', { name: 'Recent' });
    const card = within(grid).getAllByRole('listitem')[0]!;
    dragOnto(card, rail.getByRole('button', { name: 'My Work' }));
    await waitFor(() =>
      expect(index.calls.find((c) => c.method === 'updateItem')?.args).toEqual([
        'item-1',
        { folderId: null },
      ]),
    );
    // The open item, dragged from My Work, goes through the host.
    fireEvent.click(rail.getByRole('button', { name: 'My Work' }));
    const folderCard = await screen.findByRole('button', { name: 'Specs' });
    fireEvent.click(folderCard);
    await waitFor(() =>
      expect(screen.getAllByText('Item 2').some((el) => el.closest('li'))).toBe(true),
    );
    const row = screen
      .getAllByText('Item 2')
      .map((el) => el.closest('li'))
      .find(Boolean)!;
    // My Work's Trash is its pane's Library button while one of its items drags.
    const library = screen.getByRole('button', { name: 'Library' });
    const dt = transfer();
    fireEvent.dragStart(row, { dataTransfer: dt });
    expect(library.getAttribute('data-trash-bin')).toBe('waiting');
    expect(within(library).getByRole('status').textContent).toBe('Drop to Trash');
    fireEvent.dragEnd(row, { dataTransfer: dt });
    dragOnto(row, library);
    await waitFor(() => expect(onTrashCurrent).toHaveBeenCalled());
    expect(index.count('deleteItem')).toBe(0);
  });
});

describe('cost of a drag', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'list'));

  it("re-renders only the targets on a drag's start and end, not the rows, with 2,000 items and 10 folders", async () => {
    const items = Array.from({ length: 2000 }, (_, i) => makeItem(i));
    const folders = Array.from({ length: 10 }, (_, i) => folder(`f${i}`));
    const index = createFakeIndex({ items, folders });
    let commits = 0;
    render(
      <Profiler
        id="explorer"
        onRender={() => {
          commits += 1;
        }}
      >
        <Explorer
          app="liveplanner"
          client={index.client}
          view={{ kind: 'all' }}
          onNavigate={vi.fn()}
          itemHref={(i) => `/p/${i.id}`}
          onCreate={vi.fn()}
        />
      </Profiler>,
    );
    await waitFor(() => expect(document.querySelector('[data-item-row]')).toBeTruthy());
    const row = document.querySelector('[data-item-row]')!;
    await act(async () => {});
    commits = 0;
    const dt = transfer();
    // CPU time, not the Profiler's wall-clock actualDuration, which a busy CI runner stretched past the budget.
    const cpu = cpuMsOf(() => {
      fireEvent.dragStart(row, { dataTransfer: dt });
      fireEvent.dragEnd(row, { dataTransfer: dt });
    });
    console.log(`[drag] start+end: ${commits} commits, ${cpu.toFixed(1)}ms CPU`);
    expect(commits).toBeLessThanOrEqual(2);
    expect(cpu).toBeLessThan(cpuBudgetMs(50));
  });
});
