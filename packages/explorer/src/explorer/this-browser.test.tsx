// Offline on the app's own address: the host app's items kept only in this browser, read from the list the app
// keeps (this-browser.ts), shown as liveplanner's own Explorer showed them: the sidebar row and its count, the view,
// the Trash's group and Home's Recent. Without a host (liveworkspace.app) none of it shows.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, madeLater, makeItem } from '../test/fakeClient';
import {
  dropThisBrowserConversion,
  dropThisBrowserItem,
  markThisBrowserDeleteConfirmed,
  putThisBrowserItem,
  takeThisBrowserDeleteConfirmed,
  thisBrowserDeleteCopy,
  readThisBrowser,
  readThisBrowserConversion,
  subscribeThisBrowser,
  THIS_BROWSER_MAX,
  thisBrowserConvertHref,
  thisBrowserPublisher,
  thisBrowserKey,
  writeThisBrowser,
  type ThisBrowserItem,
} from '../this-browser';
import type { ExplorerView } from '../views';
import { Explorer } from './Explorer';
import type { ThisBrowserHost } from './ThisBrowser';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { hintOf } from '../test/hint';

const local = (n: number, extra: Partial<ThisBrowserItem> = {}): ThisBrowserItem => ({
  id: `local-${n}`,
  title: `Local ${n}`,
  createdAt: 1_000 + n,
  updatedAt: 2_000 + n,
  lastOpenedAt: null,
  trashedAt: null,
  ...extra,
});

function host(items: ThisBrowserItem[]): ThisBrowserHost {
  return { items, itemHref: (item) => `/project/${item.id}`, helpHref: '/help/offline/' };
}

