// A model page's 3D tools in the palette strip (docs/specs/032-model/model-pages.md "The 3D tools",
// docs/specs/007-editor/toolbar-layout.md): while one is in focus, in place of the strip's categories for someone who
// may edit it; for a Participant or a Viewer, View and Export at the strip's end. On a phone, nothing in place of the
// categories (its tools are a row, ModelChrome), and nothing while the chrome is away.
import dynamic from 'next/dynamic';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { loadModelTools } from '@/lib/editor-deferred-code';

const ModelTools = dynamic(loadModelTools, { ssr: false });

export function useModelStripTools({
  model,
  isMobile,
  chromeHidden,
}: {
  model: ModelEditorView | undefined;
  isMobile: boolean;
  chromeHidden: boolean;
}) {
  // On a phone the tools are a row at the bottom (ModelChrome): the strip keeps only its search, none of the board's
  // categories (Shapes, Write) that make nothing on a model.
  if (model?.focusId && isMobile && !chromeHidden)
    return { node: null, inPlaceOfCategories: true, id: 'model-tools' };
  const shown = !!model?.focusId && !isMobile && !chromeHidden;
  return shown
    ? {
        node: <ModelTools model={model} placement="strip" inspect={!model.canEdit} />,
        inPlaceOfCategories: model.canEdit,
        id: 'model-tools',
      }
    : null;
}
