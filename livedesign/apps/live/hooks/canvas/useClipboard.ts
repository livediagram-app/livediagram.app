// Copy / paste for the editor, lifted out of editor-page.tsx.
//
// Cmd+C puts the selection on the OS CLIPBOARD, serialised (docs/specs/008-canvas/canvas-and-palette.md
// "Clipboard", lib/clipboard-payload.ts). Cmd+V reads it back, re-mints it
// through duplicateElements so ids are remapped and pinned arrows
// re-wired, and drops the copies on the active tab.
//
// It used to be in-app only: the snapshot lived in React state and the OS
// clipboard got a sentinel string, written purely to displace a lingering
// image. That works within one editor instance and nowhere else — component
// state cannot cross a browser tab, a second window, or a reload, which is
// where "copy this and put it in that design" actually happens. The real
// elements go on the clipboard now.
//
// The in-app buffer is KEPT as a fallback rather than deleted. Clipboard
// writes are best-effort (writeText rejects when the design isn't focused,
// and permission can be denied outright), and a copy that silently did
// nothing would be much worse than one that still pastes in the tab you are
// in. So copy writes both, and paste prefers what is actually on the
// clipboard — which is the newer of the two whenever they disagree, because
// it is the one another window could have written since.
//
// Three sources compete on paste, in this order: an image file (a screenshot
// on the system clipboard), our own serialised elements, then the in-app
// buffer. Ordinary text is left to the browser.
//
// Only `copySelection` is returned — it's wired into the keyboard
// shortcut hook. Paste is driven entirely by the native `paste` event
// the hook registers, so `pasteFromClipboard` / `pasteImageFile` stay
// internal.

import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useEffect, useRef, useState } from 'react';
import {
  componentRefIds,
  duplicateElements,
  withAttached,
  type DesignComponent,
  type Element,
  type Tab,
  isLayerLocked,
  isLayerVisible,
} from '@livedesign/design';
import { registryLookup } from '@/lib/component-registry';
import { anyModalOpen } from '@liveworkspace/workbench/lib/modal-guard';
import { watchPrimarySelectionPaste } from '@liveworkspace/workbench/lib/primary-selection-paste';
import {
  clipboardWriteFor,
  parseComponentsPayload,
  copyTooLargeMessage,
  IN_APP_COPY_ELSEWHERE,
  inAppCopyIdOf,
  parseElementsPayload,
  stripIdentity,
} from '@/lib/clipboard-payload';
import { pasteTranslation } from '@/lib/paste-placement';
import { addImageFileForDesign } from '@/lib/upload-image';
import { track } from '@/lib/telemetry';
import { trackDuplicated } from '@/lib/element-telemetry';
import type { useToast } from '@/hooks/ui/useToast';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { isTypingTarget, passesHistoryChords } from '@liveworkspace/workbench/lib/typing-target';
import { DROP_NOT_AN_IMAGE, dropImportHint } from '@/lib/drop-import-hint';
import { CANVAS_ROOT_SELECTOR } from '@liveworkspace/workbench/lib/canvas-selectors';
import { isSvgFile, looksLikeSvgText } from '@/lib/svg-import/detect';
import { SVG_IMPORT_MAX_BYTES } from '@/lib/svg-import/constants';
import type { SvgImportOptions } from '@/hooks/canvas/useSvgImport';

// Whether a paste carries something for the canvas rather than words: a file, or elements copied here (their JSON or
// the in-app copy's id).
function pasteHoldsCanvasContent(data: DataTransfer | null): boolean {
  if (!data) return false;
  if (data.files.length > 0) return true;
  const text = data.getData('text/plain');
  return (
    parseElementsPayload(text) !== null || inAppCopyIdOf(text) !== null || looksLikeSvgText(text)
  );
}

// A copy keeps its layer only while that layer is open (docs/specs/006-design/layers.md): one copied from a layer that is
// now hidden or locked was added where nobody could see or touch it, so it is left without one, and the commit puts
// it on the active layer like any new element.
function offShutLayers(copies: Element[], layers: Tab['layers']): Element[] {
  const shut = new Set(
    (layers ?? []).filter((l) => !isLayerVisible(l) || isLayerLocked(l)).map((l) => l.id),
  );
  if (shut.size === 0) return copies;
  return copies.map((el) => {
    if (el.layerId === undefined || !shut.has(el.layerId)) return el;
    const { layerId: _shut, ...rest } = el;
    return rest;
  });
}

