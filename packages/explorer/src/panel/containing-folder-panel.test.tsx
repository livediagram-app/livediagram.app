// Open Containing Folder in an editor's Explorer panel (liveworkspace/docs/specs/004-index/one-explorer.md "Open
// Containing Folder"): the place opens in the panel's own pane, never the site, with the item's row marked; the row is
// hidden where the pane shows that place already.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { ExplorerPanel } from './ExplorerPanel';
import type { ThisBrowserItem } from '../this-browser';

const specs: Folder = {
  id: 'f1',
  name: 'Specs',
  parentId: null,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
};
const ROW = 'Open Containing Folder';

function panel() {
  const onOpenExplorer = vi.fn();
  const items = [
    makeItem(1, { folderId: 'f1', lastOpenedAt: 5_000_000 }),
    makeItem(2, { folderId: 'f1', lastOpenedAt: 4_000_000 }),
  ];
  render(
    <ExplorerPanel
      app="liveplanner"
      client={createFakeIndex({ items, folders: [specs] }).client}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={vi.fn()}
      onOpenExplorer={onOpenExplorer}
      viewerId="user_me"
    />,
  );
  return onOpenExplorer;
}

describe("Open Containing Folder in the editors' panel", () => {
  beforeEach(() => localStorage.clear());

  it("opens the item's folder in the pane from Home's Recent and marks its row", async () => {
    const onOpenExplorer = panel();
    const recent = await screen.findByRole('list', { name: 'Recent' });
    fireEvent.click(within(recent).getAllByRole('button', { name: 'Menu for Item 1' })[0]!);
    const menu = await screen.findByRole('menu', { name: 'Actions for Item 1' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: ROW }));
    const marked = () =>
      document.querySelector('[data-explorer-panel] [data-item-row="item-1"][data-arrived]');
    await waitFor(() => expect(marked()).toBeTruthy());
    expect(marked()!.getAttribute('aria-current')).toBe('true');
    expect(await screen.findByRole('list', { name: 'Specs' })).toBeTruthy();
    expect(onOpenExplorer).not.toHaveBeenCalled();

    // In that folder now, its rows offer it no more.
    fireEvent.click(screen.getAllByRole('button', { name: 'Menu for Item 2' })[0]!);
    const again = await screen.findByRole('menu', { name: 'Actions for Item 2' });
    expect(within(again).getByRole('menuitem', { name: 'Open' })).toBeTruthy();
    expect(within(again).queryByRole('menuitem', { name: ROW })).toBeNull();
  });

  it('opens Offline in the pane for an item kept in this browser, and hides the row there', async () => {
    const local: ThisBrowserItem = {
      id: 'local-1',
      title: 'Local 1',
      createdAt: 1_000,
      updatedAt: 2_000,
      lastOpenedAt: Date.now() - 60_000,
      trashedAt: null,
      folderId: 'lf1',
    };
    render(
      <ExplorerPanel
        app="liveplanner"
        client={createFakeIndex({ items: [] }).client}
        itemHref={(item) => `/project/${item.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        currentId="local-1"
        thisBrowser={{ items: [local], itemHref: (item) => `/project/${item.id}` }}
      />,
    );
    const current = async () => {
      // The open item's own card, at the rail's head.
      fireEvent.click(await screen.findByRole('button', { name: 'Plan menu' }));
      return screen.findByRole('menu', { name: 'Actions for Local 1' });
    };
    fireEvent.click(within(await current()).getByRole('menuitem', { name: ROW }));
    await waitFor(() =>
      expect(
        document.querySelector('[data-this-browser-row="local-1"][data-arrived]'),
      ).toBeTruthy(),
    );
    // Offline is the panel's one list: its local folder is no place of its own there.
    const menu = await current();
    expect(within(menu).getByRole('menuitem', { name: 'Open' })).toBeTruthy();
    expect(within(menu).queryByRole('menuitem', { name: ROW })).toBeNull();
  });
});
