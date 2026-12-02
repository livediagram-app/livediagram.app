// Open Containing Folder (liveworkspace/docs/specs/004-index/one-explorer.md "Open Containing Folder"): the place rule,
// where the row shows and where it is hidden, Editor, Participant and Viewer alike, never for an item reached only
// through a link, and the page opening the place with the item marked, briefly.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveworkspace/index-client';
import { createFakeIndex, madeLater, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { CONTAINING_RING_MS, containingPlace } from './containing-folder';
import { Explorer } from './Explorer';

const ME = { id: 'user_me', teamIds: ['team_1'] };
const TEAMS = [{ id: 'team_1', name: 'Design' }];
const ROW = 'Open Containing Folder';

describe('containingPlace', () => {
  const at = (over: Partial<Item>, viewer = ME) => containingPlace(makeItem(1, over), viewer);

  it("opens a team item's folder in its team, or the team's root", () => {
    expect(at({ teamId: 'team_1', folderId: 'f1' })).toEqual({
      kind: 'team',
      id: 'team_1',
      folderId: 'f1',
    });
    expect(at({ teamId: 'team_1' })).toEqual({ kind: 'team', id: 'team_1' });
  });

  it("opens the person's own folder, or My Work", () => {
    expect(at({ folderId: 'f2' })).toEqual({ kind: 'folder', id: 'f2' });
    expect(at({})).toEqual({ kind: 'all' });
  });

  it('opens Archived for an archived item', () => {
    expect(at({ archivedAt: 5 })).toEqual({ kind: 'archived' });
  });

  it('names no place the person cannot see: another’s My Work, a team they are not in, the Trash', () => {
    expect(at({ ownerId: 'user_other', folderId: 'theirs', sharedVia: 'code1' })).toBeNull();
    expect(at({ teamId: 'team_9', folderId: 'f9', sharedVia: 'code1' })).toBeNull();
    expect(at({ trashedAt: 9 })).toBeNull();
    expect(at({}, { id: null as unknown as string, teamIds: [] })).toBeNull();
  });
});

const openMenu = async (name: string) => {
  fireEvent.click((await screen.findAllByRole('button', { name: `Menu for ${name}` }))[0]!);
  return screen.findByRole('menu', { name: `Actions for ${name}` });
};

function page(items: Item[], view: ExplorerView) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items }).client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      teams={TEAMS}
      heroHidden
    />,
  );
  return onNavigate;
}

// The page as a host runs it: a navigation shows the place it names.
function Host({ items, start }: { items: Item[]; start: ExplorerView }) {
  const [view, setView] = useState(start);
  return (
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items }).client}
      view={view}
      onNavigate={setView}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      teams={TEAMS}
      heroHidden
    />
  );
}

