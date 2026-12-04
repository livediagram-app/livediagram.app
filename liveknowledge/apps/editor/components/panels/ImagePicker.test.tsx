// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The image picker in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface
// table): upload only, and the person's gallery is never read.

// The picker reads the open item's list (`?d=`), the item's team's pictures with it.
const { apiListImages, apiListPickerImages } = vi.hoisted(() => ({
  apiListImages: vi.fn(async () => []),
  apiListPickerImages: vi.fn(async () => ({ images: [] })),
}));
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api-client')>()),
  apiListImages,
  apiListPickerImages,
}));

const { ImagePicker } = await import('./ImagePicker');

function show(uploadOnly?: boolean) {
  render(
    <ImagePicker
      ownerId="user_1"
      documentId="doc-1"
      forElementId={null}
      onSelect={vi.fn()}
      onClose={vi.fn()}
      uploadOnly={uploadOnly}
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
    expect(apiListPickerImages).toHaveBeenCalledWith('user_1', expect.any(String));
  });

  it('shows an empty gallery as the shared empty state', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /Gallery/ }));
    expect((await screen.findByText('No images yet')).closest('[data-empty-state]')).toBeTruthy();
  });

  it('offers upload only in a workbench, and never reads the gallery', () => {
    show(true);
    expect(screen.queryByRole('button', { name: /Gallery/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Search' })).toBeNull();
    expect(screen.getByText('Drop, paste, or click to choose an image')).toBeTruthy();
    expect(apiListImages).not.toHaveBeenCalled();
    expect(apiListPickerImages).not.toHaveBeenCalled();
  });
});