function page(
  view: ExplorerView,
  thisBrowser: ThisBrowserHost | undefined,
  index = createFakeIndex(),
) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={() => {}}
      viewerId="user_me"
      heroHidden
      thisBrowser={thisBrowser}
    />,
  );
  return onNavigate;
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('the list an app keeps', () => {
  it('round-trips, newest change first, and drops what is malformed', () => {
    writeThisBrowser('liveplanner', [local(1), local(3), local(2)]);
    expect(readThisBrowser('liveplanner').map((i) => i.id)).toEqual([
      'local-3',
      'local-2',
      'local-1',
    ]);
    localStorage.setItem(
      thisBrowserKey('liveplanner'),
      JSON.stringify({ v: 1, items: [{ id: 'x', updatedAt: 'no' }, { title: 'no id' }, 7] }),
    );
    expect(readThisBrowser('liveplanner')).toEqual([
      expect.objectContaining({ id: 'x', updatedAt: 0, trashedAt: null }),
    ]);
    localStorage.setItem(thisBrowserKey('liveplanner'), '{not json');
    expect(readThisBrowser('liveplanner')).toEqual([]);
    expect(readThisBrowser('livedesign')).toEqual([]);
  });

  it('puts and drops one item, tells this tab, and stays bounded', () => {
    const heard = vi.fn();
    const stop = subscribeThisBrowser('liveplanner', heard);
    putThisBrowserItem('liveplanner', local(1));
    putThisBrowserItem('liveplanner', local(1, { title: 'Renamed' }));
    // The same again (an autosave that changed nothing listed) writes nothing.
    putThisBrowserItem('liveplanner', local(1, { title: 'Renamed' }));
    expect(readThisBrowser('liveplanner')).toEqual([local(1, { title: 'Renamed' })]);
    dropThisBrowserItem('liveplanner', 'local-1');
    expect(localStorage.getItem(thisBrowserKey('liveplanner'))).toBeNull();
    expect(heard).toHaveBeenCalledTimes(3);
    stop();
    writeThisBrowser(
      'liveplanner',
      Array.from({ length: THIS_BROWSER_MAX + 20 }, (_, i) => local(i)),
    );
    expect(readThisBrowser('liveplanner')).toHaveLength(THIS_BROWSER_MAX);
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it("is kept by an app's offline store: every record at once, then each write", () => {
    const list = thisBrowserPublisher('liveplanner', (opens) =>
      typeof opens === 'number' ? opens : null,
    );
    const rec = (id: string, extra = {}) => ({ id, name: id, createdAt: 1, savedAt: 2, ...extra });
    // An old record's favourite mark is no longer read (Favourites were removed).
    list.publish([rec('a', { opens: 9 }), rec('b', { trashedAt: 3, favourite: true })]);
    expect(readThisBrowser('liveplanner').map((i) => [i.id, i.lastOpenedAt, i.trashedAt])).toEqual([
      ['a', 9, null],
      ['b', null, 3],
    ]);
    list.note('a', rec('a', { name: 'Renamed', savedAt: 5 }));
    list.note('b', 'delete');
    list.note('c', undefined);
    expect(readThisBrowser('liveplanner').map((i) => i.title)).toEqual(['Renamed']);
  });

  it('reads a long list well inside a frame', () => {
    writeThisBrowser(
      'liveplanner',
      Array.from({ length: THIS_BROWSER_MAX }, (_, i) => local(i)),
    );
    const ms = cpuMsOf(() => {
      for (let k = 0; k < 20; k++) readThisBrowser('liveplanner');
    });
    expect(ms / 20).toBeLessThan(cpuBudgetMs(8));
  });
});

describe('Offline in the Explorer', () => {
  it('shows the sidebar row with its count, which opens the view', async () => {
    const onNavigate = page(
      { kind: 'home' },
      host([local(1), local(2), local(3, { trashedAt: 5 })]),
    );
    const row = await screen.findByRole('treeitem', { name: /Offline/ });
    expect(row.textContent).toContain('2');
    fireEvent.click(row.querySelector('[data-tree-activate]')!);
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'offline' }, '/explorer/offline');
  });

  it('has no row without a host, or with nothing kept', async () => {
    page({ kind: 'home' }, undefined);
    await screen.findByRole('treeitem', { name: /Home/ });
    expect(screen.queryByRole('treeitem', { name: /Offline/ })).toBeNull();
  });

  it('lists the live ones in its view, each opening in the app with the pill', async () => {
    page({ kind: 'offline' }, host([local(2), local(1), local(3, { trashedAt: 5 })]));
    const rows = await screen.findAllByRole('link', { name: /Local/ });
    expect(rows.map((a) => a.getAttribute('href'))).toEqual([
      '/project/local-2',
      '/project/local-1',
    ]);
    expect(within(rows[0]!).getByText('Offline')).toBeTruthy();
  });

  it('offers Sync on each live row where the host can, handing over to the app', async () => {
    page(
      { kind: 'offline' },
      {
        ...host([local(2), local(1, { trashedAt: 5 })]),
        syncHref: (item) => thisBrowserConvertHref(`/project/${item.id}`, 'sync', item.id),
      },
    );
    const sync = await screen.findByRole('link', { name: 'Sync Plan: Local 2' });
    expect(sync.getAttribute('href')).toBe('/project/local-2?convert=sync&item=local-2');
    expect(screen.queryByRole('link', { name: /Sync Plan: Local 1/ })).toBeNull();
  });

  it('has no Sync where the host offers none', async () => {
    page({ kind: 'offline' }, host([local(1)]));
    await screen.findAllByRole('link', { name: /Local 1/ });
    expect(screen.queryByRole('link', { name: /^Sync/ })).toBeNull();
  });

  it('deletes a live row for good where the host can, asking first and saying only the local copy goes', async () => {
    const remove = vi.fn();
    page({ kind: 'offline' }, { ...host([local(2), local(1, { trashedAt: 5 })]), remove });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Local 2' }));
    expect(remove).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete this plan from this browser?',
    });
    expect(dialog.textContent).toContain(
      '“\u2068Local 2\u2069” is kept only in this browser. Deleting it removes this browser’s copy, the only one, for good. Nothing in your account changes.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 'local-2' }));
    expect(screen.queryByRole('button', { name: 'Delete Local 1' })).toBeNull();
  });

  it('keeps the row when the person cancels the delete', async () => {
    const remove = vi.fn();
    page({ kind: 'offline' }, { ...host([local(2)]), remove });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Local 2' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete Local 2' })).toBeTruthy();
  });

  it('says when each row changed in words, its full date in the reader’s locale on hover', async () => {
    const at = Date.now() - 3 * 3_600_000;
    page({ kind: 'offline' }, host([local(1, { updatedAt: at })]));
    const when = await screen.findByText('Changed 3 hours ago');
    expect(when.tagName).toBe('TIME');
    expect(when.getAttribute('dateTime')).toBe(new Date(at).toISOString());
    expect(await hintOf(when)).toBe(
      new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(at),
    );
  });

  it('has no Delete where the host offers none', async () => {
    page({ kind: 'offline' }, host([local(1)]));
    await screen.findAllByRole('link', { name: /Local 1/ });
    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
  });

  it('sends a Take Offline or Sync asked of it by its address on to the app, once', async () => {
    const replace = vi.fn();
    const real = window.location;
    window.history.replaceState(null, '', '/explorer/offline?convert=take-offline&item=d%201');
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...real, search: real.search, replace },
    });
    try {
      page(
        { kind: 'offline' },
        {
          ...host([local(1)]),
          handOverHref: (conversion, id) =>
            thisBrowserConvertHref(`/project/${encodeURIComponent(id)}`, conversion, id),
        },
      );
      await waitFor(() =>
        expect(replace).toHaveBeenCalledWith('/project/d%201?convert=take-offline&item=d+1'),
      );
      expect(replace).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: real });
      window.history.replaceState(null, '', '/');
    }
  });

  it('says so when nothing is kept', async () => {
    page({ kind: 'offline' }, host([]));
    expect(await screen.findByText('Nothing is kept Offline.')).toBeTruthy();
  });

  it('narrows by the lens in this browser, with the chips, and says so when nothing matches', async () => {
    const now = Date.now();
    const onNavigate = page(
      { kind: 'offline', q: 'road' },
      host([
        local(1, { title: 'Road map', updatedAt: now }),
        local(2, { title: 'Budget', updatedAt: now }),
      ]),
    );
    const rows = await screen.findAllByRole('link', { name: /Road map|Budget/ });
    expect(rows.map((a) => a.getAttribute('href'))).toEqual(['/project/local-1']);
    const filters = screen.getByRole('group', { name: 'Filters' });
    // Only what the list keeps offers a chip: no Template, Made by or Mode here.
    const chipNames = within(filters)
      .getAllByRole('button')
      .map((b) => b.textContent ?? '');
    expect(chipNames.some((n) => /Edited/.test(n))).toBe(true);
    expect(chipNames.some((n) => /Made by|Mode|Template/.test(n))).toBe(false);
    cleanup();

    // What the list does not keep (how it was made) matches nothing here; Clear empties the lens.
    const clear = page({ kind: 'offline', q: 'made-by:ai' }, host([local(1)]));
    expect(await screen.findByText(/match these filters/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Clear/ })[0]!);
    expect(clear).toHaveBeenCalledWith({ kind: 'offline' }, '/explorer/offline', { replace: true });
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('lists the trashed ones in Offline’s own Trash, and none in My Work’s', async () => {
    const kept = host([local(1), local(2, { trashedAt: Date.now() })]);
    page({ kind: 'trash', offline: true }, kept);
    const group = await screen.findByRole('region', { name: 'Offline' });
    const links = within(group).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/project/local-2']);
    expect(group.textContent).toContain('30 days left');
    cleanup();
    page({ kind: 'trash' }, kept);
    expect(await screen.findByText('Nothing in the Trash right now')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Offline' })).toBeNull();
  });

  it('keeps Offline in the sidebar while only its Trash holds something, its Trash a tab of its page', async () => {
    const onNavigate = vi.fn();
    render(
      <Explorer
        app="liveplanner"
        client={createFakeIndex().client}
        view={{ kind: 'offline' }}
        onNavigate={onNavigate}
        itemHref={(item) => `/project/${item.id}`}
        onCreate={() => {}}
        viewerId="user_me"
        heroHidden
        thisBrowser={host([local(2, { trashedAt: Date.now() })])}
      />,
    );
    const nav = within(screen.getByRole('navigation', { name: 'Sections' }));
    const offline = await nav.findByRole('treeitem', { name: /^Offline/ });
    expect(within(offline).queryByRole('treeitem', { name: 'Trash' })).toBeNull();
    // Offline keeps no pictures of its own: Files and Trash alone.
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('data-space-tab'))).toEqual([
      'files',
      'trash',
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Offline' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Trash' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'trash', offline: true },
      '/explorer/trash?space=offline',
    );
  });

  it('is no first run while something is kept in this browser', async () => {
    const onFirstRun = vi.fn();
    render(
      <Explorer
        app="liveplanner"
        client={createFakeIndex().client}
        view={{ kind: 'home' }}
        onNavigate={() => {}}
        itemHref={(item) => `/project/${item.id}`}
        onCreate={() => {}}
        viewerId="user_me"
        heroHidden
        welcome={{ manifest: null, onFirstRun, signedIn: false, signInHref: '/sign-in' }}
        thisBrowser={host([local(1, { lastOpenedAt: 900 })])}
      />,
    );
    await waitFor(() =>
      expect(document.querySelectorAll('[data-this-browser-card]').length).toBeGreaterThan(0),
    );
    expect(onFirstRun).not.toHaveBeenCalled();
  });

  it("merges the opened ones into Home's Recent by last open", async () => {
    // New's four made later, so these are in Recent (each item shows once).
    const index = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 500 }), ...madeLater()] });
    page(
      { kind: 'home' },
      host([local(1, { lastOpenedAt: 900 }), local(2), local(3, { lastOpenedAt: 100 })]),
      index,
    );
    await waitFor(() =>
      expect(document.querySelectorAll('[data-this-browser-card]').length).toBeGreaterThan(0),
    );
    // Continue's and Recent's candidates, the index's and this browser's opened ones merged by last open.
    const cards = [...document.querySelectorAll('[data-home-dashboard] [data-item-card]')];
    const ids = cards.map((c) => c.getAttribute('data-item-card'));
    expect(ids.filter((id) => ['local-1', 'item-1', 'local-3'].includes(id!))).toEqual([
      'local-1',
      'item-1',
      'local-3',
    ]);
  });
});

