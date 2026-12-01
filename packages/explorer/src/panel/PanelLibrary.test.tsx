// A space's Library in the editor panel's pane (one-explorer.md "The editor's panel"): its pages and its Trash as tabs.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import type { GalleryHost, ShapeLibrariesHost } from '../library/types';
import { ExplorerPanel, type ExplorerPanelProps } from './ExplorerPanel';
import { TAB_STRIP } from './PanelLibrary';

const gallery: GalleryHost = {
  list: vi.fn(async () => [
    { id: 'img-1', name: 'photo.png', byteSize: 2048, width: 640, height: 480 },
  ]),
  imageBlob: vi.fn(async () => new Blob(['x'], { type: 'image/png' })),
  remove: vi.fn(async () => {}),
};
const shapeLibraries: ShapeLibrariesHost = {
  list: vi.fn(async () => [{ id: 'lib-1', name: 'Network', items: [] }]),
  rename: vi.fn(async () => ({ ok: true as const })),
  remove: vi.fn(async () => {}),
  removeShape: vi.fn(async () => {}),
};

function renderPanel(
  index: ReturnType<typeof createFakeIndex>,
  over: Partial<ExplorerPanelProps> = {},
) {
  const onOpenExplorer = vi.fn();
  render(
    <ExplorerPanel
      app="liveplanner"
      client={index.client}
      itemHref={(item) => `/project/${item.id}`}
      onCreate={vi.fn()}
      onOpenExplorer={onOpenExplorer}
      viewerId="user_me"
      {...over}
    />,
  );
  return { onOpenExplorer };
}

const rail = () => within(screen.getByRole('navigation', { name: 'Explorer sections' }));

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL ??= () => 'blob:x';
  URL.revokeObjectURL ??= () => {};
});

const openLibrary = (space: string) => {
  fireEvent.click(rail().getByRole('button', { name: space }));
  fireEvent.click(screen.getByRole('button', { name: 'Library' }));
};

describe('a space’s Library in the panel', () => {
  it('is never on the rail: each space’s pane has its own', () => {
    renderPanel(createFakeIndex({ items: [] }), { gallery });
    expect(rail().queryByRole('button', { name: 'Library' })).toBeNull();
    fireEvent.click(rail().getByRole('button', { name: 'My Work' }));
    expect(screen.getByRole('button', { name: 'Library' })).toBeTruthy();
  });

  it('shows My Work’s Image Gallery, Shape Libraries and Trash as tabs, and Back to the space', async () => {
    renderPanel(createFakeIndex({ items: [] }), {
      gallery,
      shapeLibraries,
    });
    openLibrary('My Work');
    const tabs = screen.getByRole('tablist', { name: 'Library' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Image Gallery', 'Shape Libraries', 'Trash']);
    expect(
      within(tabs)
        .getByRole('tab', { name: /Image Gallery/ })
        .getAttribute('aria-selected'),
    ).toBe('true');
    // On a phone or a narrow panel the strip wraps, never scrolls sideways with a tab cut at its edge.
    expect(tabs.className).toBe(TAB_STRIP);
    expect(TAB_STRIP.split(' ')).toContain('flex-wrap');
    expect(TAB_STRIP).not.toMatch(/overflow-x/);
    for (const t of within(tabs).getAllByRole('tab')) {
      expect(t.className.split(' ')).toContain('flex-auto');
      expect(t.className.split(' ')).toContain('whitespace-nowrap');
    }
    expect(await screen.findByText('photo.png')).toBeTruthy();
    fireEvent.click(within(tabs).getByRole('tab', { name: /Shape Libraries/ }));
    expect(await screen.findByText('Network')).toBeTruthy();
    fireEvent.click(within(tabs).getByRole('tab', { name: /Trash/ }));
    expect(await screen.findByText('Nothing in the Trash right now')).toBeTruthy();
    // Back to the space's own place, and its New Folder.
    fireEvent.click(screen.getByRole('button', { name: 'My Work, Library' }));
    expect(await screen.findByRole('button', { name: 'New Folder' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('is the Trash alone, without tabs, for a team the host keeps no pages for', async () => {
    renderPanel(createFakeIndex({ items: [] }), {
      gallery,
      teams: [{ id: 't1', name: 'Design' }],
    });
    openLibrary('Design');
    expect(await screen.findByText('Nothing in the Trash right now')).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByText('photo.png')).toBeNull();
  });

  it('shows a team’s own pages where the host keeps them for each space', async () => {
    const teamGallery: GalleryHost = { ...gallery, list: vi.fn(async () => []) };
    renderPanel(createFakeIndex({ items: [] }), {
      gallery,
      teams: [{ id: 't1', name: 'Design' }],
      spaces: (team) => (team ? { gallery: teamGallery } : { gallery }),
    });
    openLibrary('Design');
    const tabs = await screen.findByRole('tablist', { name: 'Library' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Image Gallery', 'Trash']);
    await waitFor(() => expect(teamGallery.list).toHaveBeenCalled());
  });

  it('keeps Offline on the rail while only its Trash holds something, its Library its Trash alone', async () => {
    localStorage.setItem('liveplanner:explorer-panel-section:v1', 'offline');
    renderPanel(createFakeIndex({ items: [] }), {
      thisBrowser: {
        items: [
          {
            id: 'l1',
            title: 'Gone',
            createdAt: 1,
            updatedAt: 1,
            lastOpenedAt: null,
            trashedAt: Date.now(),
          },
        ],
        itemHref: (i) => `/p/${i.id}`,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    expect(await screen.findByText('Gone')).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});
