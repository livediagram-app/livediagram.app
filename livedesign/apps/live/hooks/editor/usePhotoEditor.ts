'use client';

// The editor's wiring for photo pages (docs/specs/031-photo/photo-pages.md), in one place so the
// editor's state hook composes it with a single call: the page in focus and its editing session (only
// it holds pixels), the session's commits as tab edits (one undo step each, a gesture's ticks under
// its checkpoint), the History, the previews made after commits, the blob store's transports, and the
// pages' view with `photo` in it.
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import {
  photoOfPage,
  photoPagesAdded,
  photosOf,
  withPhoto,
  type LaidOutPage,
  type Tab,
} from '@livedesign/design';
import { PHOTO_MAX_PAGES, PHOTO_PREVIEW_DELAY_MS, type Photo } from '@livedesign/photo-engine';
import type { MadeSize } from '@/lib/photo-editor/make-sizes';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { useToast } from '@/hooks/ui/useToast';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useStableCallbacks } from '@liveworkspace/workbench/hooks/ui/useStableCallbacks';
import type { PhotoBlobScope } from '@/lib/photo-editor/blob-client';
import type { ViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { photoFocusOf } from '@/lib/photo-editor/photo-focus';
import { PhotoHistory } from '@/lib/photo-editor/photo-history';
import { apiFetchImageBlob } from '@/lib/api/images';
import { PHOTO_PIXEL_ZOOM_MAX, raiseZoomCeiling, zoomCeilingRaised, zoomMax } from '@/lib/canvas';
import { track } from '@/lib/telemetry';
import type { PhotoSession } from '@/lib/photo-editor/session';
import type { PhotoRuntime } from '@/lib/photo-editor/runtime';
import { usePhotoEditSample } from './usePhotoEditSample';
import { usePhotoFraming } from './usePhotoFraming';
import type { PhotoPresence } from './usePhotoPresence';
import { photoTools } from '@/lib/photo-editor/tool-state';
import type { ToolCtx } from '@/lib/photo-editor/tools/tool-context';
import { apiTransport, photoUploads } from '@/lib/photo-editor/upload-queue';
import { OverlayStore, type PhotoTextEdit, type PhotoEditorView } from './photo-editor-view';
export { type PhotoTextEdit, type PhotoEditorView, OverlayStore } from './photo-editor-view';

type Rect = { x: number; y: number; width: number; height: number };

export function usePhotoEditor<V extends PagesModeView>({
  pagesModeView,
  pages,
  activeTab,
  commitTabs,
  tickTabs,
  markCheckpoint,
  cancelToCheckpoint,
  undo,
  redo,
  depth,
  branch,
  visibleRect,
  viewport,
  scope,
  canEdit,
  canInspect,
  presence,
  toast,
  requestFit,
}: {
  pagesModeView: V | null;
  pages: readonly LaidOutPage[] | null;
  activeTab: Tab;
  commitTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  tickTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  markCheckpoint: () => void;
  cancelToCheckpoint: () => void;
  undo: () => void;
  redo: () => void;
  depth: number;
  // Raised whenever the design's timeline takes a new step or resets (its redo steps gone).
  branch: number;
  // The canvas rect in view now, and the view's store (its moves).
  visibleRect: () => Rect | null;
  viewport: ViewportStore;
  scope: PhotoBlobScope | null;
  canEdit: boolean;
  canInspect: boolean;
  // Who is on which layer (docs/specs/031-photo/photo-pages.md "Collaboration").
  presence: PhotoPresence;
  toast: ReturnType<typeof useToast>;
  // Frames the open tab (the Photo Edit sample's pages once they are set).
  requestFit: () => void;
}) {
  const tabId = activeTab.id;
  const scopeRef = useLatest(scope);
  // The blob store's transports, set once a scope is known: the uploads go with the identity now.
  const ready = scope !== null;
  useEffect(() => {
    if (!ready) return;
    photoUploads.setTransport(apiTransport(() => scopeRef.current!));
    return () => photoUploads.setTransport(null);
  }, [ready, scopeRef]);
  // The Photo Edit template's sample, set once its files are stored (usePhotoEditSample.ts), outside the undo history.
  usePhotoEditSample({ activeTab, tickTabs, ready, canEdit, land: requestFit });
  // The working parts arrive once the tab has a photo page (runtime.ts): a design without one never
  // downloads the pixel engine.
  const hasPhotoPage = !!pages?.some((p) => p.kind === 'photo');
  const [rt, setRt] = useState<PhotoRuntime | null>(null);
  useEffect(() => {
    if (!hasPhotoPage || rt) return;
    let live = true;
    void import('@/lib/photo-editor/runtime').then((m) => {
      if (live) setRt(m);
    });
    return () => {
      live = false;
    };
  }, [hasPhotoPage, rt]);
  // The scope at its newest, for the pixels store's fetches.
  const { scopeNow } = useStableCallbacks({ scopeNow: () => scope! });
  const store = useMemo(
    () => (ready && rt ? new rt.PixelsStore(rt.apiFetcher(scopeNow)) : null),
    [ready, rt, scopeNow],
  );
  useEffect(() => () => store?.clear(), [store]);

  // Focus: the page last gone to or pressed while in view (pages mode's chosen page, so going to a page through
  // Contents or the page keys wins over an earlier press), else the page under the middle of the view. Worked out as
  // the view moves (a few pages: cheap), a render only when it changes.
  const [ownChosen] = useState(() => createStateStore<string | null>(null));
  const chosen = pagesModeView?.chosenPage ?? ownChosen;
  const pressed = useSyncExternalStore(chosen.subscribe, chosen.get, chosen.get);
  const setPressed = chosen.set;
  const focusId = useSyncExternalStore(
    viewport.subscribe,
    () => (pages ? photoFocusOf(pages, visibleRect(), pressed) : null),
    () => null,
  );

  const history = useMemo(() => new PhotoHistory(), []);
  const depthRef = useLatest(depth);
  // The timeline branched: History drops the entries its redo steps were (photo-pages.md "History").
  useEffect(() => history.branched(depthRef.current), [branch, history, depthRef]);
  const overlay = useMemo(() => new OverlayStore(), []);
  const [textEdit, setTextEdit] = useState<PhotoTextEdit | null>(null);
  // The checkpoint a gesture's steps sit under, and its History entry's depth.
  const gestureDepth = useRef<number | null>(null);
  const toastRef = useLatest(toast);

  const writeTab = useCallback(
    (pageId: string, photo: Photo, undoable: boolean) => {
      const map = (ts: Tab[]) => ts.map((t) => (t.id === tabId ? withPhoto(t, pageId, photo) : t));
      if (undoable) commitTabs(map);
      else tickTabs(map);
    },
    [tabId, commitTabs, tickTabs],
  );
  const writeTabRef = useLatest(writeTab);

  // The session for the page in focus; disposed (its commits finished) when focus moves on. A system outside React,
  // made and disposed by the effect below: held in a store of this hook's own and read through useSyncExternalStore,
  // so its making renders once, as setState did.
  const [sessionStore] = useState(() => createStateStore<PhotoSession | null>(null));
  const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.get, sessionStore.get);
  const tabRef = useLatest(activeTab);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    // None in focus: the last one's cleanup already let it go.
    if (!focusId || !store || !rt) return;
    const pageId = focusId;
    let previewRun = 0;
    const s: PhotoSession = new rt.PhotoSession(photoOfPage(tabRef.current, pageId), {
      tabId,
      pageId,
      store,
      enqueue: (t, entries) => photoUploads.enqueue(t, entries),
      commit: (photo, label, opts) => {
        const undoable = opts?.undoable !== false;
        writeTabRef.current(pageId, photo, undoable && gestureDepth.current === null);
        if (label === 'Preview') return;
        rt.announceCommit(label, s);
        if (gestureDepth.current !== null) history.record(label, pageId, gestureDepth.current);
        else if (undoable) history.record(label, pageId, depthRef.current + 1);
        // A moment after the last commit, the preview is made again.
        if (previewTimer.current) clearTimeout(previewTimer.current);
        const run = ++previewRun;
        previewTimer.current = setTimeout(() => {
          void (async () => {
            const r = await rt.previewRaster(s.photo, s.lookup(), () => run !== previewRun);
            if (!r || run !== previewRun) return;
            const entry = await rt.encodePreview(r);
            if (!entry || run !== previewRun) return;
            store.put(
              entry.id,
              r.data,
              new Blob([entry.bytes as Uint8Array<ArrayBuffer>], { type: entry.type }),
            );
            photoUploads.enqueue(tabId, [entry]);
            s.commitStack({ ...s.photo, preview: entry.id }, 'Preview', { undoable: false });
          })();
        }, PHOTO_PREVIEW_DELAY_MS);
      },
      checkpoint: () => {
        markCheckpoint();
        gestureDepth.current = depthRef.current + 1;
      },
      cancelCheckpoint: () => {
        if (gestureDepth.current !== null) history.drop(gestureDepth.current);
        gestureDepth.current = null;
        cancelToCheckpoint();
      },
      endCheckpoint: () => {
        gestureDepth.current = null;
      },
    });
    sessionStore.set(s);
    const offSelection = rt.watchSelection(s);
    return () => {
      offSelection();
      previewRun++;
      if (previewTimer.current) clearTimeout(previewTimer.current);
      sessionStore.set(null);
      void s.settled().then(() => s.dispose());
    };
    // oxlint-disable-next-line react/exhaustive-deps -- a new session per page in focus (and per tab); the tab's photo reaches it below
  }, [focusId, tabId, store, rt]);

  const focusPage = pagesModeView?.focusPage;
  // Framed again as the photo starts and the page takes the picture's size (usePhotoFraming).
  const framedPageId = session?.pageId ?? null;
  const framedStarted =
    (framedPageId ? (activeTab.photos?.[framedPageId]?.layers.length ?? 0) : 0) > 0;
  usePhotoFraming(framedPageId, focusPage, canEdit, canInspect, framedStarted);

  // The zoom ceiling raised while a photo page is in focus, so its pixels can be worked one by one
  // (lib/canvas.ts zoomMax); back down after, the view brought within it.
  const focusPageRect = focusId ? pages?.find((p) => p.id === focusId)?.rect : undefined;
  const focusPhotoWidth = focusId ? activeTab.photos?.[focusId]?.width : undefined;
  const perPhotoPx =
    focusPageRect && focusPhotoWidth ? focusPhotoWidth / focusPageRect.width : null;
  useEffect(() => {
    if (perPhotoPx === null) return;
    raiseZoomCeiling(PHOTO_PIXEL_ZOOM_MAX * perPhotoPx);
    return () => {
      raiseZoomCeiling(null);
      // Another photo page taking focus raises it again first.
      queueMicrotask(() => {
        if (!zoomCeilingRaised() && viewport.get().zoom > zoomMax()) viewport.setZoom(zoomMax());
      });
    };
  }, [perPhotoPx, viewport]);
  const fitPhoto = useCallback(() => {
    if (focusId) focusPage?.(focusId);
  }, [focusId, focusPage]);
  const actualPixels = useCallback(() => {
    // On the centred view a zoom keeps the view's centre where it is.
    if (perPhotoPx !== null) viewport.setZoom(Math.min(zoomMax(), perPhotoPx));
  }, [perPhotoPx, viewport]);

  // The tab's photo for the page in focus, as it changes (a peer's ops, an undo): into the session.
  const tabPhoto = focusId ? activeTab.photos?.[focusId] : undefined;
  useEffect(() => {
    if (session && tabPhoto) session.setPhoto(photoOfPage(activeTab, session.pageId));
    // oxlint-disable-next-line react/exhaustive-deps -- only the photo's own change matters
  }, [session, tabPhoto]);

  // The session's changes re-render what reads it (the panel, the rail).
  const version = useSyncExternalStore(
    useCallback((fn: () => void) => session?.subscribe(fn) ?? (() => {}), [session]),
    () => session?.version ?? 0,
    () => 0,
  );

  const ctx = useMemo<ToolCtx | null>(
    () =>
      session
        ? {
            session,
            state: photoTools.get,
            // A tool's toasts are refusals (a locked layer, nothing selected): shown even with notifications
            // off, or the press would seem to do nothing.
            toast: (m) => toastRef.current.warning(m),
            offer: (message, actions) =>
              toastRef.current.action({
                key: 'photo-tool-offer',
                message,
                important: true,
                actions: actions.map((a) => ({ label: a.label, onSelect: a.run })),
              }),
            setOverlay: overlay.set,
            editText: (layerId, isNew = false) => setTextEdit({ layerId, isNew }),
          }
        : null,
    [session, overlay, toastRef],
  );

  const endTextEdit = useCallback(() => setTextEdit(null), []);

  const stepHistory = useCallback(
    (steps: number) => {
      for (let i = 0; i < -steps; i++) undo();
      for (let i = 0; i < steps; i++) redo();
    },
    [undo, redo],
  );

  const writePhoto = useCallback(
    (pageId: string, photo: Photo, label: string) => {
      writeTab(pageId, photo, true);
      history.record(label, pageId, depthRef.current + 1);
    },
    [writeTab, history, depthRef],
  );

  const photos = useMemo(
    () => photosOf(activeTab),
    // oxlint-disable-next-line react/exhaustive-deps -- the photos alone matter
    [activeTab.photos],
  );
  // Edit as Photo: the new page's picture, put in once that page's session is in hand.
  const pendingStart = useRef<{ pageId: string; blob: Promise<Blob | null> } | null>(null);
  useEffect(() => {
    const p = pendingStart.current;
    if (!p || !session || !rt || session.pageId !== p.pageId) return;
    pendingStart.current = null;
    void p.blob.then(async (blob) => {
      if (!blob) return toastRef.current.warning('That picture could not be opened.');
      const read = await rt.readPicture(blob);
      if (read.kind === 'refused') return toastRef.current.warning(read.reason);
      if (read.kind === 'psd') return rt.startFromPsd(session, read);
      await rt.startFromPicture(session, read.picture);
    });
  }, [session, toastRef, rt]);
  const addPhotoPage = pagesModeView?.edit?.addPhotoPage;
  // The photo actions: stable handlers that read the tab, its pages, the session and the scope at their newest when
  // pressed (offered only while they may run, below).
  const act = useStableCallbacks({
    editAsPhoto: (imageId: string, from: { x: number; y: number }) => {
      if (!addPhotoPage || !scope) return;
      const on = pages?.find(
        (p) =>
          from.x >= p.rect.x &&
          from.x < p.rect.x + p.rect.width &&
          from.y >= p.rect.y &&
          from.y < p.rect.y + p.rect.height,
      );
      const pageId = addPhotoPage(on?.id ?? pages?.at(-1)?.id ?? null);
      if (!pageId) return;
      track('Tab', 'Changed', 'PhotoEditAsPhoto');
      pendingStart.current = {
        pageId,
        blob: apiFetchImageBlob(scope.ownerId, imageId, {
          designId: scope.designId,
          shareCode: scope.shareCode,
        }),
      };
      setPressed(pageId);
    },
    // Make Sizes (photo-pages.md "Making sizes"): the new pages in one edit, the view gone to the first once it is
    // laid out.
    addSizes: (sourceId: string, made: readonly MadeSize[]): boolean => {
      const out = photoPagesAdded(activeTab, sourceId, made);
      if (!('tab' in out) || !made.length) return false;
      commitTabs((ts) =>
        ts.map((t) => {
          if (t.id !== tabId) return t;
          const again = photoPagesAdded(t, sourceId, made);
          return 'tab' in again ? again.tab : t;
        }),
      );
      setSizesGoTo(made[0]!.id);
      track('Tab', 'Changed', 'PhotoMakeSizes');
      return true;
    },
    exportAllSizes: async (designName: string) => {
      if (!scope || !store || !rt) return;
      const file = await rt.allSizesZip(activeTab, pages ?? [], store, session, designName, {
        format: 'png',
        quality: 0.9,
        matte: '#ffffff',
        withElements: true,
        scope,
      });
      rt.download(file.blob, file.name);
      track('Document', 'Exported', 'PhotoAllSizes');
    },
    rasterizeElement: (elementId: string) => {
      const tab = activeTab;
      const on = session;
      const runtime = rt;
      const el = tab.elements.find((e) => e.id === elementId);
      const page = on ? pages?.find((p) => p.id === on.pageId) : undefined;
      if (!on || !runtime || !el || !page) return;
      void (async () => {
        const px = await runtime.elementPixels(tab, el, page, on.photo).catch(() => null);
        if (!px) return toast.warning('That element lies off the photo.');
        // The new layer and the element gone: one step.
        on.checkpoint();
        runtime.placePicture(on, px.raster, 'Layer', { x: px.x, y: px.y }, 'Rasterize Into Layer');
        tickTabs((ts) =>
          ts.map((t) =>
            t.id === tab.id ? { ...t, elements: t.elements.filter((e) => e.id !== elementId) } : t,
          ),
        );
        await on.settled();
        on.endGesture();
        track('Element', 'Changed', 'PhotoRasterizeIntoLayer');
      })();
    },
  });
  const editAsPhoto = addPhotoPage && scope && canEdit ? act.editAsPhoto : undefined;
  const photoRoom = Math.max(
    0,
    PHOTO_MAX_PAGES - (pages?.filter((p) => p.kind === 'photo').length ?? 0),
  );
  // Make Sizes' first new page: waited for until it is laid out, then gone to (once that commits; a fresh object each
  // time, so making sizes again goes there again).
  const [sizesGoTo, setSizesGoTo] = useState<string | null>(null);
  const [sizesLanded, setSizesLanded] = useState<{ pageId: string } | null>(null);
  if (sizesGoTo && pages?.some((p) => p.id === sizesGoTo)) {
    setSizesGoTo(null);
    setSizesLanded({ pageId: sizesGoTo });
  }
  const frameLanded = useEffectEvent((pageId: string) => {
    setPressed(pageId);
    focusPage?.(pageId);
  });
  useEffect(() => {
    if (sizesLanded) frameLanded(sizesLanded.pageId);
  }, [sizesLanded]);
  const addSizes = addPhotoPage && canEdit ? act.addSizes : undefined;
  const exportAllSizes = scope && store && rt ? act.exportAllSizes : undefined;
  const rasterizeElement = session && canEdit && rt ? act.rasterizeElement : undefined;

  // This person's active layer is said to the room while they may edit the photo in focus.
  const activeLayer = canEdit && session ? session.active : null;
  const { publish, on } = presence;
  useEffect(() => {
    publish(activeLayer ? focusId : null, activeLayer);
  }, [publish, focusId, activeLayer]);
  const others = useCallback(
    (layerId: string) => (focusId ? on(focusId, layerId) : []),
    [on, focusId],
  );

  const photo: PhotoEditorView = useMemo(
    () => ({
      photos,
      hasPhotoPage,
      tabId,
      focusId,
      session,
      version,
      canEdit,
      canInspect,
      ctx,
      overlay,
      history,
      depth,
      stepHistory,
      press: setPressed,
      textEdit,
      endTextEdit,
      scope,
      store,
      // Refusals and failures: shown even with notifications off.
      toast: (m: string) => toast.warning(m),
      writePhoto,
      ...(editAsPhoto ? { editAsPhoto } : {}),
      ...(addSizes ? { addSizes } : {}),
      photoRoom,
      ...(exportAllSizes ? { exportAllSizes } : {}),
      ...(rasterizeElement ? { rasterizeElement } : {}),
      runtime: rt,
      others,
      fitPhoto,
      actualPixels,
    }),
    [
      photos,
      setPressed,
      hasPhotoPage,
      tabId,
      focusId,
      session,
      version,
      canEdit,
      canInspect,
      ctx,
      overlay,
      history,
      depth,
      stepHistory,
      textEdit,
      endTextEdit,
      scope,
      store,
      toast,
      writePhoto,
      editAsPhoto,
      addSizes,
      photoRoom,
      exportAllSizes,
      rasterizeElement,
      rt,
      others,
      fitPhoto,
      actualPixels,
    ],
  );

  const view = useMemo(
    () => (pagesModeView ? { ...pagesModeView, photo } : pagesModeView),
    [pagesModeView, photo],
  );
  return { view, photo };
}