describe('deleting one kept in this browser', () => {
  it('words the confirmation once for the page, the panel and the editor', () => {
    expect(thisBrowserDeleteCopy('canvas', '')).toEqual({
      title: 'Delete this canvas from this browser?',
      message:
        '“\u2068Untitled\u2069” is kept only in this browser. Deleting it removes this browser’s copy, the only one, for good. Nothing in your account changes.',
      confirmLabel: 'Delete',
    });
  });

  it('notes the page asked, for one item, taken once', () => {
    expect(takeThisBrowserDeleteConfirmed('a')).toBe(false);
    markThisBrowserDeleteConfirmed('a');
    expect(takeThisBrowserDeleteConfirmed('b')).toBe(false);
    // Taken by the wrong item: gone all the same, so it can't be reused.
    expect(takeThisBrowserDeleteConfirmed('a')).toBe(false);
    markThisBrowserDeleteConfirmed('a');
    expect(takeThisBrowserDeleteConfirmed('a')).toBe(true);
    expect(takeThisBrowserDeleteConfirmed('a')).toBe(false);
  });

  it('asks again where session storage is blocked or missing', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {},
    } as unknown as Storage;
    expect(() => markThisBrowserDeleteConfirmed('a', blocked)).not.toThrow();
    expect(takeThisBrowserDeleteConfirmed('a', blocked)).toBe(false);
    markThisBrowserDeleteConfirmed('a', null);
    expect(takeThisBrowserDeleteConfirmed('a', null)).toBe(false);
  });

  it('hands a Delete over like the other conversions', () => {
    expect(thisBrowserConvertHref('/project/p1', 'delete', 'p1')).toBe(
      '/project/p1?convert=delete&item=p1',
    );
    expect(readThisBrowserConversion('?convert=delete&item=p1')).toEqual({
      conversion: 'delete',
      id: 'p1',
    });
  });
});

