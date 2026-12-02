'use client';

// A model page's chrome while it is in focus (docs/specs/032-model/model-pages.md "The 3D tools", "The Part panel"):
// on a desktop the Part panel at the canvas's right edge (the tools are in the palette strip, useModelStripTools); on
// a phone the tools a row at the bottom with a Part button opening the panel as a bottom sheet. And the dialogs.
import { useState } from 'react';
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { CLUSTER_STRIP } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { BottomSheet } from '@liveworkspace/workbench/components/primitives/BottomSheet';
import { toolbarTopClearancePx } from '@/lib/canvas-chrome';
import { selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { ModelDialogs } from './ModelDialogs';
import { ModelPartPanel } from './ModelPartPanel';
import { ModelTools } from './ModelTools';

export function ModelChrome({
  model,
  pages,
  designName,
  scale,
}: {
  model: ModelEditorView;
  pages: readonly LaidOutPage[];
  designName: string;
  scale: number;
}) {
  const mobile = useIsMobileViewport();
  const ui = useModelUi();
  const [sheet, setSheet] = useState(false);
  const chosen = selectionOn(ui, model.focusId).length > 0;
  if (!model.focusId) return <ModelDialogs model={model} pages={pages} designName={designName} />;
  if (mobile)
    return (
      <>
        <ModelDialogs model={model} pages={pages} designName={designName} />
        {sheet && chosen ? (
          <BottomSheet onClose={() => setSheet(false)} zClassName="z-[var(--z-popover)]">
            <ModelPartPanel model={model} sheet />
          </BottomSheet>
        ) : null}
        <div
          className="pointer-events-none absolute inset-x-2 z-[var(--z-panel)] flex"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 64px)' }}
        >
          <div className="pointer-events-auto flex w-full items-stretch gap-2">
            <div className="min-w-0 flex-1">
              <ModelTools model={model} placement="row" inspect={!model.canEdit} />
            </div>
            {chosen ? (
              <button
                type="button"
                aria-expanded={sheet}
                onClick={() => setSheet((o) => !o)}
                className={`${CLUSTER_STRIP} shrink-0 cursor-pointer px-3 text-xs font-semibold text-slate-700 dark:text-slate-200`}
              >
                <span className="my-auto">Part</span>
              </button>
            ) : null}
          </div>
        </div>
      </>
    );
  return (
    <>
      <ModelDialogs model={model} pages={pages} designName={designName} />
      <div
        className="pointer-events-auto absolute right-3 z-[var(--z-panel)]"
        style={{ top: toolbarTopClearancePx(scale) + 8 }}
      >
        <ModelPartPanel model={model} />
      </div>
    </>
  );
}
