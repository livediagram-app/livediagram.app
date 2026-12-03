// Home's dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "Home"): Continue, Pinned and the movable
// widgets from one items read; pins from a card, a menu and the full dialog; Edit Layout saved to the account or, for
// a guest, this browser; the Inbox widget's rows; each item once.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IndexError,
  type InboxAction,
  type Item,
  type LiveNowItem,
} from '@liveworkspace/index-client';
import { createFakeIndex, madeLater, makeItem } from '../../test/fakeClient';
import { Explorer, type ExplorerProps } from '../Explorer';
import { HOME_LAYOUT_KEY } from './useHomeLayout';
import { hintOf } from '../../test/hint';

const NOW = Date.now();
const MIN = 60_000;

/** Ten opened, the first the latest; every one under 1 hour ago. */
const opened = (count = 10, over: (i: number) => Partial<Item> = () => ({})) =>
  Array.from({ length: count }, (_, k) =>
    makeItem(k + 1, { title: `Plan ${k + 1}`, lastOpenedAt: NOW - (k + 1) * MIN, ...over(k + 1) }),
  );

// The pane's width decides the layout; jsdom has none, so every box answers a laptop's.
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 1366,
    height: 900,
    top: 0,
    left: 0,
    right: 1366,
    bottom: 900,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

function home(
  index = createFakeIndex({ items: [...opened(), ...madeLater()] }),
  over: Partial<ExplorerProps> = {},
) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'home' }}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      {...over}
    />,
  );
  return { index, onNavigate };
}

const section = (id: string) => document.querySelector<HTMLElement>(`[data-home-section="${id}"]`);
const pinnedTiles = () =>
  [...document.querySelectorAll('[data-pin-tile]')].map((t) => t.getAttribute('data-pin-tile'));
const columns = (): Record<string, (string | undefined)[]> =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>('[data-home-column]')].map(
      (c): [string, (string | undefined)[]] => [
        c.dataset.homeColumn ?? '',
        [...c.querySelectorAll<HTMLElement>(':scope > [data-widget]')].map((w) => w.dataset.widget),
      ],
    ),
  );

