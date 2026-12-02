'use client';

// The editor's wiring for model pages (docs/specs/032-model/model-pages.md), in one place so the editor's state hook
// composes it with a single call: the page in focus (only it is live), the working parts (three.js and the manifold
// kernel, fetched once a tab has a model page), each edit as a tab edit (one undo step), the selection kept to parts
// that still exist, and the pages' view with `model` in it.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  modelsOf,
  pageKindOf,
  tabPageKind,
  withModel,
  type LaidOutPage,
  type Tab,
} from '@livedesign/design';
import {
  decodeMesh,
  meshIdsOf,
  type Model,
  keepLocked,
  onPlate,
  platesOf,
  withPlate,
} from '@livedesign/model-engine';
import type { ModelBuilder } from '@livedesign/model-engine/build';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { ViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import type { ModelRuntime } from '@/lib/model-editor/runtime';
import { pageFocusOf } from '@/lib/photo-editor/photo-focus';
import { fetchBlob, type PhotoBlobScope } from '@/lib/photo-editor/blob-client';
import { modelUi } from '@/lib/model-editor/model-ui';
import { modelReplay } from '@/lib/model-editor/model-replay';
import { track } from '@/lib/telemetry';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

type Rect = { x: number; y: number; width: number; height: number };

const EMPTY: Model = { parts: [] };
// A page's picture out of focus, in CSS pixels across: sharp enough for the canvas at a glance and the thumbnails.
const STILL_WIDTH = 640;

export type ModelEditorView = {
  hasModelPage: boolean;
  tabId: string;
  // The model page in focus, and its model.
  focusId: string | null;
  // The model as the plate in view holds it (docs/specs/032-model/model-pages.md "Plates"): what every tool reads and
  // edits. `whole` is every plate's; `plate` the one in view, 1 up.
  model: Model | null;
  whole: Model | null;
  plate: number;
  models: Record<string, Model>;
  // An Editor on an unlocked page.
  canEdit: boolean;
  // The page in focus is locked (its viewport still turns).
  locked: boolean;
  runtime: ModelRuntime | null;
  builder: ModelBuilder | null;
  // The kernel failed to load: the page says so.
  failed: boolean;
  /** Takes a page into focus (a press on it). */
  press: (pageId: string) => void;
  /** One edit of the model in focus, one undo step; null or the same model changes nothing. `event` is the
   *  telemetry name (`Element · Used ·`). */
  // `live`: one of a run (a scrub, a wheel) shown at once; the run is one step to undo, closed by `settle`.
  // `'follow'`: what an edit already made fills in later (a text part's letters, drawn once its font is in): folded into
  // the step before it, never a step of its own, so Undo never seems to do nothing.
  edit: (change: (model: Model) => Model | null, event?: string, live?: boolean | 'follow') => void;
  // One edit of every plate at once (adding, removing or moving between plates), one undo step.
  editWhole: (change: (model: Model) => Model | null, event?: string) => void;
  // Closes a live run: the next edit is a step of its own.
  settle: () => void;
  // Each page's last picture (its preview while it is out of focus), by page id.
  previews: Record<string, string>;
  setPreview: (pageId: string, url: string) => void;
  // A warning by default; `done` for an action that went well (Optimise Model).
  toast: (message: string, kind?: 'done') => void;
  // The design's blob store, where imported meshes go (null with no identity to store them under).
  blobs: PhotoBlobScope | null;
  // Raised as each imported mesh's triangles reach the builder: the live view builds again.
  meshes: number;
  // An imported mesh's triangles handed to the builder: the views build again.
  meshLoaded: () => void;
};

export function useModelEditor<V extends PagesModeView>({
  pagesModeView,
  pages,
  activeTab,
  commitTabs,
  tickTabs,
  markCheckpoint,
  visibleRect,
  viewport,
  canEdit,
  toast,
  scope,
}: {
  pagesModeView: V | null;
  pages: readonly LaidOutPage[] | null;
  activeTab: Tab;
  commitTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  // A live run's history (useDesignHistory): its start marked once, each step after it ticked, not committed.
  tickTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  markCheckpoint: () => void;
  visibleRect: () => Rect | null;
  viewport: ViewportStore;
  canEdit: boolean;
  // A warning by default; `done` for an action that went well (Optimise Model).
  toast: (message: string, kind?: 'done') => void;
  scope: PhotoBlobScope | null;
}) {
  const tabId = activeTab.id;
  const hasModelPage = !!pages?.some((p) => pageKindOf(p) === 'model');
  const [rt, setRt] = useState<ModelRuntime | null>(null);
  const [builder, setBuilder] = useState<ModelBuilder | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!hasModelPage || rt) return;
    let live = true;
    void import('@/lib/model-editor/runtime')
      .then(async (m) => {
        const kernel = await m.loadKernel();
        if (!live) return;
        setRt(m);
        setBuilder(new m.ModelBuilder(kernel));
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [hasModelPage, rt]);
  useEffect(() => () => builder?.dispose(), [builder]);

  const [pressed, setPressed] = useState<string | null>(null);
  // While the canvas has no visible rect for a moment (a dialog over it), the page keeps its focus: losing it would
  // throw the live viewport away and make it again.
  const lastFocus = useRef<string | null>(null);
  const focusId = useSyncExternalStore(
    viewport.subscribe,
    () => {
      if (!pages || !hasModelPage) return (lastFocus.current = null);
      // A model tab is its one model, filling the editor (ModelStage): in focus wherever the board is.
      if (tabPageKind(pages) === 'model') {
        const one =
          pages.find((p) => p.id === pressed && p.kind === 'model') ??
          pages.find((p) => p.kind === 'model');
        return (lastFocus.current = one?.id ?? null);
      }
      const rect = visibleRect();
      if (!rect) return pages.some((p) => p.id === lastFocus.current) ? lastFocus.current : null;
      return (lastFocus.current = pageFocusOf(pages, 'model', rect, pressed));
    },
    () => null,
  );

  // A Watch It Built replay shows its own copy of its page's model (lib/model-editor/model-replay.ts).
  const replay = useSyncExternalStore(modelReplay.subscribe, modelReplay.get, () => null);
  const models = useMemo(() => {
    const own = modelsOf(activeTab);
    return replay ? { ...own, [replay.pageId]: replay.model } : own;
  }, [activeTab, replay]);
  // One empty model for a page with none yet, so the view below stays the same object between renders.
  const whole = useMemo(() => (focusId ? (models[focusId] ?? EMPTY) : null), [focusId, models]);
  // The plate in view, each person's own; one past the last (a plate removed by a peer) shows the last.
  const asked = useSyncExternalStore(
    modelUi.subscribe,
    () => (focusId ? (modelUi.get().plateInView[focusId] ?? 1) : 1),
    () => 1,
  );
  const plate = whole ? Math.min(asked, platesOf(whole)) : 1;
  const model = useMemo(() => (whole ? onPlate(whole, plate) : null), [whole, plate]);
  const locked = !!pages?.find((p) => p.id === focusId)?.locked;
  const mayEdit = canEdit && !locked;

  // A selection keeps only parts still there (an undo, a peer's delete); one on another page goes.
  useEffect(() => {
    const ui = modelUi.get();
    if (!focusId) {
      if (ui.pageId) modelUi.select(null, []);
      return;
    }
    if (ui.pageId && ui.pageId !== focusId) modelUi.select(focusId, []);
    const ids = new Set(model?.parts.map((p) => p.id));
    modelUi.keep(focusId, (id) => ids.has(id));
  }, [focusId, model]);

  // The models as last rendered, moved on by each edit at once, so two edits in one moment build on each other.
  const currentRef = useLatest(models);
  // The change runs now, not inside the tabs' state update (which React may run later): a caller reads what it made
  // (the new part's id, to select it) as soon as edit returns.
  // A live run under way (a scrub, a wheel): its start is marked once, and each step ticks the present.
  const liveRun = useRef(false);
  // The plate asked for, held against the newest model when an edit runs (a plate just added is there at once).
  const askedRef = useLatest(asked);
  const run = useCallback(
    (
      change: (model: Model) => Model | null,
      event: string | undefined,
      live: boolean | 'follow',
      scoped: boolean,
    ) => {
      if (!focusId || !mayEdit) return;
      const pageId = focusId;
      const before = currentRef.current[pageId] ?? EMPTY;
      // The change sees the plate in view alone, and what it makes folds back into the whole model.
      const n = Math.min(askedRef.current, platesOf(before));
      const seen = scoped ? onPlate(before, n) : before;
      const changed = change(seen);
      const made =
        changed && changed !== seen ? (scoped ? withPlate(before, n, changed) : changed) : null;
      // A locked part stays as it was, whatever the change (docs/specs/032-model/model-pages.md "Locking").
      const after = made ? keepLocked(before, made) : null;
      if (!after || after === before) return;
      currentRef.current = { ...currentRef.current, [pageId]: after };
      // A replay's edits stay on its copy: nothing committed, synced or kept in history.
      if (modelReplay.get()?.pageId === pageId) {
        modelReplay.set(after);
        return;
      }
      const map = (tabs: Tab[]) =>
        tabs.map((t) => (t.id === tabId ? withModel(t, pageId, after) : t));
      if (live === 'follow') {
        tickTabs(map);
        return;
      }
      if (live) {
        if (!liveRun.current) {
          markCheckpoint();
          liveRun.current = true;
          if (event) track('Element', 'Used', event);
        }
        tickTabs(map);
        return;
      }
      liveRun.current = false;
      commitTabs(map);
      if (event) track('Element', 'Used', event);
    },
    [focusId, mayEdit, commitTabs, tickTabs, markCheckpoint, tabId, currentRef, askedRef],
  );
  const edit = useCallback(
    (change: (model: Model) => Model | null, event?: string, live: boolean | 'follow' = false) =>
      run(change, event, live, true),
    [run],
  );
  const editWhole = useCallback(
    (change: (model: Model) => Model | null, event?: string) => run(change, event, false, false),
    [run],
  );
  const settle = useCallback(() => {
    liveRun.current = false;
  }, []);

  // Imported meshes (docs/specs/032-model/model-pages.md "Importing a file"): each one a model names is read from
  // the blob store once and handed to the builder, then the views build again. One that cannot be read is tried again
  // at the next change of the models.
  const drawn = useRef(new Map<string, Model>());
  const [meshes, setMeshes] = useState(0);
  const meshLoaded = useCallback(() => {
    drawn.current.clear();
    setMeshes((n) => n + 1);
  }, []);
  const fetching = useRef(new Set<string>());
  const scopeRef = useLatest(scope);
  const hasScope = scope !== null;
  useEffect(() => {
    const s = scopeRef.current;
    if (!builder || !s) return;
    const want = new Set<string>();
    for (const m of Object.values(models)) for (const id of meshIdsOf(m)) want.add(id);
    const due = [...want].filter((id) => !builder.hasMesh(id) && !fetching.current.has(id));
    if (!due.length) return;
    for (const id of due) fetching.current.add(id);
    void Promise.all(
      due.map(async (id) => {
        try {
          const blob = await fetchBlob(s, tabId, id);
          const data = blob ? decodeMesh(new Uint8Array(await blob.arrayBuffer())) : null;
          if (!data) return false;
          builder.setMesh(id, data);
          return true;
        } catch {
          return false;
        } finally {
          fetching.current.delete(id);
        }
      }),
    ).then((got) => {
      if (got.some(Boolean)) meshLoaded();
    });
  }, [builder, models, tabId, scopeRef, hasScope, meshLoaded]);

  // A stable toast, however the editor hands it in.
  const toastRef = useLatest(toast);
  const say = useCallback((m: string, kind?: 'done') => toastRef.current(m, kind), [toastRef]);

  const [previews, setPreviews] = useState<Record<string, string>>({});
  const setPreview = useCallback(
    (pageId: string, url: string) =>
      setPreviews((p) => (p[pageId] === url ? p : { ...p, [pageId]: url })),
    [],
  );

  // Every other model page's picture, drawn off screen once the kernel is here and again after its model changes (an
  // undo, a peer, an agent): the canvas shows it out of focus and the Contents thumbnail is it. One page a frame,
  // a moment after the last change; the page in focus leaves its own (ModelCanvasOverlay).
  useEffect(() => {
    if (!rt || !builder || !pages) return;
    const due = pages.filter(
      (p) =>
        pageKindOf(p) === 'model' &&
        p.id !== focusId &&
        drawn.current.get(p.id) !== (models[p.id] ?? EMPTY),
    );
    if (!due.length) return;
    let timer = 0;
    let i = 0;
    const dark = document.documentElement.classList.contains('dark');
    const next = () => {
      const p = due[i++];
      if (!p) return;
      const m = models[p.id] ?? EMPTY;
      const w = STILL_WIDTH;
      const h = Math.max(1, Math.round((STILL_WIDTH * p.rect.height) / Math.max(1, p.rect.width)));
      const url = rt.renderStill(m, builder, w, h, { dark });
      drawn.current.set(p.id, m);
      if (url) setPreview(p.id, url);
      timer = window.setTimeout(next, 16);
    };
    timer = window.setTimeout(next, 400);
    return () => window.clearTimeout(timer);
  }, [rt, builder, pages, models, focusId, setPreview, meshes]);

  const view: ModelEditorView = useMemo(
    () => ({
      hasModelPage,
      tabId,
      focusId,
      model,
      whole,
      plate,
      models,
      canEdit: mayEdit,
      locked,
      runtime: rt,
      builder,
      failed,
      press: setPressed,
      edit,
      editWhole,
      settle,
      previews,
      setPreview,
      toast: say,
      blobs: scope,
      meshes,
      meshLoaded,
    }),
    [
      hasModelPage,
      tabId,
      focusId,
      model,
      whole,
      plate,
      models,
      mayEdit,
      locked,
      rt,
      builder,
      failed,
      edit,
      editWhole,
      settle,
      previews,
      setPreview,
      say,
      scope,
      meshes,
      meshLoaded,
    ],
  );

  const pagesView = useMemo(
    () => (pagesModeView ? { ...pagesModeView, model: view } : pagesModeView),
    [pagesModeView, view],
  );
  return { view: pagesView, model: view };
}
