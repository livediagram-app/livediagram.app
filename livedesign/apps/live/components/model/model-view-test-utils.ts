// A model editor view for component tests: a model held here, each edit applied to it as a commit would.
import { vi } from 'vitest';
import type { Model } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';

export function modelView(parts: Model['parts'], canEdit = true) {
  const box = { model: { parts } as Model };
  const edit = vi.fn(
    (change: (m: Model) => Model | null, _event?: string, _live?: boolean | 'follow') => {
      if (!canEdit) return;
      const next = change(box.model);
      if (next) box.model = next;
    },
  );
  const view = {
    hasModelPage: true,
    tabId: 't1',
    focusId: 'p1',
    get model() {
      return box.model;
    },
    get whole() {
      return box.model;
    },
    plate: 1,
    get models() {
      return { p1: box.model };
    },
    canEdit,
    locked: false,
    runtime: null,
    builder: null,
    failed: false,
    press: vi.fn(),
    edit,
    editWhole: (change: (m: Model) => Model | null, event?: string) => edit(change, event),
    settle: vi.fn(),
    previews: {},
    setPreview: vi.fn(),
    toast: vi.fn(),
    blobs: null,
    meshes: 0,
    meshLoaded: vi.fn(),
  } as ModelEditorView;
  return { view, box, edit };
}
