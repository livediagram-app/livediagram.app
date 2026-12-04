'use client';

// A model page's chrome while it is in focus (docs/specs/032-model/model-pages.md "The 3D tools", "The Part panel"):
// the tools are in the palette strip (useModelStripTools); the Part panel is Quick Style: on a desktop docked as its
// sidebar down the canvas's left, on a phone a row on the page's Appearance opening its sheet. And the dialogs.
import { createPortal } from 'react-dom';
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useQuickStyleSidebarSlot } from '@/lib/quick-style-bar-slots';
import { selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { ModelDialogs } from './ModelDialogs';
import { ModelPartPanel } from './ModelPartPanel';
import { ModelPartPhone } from './ModelPartPhone';
import { ModelWatchHost } from './watch/ModelWatchHost';

export function ModelChrome({
  model,
  pages,
  designName,
}: {
  model: ModelEditorView;
  pages: readonly LaidOutPage[];
  designName: string;
}) {
  const mobile = useIsMobileViewport();
  const ui = useModelUi();
  const slot = useQuickStyleSidebarSlot();
  const chosen = selectionOn(ui, model.focusId).length > 0;
  if (!model.focusId) return <ModelDialogs model={model} pages={pages} designName={designName} />;
  // On a phone the tools are in the palette strip, as on a desktop (useModelStripTools), and the Part panel opens from
  // the page's Appearance, as Quick Style does there (ModelPartPhone).
  if (mobile)
    return (
      <>
        <ModelDialogs model={model} pages={pages} designName={designName} />
        <ModelPartPhone model={model} chosen={chosen} />
        <ModelWatchHost view={model} />
      </>
    );
  return (
    <>
      <ModelDialogs model={model} pages={pages} designName={designName} />
      {/* The Part panel is the Quick Style sidebar, docked down the canvas's left (QuickStyleSidebarSlot). */}
      {slot ? createPortal(<ModelPartPanel model={model} docked />, slot) : null}
      <ModelWatchHost view={model} />
    </>
  );
}
