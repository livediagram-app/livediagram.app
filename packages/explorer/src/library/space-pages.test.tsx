// A space's Assets and Trash (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the tabs of My Work's
// and each team's page, the Assets switch, their addresses, the hosts over each app's API with `?team=` and `?space=`, the team's
// gallery by role, and a space's Library items.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';
import { explorerPath, teamOfView, viewFromLocation, type ExplorerView } from '../views';
import { spaceHostsOf } from './context';
import { appLibraryHosts, everyAppLibraryHosts } from './http';
import { itemsByFolder } from './SpaceLibraryItems';
import type {
  GalleryHost,
  GalleryImage,
  SpaceLibraryHost,
  SpaceLibraryHosts,
  SpaceLibraryItem,
  WalkthroughsHost,
} from './types';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const image = (i: number): GalleryImage => ({
  id: `img-${i}`,
  name: `photo-${i}.png`,
  byteSize: 2048,
  width: 640,
  height: 480,
});

function galleryHost(images: GalleryImage[], over: Partial<GalleryHost> = {}): GalleryHost {
  return {
    list: vi.fn(async () => images),
    imageBlob: vi.fn(async () => new Blob(['x'], { type: 'image/png' })),
    remove: vi.fn(async () => {}),
    ...over,
  };
}

const item = (id: string, over: Partial<SpaceLibraryItem> = {}): SpaceLibraryItem => ({
  id,
  title: `Item ${id}`,
  folder: '',
  preview: '<svg xmlns="http://www.w3.org/2000/svg"/>',
  updatedAt: 1,
  ...over,
});

function libraryHost(
  answer: Awaited<ReturnType<SpaceLibraryHost['list']>>,
  over: Partial<SpaceLibraryHost> = {},
): SpaceLibraryHost {
  return {
    list: vi.fn(async () => answer),
    rename: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    ...over,
  };
}

const TEAM = { id: 't1', name: 'Design Team' };

