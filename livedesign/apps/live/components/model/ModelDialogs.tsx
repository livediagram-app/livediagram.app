'use client';

// The model pages' dialogs (docs/specs/032-model/model-pages.md "Exports"): the 3D Print export (ModelExportDialog),
// a centred modal with its illustrated header, and Basic's Image picker (ModelImageDialog).
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, useModelUi } from '@/lib/model-editor/model-ui';
import { ModelExportDialog } from './ModelExportDialog';
import { ModelImageDialog } from './ModelImageDialog';

export function ModelDialogs({
  model,
  pages,
  designName,
}: {
  model: ModelEditorView;
  pages: readonly LaidOutPage[];
  designName: string;
}) {
  const { dialog } = useModelUi();
  const close = () => modelUi.openDialog(null);
  if (dialog === 'export')
    return (
      <ModelExportDialog model={model} pages={pages} designName={designName} onClose={close} />
    );
  if (dialog === 'image') return <ModelImageDialog model={model} onClose={close} />;
  return null;
}
