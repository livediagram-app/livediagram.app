// @vitest-environment jsdom
// An image picker's gallery in its spaces (liveworkspace/docs/specs/006-media/media.md "Team galleries", "In the
// editors"): the team's pictures first under its name, then My Work's; the list read for the open item.
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ImageSummary } from '@liveworkspace/api-schema/image-summary';
import { PickerGallerySections, pickerGallerySections } from './PickerGallerySections';
import { createImageGallery, pickerGalleryOf } from '../../hooks/ui/useImageGallery';

const img = (id: string, over: Partial<ImageSummary> = {}): ImageSummary => ({
  id,
  contentType: 'image/png',
  byteSize: 1,
  width: 1,
  height: 1,
  createdAt: 1,
  ...over,
});
const TEAM = { id: 't1', name: 'Design' };

const tiles = (images: ImageSummary[], whose: { team: boolean }) => (
  <ul data-team={String(whose.team)}>
    {images.map((i) => (
      <li key={i.id}>{i.id}</li>
    ))}
  </ul>
);

describe('pickerGalleryOf', () => {
  it("puts the team's pictures first, each marked, then the person's own", () => {
    expect(pickerGalleryOf({ images: [img('a')] })).toEqual([img('a')]);
    expect(pickerGalleryOf({ images: [img('a')], team: { ...TEAM, images: [img('t')] } })).toEqual([
      img('t', { team: TEAM }),
      img('a'),
    ]);
  });
});

describe('PickerGallerySections', () => {
  it('draws one unnamed section on a person’s own item', () => {
    render(<PickerGallerySections gallery={[img('a')]} renderTiles={tiles} />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('a').closest('ul')!.getAttribute('data-team')).toBe('false');
  });

  it("names the team's section first, then My Work, and says what an empty one is", () => {
    render(
      <PickerGallerySections
        gallery={pickerGalleryOf({ images: [], team: { ...TEAM, images: [img('t')] } })}
        renderTiles={tiles}
      />,
    );
    const sections = screen.getAllByRole('region');
    expect(sections.map((s) => s.getAttribute('aria-label'))).toEqual(['Design', 'My Work']);
    expect(within(sections[0]!).getByText('t').closest('ul')!.getAttribute('data-team')).toBe(
      'true',
    );
    expect(within(sections[1]!).getByText('Your own images show here.')).toBeTruthy();
  });

  it('names a nameless team', () => {
    const sections = pickerGallerySections([img('t', { team: { id: 't1', name: '' } })]);
    expect(sections.map((s) => s.label)).toEqual(['Team', 'My Work']);
  });
});

describe('the picker’s list', () => {
  const deps = (over: Partial<Parameters<typeof createImageGallery>[0]> = {}) => ({
    apiListImages: vi.fn(async () => [img('own')]),
    apiListPickerImages: vi.fn(async () => ({
      images: [img('own')],
      team: { ...TEAM, images: [img('t')] },
    })),
    apiFetchImageDataUrl: vi.fn(async () => 'data:x'),
    isOfflineIdSync: (id: string) => id === 'offline',
    ...over,
  });

  it("reads the open item's list, the team's first, and the own list for an Offline item", async () => {
    const d = deps();
    const use = createImageGallery(d);
    const { result, rerender } = renderHook(({ item }) => use('me', item), {
      initialProps: { item: 'doc' },
    });
    await waitFor(() => expect(result.current.gallery?.map((i) => i.id)).toEqual(['t', 'own']));
    expect(d.apiListPickerImages).toHaveBeenCalledWith('me', 'doc');
    rerender({ item: 'offline' });
    await waitFor(() => expect(d.apiListImages).toHaveBeenCalledWith('me'));
  });

  it('says when the list fails, and re-homes an Offline pick or says why it cannot', async () => {
    const fetchUrl = vi.fn(async (): Promise<string | null> => 'data:x');
    const d = deps({
      apiListImages: vi.fn(async () => Promise.reject(new Error('down'))),
      apiFetchImageDataUrl: fetchUrl,
    });
    const use = createImageGallery(d);
    const { result } = renderHook(() => use('me', 'offline'));
    await waitFor(() => expect(result.current.error).toBe('Could not load your gallery.'));
    expect(await result.current.pick(img('a'))).toEqual(img('a', { id: 'data:x' }));
    fetchUrl.mockResolvedValueOnce(null);
    await act(async () => {
      expect(await result.current.pick(img('a'))).toBeNull();
    });
    expect(result.current.error).toMatch(/offline use/);
    const online = renderHook(() => use('me', 'doc'));
    expect(await online.result.current.pick(img('b'))).toEqual(img('b'));
  });

  it('says when uploads are off here', async () => {
    const use = createImageGallery(deps({ apiListPickerImages: vi.fn(async () => null) }));
    const { result } = renderHook(() => use('me', 'doc'));
    await waitFor(() =>
      expect(result.current.error).toBe('Image uploads are not enabled on this deployment.'),
    );
    await act(async () => {});
  });
});