function page(view: ExplorerView, spaces: (team: string | null) => SpaceLibraryHosts) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="livediagram"
      client={createFakeIndex({}).client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/d/${i.id}`}
      onCreate={vi.fn()}
      heroHidden
      teams={[TEAM]}
      spaces={spaces}
    />,
  );
  return onNavigate;
}

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL ??= () => 'blob:x';
  URL.revokeObjectURL ??= () => {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('addresses', () => {
  it("keeps My Work's old addresses and gives a team's its `?team=`", () => {
    for (const kind of ['gallery', 'shape-libraries', 'walkthroughs'] as const) {
      const mine: ExplorerView = { kind };
      const theirs: ExplorerView = { kind, team: 't 1' };
      const [path, search = ''] = explorerPath(theirs).split('?');
      expect(viewFromLocation(explorerPath(mine))).toEqual(mine);
      expect(viewFromLocation(path!, search)).toEqual(theirs);
      expect(teamOfView(theirs)).toBe('t 1');
      expect(teamOfView(mine)).toBeNull();
    }
    expect(explorerPath({ kind: 'gallery', team: 't1' })).toBe('/explorer/images?team=t1');
    expect(teamOfView({ kind: 'team', id: 't2' })).toBe('t2');
    expect(teamOfView({ kind: 'all' })).toBeNull();
  });

  it("gives each space's Trash its own address, My Work's the one Trash's old one", () => {
    const views: ExplorerView[] = [
      { kind: 'trash' },
      { kind: 'trash', team: 't 1' },
      { kind: 'trash', offline: true },
    ];
    expect(views.map((v) => explorerPath(v))).toEqual([
      '/explorer/trash',
      '/explorer/trash?team=t%201',
      '/explorer/trash?space=offline',
    ]);
    for (const v of views) {
      const [path, search = ''] = explorerPath(v).split('?');
      expect(viewFromLocation(path!, search)).toEqual(v);
    }
    expect(teamOfView({ kind: 'trash', team: 't 1' })).toBe('t 1');
    expect(teamOfView({ kind: 'trash' })).toBeNull();
  });
});

describe('spaceHostsOf', () => {
  it("falls back to the host's own pages for My Work, and none for a team, without `spaces`", () => {
    const gallery = galleryHost([]);
    expect(spaceHostsOf({ gallery }, null)).toEqual({ gallery });
    expect(spaceHostsOf({ gallery }, 't1')).toEqual({});
    expect(spaceHostsOf({}, null)).toEqual({});
  });
});

describe('a space’s tabs', () => {
  it('gives My Work Files, Assets and Trash, Assets opening its first kind', async () => {
    const onNavigate = page({ kind: 'all' }, () => ({ gallery: galleryHost([]) }));
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('data-space-tab'))).toEqual(['files', 'assets', 'trash']);
    expect(screen.getByRole('heading', { level: 1, name: 'My Work' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Files/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Assets' }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'gallery' }, '/explorer/images');
    fireEvent.click(screen.getByRole('tab', { name: 'Trash' }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'trash' }, '/explorer/trash');
    // No Library or Trash rows in the sidebar: they are the space's tabs.
    const nav = within(screen.getByRole('navigation', { name: 'Sections' }));
    expect(nav.queryByRole('treeitem', { name: 'Library' })).toBeNull();
    expect(nav.queryByRole('treeitem', { name: 'Image Gallery' })).toBeNull();
  });

  it('leaves Assets out where the host keeps none of its kinds', async () => {
    page({ kind: 'all' }, () => ({}));
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('data-space-tab'))).toEqual(['files', 'trash']);
  });

  it('switches a team’s Assets between its kinds, and opens on the one last picked', async () => {
    const spaces = (team: string | null) => ({
      gallery: galleryHost([]),
      ...(team ? { library: libraryHost({ items: [], canTidy: false }) } : {}),
    });
    const onNavigate = page({ kind: 'gallery', team: 't1' }, spaces);
    expect(await screen.findByRole('tab', { name: 'Assets', selected: true })).toBeTruthy();
    const kinds = screen.getAllByRole('radio');
    expect(kinds.map((k) => k.textContent)).toEqual(['Images', 'Shapes']);
    expect(kinds[0]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Shapes' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'shape-libraries', team: 't1' },
      '/explorer/shape-libraries?team=t1',
    );
    // The arrow keys move between the kinds, as a radio group's do.
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Images' }), { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'shape-libraries', team: 't1' },
      '/explorer/shape-libraries?team=t1',
    );
    cleanup();
    // Back on the team's Files, Assets returns to Shapes, the kind last picked.
    const again = page({ kind: 'team', id: 't1' }, spaces);
    fireEvent.click(await screen.findByRole('tab', { name: 'Assets' }));
    expect(again).toHaveBeenLastCalledWith(
      { kind: 'shape-libraries', team: 't1' },
      '/explorer/shape-libraries?team=t1',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Trash' }));
    expect(again).toHaveBeenLastCalledWith(
      { kind: 'trash', team: 't1' },
      '/explorer/trash?team=t1',
    );
  });

  it('keeps the space’s row lit on its Assets tab', async () => {
    const walkthroughs: WalkthroughsHost = {
      list: vi.fn(async () => []),
      media: vi.fn(async () => new Blob()),
      remove: vi.fn(async () => {}),
    };
    page({ kind: 'walkthroughs', team: 't1' }, () => ({ walkthroughs }));
    const nav = within(screen.getByRole('navigation', { name: 'Sections' }));
    await waitFor(() =>
      expect(nav.getByRole('treeitem', { name: 'Design Team' }).getAttribute('aria-current')).toBe(
        'page',
      ),
    );
  });
});

describe("a team's Image Gallery", () => {
  it('lists the team’s pictures, naming the space, with no Delete for a member', async () => {
    const gallery = galleryHost([image(1)], { canDelete: () => false });
    page({ kind: 'gallery', team: 't1' }, (team) => (team ? { gallery } : {}));
    expect(await screen.findByText('photo-1.png')).toBeTruthy();
    // The team's page names the space over its tabs: no Back, no breadcrumb row.
    expect(screen.getByRole('heading', { level: 1, name: 'Design Team' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete photo-1.png' })).toBeNull();
  });

  it('lets an admin delete', async () => {
    const gallery = galleryHost([image(1)], { canDelete: () => true });
    page({ kind: 'gallery', team: 't1' }, (team) => (team ? { gallery } : {}));
    expect(await screen.findByRole('button', { name: 'Delete photo-1.png' })).toBeTruthy();
  });

  it('is the team’s not-found card for a team the person is not in', async () => {
    const gallery = galleryHost([image(1)]);
    page({ kind: 'gallery', team: 'elsewhere' }, () => ({ gallery }));
    expect(await screen.findByText('Team not found')).toBeTruthy();
    expect(gallery.list).not.toHaveBeenCalled();
  });
});

describe("a space's Shape Libraries and Walkthroughs", () => {
  it("lists a team's Library items alone, by folder, tidied by its admins", async () => {
    const library = libraryHost({
      items: [item('a', { folder: 'Icons' }), item('b')],
      canTidy: true,
    });
    page({ kind: 'shape-libraries', team: 't1' }, () => ({ library }));
    expect(await screen.findByText('Item a')).toBeTruthy();
    expect(screen.getByText('Icons')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rename Item b' }));
    const field = screen.getByRole('textbox', { name: 'Item name' });
    fireEvent.change(field, { target: { value: 'Logo' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(await screen.findByText('Logo')).toBeTruthy();
    expect(library.rename).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), 'Logo');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Item a' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Item a')).toBeNull());
  });

  it('offers a member no tidying, says a failed delete, and a failed read can be tried again', async () => {
    const member = libraryHost({ items: [item('a')], canTidy: false });
    page({ kind: 'shape-libraries', team: 't1' }, () => ({ library: member }));
    await screen.findByText('Item a');
    expect(screen.queryByRole('button', { name: 'Rename Item a' })).toBeNull();
    cleanup();
    let fail = true;
    const flaky = libraryHost(null, {
      list: vi.fn(async () => {
        if (fail) throw new Error('down');
        return { items: [item('z')], canTidy: true };
      }),
      remove: vi.fn(async () => {
        throw new Error('no');
      }),
    });
    page({ kind: 'shape-libraries', team: 't1' }, () => ({ library: flaky }));
    const retry = await screen.findByRole('button', { name: 'Try Again' });
    fail = false;
    fireEvent.click(retry);
    await screen.findByText('Item z');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Item z' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it("shows My Work's saved items above its imported libraries, and an empty team's words", async () => {
    page({ kind: 'shape-libraries' }, (team) =>
      team ? {} : { library: libraryHost({ items: [], canTidy: true }) },
    );
    expect(await screen.findByText('Saved to Your Library')).toBeTruthy();
    expect(await screen.findByText('Nothing saved here yet')).toBeTruthy();
    cleanup();
    page({ kind: 'shape-libraries', team: 't1' }, () => ({
      library: libraryHost(null),
    }));
    expect(await screen.findByText(/then Design Team/)).toBeTruthy();
    cleanup();
    page({ kind: 'shape-libraries', team: 't1' }, () => ({}));
    expect(await screen.findByText('No shape libraries here')).toBeTruthy();
  });

  it("lists a team's walkthroughs, with Delete only on the person's own", async () => {
    const walkthroughs: WalkthroughsHost = {
      list: vi.fn(async () => [
        {
          id: 'w1',
          item: 'd1',
          title: 'Mine',
          author: null,
          durationMs: 1000,
          mediaType: 'video/webm',
          mediaBytes: 10,
          camera: false,
          createdAt: 2,
        },
        {
          id: 'w2',
          item: 'd1',
          title: 'Theirs',
          author: null,
          durationMs: 1000,
          mediaType: 'video/webm',
          mediaBytes: 10,
          camera: false,
          createdAt: 1,
          canDelete: false,
        },
      ]),
      media: vi.fn(),
      remove: vi.fn(),
    };
    page({ kind: 'walkthroughs', team: 't1' }, () => ({ walkthroughs }));
    expect(await screen.findByText('Theirs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete Mine' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete Theirs' })).toBeNull();
    cleanup();
    page({ kind: 'walkthroughs', team: 'elsewhere' }, () => ({ walkthroughs }));
    expect(await screen.findByText('Team not found')).toBeTruthy();
  });

  it('orders folders by name, no folder first, each newest first', () => {
    const groups = itemsByFolder([
      item('1', { folder: 'B', updatedAt: 1 }),
      item('2', { folder: '', updatedAt: 1 }),
      item('3', { folder: 'A', updatedAt: 1 }),
      item('4', { folder: 'B', updatedAt: 5 }),
    ]);
    expect(groups.map((g) => [g.folder, g.items.map((i) => i.id)])).toEqual([
      ['', ['2']],
      ['A', ['3']],
      ['B', ['4', '1']],
    ]);
  });
});

describe("the hosts over an app's API", () => {
  const token = async () => 'space-tok';

  it("reads a team's gallery with `?team=`, and its admin's right to delete from the list", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.includes('/usage')) return json({ usage: {} });
        return json({ images: [], space: { id: 't1', name: 'Design', admin: false } });
      }),
    );
    const spaces = appLibraryHosts('livediagram', { token, origin: 'https://a.test' }).spaces!;
    const team = spaces('t1');
    expect(spaces('t1')).toBe(team);
    expect(team.gallery!.canDelete!()).toBe(false);
    await team.gallery!.list();
    await team.gallery!.usage!();
    await team.gallery!.remove(image(1));
    expect(team.gallery!.canDelete!()).toBe(false);
    expect(calls).toEqual([
      'GET https://a.test/api/images?team=t1',
      'GET https://a.test/api/images/usage?team=t1',
      'DELETE https://a.test/api/images/img-1?team=t1',
    ]);
    // My Work's gallery is the person's own, theirs to delete.
    expect(spaces(null).gallery).toBe(
      appLibraryHosts('livediagram', { token, origin: 'https://a.test' }).gallery,
    );
    expect(spaces(null).gallery!.canDelete!()).toBe(true);
  });

  it("lists a space's walkthroughs with `?space=` and its Library items by scope", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.includes('/api/walkthroughs')) return json({ walkthroughs: [] });
        if (url.endsWith('/api/library'))
          return json({
            items: [
              { ...item('p'), scope: 'personal', teamId: null },
              { ...item('old'), scope: 'personal', teamId: null, legacy: {} },
              { ...item('t'), scope: 'team', teamId: 't1' },
              { ...item('u'), scope: 'team', teamId: 't2' },
            ],
            teams: [
              { id: 't1', role: 'member' },
              { id: 't2', role: 'admin' },
            ],
          });
        return json({ ok: true });
      }),
    );
    const spaces = appLibraryHosts('livedocuments', { token, origin: 'https://b.test' }).spaces!;
    await spaces('t1').walkthroughs!.list();
    await spaces(null).walkthroughs!.list();
    const mine = await spaces(null).library!.list();
    expect(mine).toEqual({ items: [item('p')], canTidy: true });
    expect(await spaces('t1').library!.list()).toEqual({ items: [item('t')], canTidy: false });
    expect(await spaces('t2').library!.list()).toEqual({ items: [item('u')], canTidy: true });
    expect(await spaces('t9').library!.list()).toBeNull();
    await spaces('t2').library!.rename(item('u'), 'New');
    await spaces('t2').library!.remove(item('u'));
    expect(calls).toContain('GET https://b.test/api/walkthroughs?space=t1');
    expect(calls).toContain('GET https://b.test/api/walkthroughs?space=personal');
    expect(calls).toContain('PUT https://b.test/api/library/u');
    expect(calls).toContain('DELETE https://b.test/api/library/u');
  });

  it('answers no items while the Library is off', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: 'off' }, 503)),
    );
    const spaces = appLibraryHosts('liveknowledge', { token, origin: 'https://c.test' }).spaces!;
    expect(await spaces('t1').library!.list()).toEqual({ items: [], canTidy: false });
  });

  it("puts every app's pages for a space together, the preferred app's gallery first", () => {
    const every = everyAppLibraryHosts('livedesign', { token });
    const team = every.spaces!('t1');
    expect(every.spaces!('t1')).toBe(team);
    expect(team.gallery).toBe(appLibraryHosts('livedesign', { token }).spaces!('t1').gallery);
    expect(team.library).toBe(appLibraryHosts('livedesign', { token }).spaces!('t1').library);
    expect(team.shapeLibraries).toBeUndefined();
    expect(every.spaces!(null).shapeLibraries).toBe(every.shapeLibraries);
    expect(team.walkthroughs).toBeDefined();
    const one = everyAppLibraryHosts('liveplanner', { token, apps: ['liveplanner'] });
    expect(one.spaces!('t1').walkthroughs).toBe(
      appLibraryHosts('liveplanner', { token }).spaces!('t1').walkthroughs,
    );
    expect(
      everyAppLibraryHosts('livehuddle', { token, apps: ['livehuddle'] }).spaces!('t1')
        .walkthroughs,
    ).toBeUndefined();
  });
});
