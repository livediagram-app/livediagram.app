import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { requestMoveCurrent, useMoveCurrentRequest } from './move-current-request';
import {
  EXPLORER_POPOVER_HEIGHT,
  EXPLORER_POPOVER_WIDTH,
  ExplorerPanel,
  NEW_BUTTON_CHIP,
  NEW_BUTTON_RAIL,
  PANEL_BODY,
  type ExplorerPanelProps,
} from './ExplorerPanel';
import { PANE_CARD_PICTURE } from './pane-parts';
import { panelSectionStorageKey } from './sections';
import type { ThisBrowserHost } from '../explorer/ThisBrowser';
import type { ThisBrowserItem } from '../this-browser';
import { comeBackToPage, leaveReturnClock } from '../data/return-to-tab-testing';
import { hintOf } from '../test/hint';

const itemHref: ExplorerPanelProps['itemHref'] = (item) => `/project/${item.id}`;

function renderPanel(
  index: ReturnType<typeof createFakeIndex>,
  over: Partial<ExplorerPanelProps> = {},
) {
  const onOpenExplorer = vi.fn();
  render(
    <ExplorerPanel
      app="liveplanner"
      client={index.client}
      itemHref={itemHref}
      onCreate={vi.fn()}
      onOpenExplorer={onOpenExplorer}
      {...over}
    />,
  );
  return { onOpenExplorer };
}

const rail = () => screen.getByRole('navigation', { name: 'Explorer sections' });

