import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folder } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { folderCountLabel } from '../words';
import { Explorer } from './Explorer';
import { folderTiles } from './FolderMosaic';
import { hintOf } from '../test/hint';

const folder = (id: string, parentId: string | null = null): Folder => ({
  id,
  name: id,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

describe('folderTiles', () => {
  const items = [1, 2, 3, 4].map((i) => makeItem(i));
  it('puts items first and fills with subfolders, four at most', () => {
    const { tiles, hidden } = folderTiles({ items: items.slice(0, 2), itemCount: 2 }, [
      folder('a'),
      folder('b'),
    ]);
    expect(tiles.map((t) => t.kind)).toEqual(['item', 'item', 'folder', 'folder']);
    expect(hidden).toBe(0);
  });
  it('turns the last slot into +N when more is inside than fits, counting beyond the items sent', () => {
    const { tiles, hidden } = folderTiles({ items, itemCount: 9 }, [folder('a')]);
    expect(tiles).toHaveLength(3);
    expect(hidden).toBe(7);
  });
  it('is empty for an empty folder', () => {
    expect(folderTiles({ items: [], itemCount: 0 }, [])).toEqual({ tiles: [], hidden: 0 });
  });
});

describe('folderCountLabel', () => {
  const words = { lowerOne: 'plan', lowerMany: 'plans' };
  it('reads as the panel always did', () => {
    expect(folderCountLabel(2, 5, words)).toBe('2 folders · 5 plans');
    expect(folderCountLabel(1, 1, words)).toBe('1 folder · 1 plan');
    expect(folderCountLabel(0, 0, words)).toBe('0 plans');
    expect(folderCountLabel(0, undefined, words)).toBe('Folder');
    expect(folderCountLabel(0, 1000, words)).toBe('1000+ plans');
  });
});

describe('folder cards on the Explorer page', () => {
  beforeEach(() => localStorage.removeItem('liveworkspace:explorer-view-mode'));

  it('show what is inside every folder from one request, with thumbnails drawn by the host', async () => {
    const folders = [folder('f1'), folder('f2'), folder('f3'), folder('sub', 'f1')];
    const items = [
      ...[1, 2, 3, 4, 5].map((i) => makeItem(i, { folderId: 'f1' })),
      makeItem(6, { folderId: 'f2' }),
    ];
    const index = createFakeIndex({ items, folders });
    const renderThumbnail = vi.fn((item: { id: string }) => <i data-thumb={item.id} />);
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        renderThumbnail={renderThumbnail}
      />,
    );
    await waitFor(() => expect(document.querySelectorAll('[data-folder-mosaic]')).toHaveLength(2));
    // One for the app's items; f3, with none, holds nothing of any app's either (its `apps`), so it is not asked again.
    await waitFor(() => expect(index.count('folderPreviews')).toBe(1));
    const asked = index.calls.filter((c) => c.method === 'folderPreviews');
    expect(asked[0]!.args[1]).toEqual({ app: 'liveplanner' });
    const f1 = document.querySelector('[data-folder-card="f1"]')!;
    // Five items and a subfolder: three tiles and +3.
    expect(f1.querySelectorAll('[data-thumb]')).toHaveLength(3);
    expect(f1.textContent).toContain('+3');
    expect(f1.textContent).toContain('6');
    expect(document.querySelector('[data-folder-card="f3"] [data-folder-empty]')).toBeTruthy();
  });
});

describe('rows and cards', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'list'));

  it("count a folder row's items as well as its subfolders, from one request for the rows shown", async () => {
    const folders = [folder('f1'), folder('f2'), folder('sub', 'f1')];
    const items = [1, 2, 3, 4, 5].map((i) => makeItem(i, { folderId: 'f1' }));
    const index = createFakeIndex({ items, folders });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() =>
      expect(
        document.querySelector('[data-folder-row="f1"] [data-folder-count]')?.textContent,
      ).toBe('61 folder · 5 plans'),
    );
    expect(
      await hintOf(document.querySelector('[data-folder-row="f1"] [data-folder-count]')!),
    ).toBe('1 folder · 5 plans');
    // An empty folder shows no pill and its muted glyph; holding nothing of any app's, it is never asked again.
    expect(document.querySelector('[data-folder-row="f2"] [data-folder-count]')).toBeNull();
    expect(
      document.querySelector('[data-folder-row="f2"] [data-folder-glyph="empty"]'),
    ).toBeTruthy();
    expect(
      document.querySelector('[data-folder-row="f1"] [data-folder-glyph="stack"]'),
    ).toBeTruthy();
    expect(index.count('folderPreviews')).toBe(1);
  });

  it("box the host's snapshot on a row, and fall back to the kind's icon when it draws none", async () => {
    const items = [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas' })];
    const index = createFakeIndex({ items });
    render(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'all' }}
        filter="all"
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        renderThumbnail={(item, size) =>
          item.app === 'liveplanner' ? <i data-thumb={`${item.id}:${size}`} /> : null
        }
      />,
    );
    await waitFor(() => expect(document.querySelector('[data-thumb="item-1:row"]')).toBeTruthy());
    expect(document.querySelector('[data-item-row="item-2"] [data-thumb]')).toBeNull();
    expect(document.querySelector('[data-item-row="item-2"] svg')).toBeTruthy();
  });
});

