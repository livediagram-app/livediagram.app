// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { useModelStripTools } from './useModelStripTools';

vi.mock('next/dynamic', () => ({ default: () => () => null }));

const model = (canEdit: boolean) => ({ focusId: 'p1', canEdit }) as unknown as ModelEditorView;

// docs/specs/032-model/model-pages.md "The 3D tools".
describe('useModelStripTools', () => {
  it('puts the 3D tools in place of the categories on a desktop, for an editor', () => {
    const t = useModelStripTools({ model: model(true), isMobile: false, chromeHidden: false });
    expect(t).toMatchObject({ inPlaceOfCategories: true, id: 'model-tools' });
    expect(t!.node).not.toBeNull();
  });

  it('puts the tools in a phone strip in place of the categories, as on a desktop', () => {
    const t = useModelStripTools({ model: model(true), isMobile: true, chromeHidden: false });
    expect(t?.node).not.toBeNull();
    expect(t).toMatchObject({ inPlaceOfCategories: true, id: 'model-tools' });
  });

  it('keeps the 2D categories off a model page that cannot be edited (a Viewer, a locked page)', () => {
    const t = useModelStripTools({ model: model(false), isMobile: false, chromeHidden: false });
    expect(t).toMatchObject({ inPlaceOfCategories: true, id: 'model-tools' });
  });

  it('adds nothing with no model in focus, or the chrome away', () => {
    expect(
      useModelStripTools({ model: undefined, isMobile: true, chromeHidden: false }),
    ).toBeNull();
    expect(
      useModelStripTools({ model: model(true), isMobile: false, chromeHidden: true }),
    ).toBeNull();
  });
});
