// A model page's 3D tools in the palette strip (docs/specs/032-model/model-pages.md "The 3D tools",
// docs/specs/007-editor/toolbar-layout.md): while one is in focus, always in place of the strip's categories (a 3D page
// takes no 2D shapes): the part categories for someone who may edit it, nothing to add for a Participant, a Viewer or
// a locked page, Export staying in its card. A phone's strip the same, swiping sideways as its categories do; nothing
// while the chrome is away.
import dynamic from 'next/dynamic';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { loadModelTools } from '@/lib/editor-deferred-code';

const ModelTools = dynamic(loadModelTools, { ssr: false });
const ModelSearchPanel = dynamic(
  () => import('@/components/model/ModelSearchPanel').then((m) => m.ModelSearchPanel),
  { ssr: false },
);

export function useModelStripTools({
  model,
  chromeHidden,
}: {
  model: ModelEditorView | undefined;
  // Kept for the callers; a phone's strip shows them as a desktop's does.
  isMobile?: boolean;
  chromeHidden: boolean;
}) {
  const shown = !!model?.focusId && !chromeHidden;
  return shown
    ? {
        node: <ModelTools model={model} inspect={!model.canEdit} />,
        inPlaceOfCategories: true,
        id: 'model-tools',
        // Search finds 3D parts alone, and the board's Library is not offered.
        search: (close: () => void) => <ModelSearchPanel model={model} close={close} />,
        library: false as const,
        searchLabel: 'Search 3D Parts',
      }
    : null;
}