type ImageDescriptor = {
  id: string;
  width: number;
  height: number;
  originalName?: string;
};

type ClipboardDeps = {
  isReadOnly: boolean;
  // True while new elements can't land: edits are blocked, or the active layer
  // is hidden or locked (docs/specs/006-design/layers.md). A paste adds
  // elements, so it obeys the same guard as every other creation path.
  createBlocked?: boolean;
  // Says why a paste was refused (the layers slice's blocked-creation notice).
  // A paste is a deliberate keystroke with nothing on screen to show it was
  // ignored, so unlike the palette gates it explains itself every time.
  explainCreateBlocked?: () => void;
  // Editable embeds (docs/specs/013-workspace/embeds.md) still don't paste-upload images — see
  // pasteImageFile.
  embedMode: boolean;
  // Read when a copy runs (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  editingId: string | null;
  // Ends typing in a label: pasting copied elements while a note is open for
  // typing puts them on the canvas, not in the note.
  setEditingId: (id: string | null) => void;
  activeTab: Tab;
  // Elements on a locked layer (docs/specs/006-design/layers.md): a delete leaves them, so a Cut copies none.
  layerLockedIds?: ReadonlySet<string>;
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  setSelectedId: (id: string | null) => void;
  setMultiSelectedIds: (ids: Set<string>) => void;
  // Drops a new image element pre-filled with an uploaded image. From
  // useEditorImages; undefined when image support is unavailable (no
  // design id / read-only), in which case image paste is a no-op.
  addImageFromGallery?: (image: ImageDescriptor, at?: { x: number; y: number }) => void;
  // The local participant id — owner of uploaded paste images.
  ownerId: string;
  // The current design id (null before hydration). Offline designs embed
  // pasted images locally instead of uploading (docs/specs/006-design/offline-mode.md).
  designId: string | null;
  toast: ReturnType<typeof useToast>;
  // The canvas-coord rectangle on screen; a paste whose usual spot is outside
  // it lands in its middle (docs/specs/008-canvas/canvas-and-palette.md Clipboard).
  getViewportCanvasRect?: () => { x: number; y: number; width: number; height: number } | null;
  // Adds the mains a pasted copy carries that the design's library lacks (docs/specs/009-elements/components.md
  // "Clipboard"). Read through a ref, so the paste listener never holds a stale one.
  addMissingComponents?: (components: readonly DesignComponent[]) => void;
  // Brings an SVG in as editable shapes (docs/specs/020-import-export/svg-import.md): a dropped or pasted SVG file,
  // or SVG markup pasted as text. Read through a ref, like the other paste functions.
  importSvg?: (text: string, route: 'drop' | 'paste', opts: SvgImportOptions) => Promise<unknown>;
};