describe('<ExplorerPanel>', () => {
  beforeEach(() => localStorage.clear());

  it('draws the rail as it always was: New, then Overview, Spaces and More under their titles', () => {
    renderPanel(createFakeIndex({ items: [] }), { teams: [{ id: 't1', name: 'Design' }] });
    const nav = within(rail());
    expect(nav.getByRole('button', { name: /New Plan/ })).toBeTruthy();
    expect(nav.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Overview',
      'Spaces',
      'More',
    ]);
    for (const name of ['Home', 'Inbox', 'Shared With Me', 'My Work', 'Design', 'Archived'])
      expect(nav.getByRole('button', { name })).toBeTruthy();
    // Each space's Library and Trash are in its pane, not on the rail (Work Tracker 1551).
    expect(nav.queryByRole('button', { name: 'Trash' })).toBeNull();
    expect(nav.queryByRole('button', { name: 'Library' })).toBeNull();
  });

  it('gives New the control height, never squeezed: 36 px, 44 px on touch; a chip on a phone', () => {
    renderPanel(createFakeIndex({ items: [] }));
    const desk = within(rail()).getByRole('button', { name: /New Plan/ });
    for (const c of ['shrink-0', 'h-9', 'min-h-9', 'pointer-coarse:h-11', 'w-full'])
      expect(desk.className.split(' ')).toContain(c);
    expect(NEW_BUTTON_RAIL).toContain('pointer-coarse:h-11');
    cleanup();
    renderPanel(createFakeIndex({ items: [] }), { layout: 'sheet', open: true });
    const chip = within(rail()).getByRole('button', { name: 'New' });
    for (const c of ['shrink-0', ...NEW_BUTTON_CHIP.split(' ')])
      expect(chip.className.split(' ')).toContain(c);
    expect(chip.className).not.toContain('w-full');
  });

  it('fills the popover beside a desktop rail, and a phone sheet, never under 18rem', () => {
    renderPanel(createFakeIndex({ items: [] }));
    const side = document.querySelector<HTMLElement>('[data-panel-body="side"]')!;
    expect(side.className).toContain(PANEL_BODY.side);
    expect(PANEL_BODY.side).toContain('flex-1');
    expect(PANEL_BODY.side).toContain('min-h-[18rem]');
    // No fixed cap of its own any more: the host's popover sizes it.
    expect(side.className).not.toMatch(/h-\[min\(/);
    expect(document.querySelector('[data-explorer-panel]')!.className).toContain('flex-1');
    cleanup();
    renderPanel(createFakeIndex({ items: [] }), { layout: 'sheet', open: true });
    expect(document.querySelector('[data-panel-body="sheet"]')!.className).toContain(
      PANEL_BODY.sheet,
    );
  });

  it("leaves the open item out of Home's Recent, from one request", async () => {
    const items = [1, 2, 3].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    const index = createFakeIndex({ items });
    renderPanel(index, { current: items[0], currentId: items[0]!.id });
    const grid = await screen.findByRole('list', { name: 'Recent' });
    const names = within(grid)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names.some((n) => n?.includes(items[0]!.title))).toBe(false);
    expect(index.count('listItems')).toBe(1);
  });

  it('draws Most Used then Recent, each under its own heading with no Jump Back In title, See all on Recent', async () => {
    const items = Array.from({ length: 12 }, (_, i) =>
      makeItem(i + 1, { lastOpenedAt: 5_000_000 - i, ...(i < 6 ? { useOpens: 20 - i } : {}) }),
    );
    const index = createFakeIndex({ items });
    const { onOpenExplorer } = renderPanel(index);
    // The section and its heading draw while it loads (card placeholders, no list): wait for its cards.
    await screen.findByRole('list', { name: 'Most Used' });
    const used = screen.getByRole('region', { name: 'Most Used' });
    const recent = screen.getByRole('region', { name: 'Recent' });
    expect(used.compareDocumentPosition(recent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText('Jump Back In')).toBeNull();
    // Four of each: the four most used, then the four latest opened of the rest (the fifth most used, asked as a
    // spare for the open item and not needed, joins Recent by its last open; the sixth comes back as a recent one).
    const names = (el: HTMLElement) =>
      within(within(el).getByRole('list'))
        .getAllByRole('listitem')
        .map((c) => c.textContent);
    expect(names(used)).toEqual(
      [1, 2, 3, 4].map((k): unknown => expect.stringContaining(`Item ${k}`)),
    );
    expect(names(recent)).toEqual(
      [5, 6, 7, 8].map((k): unknown => expect.stringContaining(`Item ${k}`)),
    );
    // A row of four ends on a full row at three across too.
    for (const el of [used, recent])
      expect(within(el).getByRole('list').className.split(' ')).toContain(
        '@sm:@max-[44rem]:[&>li:nth-child(n+4)]:hidden',
      );
    expect(within(used).queryByRole('link', { name: 'See all' })).toBeNull();
    fireEvent.click(within(recent).getByRole('link', { name: 'See all' }));
    expect(onOpenExplorer).toHaveBeenCalledWith({ kind: 'recent' });
    expect(index.count('listItems')).toBe(1);
    expect(index.calls.find((c) => c.method === 'listItems')!.args[0]).toMatchObject({
      view: 'recent',
      used: 5,
      limit: 14,
    });
  });

  it('keeps Most Used on a full row when the open item is among the most used', async () => {
    const items = Array.from({ length: 12 }, (_, i) =>
      makeItem(i + 1, { lastOpenedAt: 5_000_000 - i, ...(i < 6 ? { useOpens: 20 - i } : {}) }),
    );
    const index = createFakeIndex({ items });
    renderPanel(index, { current: items[0], currentId: items[0]!.id });
    // The section and its heading draw while it loads (card placeholders, no list): wait for its cards.
    await screen.findByRole('list', { name: 'Most Used' });
    const used = screen.getByRole('region', { name: 'Most Used' });
    const names = (el: HTMLElement) =>
      within(within(el).getByRole('list'))
        .getAllByRole('listitem')
        .map((c) => c.textContent);
    // The open item left out first, then cut to four: still a full row of four, two full rows of two.
    expect(names(used)).toEqual(
      [2, 3, 4, 5].map((k): unknown => expect.stringContaining(`Item ${k}`)),
    );
    expect(names(screen.getByRole('region', { name: 'Recent' }))).toEqual(
      [6, 7, 8, 9].map((k): unknown => expect.stringContaining(`Item ${k}`)),
    );
    expect(index.count('listItems')).toBe(1);
  });

  it('leaves Most Used out while nothing is most used, and lets Recent fill two rows of four, the open one left out', async () => {
    // Nothing most used yet: the recent ones must fill all eight, with one to spare for the open item.
    const items = Array.from({ length: 12 }, (_, i) =>
      makeItem(i + 1, { lastOpenedAt: 5_000_000 - i }),
    );
    const index = createFakeIndex({ items });
    renderPanel(index, { current: items[0], currentId: items[0]!.id });
    const grid = await screen.findByRole('list', { name: 'Recent' });
    const cards = within(grid).getAllByRole('listitem');
    expect(cards).toHaveLength(8);
    expect(cards.some((c) => c.textContent?.includes(items[0]!.title))).toBe(false);
    expect(screen.queryByRole('region', { name: 'Most Used' })).toBeNull();
    // Eight are drawn: four across shows them all, two and three across their first six, ending on a full row.
    expect(grid.className.split(' ')).toContain('@max-[44rem]:[&>li:nth-child(n+7)]:hidden');
    expect(index.count('listItems')).toBe(1);
  });

  it('leaves Recent out when Most Used holds everything opened', async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i, useOpens: 3 }));
    renderPanel(createFakeIndex({ items }));
    await screen.findByRole('list', { name: 'Most Used' });
    expect(screen.queryByRole('region', { name: 'Recent' })).toBeNull();
  });

  it('draws each section\u2019s card placeholders under its heading while it loads, and one notice when it fails', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 1 })] });
    index.hold.add('listItems');
    renderPanel(index);
    for (const name of ['Most Used', 'Recent']) {
      const el = await screen.findByRole('region', { name });
      expect(el.querySelectorAll('[data-pane-card-skeleton] > li')).toHaveLength(4);
    }
    index.hold.delete('listItems');
    index.release();
    await screen.findByRole('list', { name: 'Recent' });
    cleanup();
    const down = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 1 })] });
    down.fail.set('listItems', new IndexError(500, 'unknown'));
    renderPanel(down);
    expect((await screen.findByRole('alert')).textContent).toContain('Home could not load.');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Most Used' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Recent' })).toBeNull();
  });

  it('runs its preview cards compact: two across, three from 24rem, four from 44rem', async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    renderPanel(createFakeIndex({ items }));
    const grid = await screen.findByRole('list', { name: 'Recent' });
    const classes = grid.className.split(' ');
    for (const c of ['grid-cols-2', '@sm:grid-cols-3', '@[44rem]:grid-cols-4'])
      expect(classes).toContain(c);
    expect(classes).not.toContain('@[44rem]:grid-cols-3');
  });

  it('gives the rail room beside the pane, and the current card: 15rem wide', () => {
    renderPanel(createFakeIndex({ items: [] }));
    const classes = rail().className.split(' ');
    expect(classes).toContain('w-60');
    expect(classes).not.toContain('w-52');
  });

  it("names one popover size for every editor's panel", () => {
    expect(EXPLORER_POPOVER_WIDTH).toBe('w-[56rem]');
    expect(EXPLORER_POPOVER_HEIGHT).toBe('45rem');
  });

  it('says Nothing else yet when the open item is the only one', async () => {
    const only = makeItem(1, { lastOpenedAt: 5_000_000 });
    renderPanel(createFakeIndex({ items: [only] }), { current: only, currentId: only.id });
    expect(await screen.findByText('Nothing else yet')).toBeTruthy();
    // One empty state for the pane, under no heading.
    expect(screen.queryByRole('heading', { name: 'Recent' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Most Used' })).toBeNull();
  });

  it('says No plans yet once, under no heading, with nothing opened at all', async () => {
    renderPanel(createFakeIndex({ items: [] }));
    expect(await screen.findByText('No plans yet')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Recent' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Most Used' })).toBeNull();
  });

  // Beside a rail the current card heads the rail (owner, 2026-11-16) and the notice spans the top above it.
  it('heads the rail with the current item, the notice spanning the top', () => {
    const item = makeItem(1);
    renderPanel(createFakeIndex({ items: [item] }), {
      current: item,
      notice: <p>Sign in note</p>,
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(rail().contains(card)).toBe(true);
    expect(card.compareDocumentPosition(screen.getByText('Sign in note'))).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  // With nothing above the rail and pane, the popover header's rule is the only one: the body's own rule is drawn only
  // under a top block that holds something.
  // Work Tracker 1028: the card follows the editor's title, a header, collaborator's or agent's rename, with no read.
  it("shows the editor's own title over the copy it read, following each rename without asking the index again", () => {
    const item = makeItem(1, { title: 'Old name' });
    const index = createFakeIndex({ items: [item] });
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      itemHref,
      onCreate: vi.fn(),
      current: item,
      currentId: item.id,
    };
    const { rerender } = render(<ExplorerPanel {...props} currentTitle="Old name" />);
    const card = () => screen.getByRole('region', { name: 'Current plan' });
    expect(within(card()).getByText('Old name')).toBeTruthy();
    rerender(<ExplorerPanel {...props} currentTitle="Renamed in the header" />);
    expect(within(card()).getByText('Renamed in the header')).toBeTruthy();
    expect(within(card()).queryByText('Old name')).toBeNull();
    expect(index.count('getItem')).toBe(0);
    // With no title from the editor, the copy it read.
    rerender(<ExplorerPanel {...props} currentTitle={null} />);
    expect(within(card()).getByText('Old name')).toBeTruthy();
  });

  // Work Tracker 1461: duplicated, then renamed on the Explorer page, the editor still holds the copy's name; the
  // index's newer title wins until the editor's own changes after the read.
  it("shows the index's title over an editor title older than the read, then each rename after it", () => {
    const read = makeItem(1, { title: 'Renamed on the Explorer page' });
    const index = createFakeIndex({ items: [read] });
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      itemHref,
      onCreate: vi.fn(),
      currentId: read.id,
    };
    const card = () => screen.getByRole('region', { name: 'Current plan' });
    const { rerender } = render(
      <ExplorerPanel {...props} current={read} currentTitle="Item 1 (copy)" />,
    );
    expect(within(card()).getByText('Renamed on the Explorer page')).toBeTruthy();
    expect(within(card()).queryByText('Item 1 (copy)')).toBeNull();
    // A collaborator's rename reaching the editor after the read.
    rerender(<ExplorerPanel {...props} current={read} currentTitle="Renamed by a collaborator" />);
    expect(within(card()).getByText('Renamed by a collaborator')).toBeTruthy();
    // The next opening's read is the index's again.
    const again = { ...read, title: 'Renamed in another app' };
    rerender(<ExplorerPanel {...props} current={again} currentTitle="Renamed by a collaborator" />);
    expect(within(card()).getByText('Renamed in another app')).toBeTruthy();
  });

  // Work Tracker 1471: a team item's card draws the host's picture of it, as the read gives it (its team, its version),
  // and the next opening's read draws it at its new version.
  it("draws a team item's preview on the current card, at the version each read gives", () => {
    const read = makeItem(1, { teamId: 'team-1', updatedAt: 100, summary: { empty: false } });
    const index = createFakeIndex({ items: [read] });
    const renderThumbnail: NonNullable<ExplorerPanelProps['renderThumbnail']> = (item, size) => (
      <img
        alt=""
        data-testid="preview"
        data-team={item.teamId ?? ''}
        data-version={item.updatedAt}
        data-size={size}
      />
    );
    const props = {
      app: 'liveplanner' as const,
      client: index.client,
      itemHref,
      onCreate: vi.fn(),
      currentId: read.id,
      renderThumbnail,
      teams: [{ id: 'team-1', name: 'Design' }],
    };
    const { rerender } = render(<ExplorerPanel {...props} current={read} />);
    const card = () => screen.getByRole('region', { name: 'Current plan' });
    const picture = () => within(card()).getByTestId('preview');
    expect(picture().dataset).toMatchObject({ team: 'team-1', version: '100', size: 'card' });
    expect(card().querySelector('[data-current-picture]')?.contains(picture())).toBe(true);
    rerender(<ExplorerPanel {...props} current={{ ...read, updatedAt: 200 }} />);
    expect(picture().dataset.version).toBe('200');
  });

  it("shows the editor's title on an offline item's card ahead of the list", () => {
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: {
        items: [
          {
            id: 'l1',
            title: 'Saved name',
            createdAt: 1,
            updatedAt: 2,
            lastOpenedAt: null,
            trashedAt: null,
          },
        ],
        itemHref: (i) => `/project/${i.id}`,
      },
      currentId: 'l1',
      currentTitle: 'Typed just now',
    });
    expect(
      within(screen.getByRole('region', { name: 'Current plan' })).getByText('Typed just now'),
    ).toBeTruthy();
  });

  it('draws the body’s top rule only under something', () => {
    renderPanel(createFakeIndex({ items: [] }));
    const body = document.querySelector('[data-panel-body]')!;
    expect(body.className).toContain('[:not(:empty)+&]:border-t');
    expect(body.className.split(' ')).not.toContain('border-t');
    expect(body.previousElementSibling?.className).toContain('empty:hidden');
  });

  it('remembers the section picked, per app, and opens Home for the old Library or Trash', async () => {
    const index = createFakeIndex({ items: [] });
    renderPanel(index);
    fireEvent.click(within(rail()).getByRole('button', { name: 'Archived' }));
    expect(localStorage.getItem(panelSectionStorageKey('liveplanner'))).toBe('archived');
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 3, name: 'Archived' })).toBeTruthy(),
    );
    cleanup();
    localStorage.setItem(panelSectionStorageKey('liveplanner'), 'trash');
    renderPanel(index);
    expect(screen.getByRole('heading', { level: 3, name: 'Home' })).toBeTruthy();
  });

  it("deletes from a space's Trash in the Explorer page's words: Delete Forever, the same confirmation", async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1, { trashedAt: Date.now(), trashReason: 'deleted' }),
        makeItem(2, { trashedAt: Date.now(), trashReason: 'deleted', teamId: 't1' }),
      ],
    });
    renderPanel(index, { teams: [{ id: 't1', name: 'Design' }] });
    fireEvent.click(within(rail()).getByRole('button', { name: 'My Work' }));
    // The space's Library, from its pane's header: its Trash is its one tab here, under a back bar to the space.
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    expect(await screen.findByText('Item 1')).toBeTruthy();
    // My Work's alone: the team's is in the team's.
    expect(screen.queryByText('Item 2')).toBeNull();
    expect(index.calls.find((c) => c.method === 'listTrash')?.args[0]).toMatchObject({
      team: 'personal',
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Forever' }));
    const confirm = screen.getByRole('dialog');
    expect(within(confirm).getByRole('heading').textContent).toBe(
      'Delete “\u2068Item 1\u2069” for good?',
    );
    expect(within(confirm).getByText('This cannot be undone.')).toBeTruthy();
  });

  it("opens a phone's sheet on Home and remembers nothing", () => {
    localStorage.setItem(panelSectionStorageKey('liveplanner'), 'trash');
    renderPanel(createFakeIndex({ items: [] }), { layout: 'sheet', open: true });
    expect(screen.getByRole('heading', { level: 3, name: 'Home' })).toBeTruthy();
  });

  it("hands the open item's Delete to the host, and trashes any other itself", async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    const index = createFakeIndex({ items });
    const onTrashCurrent = vi.fn(async () => true);
    renderPanel(index, { current: items[0], currentId: items[0]!.id, onTrashCurrent });
    fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete/ }));
    await waitFor(() => expect(onTrashCurrent).toHaveBeenCalledWith(items[0]));
    expect(index.count('deleteItem')).toBe(0);
  });

  // Archived is closed (one-explorer.md "Archiving the open item"): the open item, once archived, is the host's to
  // leave, and the panel says nothing; any other item stays here with the usual toast.
  describe('archiving the open item', () => {
    const setup = () => {
      const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
      const index = createFakeIndex({ items });
      const onArchivedCurrent = vi.fn();
      renderPanel(index, {
        current: items[0],
        currentId: items[0]!.id,
        viewerId: 'user_me',
        onArchivedCurrent,
      });
      return { index, onArchivedCurrent };
    };

    it('hands the open item to the host once archived from its menu, saying nothing here', async () => {
      const { index, onArchivedCurrent } = setup();
      fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
      await waitFor(() =>
        expect(onArchivedCurrent).toHaveBeenCalledWith(expect.objectContaining({ id: 'item-1' })),
      );
      expect(index.count('archiveItem')).toBe(1);
      expect(screen.queryByText('Moved “\u2068Item 1\u2069” to Archived.')).toBeNull();
    });

    it("hands it over from Change Folder's Archived too", async () => {
      const { index, onArchivedCurrent } = setup();
      fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Change Folder' }));
      const move = await screen.findByRole('dialog', { name: 'Move to folder' });
      fireEvent.click(within(move).getByRole('button', { name: /Choose a Space/ }));
      fireEvent.click(within(move).getByRole('button', { name: /Archived/ }));
      fireEvent.click(within(move).getByRole('button', { name: 'Move Here' }));
      await waitFor(() => expect(index.count('archiveItem')).toBe(1));
      await waitFor(() => expect(onArchivedCurrent).toHaveBeenCalledTimes(1));
    });

    it('keeps any other item here, with the toast', async () => {
      const { index, onArchivedCurrent } = setup();
      fireEvent.click(within(rail()).getByRole('button', { name: 'My Work' }));
      fireEvent.click((await screen.findAllByRole('button', { name: 'Menu for Item 2' }))[0]!);
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
      await waitFor(() => expect(index.count('archiveItem')).toBe(1));
      expect(await screen.findByText('Moved “\u2068Item 2\u2069” to Archived.')).toBeTruthy();
      expect(onArchivedCurrent).not.toHaveBeenCalled();
    });

    it('says it here when the host takes none', async () => {
      const items = [makeItem(1, { lastOpenedAt: 5_000_000 })];
      const index = createFakeIndex({ items });
      renderPanel(index, { current: items[0], currentId: items[0]!.id, viewerId: 'user_me' });
      fireEvent.click(screen.getByRole('button', { name: 'Plan menu' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
      expect(await screen.findByText('Moved “\u2068Item 1\u2069” to Archived.')).toBeTruthy();
    });
  });

  // AA for its small text: the unpressed option sits on the group's slate-100, where slate-500 read 4.3:1.
  it("reads the app filter's unpressed option at AA on its slate-100 group", () => {
    renderPanel(createFakeIndex({ items: [] }));
    const group = screen.getByRole('group', { name: 'Show' });
    expect(group.className.split(' ')).toContain('bg-slate-100');
    for (const option of within(group).getAllByRole('button')) {
      if (option.getAttribute('aria-pressed') === 'true') continue;
      expect(option.className.split(' ')).not.toContain('text-slate-500');
      expect(option.className.split(' ')).toContain('text-slate-600');
    }
  });

  it('has no Open Page: every section stays in the panel', () => {
    renderPanel(createFakeIndex({ items: [] }), { teams: [{ id: 't1', name: 'Design' }] });
    for (const name of ['Home', 'My Work', 'Design', 'Archived']) {
      fireEvent.click(within(rail()).getByRole('button', { name }));
      expect(screen.queryByRole('link', { name: /Open Page/ })).toBeNull();
      expect(screen.queryByText('Open Page')).toBeNull();
    }
  });

  it('offers New Folder as a named glyph, beside the name of the view in full', async () => {
    const index = createFakeIndex({ items: [] });
    renderPanel(index);
    fireEvent.click(within(rail()).getByRole('button', { name: 'My Work' }));
    const heading = screen.getByRole('heading', { level: 3, name: 'My Work' });
    // Wraps rather than truncates: the name is never cut to "M…".
    expect(heading.className).not.toMatch(/\btruncate\b/);
    const button = screen.getByRole('button', { name: 'New Folder' });
    // A glyph alone: the name is its label (and its tooltip), never words beside it.
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')).toBeTruthy();
    fireEvent.click(button);
    await waitFor(() => expect(index.count('createFolder')).toBe(1));
    // Named as every other way of making one names it (menus.tsx, the Explorer's own button).
    expect(index.calls.find((c) => c.method === 'createFolder')?.args[0]).toMatchObject({
      name: 'New Folder',
    });
  });

  it("names New Folder New Subfolder inside a folder, and the team's Members is a glyph too", () => {
    renderPanel(createFakeIndex({ items: [] }), {
      teams: [{ id: 't1', name: 'A team with a long name of its own' }],
      teamsHost: {} as never,
    });
    fireEvent.click(
      within(rail()).getByRole('button', { name: 'A team with a long name of its own' }),
    );
    expect(
      screen.getByRole('heading', { level: 3, name: 'A team with a long name of its own' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New Folder' }).textContent).toBe('');
    expect(screen.getByRole('button', { name: 'Members' }).textContent).toBe('');
  });

  it("offers My Work's own menu, the sidebar's, with Use as Default for…", async () => {
    renderPanel(createFakeIndex({ items: [] }));
    fireEvent.click(within(rail()).getByRole('button', { name: 'My Work' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menu for My Work' }));
    const menu = await screen.findByRole('menu', { name: 'Actions for My Work' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent),
    ).toEqual(['Open', 'New Folder', 'Use as Default for…']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Use as Default for/ }));
    expect(await screen.findByRole('dialog', { name: /Default/ })).toBeTruthy();
  });

  it("opens the same menu from a right-click on the rail's My Work", async () => {
    renderPanel(createFakeIndex({ items: [] }));
    fireEvent.contextMenu(within(rail()).getByRole('button', { name: 'My Work' }));
    expect(await screen.findByRole('menu', { name: 'Actions for My Work' })).toBeTruthy();
    fireEvent.contextMenu(within(rail()).getByRole('button', { name: 'Archived' }));
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });
});

describe("the panel's Offline", () => {
  beforeEach(() => localStorage.clear());

  const local = (
    id: string,
    title: string,
    extra: Partial<ThisBrowserItem> = {},
  ): ThisBrowserItem => ({
    id,
    title,
    createdAt: 1,
    updatedAt: 2,
    lastOpenedAt: null,
    trashedAt: null,
    ...extra,
  });

  const host = (over: Partial<ThisBrowserHost> = {}): ThisBrowserHost => ({
    items: [
      local('l1', 'Kept here'),
      local('l2', 'Also here'),
      local('l3', 'Gone', { trashedAt: 5 }),
    ],
    itemHref: (item) => `/project/${item.id}`,
    ...over,
  });

  it('is on the rail with its count while this browser keeps any, and not otherwise', () => {
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host() });
    const entry = within(rail()).getByRole('button', { name: 'Offline (2)' });
    expect(entry.textContent).toContain('2');
    cleanup();
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host({ items: [] }) });
    expect(within(rail()).queryByRole('button', { name: /Offline/ })).toBeNull();
    cleanup();
    renderPanel(createFakeIndex({ items: [] }));
    expect(within(rail()).queryByRole('button', { name: /Offline/ })).toBeNull();
  });

  it('opens its pane in place, listing the live ones, each opening in the editor', () => {
    const open = vi.fn();
    const { onOpenExplorer } = renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host({ open }),
    });
    fireEvent.click(within(rail()).getByRole('button', { name: 'Offline (2)' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Offline' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Offline' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).queryByText('Gone')).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Kept here' }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    // Never a link out of the editor: the Explorer page is not asked for.
    expect(onOpenExplorer).not.toHaveBeenCalled();
    // Offline holds only this app's items: no app filter.
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
  });

  it('syncs one in place for a person signed in, and deletes one after asking', async () => {
    const sync = vi.fn();
    const remove = vi.fn();
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host({ sync, remove }) });
    fireEvent.click(within(rail()).getByRole('button', { name: 'Offline (2)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sync Plan: Kept here' }));
    expect(sync).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Also here' }));
    expect(remove).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', { name: /Delete this plan/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 'l2' }));
  });

  it('offers neither Sync nor Delete where the host gives none (a guest)', () => {
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host() });
    fireEvent.click(within(rail()).getByRole('button', { name: 'Offline (2)' }));
    expect(screen.queryByRole('button', { name: /^Sync/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
  });

  it('hands the open one to the host once archived from its Current card, saying nothing here', async () => {
    const onArchivedCurrent = vi.fn();
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host(),
      current: null,
      currentId: 'l1',
      onArchivedCurrent,
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: /menu/i }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Archived' }));
    expect(onArchivedCurrent).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    expect(screen.queryByText('Moved “\u2068Kept here\u2069” to Archived.')).toBeNull();
  });

  it('draws the Current card from Offline when the index has none for the open item', () => {
    const index = createFakeIndex({ items: [] });
    renderPanel(index, { thisBrowser: host(), current: null, currentId: 'l1' });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(card.getAttribute('data-current-item')).toBe('this-browser');
    expect(within(card).getByText('Kept here')).toBeTruthy();
    expect(within(card).getByText('Offline')).toBeTruthy();
    expect(within(card).getByText(/^Updated /)).toBeTruthy();
  });

  it("prefers the index's copy, and draws no card for an item neither holds", () => {
    const item = makeItem(1);
    renderPanel(createFakeIndex({ items: [item] }), {
      thisBrowser: host(),
      current: item,
      currentId: item.id,
    });
    expect(
      screen.getByRole('region', { name: 'Current plan' }).getAttribute('data-current-item'),
    ).toBe('index');
    cleanup();
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host(), currentId: 'nowhere' });
    expect(screen.queryByRole('region', { name: 'Current plan' })).toBeNull();
    cleanup();
    // A trashed one is not open-able: no card.
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host(), currentId: 'l3' });
    expect(screen.queryByRole('region', { name: 'Current plan' })).toBeNull();
  });

  it("renames an offline item through the editor's own rename, never the index", () => {
    const index = createFakeIndex({ items: [] });
    const onRenameCurrent = vi.fn();
    renderPanel(index, { thisBrowser: host(), currentId: 'l1', onRenameCurrent });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: 'Rename Kept here' }));
    const input = within(card).getByRole('textbox', { name: 'Rename Kept here' });
    fireEvent.change(input, { target: { value: 'Kept and renamed' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRenameCurrent).toHaveBeenCalledWith('Kept and renamed');
    expect(index.count('updateItem')).toBe(0);
  });

  // one-explorer.md "Rename from the search": the editors' Rename <Kind> command.
  describe('the rename request', () => {
    it("opens the index card's name field, focused with the name selected, once per request", () => {
      const item = makeItem(1, { title: 'Roadmap' });
      const index = createFakeIndex({ items: [item] });
      const onRenameCurrentHandled = vi.fn();
      const props = {
        app: 'liveplanner' as const,
        client: index.client,
        itemHref,
        onCreate: vi.fn(),
        current: item,
        currentId: item.id,
        onRenameCurrentHandled,
      };
      const { rerender } = render(<ExplorerPanel {...props} renameCurrentRequest={0} />);
      const card = () => screen.getByRole('region', { name: 'Current plan' });
      expect(within(card()).queryByRole('textbox')).toBeNull();
      rerender(<ExplorerPanel {...props} renameCurrentRequest={1} />);
      const input = within(card()).getByRole<HTMLInputElement>('textbox', {
        name: 'Rename Roadmap',
      });
      expect(document.activeElement).toBe(input);
      expect([input.selectionStart, input.selectionEnd]).toEqual([0, 'Roadmap'.length]);
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
      // Escape ends it; the host's cleared request (0) asks nothing more.
      fireEvent.keyDown(input, { key: 'Escape' });
      rerender(<ExplorerPanel {...props} renameCurrentRequest={0} />);
      expect(within(card()).queryByRole('textbox')).toBeNull();
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
    });

    it('takes a request already waiting when the panel mounts (its code was still loading)', () => {
      const onRenameCurrent = vi.fn();
      const onRenameCurrentHandled = vi.fn();
      renderPanel(createFakeIndex({ items: [] }), {
        thisBrowser: host(),
        currentId: 'l1',
        onRenameCurrent,
        renameCurrentRequest: 4,
        onRenameCurrentHandled,
      });
      const card = screen.getByRole('region', { name: 'Current plan' });
      const input = within(card).getByRole('textbox', { name: 'Rename Kept here' });
      expect(document.activeElement).toBe(input);
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
      fireEvent.change(input, { target: { value: 'Kept, renamed from search' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(onRenameCurrent).toHaveBeenCalledWith('Kept, renamed from search');
    });

    it('opens no field for someone who may not rename it, and still ends the request', () => {
      const item = makeItem(1, { title: 'Read only', access: 'view' });
      const onRenameCurrentHandled = vi.fn();
      renderPanel(createFakeIndex({ items: [item] }), {
        current: item,
        currentId: item.id,
        renameCurrentRequest: 1,
        onRenameCurrentHandled,
      });
      const card = screen.getByRole('region', { name: 'Current plan' });
      expect(within(card).queryByRole('textbox')).toBeNull();
      expect(onRenameCurrentHandled).toHaveBeenCalledTimes(1);
    });
  });

  // The Share legend's Team stop (move-current-request): Change Folder on the open item, as its menu's.
  describe('move request', () => {
    function Pending({ seen }: { seen: (n: number) => void }) {
      seen(useMoveCurrentRequest());
      return null;
    }

    it('opens Change Folder on the current item and ends the ask', async () => {
      const item = makeItem(1, { title: 'Roadmap' });
      requestMoveCurrent();
      renderPanel(createFakeIndex({ items: [item] }), { current: item, currentId: item.id });
      expect(await screen.findByRole('dialog', { name: 'Move to folder' })).toBeTruthy();
      const seen = vi.fn();
      render(<Pending seen={seen} />);
      expect(seen).toHaveBeenLastCalledWith(0);
    });

    it('opens nothing for someone who may not move it, and still ends the ask', () => {
      const item = makeItem(1, { title: 'Read only', access: 'view' });
      requestMoveCurrent();
      renderPanel(createFakeIndex({ items: [item] }), { current: item, currentId: item.id });
      expect(screen.queryByRole('dialog', { name: 'Move to folder' })).toBeNull();
      const seen = vi.fn();
      render(<Pending seen={seen} />);
      expect(seen).toHaveBeenLastCalledWith(0);
    });
  });

  it("gives an offline item Offline's menu: Sync in place, Delete after asking", async () => {
    const sync = vi.fn();
    const remove = vi.fn();
    const index = createFakeIndex({ items: [] });
    renderPanel(index, { thisBrowser: host({ sync, remove }), currentId: 'l1' });
    const card = screen.getByRole('region', { name: 'Current plan' });
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Sync Plan/ }));
    expect(sync).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete Plan/ }));
    const dialog = await screen.findByRole('dialog', { name: /Delete this plan/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    expect(index.count('deleteItem')).toBe(0);
  });

  // Work Tracker 1165: the card for an offline current item, whatever the index said and before the list has it.
  it('draws an offline current item from Offline with its Offline pill, over a copy the index read before', () => {
    const item = makeItem(1, { id: 'l1', title: 'Index copy' });
    renderPanel(createFakeIndex({ items: [item] }), {
      thisBrowser: host(),
      current: item,
      currentId: 'l1',
      currentOffline: true,
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(card.getAttribute('data-current-item')).toBe('this-browser');
    expect(within(card).getByText('Kept here')).toBeTruthy();
    expect(within(card).getByText('Offline')).toBeTruthy();
  });

  it("draws a fresh offline item the list has not heard of from the editor's title, with Offline's menu", async () => {
    const sync = vi.fn();
    const index = createFakeIndex({ items: [] });
    renderPanel(index, {
      thisBrowser: host({ sync }),
      currentId: 'fresh',
      currentOffline: true,
      currentTitle: 'Untitled Plan',
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    expect(card.getAttribute('data-current-item')).toBe('this-browser');
    expect(within(card).getByText('Untitled Plan')).toBeTruthy();
    expect(within(card).getByText('Offline')).toBeTruthy();
    expect(within(card).getByText('Updated just now')).toBeTruthy();
    // Its actions are Offline's, so nothing goes to the index.
    fireEvent.click(within(card).getByRole('button', { name: 'Plan menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Sync Plan/ }));
    expect(sync).toHaveBeenCalledWith(expect.objectContaining({ id: 'fresh' }));
    expect(index.count('updateItem')).toBe(0);
    cleanup();
    // Not local in the editor's word, and neither holds it: no card, as before.
    renderPanel(createFakeIndex({ items: [] }), { thisBrowser: host(), currentId: 'fresh' });
    expect(screen.queryByRole('region', { name: 'Current plan' })).toBeNull();
  });

  it('drops the card picture when the rail would scroll, its pill moving beside "Updated" (Work Tracker 1205)', () => {
    // A rail taller in content (100 px) than its room (jsdom's clientHeight, 0): it goes tight.
    class Observer {
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', Observer);
    const rects = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 0, bottom: 100, height: 100 } as DOMRect);
    try {
      renderPanel(createFakeIndex({ items: [] }), {
        thisBrowser: host(),
        currentId: 'fresh',
        currentOffline: true,
        currentTitle: 'Untitled Plan',
      });
      const rail = screen.getByRole('navigation', { name: 'Explorer sections' });
      expect(rail.hasAttribute('data-rail-tight')).toBe(true);
      const card = screen.getByRole('region', { name: 'Current plan' });
      expect(card.querySelector('[data-current-picture]')).toBeNull();
      expect(within(card).getByText('Offline')).toBeTruthy();
      expect(within(card).getByText('Updated just now')).toBeTruthy();
    } finally {
      rects.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("draws the current card's picture in the pane cards' 16:9 frame, full width (Work Tracker 1293)", () => {
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host(),
      currentId: 'fresh',
      currentOffline: true,
      currentTitle: 'Untitled Plan',
    });
    const card = screen.getByRole('region', { name: 'Current plan' });
    const frame = card.querySelector<HTMLElement>('[data-current-picture]')!;
    // The same frame as Home's and Spaces' cards: 16:9 across the card, no fixed height (it was h-24, 96 px).
    for (const c of PANE_CARD_PICTURE.split(' ')) expect(frame.className.split(' ')).toContain(c);
    expect(frame.className.split(' ')).not.toContain('h-24');
    expect(frame.style.height).toBe('');
    expect(frame.firstElementChild!.className.split(' ')).toContain('aspect-[16/9]');
    // Flush with the card, as a pane card's picture is: no padding round it.
    expect(card.className.split(' ')).not.toContain('p-1.5');
    expect(card.className.split(' ')).toContain('overflow-hidden');
    cleanup();
    // A phone's sheet draws it as a row over the chips: the same 16:9 picture at the row's height (it was 80 by 56).
    renderPanel(createFakeIndex({ items: [] }), {
      layout: 'sheet',
      open: true,
      thisBrowser: host(),
      currentId: 'fresh',
      currentOffline: true,
      currentTitle: 'Untitled Plan',
    });
    const row = screen.getByRole('region', { name: 'Current plan' });
    const thumb = row.querySelector<HTMLElement>('[data-current-thumb]')!.className.split(' ');
    for (const c of ['aspect-[16/9]', 'h-14']) expect(thumb).toContain(c);
    expect(thumb).not.toContain('w-20');
  });

  it('shrinks the frame on a short rail but keeps the picture 16:9 inside it, never squashed (Work Tracker 1293)', () => {
    class Observer {
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', Observer);
    // Every block 100 px tall in a 224 px wide card (16:9: 126 px), in a rail with 80 px of room.
    const rects = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 0, bottom: 100, height: 100, width: 224 } as DOMRect);
    const drawn = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{}] as unknown as DOMRectList);
    const room = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(80);
    try {
      renderPanel(createFakeIndex({ items: [] }), {
        thisBrowser: host(),
        currentId: 'fresh',
        currentOffline: true,
        currentTitle: 'Untitled Plan',
      });
      const card = screen.getByRole('region', { name: 'Current plan' });
      const frame = card.querySelector<HTMLElement>('[data-current-picture]')!;
      expect(frame.style.height).toBe('79px');
      expect(frame.className.split(' ')).toContain('overflow-hidden');
      expect(frame.className.split(' ')).toContain('items-center');
      const picture = frame.firstElementChild!.className.split(' ');
      expect(picture).toContain('aspect-[16/9]');
      expect(picture).not.toContain('h-full');
    } finally {
      rects.mockRestore();
      drawn.mockRestore();
      room.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('says when each changed in words, its full date on hover, and the page’s sentence with none', async () => {
    const now = Date.now();
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host({ items: [local('l1', 'Kept here', { updatedAt: now - 3 * 3_600_000 })] }),
    });
    fireEvent.click(within(rail()).getByRole('button', { name: 'Offline (1)' }));
    const when = screen.getByText('Changed 3 hours ago');
    expect(when.tagName).toBe('TIME');
    expect(await hintOf(when)).toBe(
      new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
        now - 3 * 3_600_000,
      ),
    );
    cleanup();
    // A stored date no Date can hold still reads, with no full date.
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host({ items: [local('l1', 'Kept here', { updatedAt: 9e15 })] }),
    });
    fireEvent.click(within(rail()).getByRole('button', { name: 'Offline (1)' }));
    expect(screen.getByText('Changed').tagName).toBe('SPAN');
  });

  it('lists the opened ones in Home’s Recent beside the index’s, with the pill and its menu', async () => {
    const indexed = makeItem(1, { lastOpenedAt: 1_000 });
    const open = vi.fn();
    const remove = vi.fn();
    renderPanel(createFakeIndex({ items: [indexed] }), {
      thisBrowser: host({
        open,
        remove,
        items: [
          local('l1', 'Kept here', { lastOpenedAt: 2_000 }),
          local('l2', 'Never opened'),
          local('l3', 'Gone', { trashedAt: 5, lastOpenedAt: 3_000 }),
        ],
      }),
    });
    const grid = await screen.findByRole('list', { name: 'Recent' });
    const cards = within(grid).getAllByRole('listitem');
    // Last opened first: this browser's, then the index's; never the unopened or trashed one.
    expect(cards.map((c) => c.textContent)).toEqual([
      expect.stringContaining('Kept here'),
      expect.stringContaining(indexed.title),
    ]);
    expect(within(cards[0]!).getByText('Offline')).toBeTruthy();
    expect(cards[0]!.hasAttribute('data-this-browser-card')).toBe(true);
    fireEvent.click(within(cards[0]!).getByRole('button', { name: 'Kept here' }));
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1' }));
    fireEvent.click(within(cards[0]!).getByRole('button', { name: 'Menu for Kept here' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Delete Plan/ }));
    const dialog = await screen.findByRole('dialog', {
      name: /Delete this plan from this browser/,
    });
    expect(dialog.textContent).toContain('Nothing in your account changes.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(remove).not.toHaveBeenCalled();
  });

  it('never says No plans yet while this browser keeps opened ones, and leaves the open one out', async () => {
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host({ items: [local('l1', 'Kept here', { lastOpenedAt: 2_000 })] }),
    });
    const grid = await screen.findByRole('list', { name: 'Recent' });
    expect(within(grid).getByText('Kept here')).toBeTruthy();
    expect(screen.queryByText('No plans yet')).toBeNull();
    cleanup();
    // The open one is the only one: nothing else, as for the index's.
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: host({ items: [local('l1', 'Kept here', { lastOpenedAt: 2_000 })] }),
      currentId: 'l1',
    });
    expect(await screen.findByText('Nothing else yet')).toBeTruthy();
    expect(screen.getByText('The other plans you open will gather here.')).toBeTruthy();
  });
});

