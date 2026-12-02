'use client';

// The model pages on their sheets (docs/specs/032-model/model-pages.md "The viewport"): each on its backdrop, the page
// in focus drawn live in WebGL (its canvas found by the viewport, ModelCanvasOverlay), every other its last picture,
// or a cube glyph and its part count while it has none. Under the elements, as the sheets are.
import type { LaidOutPage } from '@livedesign/design';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { liveCanvas } from '@/lib/model-editor/live-canvas';
import { ModelGlyphs } from './model-icons';

export const MODEL_BACKDROP =
  'bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-950';

const partsLine = (n: number) => (n === 1 ? '1 part' : `${n} parts`);

export function ModelPagesLayer({
  pages,
  model,
  stage = false,
}: {
  pages: readonly LaidOutPage[];
  model: ModelEditorView;
  // A model tab's one page, filling the editor (ModelStage) rather than on its sheet.
  stage?: boolean;
}) {
  return (
    <>
      {pages
        .filter((p) => p.kind === 'model')
        .map((page) => {
          const live = model.focusId === page.id && !!model.builder;
          const preview = model.previews[page.id];
          const count = model.models[page.id]?.parts.length ?? 0;
          return (
            <div
              key={page.id}
              data-model-page={page.id}
              className={`pointer-events-none absolute overflow-hidden ${MODEL_BACKDROP}`}
              style={
                stage
                  ? { inset: 0 }
                  : {
                      left: page.rect.x,
                      top: page.rect.y,
                      width: page.rect.width,
                      height: page.rect.height,
                    }
              }
            >
              {live ? (
                <canvas
                  ref={liveCanvas.set}
                  className="absolute inset-0 h-full w-full"
                  aria-label="3D view of the model"
                />
              ) : preview ? (
                <img
                  src={preview}
                  alt=""
                  draggable={false}
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
                  {ModelGlyphs.cube(96)}
                  <span className="text-3xl font-medium">
                    {model.failed ? 'The 3D view could not load' : partsLine(count)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
    </>
  );
}