describe('Continue and each item once', () => {
  it('continues the latest and keeps it out of every widget below', async () => {
    const { index } = home();
    await waitFor(() => expect(section('continue')?.textContent).toContain('Plan 1'));
    await waitFor(() => expect(section('recent')?.querySelector('[data-item-card]')).toBeTruthy());
    const ids = [...document.querySelectorAll('[data-home-dashboard] [data-item-card]')].map((c) =>
      c.getAttribute('data-item-card'),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(section('recent')!.querySelector('[data-item-card="item-1"]')).toBeNull();
    // One items read, carrying the dashboard.
    expect(index.count('listItems')).toBe(1);
    expect(index.calls.find((c) => c.method === 'listItems')!.args[0]).toMatchObject({
      dash: true,
    });
  });

  it('leaves Continue out with nothing but pins to show', async () => {
    home(createFakeIndex({ items: opened(1), pins: ['item-1'] }));
    await waitFor(() => expect(pinnedTiles()).toEqual(['item-1']));
    expect(section('continue')).toBeNull();
  });

  it('says what went wrong and reads again on Try Again', async () => {
    const index = createFakeIndex({ items: opened() });
    index.fail.set('listItems', new IndexError(500, 'boom'));
    home(index);
    const retry = await screen.findByRole('button', { name: 'Try Again' });
    index.fail.delete('listItems');
    fireEvent.click(retry);
    await waitFor(() => expect(section('continue')?.textContent).toContain('Plan 1'));
  });
});

describe('Pinned', () => {
  it('pins from a card’s pin button and unpins from its tile', async () => {
    const { index } = home();
    const pin = await screen.findByRole('button', { name: 'Pin Plan 5' });
    fireEvent.click(pin);
    await waitFor(() => expect(pinnedTiles()).toEqual(['item-5']));
    expect(index.pins).toEqual(['item-5']);
    fireEvent.click(await screen.findByRole('button', { name: 'Unpin Plan 5' }));
    await waitFor(() => expect(pinnedTiles()).toEqual([]));
    expect(index.pins).toEqual([]);
  });

  it('pins an item the person only views, from its menu', async () => {
    const { index } = home(
      createFakeIndex({ items: opened(10, (i) => (i === 5 ? { access: 'view' } : {})) }),
    );
    const card = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-item-card="item-5"]');
      expect(el).toBeTruthy();
      return el!;
    });
    fireEvent.contextMenu(card.querySelector('a') ?? card);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Pin to Home' }));
    await waitFor(() => expect(index.pins).toEqual(['item-5']));
  });

  it('asks which to replace past six, and replaces only what was chosen', async () => {
    const items = opened(12);
    const { index } = home(createFakeIndex({ items, pins: items.slice(5, 11).map((i) => i.id) }));
    await waitFor(() => expect(pinnedTiles()).toHaveLength(6));
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Plan 5' }));
    const dialog = await screen.findByRole('dialog', { name: /Pinned is Full/ });
    // Cancel keeps all six.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(index.pins).toHaveLength(6);

    fireEvent.click(screen.getByRole('button', { name: 'Pin Plan 5' }));
    const again = await screen.findByRole('dialog', { name: /Pinned is Full/ });
    expect(within(again).getByRole('button', { name: 'Choose a Pin to Replace' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(within(again).getByRole('radio', { name: /Plan 8/ }));
    fireEvent.click(await within(again).findByRole('button', { name: 'Replace Plan 8' }));
    await waitFor(() => expect(index.pins).toContain('item-5'));
    expect(index.pins).not.toContain('item-8');
    expect(index.pins).toHaveLength(6);
  });

  it('opens the dialog when the index says Pinned is full', async () => {
    // Another tab filled it: this page still counts five.
    const items = opened(12);
    const index = createFakeIndex({ items, pins: items.slice(5, 10).map((i) => i.id) });
    home(index);
    await waitFor(() => expect(pinnedTiles()).toHaveLength(5));
    index.pins.push('item-12');
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Plan 5' }));
    expect(await screen.findByRole('dialog', { name: /Pinned is Full/ })).toBeTruthy();
    await waitFor(() => expect(pinnedTiles()).not.toContain('item-5'));
  });

  it('reorders with Move Later and saves the order on Done', async () => {
    const items = opened(12);
    const { index } = home(createFakeIndex({ items, pins: ['item-8', 'item-9', 'item-10'] }));
    await waitFor(() => expect(pinnedTiles()).toEqual(['item-8', 'item-9', 'item-10']));
    fireEvent.click(screen.getByRole('button', { name: 'Reorder' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Move Plan 8 Later' }));
    await waitFor(() => expect(pinnedTiles()).toEqual(['item-9', 'item-8', 'item-10']));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(index.pins).toEqual(['item-9', 'item-8', 'item-10']));
  });

  it('drags a pin to another slot with everything kept on screen, and saves on Done', async () => {
    // Each tile's slot in a row of three, by its place in the grid.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const tile = this.closest('[data-pin-tile]');
      const i = tile ? [...tile.parentElement!.children].indexOf(tile) : 0;
      return tile ? new DOMRect(i * 160, 0, 150, 140) : new DOMRect(0, 0, 1366, 900);
    });
    const items = opened(12);
    const { index } = home(createFakeIndex({ items, pins: ['item-8', 'item-9', 'item-10'] }));
    await waitFor(() => expect(pinnedTiles()).toEqual(['item-8', 'item-9', 'item-10']));
    const panel = section('pinned');
    const dashboard = document.querySelector('[data-home-dashboard]');
    fireEvent.click(screen.getByRole('button', { name: 'Reorder' }));
    const grip = await screen.findByRole('button', { name: 'Drag Plan 8' });
    const at = (type: string, x: number, target: EventTarget = window) =>
      target.dispatchEvent(
        new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 70 }),
      );
    at('pointerdown', 75, grip);
    for (const x of [120, 200, 260, 330, 395]) {
      at('pointermove', x);
      await new Promise((r) => requestAnimationFrame(r));
    }
    at('pointerup', 395);
    await waitFor(() => expect(pinnedTiles()).toEqual(['item-9', 'item-10', 'item-8']));
    // The same panel and dashboard, nothing reading again behind a skeleton.
    expect(section('pinned')).toBe(panel);
    expect(document.querySelector('[data-home-dashboard]')).toBe(dashboard);
    expect(document.querySelector('[data-home-dashboard] [aria-busy="true"]')).toBeNull();
    expect(index.calls.filter((c) => c.method === 'listItems')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(index.pins).toEqual(['item-9', 'item-10', 'item-8']));
    expect(section('pinned')).toBe(panel);
  });
});

