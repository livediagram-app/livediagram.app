// A model page's 3D tools in the palette strip (docs/specs/032-model/model-pages.md "The 3D tools",
// docs/specs/007-editor/toolbar-layout.md): while one is in focus, in place of the strip's categories for someone who
// may edit it; for a Participant or a Viewer, View and Export at the strip's end. Not on a phone (its tools row,
// ModelChrome), and not while the chrome is away.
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
  const shown = !!model?.focusId && !isMobile && !chromeHidden;
  return shown
    ? {
        node: <ModelTools model={model} placement="strip" inspect={!model.canEdit} />,
        inPlaceOfCategories: model.canEdit,
        id: 'model-tools',
      }
    : null;
}