describe('moving an item in or out of this browser', () => {
  it("names the conversion and the item in the app's address, and reads them back", () => {
    const href = thisBrowserConvertHref('/document/doc%201', 'take-offline', 'doc 1');
    expect(href).toBe('/document/doc%201?convert=take-offline&item=doc+1');
    expect(thisBrowserConvertHref('/document/d?s=c', 'sync', 'd')).toBe(
      '/document/d?s=c&convert=sync&item=d',
    );
    expect(readThisBrowserConversion(href.slice(href.indexOf('?')))).toEqual({
      conversion: 'take-offline',
      id: 'doc 1',
    });
    expect(readThisBrowserConversion('?convert=sync&item=d2')).toEqual({
      conversion: 'sync',
      id: 'd2',
    });
  });

  it('reads nothing from an unknown conversion or a missing item', () => {
    expect(readThisBrowserConversion('?convert=purge&item=d1')).toBeNull();
    expect(readThisBrowserConversion('?convert=sync')).toBeNull();
    expect(readThisBrowserConversion('')).toBeNull();
  });

  it('takes the request out of the address, keeping the rest', () => {
    window.history.replaceState(null, '', '/offline?convert=sync&item=d1&x=1#h');
    dropThisBrowserConversion();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      '/offline?x=1#h',
    );
  });
});