describe("a folder with only other apps' items", () => {
  beforeEach(() => localStorage.removeItem('liveworkspace:explorer-view-mode'));

  it('shows them on its card, faded, under "N in other apps"', async () => {
    const folders = [folder('f1')];
    const items = [1, 2, 3].map((i) =>
      makeItem(i, { folderId: 'f1', app: 'liveplanner', kind: 'plan' }),
    );
    const index = createFakeIndex({ items, folders });
    render(
      <Explorer
        app="livediagram"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() =>
      expect(
        document.querySelector('[data-folder-card="f1"] [data-folder-elsewhere="3"]'),
      ).toBeTruthy(),
    );
    expect(document.querySelector('[data-folder-card="f1"]')!.textContent).toContain(
      '3 in other apps',
    );
  });

  it('still shows them when the across-every-app answer arrives after the first one has rendered', async () => {
    const folders = [folder('f1')];
    const items = [1, 2].map((i) =>
      makeItem(i, { folderId: 'f1', app: 'liveplanner', kind: 'plan' }),
    );
    const index = createFakeIndex({ items, folders });
    index.hold.add('folderPreviews');
    render(
      <Explorer
        app="livediagram"
        client={index.client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    await waitFor(() => expect(index.count('folderPreviews')).toBe(1));
    // Answer the app's own request, then hold the follow-up across every app until the page has re-rendered:
    // storing the first answer on its own once re-ran the effect and aborted the follow-up mid-flight.
    index.release();
    index.hold.add('folderPreviews');
    await waitFor(() => expect(index.count('folderPreviews')).toBe(2));
    await new Promise((r) => setTimeout(r, 20));
    index.release();
    await waitFor(() =>
      expect(
        document.querySelector('[data-folder-card="f1"] [data-folder-elsewhere="2"]'),
      ).toBeTruthy(),
    );
    expect(document.querySelector('[data-folder-card="f1"] [data-folder-empty]')).toBeNull();
  });

  it('opens on what other apps keep there, not "This folder is empty", and Show All Apps shows them', async () => {
    const folders = [folder('f1')];
    const items = [
      makeItem(1, { folderId: 'f1', app: 'liveplanner', kind: 'plan' }),
      makeItem(2, { folderId: 'f1', app: 'liveplanner', kind: 'plan' }),
      makeItem(3, { folderId: 'f1', app: 'livedocuments', kind: 'document' }),
    ];
    const index = createFakeIndex({ items, folders });
    render(
      <Explorer
        app="livediagram"
        client={index.client}
        view={{ kind: 'folder', id: 'f1' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    const here = await waitFor(() => {
      const el = document.querySelector('[data-other-apps]');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(here.textContent).toContain('This folder isn’t empty');
    expect(here.textContent).toContain('2 plans and 1 document');
    expect(document.body.textContent).not.toContain('This folder is empty');
    fireEvent.click(screen.getByRole('button', { name: /Show All Apps/ }));
    await waitFor(() => expect(document.querySelector('[data-other-apps]')).toBeNull());
    await waitFor(() => expect(screen.getAllByText('Item 3').length).toBeGreaterThan(0));
  });
});
