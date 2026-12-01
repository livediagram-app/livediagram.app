import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { useRef, type Dispatch, type SetStateAction } from 'react';
import { isUntitledName } from '@livediagram/api-schema';
import {
  hasRichFormatting,
  isBoxed,
  isMindNode,
  opensInlineLabelEditor,
  normalizeRuns,
  tableGrowthForCells,
  trimLabel,
  truncateName,
  type Element,
  type TableElement,
  type Tab,
  type TextRun,
  growTextToLabel,
  lockedLayerElementIds,
} from '@livediagram/document';
import { whiteboardTakesTyping } from '@/lib/whiteboard-tool';
import { hugCommittedText, hugsText } from '@/lib/text-hug';
import { measureDrawnMindLabel, measureDrawnText } from '@/components/canvas/text-hug-measure';
import { fitMindLabel } from '@/lib/mind-label-fit';
import { patchTab } from './editor-page-helpers';
import { tablePatchChangesNothing } from '@/lib/table-patch';
import type { EditorContextMenuState } from '@/components/palette/EditorContextMenu';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { takeEscapedPlacedEdit } from '@/lib/placed-edit';

type SetState<T> = Dispatch<SetStateAction<T>>;

// Selection-editing handlers, lifted out of editor-page.tsx: begin /
// commit / cancel inline label edits (incl. the first-label ->
// document/tab auto-rename), type-to-edit, single-select (with the
// Format tool's arm-then-paint interception), and
// shift-click multi-select toggling. applyFormatFromSource comes from
// useElementHelpers and is passed in.
export function useSelectionEditing(opts: {
  // Read when an edit runs (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  isReadOnly: boolean;
  // The active tab is locked: every save is refused, so no label editor opens to take typing it would
  // throw away.
  tabLocked?: boolean;
  // A Participant writes on elements despite isReadOnly (docs/specs/013-workspace/share-roles.md).
  canWriteText?: (el: Element) => boolean;
  // Elements on a hidden or locked layer (docs/specs/006-document/layers.md): never selectable.
  layerInertIds: Set<string>;
  // Smart layer naming (docs/specs/006-document/layers.md): called with every committed label so a
  // default-named layer can adopt the first one typed onto it.
  adoptLayerName: (elementId: string, label: string) => void;
  formatSourceId: string | null;
  // Persistent Format canvas tool (docs/specs/008-canvas/canvas-and-palette.md). Boxed elements route their
  // format-tool clicks through useBoxedDragHandlers.beginDrag; arrows have
  // no drag entry for it (their clicks land here via selectElement), so
  // selectElement owns the arm-then-paint cycle for them.
  formatToolActive: boolean;
  documentName: string;
  tabs: Tab[];
  activeTab: Tab;
  // The viewer works in Draw mode (docs/specs/007-editor/editor-modes.md): plain keys belong to
  // the dock.
  drawMode: boolean;
  // The element whose label editor is open, if any: what an Escape leaves.
  editingId: string | null;
  commit: (updater: (els: Element[]) => Element[]) => void;
  // Discards the newest history step without a redo entry (useDocumentHistory's historyCancel): how an Escape takes
  // back type-to-edit's seed commit, so the label is as it was and the peers are told so.
  discardLastStep: () => void;
  // Non-history tab mutator: the first-label tab auto-rename rides the
  // label commit as a side effect, not as its own undo step — a second
  // history frame made Cmd+Z look like a no-op (it undid only the
  // invisible rename) and needed two undos for one action.
  tickTabs: (updater: (tabs: Tab[]) => Tab[]) => void;
  applyFormatFromSource: (targetId: string) => void;
  // True when ANOTHER participant currently has this element selected
  // (concurrent-selection lock, docs/specs/007-editor/editor-app.md). Blocks select / edit so two
  // people don't fight over the same element. Advisory + presence-only.
  lockedByOther: (id: string) => boolean;
  set: {
    setFormatSourceId: SetState<string | null>;
    setSelectedId: SetState<string | null>;
    setEditingId: SetState<string | null>;
    // Type-to-edit (docs/specs/008-canvas/canvas-and-palette.md) seeds the label with the first typed char,
    // so the editor must place the caret at the END rather than
    // select-all (which would let the next keystroke replace the seed —
    // the "first character gets replaced" bug). beginEdit (double-click /
    // Space) sets this false to keep select-all-then-retype.
    setEditCursorAtEnd: SetState<boolean>;
    setMultiSelectedIds: SetState<Set<string>>;
    setDocumentName: SetState<string>;
    // Retarget an open element context menu when the selection moves to a
    // different element, so the menu reflects the newly-selected element's
    // state (animation / speed / colours) instead of the previous one — the
    // menu lingers across a plain click because element pointerdown stops
    // propagation, so without this it would show stale values.
    setContextMenu: SetState<EditorContextMenuState | null>;
  };
}) {
  const {
    readSelection,
    isReadOnly,
    canWriteText,
    layerInertIds,
    adoptLayerName,
    formatSourceId,
    formatToolActive,
    documentName,
    tabs,
    activeTab,
    commit,
    tickTabs,
    applyFormatFromSource,
    lockedByOther,
    set,
  } = opts;
  const {
    setFormatSourceId,
    setSelectedId,
    setEditingId,
    setEditCursorAtEnd,
    setMultiSelectedIds,
    setDocumentName,
    setContextMenu,
  } = set;

  // Whether this session may write on the element: an Editor always, a Participant on what it may.
  const writable = (elementId: string) => {
    if (!isReadOnly) return true;
    const el = activeTab.elements.find((e) => e.id === elementId);
    return !!el && !!canWriteText?.(el);
  };

  const beginEdit = (elementId: string) => {
    // Viewers may select to inspect, but never enter text-edit mode; nor anyone on a locked tab.
    if (opts.tabLocked || !writable(elementId)) return;
    // Another participant has it selected — don't let two people edit it.
    if (lockedByOther(elementId)) return;
    if (formatSourceId !== null) return;
    // The self-drawing data components (progress / rail / rating / charts)
    // have no editable text label, so no entry point (double-click, Space,
    // type-to-edit) opens the inline editor for them.
    const el = activeTab.elements.find((e) => e.id === elementId);
    if (el && el.type === 'shape' && !opensInlineLabelEditor(el.shape)) return;
    seeded.current = null;
    setSelectedId(elementId);
    // Double-click / Space edit: select-all so a retype replaces the label.
    setEditCursorAtEnd(false);
    setEditingId(elementId);
  };

  // Single entry point for every table mutation: a partial patch of the
  // table's fields, applied in ONE commit. Structural ops (insert / delete
  // / move row-column, clear cell) change `cells` AND the parallel
  // `colWidths` / `rowHeights` / `cellStyles` arrays at once; issuing those
  // as separate commits each read the same stale `activeTab.elements` base
  // and clobbered one another (only the last landed), losing the reorder
  // and dropping pinned widths / styles. One patch, one commit, no drift.
  const commitTable = (
    elementId: string,
    patch: Partial<Pick<TableElement, 'cells' | 'colWidths' | 'rowHeights' | 'cellStyles'>>,
  ) => {
    commit((els) =>
      els.map((el) => {
        if (el.id !== elementId || el.type !== 'table') return el;
        // Writing what the table holds keeps the same element, so the history pushes no empty step
        // (docs/specs/009-elements/table-rows-fit-text.md "One step per edit").
        if (tablePatchChangesNothing(el, patch)) return el;
        const next = { ...el, ...patch };
        // A row grows to fit the words a cell commit leaves in it, in this same commit
        // (docs/specs/009-elements/table-rows-fit-text.md): taller only, its top staying put. A style change (a
        // bigger size, bold) can need more room too, so it measures every row.
        const grown =
          patch.cells || patch.cellStyles
            ? tableGrowthForCells(next, patch.cellStyles ? null : el.cells)
            : null;
        return grown ? { ...next, ...grown } : next;
      }),
    );
  };

  // A lane's title gutter, resized by dragging its seam (docs/specs/009-elements/lane.md). One
  // commit on release, like the table's dividers: the drag itself is live
  // local state in the view, so a gesture is one undo step rather than one
  // per pixel.
  const commitHeaderSize = (elementId: string, headerSize: number) => {
    commit((els) => els.map((el) => (el.id === elementId ? { ...el, headerSize } : el)));
  };

  const commitLabel = (elementId: string, typed: string, typedRuns?: TextRun[]) => {
    // The edit a type-to-edit seed began is one step, not two: while the element is still exactly what the seed
    // wrote, its step is discarded and this commit takes its place, so one undo puts back the label from before the
    // first key (never the lone seed character, which every peer would see).
    const seed = seeded.current;
    seeded.current = null;
    if (seed?.stepped && seed.wrote.id === elementId) {
      const now = activeTab.elements.find((e) => e.id === elementId);
      if (now && JSON.stringify(now) === JSON.stringify(seed.wrote)) opts.discardLastStep();
    }
    // Saved without whitespace at either end (docs/specs/008-canvas/canvas-and-palette.md "Rich text
    // labels"): a dangling newline or space serves no purpose, and the display drops a trailing one.
    const { label, runs } = trimLabel(typed, typedRuns);
    // Per-range formatting (docs/specs/008-canvas/canvas-and-palette.md): keep `richText` only when it carries
    // real overrides, otherwise strip it so a plain label round-trips as
    // plain JSON. `label` stays the plain-text mirror either way.
    const richText = runs ? normalizeRuns(runs) : undefined;
    const keepRich = hasRichFormatting(richText);
    // A text box that fits or wraps hugs its text, in either editor mode (docs/specs/007-editor/
    // editor-modes.md "A text box's sizing"): the commit sizes it to the committed text in the
    // same step, and removes it when left empty.
    const measure = measureDrawnText(activeTab.font, activeTab.finish);
    const target = activeTab.elements.find((el) => el.id === elementId);
    // The label before this edit began: what the seed replaced, for a type-to-edit. An edit that leaves it as it was
    // (a welcome card's or a template title's own words, opened and left) is no first label edit, so it names nothing
    // (docs/specs/006-document/document-structure.md "Only a changed label names anything").
    const before =
      seed && seed.wrote.id === elementId
        ? (seed.label ?? '')
        : ((target as { label?: string } | undefined)?.label ?? '');
    const edited = label !== before;
    // Escape out of the editor a drop (or a next note) opened, before anything was typed: back to nothing selected,
    // as Escape after any other placement, so the tool keys work again (lib/placed-edit).
    const leavesPlacement = takeEscapedPlacedEdit(elementId) && label === '';
    const removesEmpty = !!target && hugsText(target) && label.trim() === '';
    // A mind node grows to fit its label, in the same commit (docs/specs/009-elements/mind-node.md
    // "A node grows to fit its label").
    const measureMind =
      target && isMindNode(target) ? measureDrawnMindLabel(activeTab.font, activeTab.finish) : null;
    const fitted = (els: Element[]) =>
      measureMind
        ? fitMindLabel(els, elementId, measureMind, lockedLayerElementIds(els, activeTab.layers))
        : els;
    commit((els) =>
      fitted(
        els.flatMap((el): Element[] => {
          if (el.id !== elementId) return [el];
          // Boxed elements always carry a label; arrows treat an empty
          // string as "no label" and drop the field so the data model
          // round-trips cleanly through API JSON.
          if (isBoxed(el)) {
            const { richText: _prev, ...base } = el as typeof el & { richText?: TextRun[] };
            const next = keepRich ? { ...base, label, richText } : { ...base, label };
            // A fixed text sized to its one line of words widens to hold longer ones (canvas "Text sized to its words").
            if (!hugsText(next)) return [growTextToLabel(el, next)];
            // An edit that changed nothing leaves the box as it was, so an existing box keeps its
            // size until it is edited.
            const unchanged =
              label !== '' &&
              (el.label ?? '') === label &&
              JSON.stringify(_prev ?? null) === JSON.stringify(keepRich ? richText : null);
            if (unchanged) return [next];
            const hugged = hugCommittedText(next, measure);
            return hugged ? [hugged] : [];
          }
          if (el.type === 'arrow') {
            if (label.length === 0) {
              const { label: _drop, ...rest } = el;
              void _drop;
              return [rest];
            }
            return [{ ...el, label }];
          }
          return [el];
        }),
      ),
    );
    setEditingId(null);
    if (leavesPlacement) setSelectedId(null);
    if (removesEmpty) {
      debugLog('[text-hug] removed an empty text box', elementId);
      setSelectedId(null);
    }
    // While the document is still on its default name, mirror the label of
    // the very first element of the very first tab into the document title:
    // typing on the welcome rectangle is a strong signal of intent. Once
    // the user has explicitly named the document (or named it via another
    // path), we stop tracking.
    // Capped + whitespace-collapsed (docs/specs/006-document/name-length.md). This is the path the cap
    // exists for: paste a paragraph into the welcome rectangle and the whole
    // paragraph used to become the document's name, newlines and all.
    // Only a label someone changed names anything: an element's own starting label opened and left never does.
    const trimmed = edited ? truncateName(label) : '';
    if (trimmed && isUntitledName(documentName)) {
      const firstTab = tabs[0];
      const firstEl = firstTab?.elements[0];
      if (firstEl && firstEl.id === elementId) {
        if (trimmed && trimmed !== 'Blank Diagram') {
          setDocumentName(trimmed);
        }
      }
    }
    // Parallel auto-rename for the active tab while its name still matches
    // the default `Tab N` pattern: the first element's label becomes the
    // tab name. Fires at most once per tab (any non-default name stops the
    // gate, including the auto-renamed value itself). See docs/specs/006-document/document-structure.md.
    if (trimmed && /^Tab \d+$/.test(activeTab.name)) {
      const firstEl = activeTab.elements[0];
      if (firstEl && firstEl.id === elementId) {
        tickTabs((ts) => patchTab(ts, activeTab.id, { name: trimmed }));
      }
    }
    // Layer counterpart (docs/specs/006-document/layers.md): a default-named layer adopts the first
    // label committed onto one of its elements.
    if (trimmed) adoptLayerName(elementId, trimmed);
  };

  // Type-to-edit's seed (docs/specs/008-canvas/canvas-and-palette.md "Type-to-edit"): the element as the seed wrote
  // it, and the label and runs it replaced. Typing goes on in the editor, which commits only on leaving, so until then
  // the element is exactly what the seed wrote, and an Escape puts back what it replaced.
  const seeded = useRef<{
    wrote: Element;
    label: string | undefined;
    richText: TextRun[] | undefined;
    // Whether the seed changed the element and so pushed a step. A key matching a one-character label with no
    // formatting writes what is already there, which the history keeps as no step; discarding "its" step then
    // took back the person's previous edit instead.
    stepped: boolean;
  } | null>(null);

  const cancelEdit = () => {
    const seed = seeded.current;
    seeded.current = null;
    setEditingId(null);
    // An empty text box that hugs its text goes when Escape leaves it, as when a click leaves it
    // (docs/specs/023-draw-mode/draw-mode.md "Text boxes"): nothing would show where it stands.
    const left = opts.editingId
      ? activeTab.elements.find((e) => e.id === opts.editingId)
      : undefined;
    if (!seed && left && hugsText(left) && (left.label ?? '').trim() === '') {
      debugLog('[text-hug] removed an empty text box on Escape', left.id);
      commit((els) => els.filter((e) => e.id !== left.id));
      setSelectedId(null);
      return;
    }
    // A seed that wrote what was already there pushed no step and changed nothing: nothing to take back.
    if (!seed?.stepped) return;
    const el = activeTab.elements.find((e) => e.id === seed.wrote.id);
    const seedLabel = (seed.wrote as { label?: string }).label;
    if (!el || (el as { label?: string }).label !== seedLabel) return;
    // Untouched since: the seed is the newest step, so discarding it is the whole cancel (no redo entry, as a
    // cancelled drag). Otherwise something else changed the element on top of it: write the label back alone.
    if (JSON.stringify(el) === JSON.stringify(seed.wrote)) {
      debugLog(`[edit] type-to-edit cancelled; seed step discarded on ${el.id}`);
      opts.discardLastStep();
      return;
    }
    debugLog(`[edit] type-to-edit cancelled; label written back on ${el.id}`);
    commit((els) =>
      els.map((e) => {
        if (e.id !== el.id) return e;
        const { richText: _seed, ...base } = e as typeof e & { richText?: TextRun[] };
        return {
          ...base,
          ...(seed.label === undefined ? {} : { label: seed.label }),
          ...(seed.richText ? { richText: seed.richText } : {}),
        };
      }),
    );
  };

  const typeIntoSelected = (elementId: string, char: string): boolean => {
    if (opts.tabLocked || !writable(elementId)) return false;
    if (lockedByOther(elementId)) return false;
    const el = activeTab.elements.find((e) => e.id === elementId);
    if (!el) return false;
    // A path takes no typed label (docs/specs/023-draw-mode/blueprints/path-tool.md P1): its edit
    // mode is its points, never a caret.
    const labelable = (isBoxed(el) && el.type !== 'path') || el.type === 'arrow';
    if (!labelable) return false;
    // Self-drawing data components have no editable label (see beginEdit).
    if (el.type === 'shape' && !opensInlineLabelEditor(el.shape)) return false;
    // Draw mode leaves the key to its dock unless a note or text box is selected.
    if (opts.drawMode && !whiteboardTakesTyping(el)) return false;
    // Type-to-edit REPLACES the whole label with the typed char, so any
    // per-range `richText` from a prior edit must be dropped — otherwise the
    // editor would re-open against the stale runs instead of the seed char.
    const seed = (e: Element): Element => {
      const { richText: _drop, ...base } = e as typeof e & { richText?: unknown };
      return { ...base, label: char };
    };
    commit((els) => els.map((e) => (e.id === elementId ? seed(e) : e)));
    seeded.current = {
      wrote: seed(el),
      label: (el as { label?: string }).label,
      richText: (el as { richText?: TextRun[] }).richText,
      stepped: (el as { label?: string }).label !== char || 'richText' in el,
    };
    setSelectedId(elementId);
    // Seeded with the first char → caret at end, NOT select-all, so the
    // next keystroke appends instead of replacing it.
    setEditCursorAtEnd(true);
    setEditingId(elementId);
    return true;
  };

  // --- Selection + drag dispatch ------------------------------------------

  const selectElement = (id: string) => {
    // Concurrent-selection lock (docs/specs/007-editor/editor-app.md): another participant has this
    // element selected, so block it — for plain select AND for format-
    // paint targets, since painting would mutate an element someone
    // else is working on. The not-allowed cursor + "Locked to <name>"
    // hover card on the element communicate why. Hidden / locked-layer
    // elements (docs/specs/006-document/layers.md) are equally untouchable.
    if (lockedByOther(id) || layerInertIds.has(id)) return;
    // Persistent Format tool: first click arms the source, each later click
    // paints onto the target and KEEPS the source armed. Mirrors the boxed
    // branch in useBoxedDragHandlers.beginDrag — arrows reach selection
    // through here instead of a drag starter, so without this branch the
    // Format tool simply couldn't arm from or paint onto an arrow.
    if (formatToolActive) {
      if (formatSourceId === null) setFormatSourceId(id);
      else applyFormatFromSource(id);
      return;
    }
    setSelectedId(id);
    // Clicking a single element always collapses any active multi-selection
    // down to that one element — the user's intent is unambiguous.
    setMultiSelectedIds(new Set());
    // If an element context menu is open, retarget it to the newly-selected
    // element so its categories (notably Animation + speed) reflect the new
    // element rather than the previously-clicked one. The menu only lingers in
    // 'element' mode; a 'multi' menu is left to its own dismissal.
    setContextMenu((cur) => (cur && cur.mode === 'element' ? { ...cur, elementId: id } : cur));
  };

  // Shift-click membership toggle. Folds a current single-selection
  // into the multi-set so users can promote "I already had A
  // selected, now also B and C" without first dropping to nothing.
  // Toggling the last member out of the multi-set drops back to
  // empty selection.
  const toggleInMultiSelect = (id: string) => {
    // Don't let a shift-click pull a remotely-held element — or a
    // hidden / locked-layer one (docs/specs/006-document/layers.md) — into the set.
    if (lockedByOther(id) || layerInertIds.has(id)) return;
    const { selectedId, multiSelectedIds } = readSelection();
    const next = new Set(multiSelectedIds);
    if (selectedId && !next.has(selectedId)) next.add(selectedId);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedId(null);
    setMultiSelectedIds(next);
    setEditingId(null);
    setFormatSourceId(null);
  };

  return {
    beginEdit,
    commitLabel,
    commitTable,
    commitHeaderSize,
    cancelEdit,
    typeIntoSelected,
    selectElement,
    toggleInMultiSelect,
  };
}
