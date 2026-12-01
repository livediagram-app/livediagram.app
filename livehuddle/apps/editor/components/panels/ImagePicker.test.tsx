// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ImageSummary } from '@livehuddle/api-schema';

// The image picker: upload, the person's gallery and search. It reads the open Space's list (`?d=`): on a team's
// Space the team's pictures come first (liveworkspace/docs/specs/006-media/media.md "Team galleries").

type Listed = {
  images: ImageSummary[];
  team?: { id: string; name: string; images: ImageSummary[] };
};
const { apiListImages, apiListPickerImages } = vi.hoisted(() => ({
  apiListImages: vi.fn(async () => []),
  apiListPickerImages: vi.fn(async (): Promise<Listed | null> => ({ images: [] })),
}));
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api-client')>()),
  apiListImages,
  apiListPickerImages,
  apiFetchImageBlobUrl: vi.fn(async () => null),
}));

const picture = (id: string, originalName: string) =>
  ({
    id,
    originalName,
    contentType: 'image/png',
    size: 10,
    width: 10,
    height: 10,
    sha256: id,
    createdAt: '2026-11-30T00:00:00.000Z',
  }) as unknown as ImageSummary;

const { ImagePicker } = await import('./ImagePicker');

function show() {
  render(
    <ImagePicker
      ownerId="user_1"
      documentId="doc-1"
      forElementId={null}
      onSelect={vi.fn()}
      onClose={vi.fn()}
    />,
  );
}

afterEach(() => {
  apiListImages.mockClear();
  apiListPickerImages.mockClear();
});

describe('ImagePicker', () => {
  it('offers the gallery and search, and reads the gallery', () => {
    show();
    expect(screen.getByRole('button', { name: /Gallery/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Search' })).toBeTruthy();
    expect(apiListPickerImages).toHaveBeenCalledWith('user_1', 'doc-1');
  });

  it('shows an empty gallery as the shared empty state', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /Gallery/ }));
    expect((await screen.findByText('No images yet')).closest('[data-empty-state]')).toBeTruthy();
  });

  it("on a team's Space, shows the team's pictures first, with no Delete, then My Work", async () => {
    apiListPickerImages.mockResolvedValueOnce({
      images: [picture('mine', 'mine.png')],
      team: { id: 'team_1', name: 'Acme', images: [picture('ours', 'ours.png')] },
    });
    show();
    fireEvent.click(screen.getByRole('button', { name: /Gallery/ }));
    const team = await screen.findByRole('region', { name: 'Acme' });
    const mine = screen.getByRole('region', { name: 'My Work' });
    expect(team.compareDocumentPosition(mine) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use ours.png' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete ours.png' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete mine.png' })).toBeTruthy();
  });

  it("on a personal Space, lists the person's own with no headings", async () => {
    apiListPickerImages.mockResolvedValueOnce({ images: [picture('mine', 'mine.png')] });
    show();
    fireEvent.click(screen.getByRole('button', { name: /Gallery/ }));
    expect(await screen.findByRole('button', { name: 'Use mine.png' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'My Work' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete mine.png' })).toBeTruthy();
  });
});