describe('<ExplorerPanel> Inbox filter', () => {
  beforeEach(() => localStorage.clear());

  it('puts the filter dropdown in the header row once the Inbox has rows, and it filters', async () => {
    const index = createFakeIndex({ items: [] });
    index.inbox.actions.push({
      app: 'liveplanner',
      itemId: 'p1',
      itemTitle: 'Plan',
      itemTeamId: null,
      tabId: 't1',
      tabName: 'Board',
      elementId: 'e1',
      actionId: 'a1',
      elementLabel: '',
      name: 'Chase the quote',
      description: '',
      status: 'open',
      assigneeId: 'user_me',
      assigneeName: 'Me',
      assignerId: 'user_ada',
      assignerName: 'Ada',
      teamId: null,
      card: null,
      createdAt: 1,
      updatedAt: 2,
    });
    renderPanel(index, { viewerId: 'user_me' });
    fireEvent.click(within(rail()).getByRole('button', { name: /^Inbox/ }));
    const select = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: 'Inbox filter',
    });
    // In the heading's row, not in the scrolling body.
    expect(select.closest('[data-explorer-pane]')).toBeNull();
    fireEvent.change(select, { target: { value: 'waiting' } });
    expect(select.value).toBe('waiting');
  });

  // Work Tracker 1404 (owner, 2026-11-24): the Inbox lists every app's rows whatever the app filter, each with the
  // logo of the app it opens, has no app filter of its own, and the rail's badge counts what it lists.
  it("lists every app's rows under This App, each with its app's logo, and counts them all", async () => {
    const index = createFakeIndex({ items: [] });
    const mine = (app: 'liveplanner' | 'livediagram' | 'livedocuments', id: string) => ({
      app,
      itemId: `i-${id}`,
      itemTitle: 'Plan',
      itemTeamId: null,
      tabId: 't1',
      tabName: 'Board',
      elementId: id,
      actionId: id,
      elementLabel: '',
      name: `Action ${id}`,
      description: '',
      status: 'open' as const,
      assigneeId: 'user_me',
      assigneeName: 'Me',
      assignerId: 'user_ada',
      assignerName: 'Ada',
      teamId: null,
      card: null,
      createdAt: 1,
      updatedAt: 2,
    });
    index.inbox.actions.push(
      mine('liveplanner', 'a1'),
      mine('livediagram', 'a2'),
      mine('livedocuments', 'a3'),
    );
    renderPanel(index, { viewerId: 'user_me', filter: 'app' });
    // The app filter is on This App, as the other sections show it.
    expect(screen.getByRole('group', { name: 'Show' })).toBeTruthy();
    fireEvent.click(await within(rail()).findByRole('button', { name: 'Inbox (3)' }));
    const list = await screen.findByRole('listbox', { name: /^Inbox/ });
    const rows = await within(list).findAllByRole('option');
    expect(rows).toHaveLength(3);
    expect(
      rows.map((r) => r.querySelector('[data-app-mark]')?.getAttribute('data-app-mark')).sort(),
    ).toEqual(['livediagram', 'livedocuments', 'liveplanner']);
    // The read named no app, and the Inbox draws no app filter.
    const asked = index.calls.filter((c) => c.method === 'inbox');
    expect(asked.length).toBeGreaterThan(0);
    for (const c of asked) expect(c.args[0]).toEqual({});
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
    // The reading pane names the chosen row's app by its logo too.
    fireEvent.click(rows[0]!);
    const pane = await screen.findByRole('navigation', { name: 'Where it is' });
    expect(pane.querySelector('[data-app-mark]')).toBeTruthy();
  });
});