describe('one column', () => {
  it('has no Edit Layout, leaves it when the pane narrows, and reorders pins without a drag grip', async () => {
    // The pane's width as a ResizeObserver reports it.
    const observers: ((width: number) => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entries: { contentRect: { width: number } }[]) => void) {
          observers.push((width) => cb([{ contentRect: { width } }]));
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const items = opened(12);
    home(createFakeIndex({ items, pins: ['item-8', 'item-9'] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
    expect(await screen.findByRole('button', { name: 'Move Inbox Down' })).toBeTruthy();
    act(() => observers.forEach((o) => o(800)));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Edit Layout|Done/ })).toBeNull(),
    );
    expect(screen.queryByRole('button', { name: 'Move Inbox Down' })).toBeNull();
    expect(columns()).toEqual({ main: ['recent'], side: ['inbox', 'live', 'used'] });
    // Pins still reorder, by their buttons.
    fireEvent.click(screen.getByRole('button', { name: 'Reorder' }));
    expect(await screen.findByRole('button', { name: 'Move Plan 8 Later' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Drag Plan 8' })).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('Edit Layout', () => {
  it('moves widgets with its buttons and saves to the account on Done', async () => {
    const { index } = home();
    await waitFor(() =>
      expect(columns()).toEqual({ main: ['recent'], side: ['inbox', 'live', 'used'] }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit Layout' }));
    expect(
      (await screen.findByRole('button', { name: 'Move Inbox Up' })).hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Move Most Used Up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move Inbox to Main' }));
    await waitFor(() =>
      expect(columns()).toEqual({ main: ['recent', 'inbox'], side: ['used', 'live'] }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(index.home.layout).toEqual({ main: ['recent', 'inbox'], side: ['used', 'live'] }),
    );
    expect(localStorage.getItem(HOME_LAYOUT_KEY)).toBeNull();
  });

  it('puts the default back with Reset, and Escape leaves the saved one as it was', async () => {
    const { index } = home(
      createFakeIndex({
        items: opened(),
        layout: { main: ['used'], side: ['recent', 'inbox', 'live'] },
      }),
    );
    await waitFor(() => expect(columns().main).toEqual(['used']));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Move Most Used to Side' }));
    await waitFor(() => expect(columns().main).toEqual([]));
    // An empty column still takes a drop.
    expect(document.querySelector('[data-home-column="main"]')!.textContent).toMatch(/Drop|Move/);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(columns().main).toEqual(['used']));
    expect(index.count('saveHomeLayout')).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reset' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(index.count('resetHomeLayout')).toBe(1));
    expect(columns()).toEqual({ main: ['recent'], side: ['inbox', 'live', 'used'] });
  });

  it('keeps a guest’s layout in this browser', async () => {
    const { index } = home(undefined, { signedIn: false });
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Move Recent to Side' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(localStorage.getItem(HOME_LAYOUT_KEY)).toBeTruthy());
    expect(
      (JSON.parse(localStorage.getItem(HOME_LAYOUT_KEY)!) as { side: string[] }).side,
    ).toContain('recent');
    expect(index.count('saveHomeLayout')).toBe(0);
  });
});

describe('the widgets', () => {
  const action = (patch: Partial<InboxAction> = {}): InboxAction => ({
    app: 'liveplanner',
    itemId: 'item-1',
    itemTitle: 'Plan 1',
    itemTeamId: null,
    tabId: 'tab-1',
    tabName: 'Roadmap',
    elementId: 'el-1',
    actionId: 'a1',
    elementLabel: 'Kick-off',
    name: 'Book the room',
    description: '',
    status: 'open',
    assigneeId: 'user_me',
    assigneeName: 'Me',
    assignerId: 'user_sam',
    assignerName: 'Sam Lee',
    teamId: null,
    card: null,
    createdAt: 1,
    updatedAt: NOW - 5 * MIN,
    ...patch,
  });

  it('opens the Inbox at a row of the Inbox widget', async () => {
    const index = createFakeIndex({ items: opened() });
    index.inbox.actions.push(action());
    const { onNavigate } = home(index);
    const widget = await waitFor(() => {
      const el = section('inbox');
      expect(el?.textContent).toContain('Book the room');
      return el!;
    });
    // A new row says so: its name begins "Unread.", and its dot's tooltip says Unread.
    const row = widget.querySelector('[data-inbox-unread]')!;
    expect(row.getAttribute('aria-label')).toMatch(/^Unread\. /);
    expect(await hintOf(row.querySelector('[data-unread-dot]')!)).toBe('Unread');
    fireEvent.click(within(widget).getByText(/Book the room/));
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'inbox' }, expect.anything()),
    );
  });

  it('has no Inbox widget in an app without one', async () => {
    home(createFakeIndex({ items: opened().map((i) => ({ ...i, app: 'livehuddle' as const })) }), {
      app: 'livehuddle',
    });
    await waitFor(() => expect(section('recent') ?? section('continue')).toBeTruthy());
    expect(document.querySelector('[data-widget="inbox"]')).toBeNull();
  });
});

describe('Live Now and Most Used', () => {
  const live = (i: number, over: Partial<LiveNowItem> = {}): LiveNowItem => ({
    item: makeItem(i, { title: `Plan ${i}` }),
    editedAt: NOW - 2 * MIN,
    editor: { id: 'user_sam', name: 'Sam Lee' },
    call: null,
    ...over,
  });

  it('lists who edited what in the past hour, the person as You, a call by who is in it', async () => {
    const index = createFakeIndex({
      items: opened(),
      live: [
        live(20),
        live(21, { editor: { id: 'user_me', name: 'Me' } }),
        live(22, { call: { people: 2, names: ['Ada', 'Bo'], link: '/call' } }),
      ],
    });
    home(index);
    const widget = await waitFor(() => {
      const el = section('live-now');
      expect(el?.textContent).toContain('Plan 20');
      return el!;
    });
    expect(widget.textContent).toMatch(/Sam Lee edited/);
    expect(widget.textContent).toMatch(/You edited/);
    expect(widget.textContent).toMatch(/in the call/);
    expect(within(widget).getByText('Past Hour')).toBeTruthy();
  });

  it('marks a live pin, and says so when nothing is live', async () => {
    const index = createFakeIndex({
      items: opened(12),
      pins: ['item-9'],
      calls: { 'item-9': { people: 1, names: ['Ada'], link: '/call' } },
    });
    home(index);
    await waitFor(() =>
      expect(
        document.querySelector('[data-pin-tile="item-9"] [data-live-mark="call"]'),
      ).toBeTruthy(),
    );
    expect(section('live-now')?.textContent).toMatch(
      /Nothing else was edited in your spaces in the past hour/,
    );
  });

  it('ranks the most used with their opens, wide in the main column', async () => {
    const used = (i: number, opens: number) =>
      makeItem(i, {
        title: `Plan ${i}`,
        lastOpenedAt: NOW - 3 * 86_400_000 - i,
        useOpens: opens,
        useDays: 3,
      });
    home(
      createFakeIndex({
        items: [...opened(4), used(30, 20), used(31, 9)],
        layout: { main: ['used', 'recent'], side: ['inbox', 'live'] },
      }),
    );
    const widget = await waitFor(() => {
      const el = section('most-used');
      expect(el?.textContent).toContain('Plan 30');
      return el!;
    });
    expect(widget.textContent).toMatch(/20 opens/);
    expect(widget.querySelector('ol')!.className).toContain('grid-cols-2');
  });
});

describe('empty panels', () => {
  it('draws each with its art, a headline and its action', async () => {
    // Two opened: one is Continue's, one Before That's, so Recent has nothing left.
    const index = createFakeIndex({ items: opened(2) });
    const { onNavigate } = home(index);
    const empty = (kind: string) =>
      waitFor(() => {
        const el = document.querySelector<HTMLElement>(`[data-dash-empty="${kind}"]`);
        expect(el).toBeTruthy();
        return el!;
      });
    expect((await empty('inbox')).textContent).toContain('You’re all caught up');
    expect((await empty('used')).textContent).toContain('Your favourites gather here');
    expect((await empty('recent')).querySelector('svg')).toBeTruthy();

    // Pinned offers Continue's item.
    fireEvent.click(within(await empty('pinned')).getByRole('button', { name: /^Pin .*Plan 1/ }));
    await waitFor(() => expect(index.pins).toEqual(['item-1']));

    // Live Now says the hour was quiet, with nothing to switch.
    expect((await empty('live')).textContent).toContain('in the past hour');
    expect(within(await empty('live')).queryByRole('button')).toBeNull();

    // Recent opens the Recent view.
    fireEvent.click(within(await empty('recent')).getByRole('button', { name: 'See All Recent' }));
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'recent' }, expect.anything());
  });
});

describe('widgets you add', () => {
  const card = (n: number, due: string | null, patch: Partial<InboxAction> = {}): InboxAction =>
    ({
      app: 'liveplanner',
      itemId: 'item-1',
      itemTitle: 'Work Tracker',
      itemTeamId: null,
      tabId: 'tab-1',
      tabName: 'Board',
      elementId: `card-${n}`,
      actionId: `card-${n}`,
      elementLabel: '',
      name: `Card ${n}`,
      description: '',
      status: 'open',
      assigneeId: 'user_me',
      assigneeName: 'Me',
      assignerId: null,
      assignerName: null,
      teamId: null,
      card: {
        key: n,
        ref: `WI-${n}`,
        type: 'task',
        typeLabel: 'Task',
        title: `Card ${n}`,
        board: { tabId: 'tab-1', elementId: 'board-1', title: 'Board', tabName: 'Board' },
        column: { name: 'Doing', color: '#3b82f6', done: false },
        due,
      },
      createdAt: 1,
      updatedAt: NOW - n * MIN,
      ...patch,
    }) as InboxAction;

  it('adds My Cards from Add Widget at the top of the side column, soonest due first, and saves it', async () => {
    const index = createFakeIndex({ items: opened() });
    index.inbox.actions.push(
      card(1, null),
      card(2, '2020-01-02'),
      card(3, '2999-01-01'),
      card(4, '2020-01-01', { assigneeId: 'user_sam' }),
      card(5, '2020-01-01', {
        card: { ...card(5, '2020-01-01').card!, column: { name: 'Done', done: true } },
      }),
    );
    home(index);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Widget' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' });
    // Ask Knowledge is offered only where the page reaches liveknowledge.
    expect(dialog.querySelector('[data-add-widget="knowledge"]')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add My Cards' }));
    await waitFor(() => expect(columns().side?.[0]).toBe('cards'));
    const widget = await waitFor(() => {
      const el = section('my-cards');
      expect(el?.querySelectorAll('[data-my-card]').length).toBe(3);
      return el!;
    });
    // Mine and open only, the past due first, the undated last; the heading counts the overdue.
    expect(
      [...widget.querySelectorAll('[data-my-card]')].map((r) => r.getAttribute('data-my-card')),
    ).toEqual(['card-2', 'card-3', 'card-1']);
    expect(widget.textContent).toContain('3 · 1 overdue');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(index.home.layout?.side[0]).toBe('cards'));

    // Added once, Add Widget marks it Added.
    fireEvent.click(screen.getByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Widget' }));
    const again = await screen.findByRole('dialog', { name: 'Add Widget' });
    expect(again.querySelector('[data-add-widget="cards"] [data-added]')).toBeTruthy();
  });

  it('adds a Folder through its picker, shows its items, and removes it', async () => {
    const folder = {
      id: 'f1',
      name: 'Launch',
      parentId: null,
      teamId: null,
      ownerId: 'user_me',
      createdAt: 1,
      updatedAt: 1,
    };
    const items = [
      ...opened(),
      makeItem(20, { title: 'Brief', folderId: 'f1', updatedAt: NOW - 2 * MIN }),
      makeItem(21, { title: 'Budget', folderId: 'f1', updatedAt: NOW - MIN }),
    ];
    const index = createFakeIndex({ items, folders: [folder] });
    home(index);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Widget' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add Folder' }));
    const picker = await screen.findByRole('dialog', { name: 'Add a Folder' });
    fireEvent.click(await within(picker).findByText('Launch'));
    fireEvent.click(within(picker).getByRole('button', { name: 'Use This Folder' }));
    await waitFor(() => expect(columns().side?.[0]).toBe('folder:f1'));
    const widget = await waitFor(() => {
      const el = section('folder-f1');
      expect(el?.querySelectorAll('[data-item-card]').length).toBe(2);
      return el!;
    });
    // Last changed first.
    expect(
      [...widget.querySelectorAll('[data-item-card]')].map((c) => c.getAttribute('data-item-card')),
    ).toEqual(['item-21', 'item-20']);
    expect(widget.textContent).toContain('Launch');
    fireEvent.click(screen.getByRole('button', { name: 'Remove Launch' }));
    await waitFor(() => expect(columns().side).not.toContain('folder:f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(index.count('saveHomeLayout') + index.count('resetHomeLayout')).toBeLessThanOrEqual(1);
  });

  it('says a folder that is gone is gone, and removes it at once outside Edit Layout', async () => {
    const index = createFakeIndex({
      items: opened(),
      layout: { main: ['recent'], side: ['folder:gone1', 'inbox', 'live', 'used'] },
    });
    home(index);
    const widget = await waitFor(() => {
      const el = section('folder-gone1');
      expect(el?.textContent).toContain('This folder is gone');
      return el!;
    });
    fireEvent.click(within(widget).getByRole('button', { name: 'Remove' }));
    // Back to the default, so the saved layout is cleared.
    await waitFor(() => expect(index.count('resetHomeLayout')).toBe(1));
    expect(columns().side).toEqual(['inbox', 'live', 'used']);
  });

  it('keeps My Cards out for a guest, wherever the layout put it', async () => {
    const index = createFakeIndex({ items: opened() });
    localStorage.setItem(
      HOME_LAYOUT_KEY,
      JSON.stringify({ main: ['recent'], side: ['cards', 'inbox', 'live', 'used'] }),
    );
    home(index, { signedIn: false, viewerId: null });
    await waitFor(() => expect(columns().side).toEqual(['inbox', 'live', 'used']));
  });

  it('searches a knowledgebase as the person types, and asks it on Enter', async () => {
    const kb = makeItem(30, { app: 'liveknowledge', title: 'Handbook' });
    const index = createFakeIndex({
      items: [...opened(), kb],
      layout: { main: ['recent'], side: ['knowledge:item-30', 'inbox', 'live', 'used'] },
    });
    const api = vi.fn(async (path: string) =>
      path.includes('/search')
        ? Response.json({
            results: [
              {
                id: 'p9',
                tab: 'p9',
                isTitle: true,
                title: 'Deploys',
                titleMarked: '\u0002Deploys\u0003',
                snippet: '',
                trust: 'verified',
              },
            ],
          })
        : Response.json({
            pages: [{ tab: 'p1', title: 'Welcome', trust: { state: 'verified', stale: false } }],
          }),
    );
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    home(index, {
      client: { ...index.client, getItem: async () => ({ item: kb }) },
      inbox: {
        actions: { offers: () => [], api: (app) => (app === 'liveknowledge' ? api : null) },
      },
      itemHref: (i, at) => `/k/${i.id}${at?.tabId ? `#t=${at.tabId}` : ''}`,
    });
    const widget = await waitFor(() => {
      const el = section('knowledge-item-30');
      expect(el?.querySelector('[data-knowledge-page="p1"]')).toBeTruthy();
      return el!;
    });
    expect(widget.textContent).toContain('Handbook');
    const field = within(widget).getByRole('searchbox', {
      name: 'Search Handbook or ask a question',
    });
    fireEvent.change(field, { target: { value: 'dep' } });
    fireEvent.change(field, { target: { value: 'deploy' } });
    await waitFor(() => expect(widget.querySelector('[data-knowledge-hit="p9"]')).toBeTruthy());
    // One search, for the last words typed.
    expect(api.mock.calls.filter(([p]) => String(p).includes('/search')).map(([p]) => p)).toEqual([
      '/documents/item-30/search?q=deploy',
    ]);
    expect(widget.querySelector('mark')?.textContent).toBe('Deploys');
    // Its pages read once, however often Home renders.
    expect(api.mock.calls.filter(([p]) => String(p).endsWith('/pages'))).toHaveLength(1);
    fireEvent.submit(field.closest('form')!);
    expect(assign).toHaveBeenCalledWith('/k/item-30?view=ask&ask=deploy');
    vi.unstubAllGlobals();
  });
});