export function useClipboard(deps: ClipboardDeps) {
  const {
    isReadOnly,
    createBlocked = false,
    explainCreateBlocked,
    embedMode,
    readSelection,
    editingId,
    setEditingId,
    activeTab,
    layerLockedIds,
    commit,
    setSelectedId,
    setMultiSelectedIds,
    addImageFromGallery,
    ownerId,
    designId,
    toast,
    getViewportCanvasRect,
  } = deps;
  const addMissingRef = useLatest(deps.addMissingComponents);
  const importSvgRef = useLatest(deps.importSvg);

  const [clipboard, setClipboard] = useState<Element[] | null>(null);
  // True (after explaining) when nothing may be created right now. Every
  // paste and drop path that adds elements asks this first.
  const refuseCreate = () => {
    if (!createBlocked) return false;
    explainCreateBlocked?.();
    return true;
  };
  // Did the last copy actually reach the OS clipboard? It decides who wins
  // when the clipboard holds text that ISN'T ours (see the paste handler):
  // if our write landed, foreign text means the user copied something else
  // afterwards, so the in-app buffer is stale and must not paste. If the
  // write was refused, that buffer is the only record of the copy and has to
  // keep working.
  const osWriteOk = useRef(false);
  // Names the copy in the in-app buffer, so a too-large copy's clipboard
  // marker (lib/clipboard-payload.ts `clipboardWriteFor`) is recognised as
  // this window's own and not another's.
  const copyId = useRef('');

  // Copy and Cut both take what is selected. A Cut (`cut`) copies only what its delete takes.
  const copySelection = (opts?: { cut?: boolean }) => {
    if (isReadOnly) return;
    const { selectedId, multiSelectedIds } = readSelection();
    const idSet =
      multiSelectedIds.size > 0
        ? new Set(multiSelectedIds)
        : selectedId !== null
          ? new Set([selectedId])
          : null;
    if (!idSet || idSet.size === 0) return;
    // What a Cut's delete leaves (useElementSelectionActions): a locked element, or one on a locked layer. A Cut
    // copies none of it, so a paste never doubles what stayed where it was.
    if (opts?.cut === true) {
      for (const el of activeTab.elements)
        if (idSet.has(el.id) && (el.locked === true || !!layerLockedIds?.has(el.id)))
          idSet.delete(el.id);
      if (idSet.size === 0) return;
    }
    // A host's badges and step numbers copy with it (docs/specs/009-elements/badge.md).
    const withCharts = withAttached(activeTab.elements, idSet);
    const snapshot = activeTab.elements
      .filter((el) => withCharts.has(el.id))
      // Deep clone so a later edit to the originals doesn't bleed
      // into a future paste.
      .map((el) => JSON.parse(JSON.stringify(el)) as Element)
      // Same stripping as the OS clipboard copy: the in-app buffer is the
      // fallback paste, and it used to carry comments, answers and
      // assigned actions onto the copies.
      .map(stripIdentity);
    if (snapshot.length === 0) return;
    setClipboard(snapshot);
    // The elements themselves onto the OS clipboard, so another window can
    // paste them. This ALSO does what the old sentinel string was there for:
    // it displaces any image left on the clipboard by an earlier copy, which
    // would otherwise shadow every later element paste (the paste handler
    // prefers an image, and the in-app copy never used to touch the system
    // clipboard, so a stale screenshot re-dropped itself forever).
    //
    // Best-effort by necessity: writeText rejects when the design isn't
    // focused or permission is denied, and there is nothing useful to say to
    // the user about it — the in-app buffer above still pastes in this
    // window, which is what they were about to do anyway.
    //
    // A selection too large for the system clipboard writes a marker instead,
    // pastes from the buffer in this window, and says so: it cannot reach
    // another window, and a paste there must not land part of it.
    osWriteOk.current = false;
    copyId.current = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    // The mains its instances draw go along, so another design's paste can add them (components.md "Clipboard").
    const mains = componentRefIds(snapshot)
      .map((id) => registryLookup(id))
      .filter((c): c is DesignComponent => c !== undefined);
    const write = clipboardWriteFor(snapshot, copyId.current, mains);
    if (write.inAppOnly) toast.info(copyTooLargeMessage(snapshot.length));
    void navigator.clipboard
      ?.writeText?.(write.text)
      .then(() => {
        osWriteOk.current = true;
      })
      .catch(() => {});
    track('Element', 'Copied');
  };

  // `source` is what the OS clipboard carried, when it carried ours. Absent
  // for a paste that found nothing on the system clipboard, which falls back
  // to the in-app buffer.
  // `components` are the mains an OS clipboard carried with `source` (docs/specs/009-elements/components.md): they join
  // the library only once the paste lands, so a refused paste (a blocked tab or layer) leaves the library as it was.
  const pasteFromClipboard = (source?: Element[], components?: readonly DesignComponent[]) => {
    if (isReadOnly) return;
    const copied = source && source.length > 0 ? source : clipboard;
    if (!copied || copied.length === 0) return;
    if (refuseCreate()) return;
    const { dx, dy } = pasteTranslation(copied, getViewportCanvasRect?.() ?? null);
    const clipIds = new Set(copied.map((el) => el.id));
    // Clipboard ids may not exist in the current tab (the source
    // was deleted, the user pasted into a different tab, etc.).
    // Temporarily merge them in so duplicateElements can do
    // its id-remap + arrow-rewire. Only the freshly-minted copies
    // get committed back, not the merged sources. The SNAPSHOT copy
    // wins over a live element with the same id — copied must
    // reproduce what was copied, not the element as it has since
    // been edited (that's what the copy-time deep clone is for).
    const merged = [...activeTab.elements.filter((el) => !clipIds.has(el.id)), ...copied];
    // An uncopied end stays pinned only to what is on this tab, never to a clipboard element that did not land.
    const onTab = new Set(activeTab.elements.map((el) => el.id));
    const { newElements: copies } = duplicateElements(merged, clipIds, dx, dy, onTab);
    const newElements = offShutLayers(copies, activeTab.layers);
    if (newElements.length === 0) return;
    if (components && components.length > 0) addMissingRef.current?.(components);
    commit((els) => [...els, ...newElements]);
    if (newElements.length === 1) {
      setSelectedId(newElements[0]!.id);
      setMultiSelectedIds(new Set());
    } else {
      setSelectedId(null);
      setMultiSelectedIds(new Set(newElements.map((el) => el.id)));
    }
    trackDuplicated(newElements);
  };

  // Paste a file (typically a clipboard image) by routing it through
  // the same upload pipeline as the picker: validate + hash, POST to
  // /api/images, then drop a new image element on the canvas
  // pre-filled with the uploaded image's id + natural dimensions.
  // The OS clipboard hand off doesn't carry a filename for inline
  // images (screenshots etc.), so we synthesise one from the MIME
  // suffix so the gallery has something to render in the title slot.
  const pasteImageFile = async (file: File, at?: { x: number; y: number }) => {
    if (!addImageFromGallery) return;
    // Embeds never upload (docs/specs/013-workspace/embeds.md): the upload endpoint authorises by owner
    // identity, which inside a partitioned iframe is a throwaway guest.
    if (embedMode) return;
    if (refuseCreate()) return;
    // Browsers hand inline screenshots over with file.name === ""
    // or "image.png"; synthesise a clearer name so the gallery row
    // doesn't read as "image.png" for everything pasted.
    const named =
      file.name && file.name !== 'image.png'
        ? file
        : new File([file], `pasted-${Date.now()}.${file.type.split('/')[1] ?? 'png'}`, {
            type: file.type,
          });
    try {
      // Cloud designs upload; offline designs embed the paste locally
      // as a data URI (docs/specs/006-design/offline-mode.md) so no server copy is created.
      const { image } = await addImageFileForDesign(ownerId, designId, named);
      addImageFromGallery(
        {
          id: image.id,
          width: image.width,
          height: image.height,
          originalName: image.originalName,
        },
        at,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not paste the image.');
    }
  };
  // A file dropped on the canvas, at its canvas point: an image lands as an image element there, as a pasted one
  // does; a file Import reads is pointed at Import; anything else is not something the canvas takes, and says so.
  const dropBoardFile = (file: File, at: { x: number; y: number }) => {
    if (isReadOnly) return;
    // An SVG comes in as editable shapes (svg-import.md), placed as a picture only when too big for them.
    if (isSvgFile(file) && deps.importSvg) return void importSvgFile(file, 'drop', at);
    // A Markdown file or a JSON export replaces the tab through Import, and is told so.
    const importHint = dropImportHint(file);
    if (importHint) return toast.info(importHint);
    if (file.type.startsWith('image/')) return void pasteImageFile(file, at);
    toast.info(DROP_NOT_AN_IMAGE);
  };

  // An SVG file's text through the SVG importer, the paste's image upload standing by for a file too big for shapes.
  const importSvgFile = async (
    file: File,
    route: 'drop' | 'paste',
    at?: { x: number; y: number },
  ) => {
    let text = '';
    // A file past the size cap is placed as a picture without being read (useSvgImport).
    if (file.size <= SVG_IMPORT_MAX_BYTES) {
      try {
        text = await file.text();
      } catch {
        return void toast.error('Could not read the SVG.');
      }
    }
    await importSvgRef.current?.(text, route, { at, file, placePicture: pasteImageFile });
  };

  // Single mutable ref holding the latest paste functions. The paste
  // event listener is only re-registered when isReadOnly/editingId
  // changes, so without this the listener would call stale closures
  // that see clipboard=null even after the user has copied elements.
  // A too-large copy's marker: this window's own copy pastes from the buffer;
  // another window's cannot be reached from here, and says so.
  const pasteInAppCopy = (id: string) => {
    if (id === copyId.current) pasteFromClipboard();
    else toast.info(IN_APP_COPY_ELSEWHERE);
  };

  const pasteRef = useLatest({
    pasteFromClipboard,
    pasteInAppCopy,
    pasteImageFile,
    importSvgFile,
  });

  // A middle-button release pastes the Linux primary selection. It is never a
  // request to paste on the canvas: with an empty selection it used to drop
  // the in-app buffer, often right at the end of a middle-drag pan.
  const primaryPaste = useRef<ReturnType<typeof watchPrimarySelectionPaste> | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const watch = watchPrimarySelectionPaste(window);
    primaryPaste.current = watch;
    return () => {
      watch.dispose();
      primaryPaste.current = null;
    };
  }, []);

  // System-clipboard paste handler. Cmd/Ctrl+V triggers the browser's
  // native `paste` event, which carries whatever the OS clipboard
  // holds (text, files, images). When the user has an image on
  // their clipboard (a screenshot, a copy-image-from-browser, etc.),
  // route it to the image-upload path so a new image element lands
  // on the canvas pre-filled with the bytes. When the clipboard has
  // no image, fall back to the in-app element clipboard so pasting
  // copied canvas elements still works as before. Text-input focus
  // is left to the browser's default (let users paste text into a
  // label / comment composer the normal way).
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onPaste = (e: ClipboardEvent) => {
      // A modal dialog owns paste while open — Cmd+V with a dialog up
      // must not drop elements on the canvas behind it.
      if (anyModalOpen()) return;
      // A closer handler already claimed the paste (the table's
      // selected-cell paste runs in the capture phase) — don't also drop
      // the element clipboard on the canvas.
      if (e.defaultPrevented) return;
      if (primaryPaste.current?.isPrimarySelectionPaste()) return;
      // A DOM target: `Element` in this file is the diagram element type.
      const target = e.target;
      // An empty start search hands the editor a paste of canvas content (docs/specs/007-editor/start-diagramming.md
      // "Undo and redo reach the editor through an empty search"): elements copied from another tab land on this
      // new one rather than their JSON in the search. Text still searches.
      const intoEmptySearch =
        passesHistoryChords(target) && pasteHoldsCanvasContent(e.clipboardData ?? null);
      if (!intoEmptySearch && isTypingTarget(target)) {
        return;
      }
      if (isReadOnly) return;
      if (editingId !== null) return;
      // Prefer the typed `files` list over iterating `items`: some
      // browsers / OS clipboards report an image as a `file` item
      // with an empty or generic MIME type (e.g.
      // `application/octet-stream` for a Finder copy), which the
      // old image/* check missed and dropped through to the in-app
      // clipboard, pasting the user's previously-copied canvas
      // elements alongside the expected image. `dataTransfer.files`
      // is the authoritative file list and works the same way for
      // every browser.
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        // Pick the first image file, or the first file overall when
        // none declare an image MIME (some clipboards strip the type
        // hint). pasteImageFile validates the bytes via the upload
        // pipeline, so a non-image file just produces a toast and a
        // no-op without polluting the canvas.
        let chosen: File | null = null;
        for (const file of Array.from(files)) {
          if (file.type.startsWith('image/')) {
            chosen = file;
            break;
          }
        }
        if (!chosen) chosen = files[0] ?? null;
        if (chosen) {
          e.preventDefault();
          if (isSvgFile(chosen) && importSvgRef.current)
            void pasteRef.current.importSvgFile(chosen, 'paste');
          else void pasteRef.current.pasteImageFile(chosen);
          return;
        }
      }
      // Belt-and-braces: also check items in case `files` is empty
      // but an image item is present (Safari edge case). Same early
      // return so we never fall through to pasteFromClipboard when
      // the system clipboard had image content the user expected.
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i]!;
          if (item.kind === 'file' && item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              void pasteRef.current.pasteImageFile(file);
              return;
            }
          }
        }
      }
      // No image on the system clipboard. Our own serialised elements next
      // (written by Cmd+C, here or in another window), then the in-app buffer.
      //
      // Read from the EVENT rather than navigator.clipboard.readText(): the
      // event's data needs no permission prompt and arrives synchronously, so
      // the paste cannot land a frame later than the preventDefault that
      // claimed it.
      const text = e.clipboardData?.getData('text/plain') ?? '';
      // SVG markup copied as text (a design tool's Copy as SVG) comes in as shapes (svg-import.md).
      if (importSvgRef.current && looksLikeSvgText(text)) {
        e.preventDefault();
        void importSvgRef.current(text, 'paste', { placePicture: pasteRef.current.pasteImageFile });
        return;
      }
      const fromOs = parseElementsPayload(text);
      if (fromOs) {
        e.preventDefault();
        pasteRef.current.pasteFromClipboard(fromOs, parseComponentsPayload(text));
        return;
      }
      const inAppCopy = inAppCopyIdOf(text);
      if (inAppCopy !== null) {
        e.preventDefault();
        pasteRef.current.pasteInAppCopy(inAppCopy);
        return;
      }
      // Text on the clipboard that isn't ours, and our own copy DID reach the
      // clipboard: the user has copied something else since, so the in-app
      // buffer is stale. Pasting it would drop elements the user copied ten
      // minutes ago in response to them copying a sentence just now, which is
      // the kind of surprise that makes people stop trusting Cmd+V.
      //
      // Left to the browser, which does nothing with text outside an input.
      // Turning that text into a text element is the obvious next step and is
      // deliberately not done here — it needs the viewport centre in canvas
      // coordinates, which lives in Canvas rather than in this hook.
      if (text.trim().length > 0 && osWriteOk.current) return;
      // Nothing readable on the system clipboard (or our write was refused,
      // making the in-app buffer the only record of the copy).
      e.preventDefault();
      pasteRef.current.pasteFromClipboard();
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [isReadOnly, editingId, pasteRef, importSvgRef]);

  // Copied ELEMENTS pasted while a label on the canvas is open for typing. The
  // clipboard carries them as JSON text, and every label editor pastes plain
  // text — so without this the JSON was typed into the note. Claimed in the
  // CAPTURE phase, before the editor sees it: typing ends and the elements
  // land on the canvas, exactly as if the note had not been open.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isReadOnly || editingId === null) return;
    const onPasteIntoLabel = (e: ClipboardEvent) => {
      if (anyModalOpen()) return;
      if (primaryPaste.current?.isPrimarySelectionPaste()) return;
      const target = e.target as Element | null;
      if (!(target instanceof HTMLElement) || !target.isContentEditable) return;
      if (!target.closest(CANVAS_ROOT_SELECTOR)) return;
      const text = e.clipboardData?.getData('text/plain');
      const elements = parseElementsPayload(text);
      const inAppCopy = elements ? null : inAppCopyIdOf(text);
      if (!elements && inAppCopy === null) return;
      e.preventDefault();
      e.stopPropagation();
      setEditingId(null);
      if (elements) pasteRef.current.pasteFromClipboard(elements, parseComponentsPayload(text));
      else if (inAppCopy !== null) pasteRef.current.pasteInAppCopy(inAppCopy);
    };
    document.addEventListener('paste', onPasteIntoLabel, true);
    return () => document.removeEventListener('paste', onPasteIntoLabel, true);
  }, [isReadOnly, editingId, setEditingId, pasteRef]);

  // `hasClipboard` backs the canvas menu's Paste row (docs/specs/008-canvas/canvas-and-palette.md): the row is
  // always THERE — a menu that changes shape with invisible state is a menu
  // you can't learn — and greys out when the buffer is empty. It reports the
  // in-app buffer only; a copy made in another window lives on the OS
  // clipboard, which can't be read synchronously while rendering a menu, and
  // Cmd+V still pastes it.
  return {
    copySelection,
    pasteFromClipboard,
    dropBoardFile,
    // The paste's image upload, which an SVG too big for shapes falls back to from the Import dialog too.
    placePictureFile: pasteImageFile,
    hasClipboard: (clipboard?.length ?? 0) > 0,
  };
}