// Work Tracker 1461 (a follow-up of #2297): renamed in another tab, the pane's rows show the new name on coming back,
// as the Current card does, with no reopening; a read that fails then keeps the rows; a closed panel asks nothing.
describe('<ExplorerPanel> lists on a return to the page', () => {
  afterEach(leaveReturnClock);

  it('reads Home again while the panel shows, keeping its rows when that read fails', async () => {
    const items = [1, 2].map((i) => makeItem(i, { lastOpenedAt: 5_000_000 - i }));
    const index = createFakeIndex({ items });
    renderPanel(index, { open: true });
    const grid = await screen.findByRole('list', { name: 'Recent' });
    expect(within(grid).getByText(items[0]!.title)).toBeTruthy();
    index.items[0]!.title = 'Renamed in another tab';
    act(() => comeBackToPage());
    expect(await screen.findByText('Renamed in another tab')).toBeTruthy();
    expect(index.count('listItems')).toBe(2);
    index.fail.set('listItems', new IndexError(503, 'unavailable'));
    act(() => comeBackToPage());
    await waitFor(() => expect(index.count('listItems')).toBe(3));
    await act(async () => {});
    expect(screen.getByText('Renamed in another tab')).toBeTruthy();
    expect(screen.queryByText('Home could not load.')).toBeNull();
  });

  it('asks nothing on a return while the panel is closed', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 5_000_000 })] });
    renderPanel(index, { open: false });
    await screen.findByRole('list', { name: 'Recent' });
    act(() => comeBackToPage());
    await act(async () => {});
    expect(index.count('listItems')).toBe(1);
  });
});