describe('Open Containing Folder on the page', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('liveworkspace:explorer-view-mode', 'list');
  });
  afterEach(() => vi.useRealTimers());

  it.each(['edit', 'participate', 'view'] as const)(
    'is offered to a %s of a team item from Recent, under Open, and opens its folder',
    async (access) => {
      const onNavigate = page(
        [makeItem(1, { teamId: 'team_1', folderId: 'f1', access, lastOpenedAt: 5 })],
        { kind: 'recent' },
      );
      const menu = await openMenu('Item 1');
      const rows = within(menu)
        .getAllByRole('menuitem')
        .map((r) => r.textContent);
      expect(rows.indexOf(ROW)).toBe(rows.indexOf('Open') + 1);
      // It replaced Open Team.
      expect(rows).not.toContain('Open Team');
      fireEvent.click(within(menu).getByRole('menuitem', { name: ROW }));
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 'team_1', folderId: 'f1' },
        '/explorer/team?id=team_1&folder=f1',
      );
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    },
  );

  it('is hidden for an item reached only through a link, whose folder is not the person’s to see', async () => {
    page(
      [
        makeItem(1, {
          ownerId: 'user_other',
          folderId: 'their-folder',
          sharedVia: 'code1',
          access: 'view',
        }),
      ],
      { kind: 'shared' },
    );
    const menu = await openMenu('Item 1');
    expect(within(menu).getByRole('menuitem', { name: 'Open' })).toBeTruthy();
    expect(within(menu).queryByRole('menuitem', { name: ROW })).toBeNull();
  });

  it('is hidden inside the place already', async () => {
    page([makeItem(1)], { kind: 'all' });
    const menu = await openMenu('Item 1');
    expect(within(menu).getByRole('menuitem', { name: 'Open' })).toBeTruthy();
    expect(within(menu).queryByRole('menuitem', { name: ROW })).toBeNull();
  });

  it('is offered for an archived item from Search, and not in Archived itself', async () => {
    const archived = makeItem(1, { archivedAt: 5, title: 'Old plan' });
    const onNavigate = page([archived], { kind: 'search', q: 'Old' });
    let menu = await openMenu('Old plan');
    fireEvent.click(within(menu).getByRole('menuitem', { name: ROW }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'archived' }, '/explorer/archived');
    cleanup();
    page([archived], { kind: 'archived' });
    menu = await openMenu('Old plan');
    expect(within(menu).queryByRole('menuitem', { name: ROW })).toBeNull();
  });

  it('opens My Work from Recent and marks the item there, then lets the ring go', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <Host
        items={[makeItem(1, { lastOpenedAt: 5 }), makeItem(2, { lastOpenedAt: 4 })]}
        start={{ kind: 'recent' }}
      />,
    );
    const menu = await openMenu('Item 1');
    fireEvent.click(within(menu).getByRole('menuitem', { name: ROW }));
    const marked = () => document.querySelector('[data-item-row="item-1"][data-arrived]');
    await waitFor(() => expect(marked()).toBeTruthy());
    expect(marked()!.getAttribute('aria-current')).toBe('true');
    expect(document.querySelector('[data-item-row="item-2"][data-arrived]')).toBeNull();
    // My Work now: the row there offers it no more.
    const again = await openMenu('Item 1');
    expect(within(again).queryByRole('menuitem', { name: ROW })).toBeNull();
    fireEvent.keyDown(again, { key: 'Escape' });
    act(() => {
      vi.advanceTimersByTime(CONTAINING_RING_MS);
    });
    await waitFor(() => expect(marked()).toBeNull());
    expect(document.querySelector('[data-item-row="item-1"]')!.hasAttribute('aria-current')).toBe(
      false,
    );
  });
});

describe('Open Containing Folder on an offline card', () => {
  afterEach(() => localStorage.clear());

  function home(folderId?: string) {
    const onNavigate = vi.fn();
    render(
      <Explorer
        app="liveplanner"
        client={
          createFakeIndex({
            items: [makeItem(99, { lastOpenedAt: Date.now() }), ...madeLater()],
          }).client
        }
        view={{ kind: 'home' }}
        onNavigate={onNavigate}
        itemHref={(item) => `/project/${item.id}`}
        onCreate={() => {}}
        viewerId="user_me"
        heroHidden
        thisBrowser={{
          items: [
            {
              id: 'local-1',
              title: 'Local 1',
              createdAt: 1_000,
              updatedAt: 2_000,
              lastOpenedAt: Date.now() - 60_000,
              trashedAt: null,
              ...(folderId ? { folderId } : {}),
            },
          ],
          itemHref: (item) => `/project/${item.id}`,
        }}
      />,
    );
    return onNavigate;
  }

  it.each([
    ['its local folder', 'lf1', { kind: 'offline', folder: 'lf1' }],
    ['Offline’s root', undefined, { kind: 'offline' }],
  ])('opens %s', async (_, folderId, place) => {
    const onNavigate = home(folderId);
    const selector = '[data-home-dashboard] [data-item-card="local-1"]';
    await waitFor(() => expect(document.querySelector(selector)).toBeTruthy());
    const card = document.querySelector(selector) as HTMLElement;
    fireEvent.click(within(card).getByRole('button', { name: 'Menu for Local 1' }));
    const menu = await screen.findByRole('menu', { name: 'Actions for Local 1' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: ROW }));
    expect(onNavigate.mock.calls[0]![0]).toEqual(place);
  });
});
