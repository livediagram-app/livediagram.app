// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { ModelImageDialog } from './ModelImageDialog';
import { modelView } from './model-view-test-utils';

const addPicture = vi.fn(async () => {});
vi.mock('@/lib/model-editor/model-import', () => ({
  addPicture: (...a: unknown[]) => addPicture(...(a as [])),
}));
const fetchBlob = vi.fn(async () => new Blob(['x'], { type: 'image/png' }) as Blob | null);
vi.mock('@/lib/api/images', () => ({ apiFetchImageBlob: () => fetchBlob() }));
// The picker itself: one picture to pick.
vi.mock('@/components/panels/ImagePicker', () => ({
  ImagePicker: ({ onSelect }: { onSelect: (i: unknown) => void }) => (
    <button
      type="button"
      onClick={() => onSelect({ id: 'img1', width: 10, height: 10, originalName: 'Logo.png' })}
    >
      Pick
    </button>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const scoped = (canEdit = true) => {
  const { view } = modelView([], canEdit);
  return {
    ...view,
    blobs: { ownerId: 'o', designId: 'd', shareCode: null },
  } as ModelEditorView;
};

// docs/specs/032-model/model-pages.md "Importing a file": Basic's Image.
describe('the Image picker', () => {
  it('traces the picture picked into a part named after it', async () => {
    const view = scoped();
    const close = vi.fn();
    render(<ModelImageDialog model={view} onClose={close} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pick' }));
    expect(close).toHaveBeenCalled();
    await waitFor(() => expect(addPicture).toHaveBeenCalled());
    expect(addPicture.mock.calls[0]).toEqual([view, expect.any(Blob), 'Logo', 'ModelImage']);
  });

  it('says so when the picture cannot be opened, and offers nothing to a Viewer', async () => {
    fetchBlob.mockResolvedValueOnce(null);
    const view = scoped();
    render(<ModelImageDialog model={view} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pick' }));
    await waitFor(() =>
      expect(view.toast).toHaveBeenCalledWith('That picture could not be opened.'),
    );
    expect(addPicture).not.toHaveBeenCalled();
    cleanup();
    render(<ModelImageDialog model={scoped(false)} onClose={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Pick' })).toBeNull();
  });
});
