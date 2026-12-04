'use client';

// A model tab's one model, filling the editor (docs/specs/032-model/model-pages.md "One model a tab"): its 3D view
// over the whole canvas, under the floating chrome, rather than a page on the board. Its page is always in focus
// (useModelEditor), so the view is always live; the canvas under it is never reached (no pan, no canvas zoom: the
// zoom buttons move the camera instead).
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { ModelPagesLayer } from './ModelPagesLayer';
import { ModelCanvasOverlay } from './ModelCanvasOverlay';

export function ModelStage({
  pages,
  model,
}: {
  pages: readonly LaidOutPage[];
  model: ModelEditorView;
}) {
  const page =
    pages.find((p) => p.kind === 'model' && p.id === model.focusId) ??
    pages.find((p) => p.kind === 'model') ??
    null;
  if (!page) return null;
  const one = [page];
  return (
    <div data-model-stage="" data-own-wheel="" className="absolute inset-0">
      <ModelPagesLayer pages={one} model={model} stage />
      <ModelCanvasOverlay pages={one} model={model} zoom={1} spaceHeld={false} stage />
    </div>
  );
}
