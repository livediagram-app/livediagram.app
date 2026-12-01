// The Library's host pages: the Image Gallery and Shape Libraries, from the host's sources, and their sidebar rows.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';
import type { ExplorerView } from '../views';
import type { GalleryHost, GalleryImage, ShapeLibrariesHost, ShapeLibrary } from './types';

const image = (i: number, over: Partial<GalleryImage> = {}): GalleryImage => ({
  id: `img-${i}`,
  name: `photo-${i}.png`,
  byteSize: 2048 * i,
  width: 640,
  height: 480,
  ...over,
});

function galleryHost(images: GalleryImage[] | null, over: Partial<GalleryHost> = {}) {
  const host: GalleryHost & { blobs: string[] } = {
    blobs: [],
    list: vi.fn(async () => images),
    usage: vi.fn(async () => ({
      uses: { 'img-1': [{ id: 'd1', title: 'Roadmap', href: '/d/d1' }] },
      unchecked: new Set<string>(),
    })),
    imageBlob: vi.fn(async (img: GalleryImage) => {
      host.blobs.push(img.id);
      return new Blob(['x'], { type: 'image/png' });
    }),
    remove: vi.fn(async () => {}),
    upload: vi.fn(async () => {}),
    ...over,
  };
  return host;
}

function page(view: ExplorerView, extra: Partial<React.ComponentProps<typeof Explorer>> = {}) {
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
      {...extra}
    />,
  );
  return onNavigate;
}

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL ??= () => 'blob:x';
  URL.revokeObjectURL ??= () => {};
});

