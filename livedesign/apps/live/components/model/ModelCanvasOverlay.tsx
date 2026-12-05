'use client';
import { Spinner } from '@liveworkspace/ui';

// A model page's viewport over its sheet (docs/specs/032-model/model-pages.md "The viewport"): a press on any model
// page takes it into focus; on the page in focus every press, drag and wheel is the viewport's (the elements drawn
// over it stay where they are), except held Space and the middle button, which pan the canvas. It owns the live
// ModelScene, keeps it in step with the model, the selection, the gizmo's mode and the view asked for, takes the
// page's keys and pastes, draws a text part's letters the first time it opens, and leaves a picture of the page
// behind when focus moves on. Mounted in the canvas's transformed layer (or filling the editor on a model tab, ModelStage).
import { importModelFiles } from '@/lib/model-editor/model-import';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import { ModelSelectionToolbar } from './ModelSelectionToolbar';
import { ModelEmptyTray } from './ModelEmptyTray';
import { ModelPlateButton } from './ModelPlateButton';
import { MODEL_TILE_TYPE } from './ModelShapeBar';
import { MODEL_TILES } from './model-catalogue';
import type { LaidOutPage } from '@livedesign/design';
import {
  moveParts,
  needsOutline,
  patchParts,
  scaleParts,
  turnParts,
  withGroups,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { liveViewport, useDarkMode, useLiveCanvas } from '@/lib/model-editor/live-canvas';
import { modelUi, selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import {
  escapeTakenElsewhere,
  keysTakenElsewhere,
  modelKeyAction,
} from '@/lib/model-editor/model-keys';
import * as act from '@/lib/model-editor/model-actions';
import { outlineOfSvg } from '@/lib/model-editor/outlines';
import { textPartOutline } from '@/lib/model-editor/text-outline';
import { parseElementsPayload } from '@/lib/clipboard-payload';
import { renderTabToSvg } from '@/lib/export-tab';
import { track } from '@/lib/telemetry';
import type { CameraPose, ModelScene } from '@/lib/model-editor/scene';
import { ModelReviewPill } from './ModelReviewPill';

// Each page's camera while this tab is open, so a viewport made again (focus back on the page) is where it was left.
const poses = new Map<string, CameraPose>();

/** The model page under a screen point, if any. */
function modelPageAt(x: number, y: number): string | null {
  for (const el of document.querySelectorAll('[data-model-page]')) {
    const r = el.getBoundingClientRect();
    if (x >= r.left && x < r.right && y >= r.top && y < r.bottom)
      return el.getAttribute('data-model-page');
  }
  return null;
}

const svgSize = (svg: string) => {
  const m = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(svg);
  return m ? { width: Number(m[1]), height: Number(m[2]) } : { width: 400, height: 400 };
};

/** Whether the selection (with its groups) holds exactly one text part: the words Edit Text opens. */
function hasOneText(v: ModelEditorView, sel: readonly string[]): boolean {
  const m = v.model;
  if (!m || !sel.length) return false;
  const ids = withGroups(m, sel);
  return m.parts.filter((p) => ids.has(p.id) && p.shape === 'text').length === 1;
}

export function ModelCanvasOverlay({
  pages,
  model: view,
  zoom,
  spaceHeld,
  stage = false,
}: {
  pages: readonly LaidOutPage[];
  model: ModelEditorView;
  zoom: number;
  spaceHeld: boolean;
  // A model tab's one page, filling the editor (ModelStage): sized by the screen, every button the view's.
  stage?: boolean;
}) {
  const page = pages.find((p) => p.id === view.focusId && p.kind === 'model') ?? null;
  const canvas = useLiveCanvas();
  const [input, setInput] = useState<HTMLDivElement | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [drawnListeners] = useState(() => new Set<() => void>());
  // The live scene is a system outside React (a WebGL scene the effect below makes and disposes): held in a store
  // of this overlay's own and read through useSyncExternalStore, so its making renders once, as setState did.
  const [sceneStore] = useState(() => createStateStore<ModelScene | null>(null));
  const scene = useSyncExternalStore(sceneStore.subscribe, sceneStore.get, sceneStore.get);
  const ui = useModelUi();
  const dark = useDarkMode();
  const latest = useLatest(view);
  const { runtime, builder, model, focusId } = view;

  // A press on any model page takes it into focus; a press on chrome floating over one stays the chrome's.
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (
        target?.closest?.(
          'button, a, input, textarea, select, [role="menu"], [role="dialog"], [data-floating-panel]',
        )
      )
        return;
      const id = modelPageAt(e.clientX, e.clientY);
      if (id) latest.current.press(id);
    };
    window.addEventListener('pointerdown', down, true);
    return () => window.removeEventListener('pointerdown', down, true);
  }, [latest]);

  // The live scene: made once the page, its canvas, the press layer and the working parts are all here.
  useEffect(() => {
    if (!runtime || !builder || !canvas || !input || !focusId) return;
    const pageId = focusId;
    // The view as the scene starts, for its last picture as it goes (setPreview is stable).
    const { setPreview } = latest.current;
    const s = new runtime.ModelScene(canvas, input, {
      canEdit: () => latest.current.canEdit,
      snap: () => modelUi.get().snap,
      pick: (ids, add) => {
        if (!ids) {
          if (!add) modelUi.select(pageId, []);
        } else if (add) modelUi.toggle(pageId, ids);
        else modelUi.select(pageId, ids);
      },
      moved: (delta) => {
        const sel = selectionOn(modelUi.get(), pageId);
        latest.current.edit((m) => moveParts(m, sel, delta));
      },
      turned: (turn, pivot) => {
        const sel = selectionOn(modelUi.get(), pageId);
        latest.current.edit((m) => turnParts(m, sel, turn, pivot), 'ModelTurn');
      },
      sized: (factor, pivot) => {
        const sel = selectionOn(modelUi.get(), pageId);
        latest.current.edit((m) => scaleParts(m, sel, factor, pivot), 'ModelSize');
      },
      drawn: () => {
        for (const fn of drawnListeners) fn();
      },
      plateButton: () => modelUi.openMenu('plate'),
      // A double-click on a text part (or its group): its words, ready to type.
      doubleClick: () => {
        const v = latest.current;
        if (v.canEdit && hasOneText(v, selectionOn(modelUi.get(), pageId))) modelUi.editText();
      },
    });
    liveViewport.set(s);
    sceneStore.set(s);
    return () => {
      poses.set(pageId, s.pose());
      try {
        setPreview(pageId, s.stillNow());
      } catch {
        // A lost context leaves the last picture.
      }
      liveViewport.set(null);
      sceneStore.set(null);
      s.dispose();
    };
  }, [runtime, builder, canvas, input, focusId, latest, drawnListeners, sceneStore]);

  // The selection bar and the plate's button follow the frames drawn (ModelSelectionToolbar, ModelPlateButton).
  const onDrawn = useCallback(
    (fn: () => void) => {
      drawnListeners.add(fn);
      return () => {
        drawnListeners.delete(fn);
      };
    },
    [drawnListeners],
  );
  const selectionBox = useCallback(() => scene?.selectionBox() ?? null, [scene]);
  const plateSpot = useCallback(() => scene?.plateSpot() ?? null, [scene]);

  // The buffer at the size the page shows on screen: on the stage, the stage's own size.
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!stage || !el || typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(() =>
      setStageSize({ width: el.clientWidth, height: el.clientHeight }),
    );
    o.observe(el);
    return () => o.disconnect();
  }, [stage, page?.id]);
  const width = stage ? (stageSize?.width ?? 0) : (page?.rect.width ?? 0);
  const height = stage ? (stageSize?.height ?? 0) : (page?.rect.height ?? 0);
  useEffect(() => {
    if (!scene || !width) return;
    scene.setSize(width, height, zoom * (window.devicePixelRatio || 1));
  }, [scene, width, height, zoom]);
  useEffect(() => scene?.setLook({ dark }), [scene, dark]);

  // The model, then a picture of it a moment after the last change (the page's preview out of focus).
  useEffect(() => {
    if (!scene || !builder || !model) return;
    scene.setModel(model, builder);
    const t = setTimeout(() => {
      if (focusId) latest.current.setPreview(focusId, scene.stillNow());
    }, 1200);
    return () => clearTimeout(t);
    // view.meshes: an imported mesh reached the builder, so the same model builds what it could not before.
  }, [scene, builder, model, focusId, latest, view.meshes]);

  const selection = selectionOn(ui, focusId);
  useEffect(() => scene?.setSelection(selection), [scene, selection]);
  useEffect(() => scene?.setMode(ui.mode), [scene, ui.mode, ui.snap, view.canEdit]);
  const viewAsked = ui.view;
  useEffect(() => {
    if (scene && viewAsked) scene.view(viewAsked.name);
  }, [scene, viewAsked]);
  // A page in focus for the first time starts from Home; one seen before, from where it was left.
  useEffect(() => {
    if (!scene || !focusId) return;
    const pose = poses.get(focusId);
    if (pose) scene.setPose(pose);
    else scene.view('home');
    // oxlint-disable-next-line react/exhaustive-deps -- on a new scene only; focusId is the scene's own
  }, [scene]);

  // Text an agent added waits for its letters: drawn here, once, by someone who may edit.
  const waiting = useMemo(
    () => (view.canEdit ? (model?.parts.filter(needsOutline) ?? []) : []),
    [model, view.canEdit],
  );
  useEffect(() => {
    if (!waiting.length) return;
    let live = true;
    void (async () => {
      for (const p of waiting) {
        const made = await textPartOutline(p.text ?? 'Text', p.font);
        if (!live || !made) continue;
        latest.current.edit(
          (m) => patchParts(m, [p.id], { outline: made.outline }),
          undefined,
          'follow',
        );
      }
    })();
    return () => {
      live = false;
    };
  }, [waiting, latest]);

  // The page's keys, while it is in focus and nothing is being typed.
  useEffect(() => {
    if (!focusId) return;
    const key = (e: KeyboardEvent) => {
      if (keysTakenElsewhere()) return;
      const v = latest.current;
      const a = modelKeyAction(e, {
        step: modelUi.get().snap,
        canEdit: v.canEdit,
      });
      if (!a) return;
      const sel = selectionOn(modelUi.get(), v.focusId);
      // Keys that act on parts leave the canvas's own selection alone only while parts are selected.
      const needsSelection = !['select-all', 'fit', 'mode', 'clear'].includes(a.do);
      if (needsSelection && !sel.length) return;
      if (a.do === 'clear' && (!sel.length || escapeTakenElsewhere())) return;
      e.preventDefault();
      e.stopPropagation();
      switch (a.do) {
        case 'mode':
          return modelUi.setMode(a.mode);
        case 'hole':
          return act.toggleHole(v);
        case 'group':
          return act.group(v);
        case 'ungroup':
          return act.ungroup(v);
        case 'lock':
          return act.toggleLock(v);
        case 'duplicate':
          return act.duplicate(v);
        case 'align-menu':
          return modelUi.openMenu('align');
        case 'drop':
          return act.drop(v);
        case 'edit-text':
          return hasOneText(v, sel) ? modelUi.editText() : undefined;
        case 'delete':
          return act.remove(v);
        case 'nudge':
          return act.nudge(v, a.delta);
        case 'select-all':
          return act.selectAll(v);
        case 'clear':
          return modelUi.select(v.focusId, []);
        case 'fit':
          return modelUi.view('fit');
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [focusId, latest]);

  // Elements copied anywhere in livedesign, pasted while the page is in focus: an extrusion each.
  useEffect(() => {
    if (!focusId) return;
    const onPaste = (e: ClipboardEvent) => {
      const v = latest.current;
      if (!v.canEdit || keysTakenElsewhere()) return;
      const elements = parseElementsPayload(e.clipboardData?.getData('text/plain'));
      if (!elements?.length) return;
      e.preventDefault();
      e.stopPropagation();
      void (async () => {
        let n = 0;
        for (const el of elements.slice(0, 20)) {
          const svg = renderTabToSvg(
            { id: 'paste', name: 'Paste', elements: [el] },
            {
              transparentPaper: true,
            },
          );
          const size = svgSize(svg);
          const made = await outlineOfSvg(svg, size.width, size.height);
          if (!made) continue;
          act.addOutline(latest.current, made, 'ModelOutline');
          n++;
        }
        if (n) track('Tab', 'Changed', 'ModelPasted');
        else v.toast('Nothing in what was pasted has a shape to make 3D.');
      })();
    };
    window.addEventListener('paste', onPaste, true);
    return () => window.removeEventListener('paste', onPaste, true);
  }, [focusId, latest]);

  // The press layer keeps its presses from the canvas under it (the middle button still pans it).
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const stop = (e: PointerEvent) => {
      if (stage || e.button !== 1) e.stopPropagation();
    };
    const menu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener('pointerdown', stop);
    el.addEventListener('contextmenu', menu);
    return () => {
      el.removeEventListener('pointerdown', stop);
      el.removeEventListener('contextmenu', menu);
    };
  }, [page?.id, stage]);

  if (!page) return null;
  const empty = (model?.parts.length ?? 0) === 0;
  return (
    <div
      ref={wrap}
      data-model-viewport=""
      data-own-wheel=""
      className="absolute"
      style={
        stage
          ? { inset: 0 }
          : {
              left: page.rect.x,
              top: page.rect.y,
              width: page.rect.width,
              height: page.rect.height,
              pointerEvents: spaceHeld ? 'none' : 'auto',
            }
      }
    >
      <div
        ref={setInput}
        className="absolute inset-0"
        style={{ touchAction: 'none' }}
        // A 3D palette tile dragged out lands where it is dropped on the plate (ModelShapeBar).
        onDragOver={(e) => {
          const types = e.dataTransfer.types;
          if (!view.canEdit || !(types.includes(MODEL_TILE_TYPE) || types.includes('Files')))
            return;
          // The model's: the board under it never takes a file dropped here.
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          if (!view.canEdit) return;
          const point = scene?.platePointAt(e.clientX, e.clientY);
          const at: [number, number] | undefined = point
            ? [Math.round(point[0]), Math.round(point[1])]
            : undefined;
          // Files from the desktop: imported where they land (docs/specs/032-model/model-pages.md "Importing a file").
          const files = [...e.dataTransfer.files];
          if (files.length) {
            e.preventDefault();
            e.stopPropagation();
            void importModelFiles(view, files, at);
            return;
          }
          const tile = MODEL_TILES.get(e.dataTransfer.getData(MODEL_TILE_TYPE));
          if (!tile) return;
          e.preventDefault();
          void tile.add(view, at);
        }}
      />
      {stage && scene ? (
        <>
          <ModelPlateButton model={view} onDrawn={onDrawn} plateSpot={plateSpot} />
          <ModelSelectionToolbar model={view} onDrawn={onDrawn} selectionBox={selectionBox} />
        </>
      ) : null}
      <ModelEmptyTray shown={empty && view.canEdit && !!builder} />
      {ui.reviewing && scene ? <ModelReviewPill onStop={scene.stopReview} /> : null}
      {!builder && !view.failed ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="text-brand-700 dark:text-brand-300">
            <Spinner size={36} />
          </span>
        </div>
      ) : null}
    </div>
  );
}