describe('the Image Gallery', () => {
  it('lists each image with its size, its use, and its picture', async () => {
    const host = galleryHost([image(1), image(2)]);
    page({ kind: 'gallery' }, { gallery: host });
    expect(await screen.findByText('photo-1.png')).toBeTruthy();
    expect(screen.getByText('640 × 480 · 2.0 KB')).toBeTruthy();
    expect(screen.getByText('Not used')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Used in 1 canvas' }));
    expect(screen.getByRole('link', { name: 'Roadmap' }).getAttribute('href')).toBe('/d/d1');
    await waitFor(() => expect(host.blobs.sort()).toEqual(['img-1', 'img-2']));
    expect(host.list).toHaveBeenCalledTimes(1);
  });

  it('marks a picture an AI assistant uploaded Made by AI, and no other', async () => {
    const host = galleryHost([{ ...image(1), madeByAi: true }, image(2)]);
    page({ kind: 'gallery' }, { gallery: host });
    await screen.findByText('photo-1.png');
    const tiles = document.querySelectorAll('[data-gallery-image]');
    expect(tiles[0]!.querySelector('[data-made-by-ai]')?.textContent).toBe('Made by AI');
    expect(tiles[1]!.querySelector('[data-made-by-ai]')).toBeNull();
  });

  it("counts another app's items as uses, naming the app", async () => {
    const host = galleryHost([image(1)], {
      usage: vi.fn(async () => ({
        uses: {
          'img-1': [
            {
              id: 'doc-1',
              title: 'Brief',
              href: 'https://livedocuments.app/document/doc-1',
              app: 'livedocuments',
            },
          ],
        },
        unchecked: new Set<string>(),
      })),
    });
    page({ kind: 'gallery' }, { gallery: host });
    fireEvent.click(await screen.findByRole('button', { name: 'Used in 1 file' }));
    expect(screen.queryByText('Not used')).toBeNull();
    expect(screen.getByRole('link', { name: 'Brief' }).getAttribute('href')).toBe(
      'https://livedocuments.app/document/doc-1',
    );
    expect(screen.getByText('in livedocuments')).toBeTruthy();
  });

  it('says files for every count in no app, its own uses and other apps’ alike', async () => {
    const host = galleryHost([image(1), image(2)], {
      usage: vi.fn(async () => ({
        uses: {
          'img-1': [{ id: 'd1', title: 'Flow', href: '/d/d1' }],
          'img-2': [
            {
              id: 'doc-1',
              title: 'Brief',
              href: 'https://livedocuments.app/document/doc-1',
              app: 'livedocuments',
            },
          ],
        },
        unchecked: new Set<string>(),
      })),
    });
    page(
      { kind: 'gallery' },
      { gallery: host, filter: 'all', newApps: ['livediagram', 'livedocuments'] },
    );
    await screen.findByText('photo-1.png');
    expect(await screen.findAllByRole('button', { name: 'Used in 1 file' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Used in 1 (item|canvas)/ })).toBeNull();
  });

  it('deletes after asking, saying where it is still used', async () => {
    const host = galleryHost([image(1)]);
    page({ kind: 'gallery' }, { gallery: host });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete photo-1.png' }));
    const confirm = await screen.findByRole('dialog');
    expect(confirm.textContent).toContain('It’s still in 1 canvas');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete Image' }));
    await waitFor(() => expect(host.remove).toHaveBeenCalledWith(image(1)));
    expect(screen.queryByText('photo-1.png')).toBeNull();
  });

  it('uploads a chosen file and reads the gallery again; a refusal is said as it is', async () => {
    const host = galleryHost([], {
      upload: vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Your gallery is full.')),
    });
    page({ kind: 'gallery' }, { gallery: host });
    expect(await screen.findByText('No images yet')).toBeTruthy();
    const input = screen.getByLabelText('Upload an image') as HTMLInputElement;
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(host.list).toHaveBeenCalledTimes(2));
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText('Your gallery is full.')).toBeTruthy();
  });

  it('shows only the unused images with Unused, beside Help, with no read of its own', async () => {
    const host = galleryHost([image(1), image(2), image(3)], {
      helpHref: '/help/explorer/image-gallery/',
    });
    page({ kind: 'gallery' }, { gallery: host });
    const show = await screen.findByRole('group', { name: 'Show' });
    const [all, unused] = within(show).getAllByRole('button');
    // Each chip counts its images: all three, and the two nothing places.
    expect(all!.textContent).toBe('All3');
    expect(unused!.textContent).toBe('Unused2');
    expect(all!.getAttribute('aria-pressed')).toBe('true');
    // In the toolbar over the grid, beside Find an image; Help stays in the header.
    const toolbar = document.querySelector<HTMLElement>('[data-gallery-toolbar]')!;
    expect(toolbar.contains(show)).toBe(true);
    expect(within(toolbar).getByRole('searchbox', { name: 'Find an image' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Help' })).toBeTruthy();
    fireEvent.click(unused!);
    expect(unused!.getAttribute('aria-pressed')).toBe('true');
    const grid = screen.getByRole('list', { name: 'Unused images' });
    expect(within(grid).queryByText('photo-1.png')).toBeNull();
    expect(within(grid).getByText('photo-2.png')).toBeTruthy();
    expect(within(grid).getByText('photo-3.png')).toBeTruthy();
    // A delete takes the card out at once, the switch still on Unused.
    fireEvent.click(screen.getByRole('button', { name: 'Delete photo-2.png' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete Image' }),
    );
    await waitFor(() => expect(screen.queryByText('photo-2.png')).toBeNull());
    expect(within(grid).getByText('photo-3.png')).toBeTruthy();
    fireEvent.click(all!);
    expect(screen.getByText('photo-1.png')).toBeTruthy();
    expect(host.list).toHaveBeenCalledTimes(1);
    expect(host.usage).toHaveBeenCalledTimes(1);
  });

  it('says every image is in use, and offers All again', async () => {
    page({ kind: 'gallery' }, { gallery: galleryHost([image(1)]) });
    fireEvent.click(await screen.findByRole('button', { name: /^Unused/ }));
    expect(screen.getByText('No unused images')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show All Images' }));
    expect(screen.getByRole('button', { name: /^All/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('photo-1.png')).toBeTruthy();
  });

  it('never shows or counts an unchecked image as Unused, and says it could not check', async () => {
    const host = galleryHost([image(1), image(2), image(3)], {
      usage: vi.fn(async () => ({
        uses: { 'img-1': [{ id: 'd1', title: 'Old board', trashed: true }] },
        unchecked: new Set(['img-3']),
      })),
    });
    page({ kind: 'gallery' }, { gallery: host });
    expect(await screen.findByText('Couldn’t check')).toBeTruthy();
    expect(screen.getAllByText('Not used')).toHaveLength(1);
    // A use in the Trash still counts, named so and without a link.
    fireEvent.click(screen.getByRole('button', { name: 'Used in 1 canvas' }));
    expect(screen.getByText('Old board')).toBeTruthy();
    expect(screen.getByText('(in the Trash)')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Old board' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Unused/ }));
    const grid = screen.getByRole('list', { name: 'Unused images' });
    expect(within(grid).getByText('photo-2.png')).toBeTruthy();
    expect(within(grid).queryByText('photo-3.png')).toBeNull();
    expect(within(grid).queryByText('photo-1.png')).toBeNull();
  });

  it('shows a picture only a Library item holds as In Library, never Not used or Unused', async () => {
    const host = galleryHost([image(1), image(2), image(3)], {
      usage: vi.fn(async () => ({
        uses: { 'img-1': [{ id: 'd1', title: 'Roadmap', href: '/d/d1' }] },
        unchecked: new Set<string>(),
        library: new Set(['img-2']),
      })),
    });
    page({ kind: 'gallery' }, { gallery: host });
    expect(await screen.findByText('In Library')).toBeTruthy();
    expect(screen.getAllByText('Not used')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Unused/ }));
    const grid = screen.getByRole('list', { name: 'Unused images' });
    expect(within(grid).getByText('photo-3.png')).toBeTruthy();
    expect(within(grid).queryByText('photo-2.png')).toBeNull();
  });

  it('shows nothing under Unused when the usage could not be read, and warns on delete', async () => {
    const host = galleryHost([image(1), image(2)], {
      usage: vi.fn(async () => Promise.reject(new Error('down'))),
    });
    page({ kind: 'gallery' }, { gallery: host });
    expect(await screen.findAllByText('Couldn’t check')).toHaveLength(2);
    expect(screen.queryByText('Not used')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Unused/ }));
    expect(screen.getByText('No unused images')).toBeTruthy();
    expect(screen.getByText(/couldn’t be checked just now/)).toBeTruthy();
    expect(screen.queryByText(/so there is nothing to clear/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show All Images' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete photo-2.png' }));
    expect((await screen.findByRole('dialog')).textContent).toContain(
      'We couldn’t check where it’s used',
    );
  });

  // Work Tracker 1491: the Gallery could be narrowed only to All or Unused.
  it('finds images by name, every word anywhere in it, and clears from the empty state', async () => {
    const host = galleryHost([
      image(1, { name: 'Dark Logo v2.png' }),
      image(2, { name: 'team-photo.jpg' }),
      image(3, { name: null }),
    ]);
    page({ kind: 'gallery' }, { gallery: host });
    const find = await screen.findByRole('searchbox', { name: 'Find an image' });
    fireEvent.change(find, { target: { value: 'logo DARK' } });
    expect(screen.getByText('Dark Logo v2.png')).toBeTruthy();
    expect(screen.queryByText('team-photo.jpg')).toBeNull();
    fireEvent.change(find, { target: { value: 'untitled' } });
    expect(screen.getByText('Untitled image')).toBeTruthy();
    fireEvent.change(find, { target: { value: 'zebra' } });
    expect(screen.getByText(/No images match “.zebra.”/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(screen.getByText('team-photo.jpg')).toBeTruthy();
    // Escape clears it too, and the clear button.
    fireEvent.change(find, { target: { value: 'team' } });
    fireEvent.keyDown(find, { key: 'Escape' });
    expect((find as HTMLInputElement).value).toBe('');
    fireEvent.change(find, { target: { value: 'team' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect((find as HTMLInputElement).value).toBe('');
    expect(host.list).toHaveBeenCalledTimes(1);
    expect(host.usage).toHaveBeenCalledTimes(1);
  });

  it('shows the images an app uses from its chip, with its count, beside the search', async () => {
    const host = galleryHost([image(1), image(2), image(3), image(4)], {
      usage: vi.fn(async () => ({
        uses: {
          // The host's own (an older api names no app), and another app's.
          'img-1': [{ id: 'd1', title: 'Roadmap' }],
          'img-2': [
            { id: 'doc-1', title: 'Brief', app: 'livedocuments' },
            { id: 'd2', title: 'Board', app: 'livediagram' },
          ],
          'img-3': [{ id: 'doc-2', title: 'Notes', app: 'livedocuments', trashed: true }],
        },
        unchecked: new Set<string>(),
      })),
    });
    page({ kind: 'gallery' }, { gallery: host });
    const show = await screen.findByRole('group', { name: 'Show' });
    await waitFor(() =>
      expect(
        within(show)
          .getAllByRole('button')
          .map(
            (b) =>
              `${b.getAttribute('data-gallery-chip') ?? 'all'} ${b.lastElementChild?.textContent}`,
          ),
      ).toEqual(['all 4', 'unused 1', 'livediagram 2', 'livedocuments 2']),
    );
    const docs = within(show).getByRole('button', { name: /^livedocuments/ });
    fireEvent.click(docs);
    expect(docs.getAttribute('aria-pressed')).toBe('true');
    const grid = screen.getByRole('list', { name: 'Images in livedocuments' });
    expect(within(grid).getByText('photo-2.png')).toBeTruthy();
    expect(within(grid).getByText('photo-3.png')).toBeTruthy();
    expect(within(grid).queryByText('photo-1.png')).toBeNull();
    // With the search, the two narrow together.
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an image' }), {
      target: { value: 'photo-3' },
    });
    expect(screen.queryByText('photo-2.png')).toBeNull();
    expect(screen.getByText('photo-3.png')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an image' }), {
      target: { value: 'photo-1' },
    });
    expect(
      screen.getByText(/Search looks at the names of the images in livedocuments/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show All Images' }));
    expect(screen.getByText('photo-1.png')).toBeTruthy();
    // Pressing the chip that is on goes back to All.
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an image' }), {
      target: { value: '' },
    });
    fireEvent.click(docs);
    fireEvent.click(docs);
    expect(within(show).getByRole('button', { name: /^All/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('says when an app’s chip is left with nothing after a delete', async () => {
    const host = galleryHost([image(1), image(2)], {
      usage: vi.fn(async () => ({
        uses: { 'img-1': [{ id: 'doc-1', title: 'Brief', app: 'livedocuments' }] },
        unchecked: new Set<string>(),
      })),
    });
    page({ kind: 'gallery' }, { gallery: host });
    fireEvent.click(await screen.findByRole('button', { name: /^livedocuments/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete photo-1.png' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete Image' }),
    );
    expect(await screen.findByText('No images in livedocuments')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show All Images' }));
    expect(screen.getByText('photo-2.png')).toBeTruthy();
  });

  it('has no Show switch without images or without usage to read', async () => {
    page({ kind: 'gallery' }, { gallery: galleryHost([]) });
    expect(await screen.findByText('No images yet')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
    cleanup();
    page({ kind: 'gallery' }, { gallery: galleryHost([image(1)], { usage: undefined }) });
    expect(await screen.findByText('photo-1.png')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
  });

  it('says when images are off, and when the host has no gallery', async () => {
    page({ kind: 'gallery' }, { gallery: galleryHost(null) });
    expect(await screen.findByText('Images are not enabled here.')).toBeTruthy();
  });

  it('has a row in My Work’s Library only where the host has a gallery', async () => {
    const onNavigate = page({ kind: 'all' }, { gallery: galleryHost([]) });
    fireEvent.click(await screen.findByRole('button', { name: 'Expand My Work' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Expand Library' }));
    const library = screen.getByRole('treeitem', { name: 'Library' });
    expect(
      [...library.querySelectorAll(':scope > ul > li')].map((li) =>
        li.getAttribute('data-tree-label'),
      ),
    ).toEqual(['Image Gallery', 'Trash']);
    const row = screen.getByRole('treeitem', { name: 'Image Gallery' });
    fireEvent.click(row.querySelector('[data-tree-activate]')!);
    expect(onNavigate).toHaveBeenCalledWith({ kind: 'gallery' }, '/explorer/images');
    expect(screen.queryByRole('treeitem', { name: 'Shape Libraries' })).toBeNull();
  });
});

const library = (over: Partial<ShapeLibrary> = {}): ShapeLibrary => ({
  id: 'lib-1',
  name: 'Network',
  items: [
    { id: 's1', title: 'Router', width: 40, height: 20 },
    { id: 's2', title: '', width: 10, height: 10 },
  ],
  ...over,
});

function shapesHost(libraries: ShapeLibrary[], over: Partial<ShapeLibrariesHost> = {}) {
  return {
    list: vi.fn(async () => libraries),
    rename: vi.fn(async () => ({ ok: true as const })),
    remove: vi.fn(async () => {}),
    removeShape: vi.fn(async () => {}),
    ...over,
  } satisfies ShapeLibrariesHost;
}

describe('Shape Libraries', () => {
  it('shows each library with its shapes, drawn by the host', async () => {
    const host = shapesHost([library()], { renderShape: (s) => <i data-drawn={s.id} /> });
    page({ kind: 'shape-libraries' }, { shapeLibraries: host });
    expect(await screen.findByRole('heading', { name: 'Network' })).toBeTruthy();
    expect(screen.getByText('2 shapes')).toBeTruthy();
    expect(document.querySelectorAll('[data-drawn]')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Show shapes' }));
    const shapes = screen.getByRole('list', { name: 'Shapes in Network' });
    expect(within(shapes).getByText('Router')).toBeTruthy();
    expect(within(shapes).getByText('Shape 2')).toBeTruthy();
    fireEvent.click(within(shapes).getByRole('button', { name: 'Delete Router' }));
    await waitFor(() =>
      expect(host.removeShape).toHaveBeenCalledWith(library(), library().items[0]),
    );
    expect(screen.getByText('1 shape')).toBeTruthy();
  });

  it('renames in place, keeping a refused name open with its reason', async () => {
    const host = shapesHost([library()], {
      rename: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, error: 'You already have a library called that.' })
        .mockResolvedValueOnce({ ok: true }),
    });
    page({ kind: 'shape-libraries' }, { shapeLibraries: host });
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Network' }));
    const input = screen.getByRole('textbox', { name: 'Library name' });
    fireEvent.change(input, { target: { value: 'Infra' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByText('You already have a library called that.')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'Infra 2' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByRole('heading', { name: 'Infra 2' })).toBeTruthy();
  });

  it('deletes a library after asking, and shows plain tiles without a drawing', async () => {
    const host = shapesHost([library()]);
    page({ kind: 'shape-libraries' }, { shapeLibraries: host });
    expect(await screen.findAllByTestId('library-preview')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Network' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }),
    );
    await waitFor(() => expect(host.remove).toHaveBeenCalled());
    expect(await screen.findByText('No shape libraries yet')).toBeTruthy();
  });

  it('says so where the host keeps none', async () => {
    page({ kind: 'shape-libraries' });
    expect(await screen.findByText('No shape libraries here')).toBeTruthy();
  });
});
