import { useEffect, useRef } from 'react';
import type { Element, Tab } from '@livehuddle/document';
import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { placedSelection } from '@/lib/placed-selection';
import { stepSelection } from '@/lib/step-selection';
import { announce } from '@liveworkspace/workbench/lib/announcer';
import { track } from '@/lib/telemetry';

type SetState<T> = (value: T) => void;

// Undo / redo handlers plus the active-tab `tick`, lifted out of
// editor-page.tsx. Undo and redo are pure snapshot moves on the
// document history (useDocumentHistory); each also clears the editing
// and selection state so nothing points at an element
// the step just took away, then selects what the step brought back or
// changed on the active tab (lib/step-selection.ts).
export function useEditorHistory(opts: {
  activeId: string;
  editsBlocked: boolean;
  canUndo: boolean;
  canRedo: boolean;
  tickTabs: (updater: (tabs: Tab[]) => Tab[]) => void;
  undoHistory: () => void;
  redoHistory: () => void;
  // Told just before the person's own undo or redo steps, so an import's undo can bring its view back
  // (@liveworkspace/workbench/hooks/canvas/useImportUndoView).
  beforeStep?: () => void;
  // The active tab's elements now: a step's selection is what it changed of them.
  activeElements: readonly Element[];
  set: {
    setSelection: (next: Selection) => void;
    setSelectedId: SetState<string | null>;
    setEditingId: SetState<string | null>;
  };
}) {
  const { activeId, editsBlocked, canUndo, canRedo, tickTabs, undoHistory, redoHistory, set } =
    opts;
  const { setSelectedId, setEditingId } = set;

  const tick = (mapElements: (els: Element[]) => Element[]) => {
    if (editsBlocked) return;
    tickTabs((ts) =>
      ts.map((t) => (t.id === activeId ? { ...t, elements: mapElements(t.elements) } : t)),
    );
  };

  // The active tab's elements as a step found them, until the step's own render lands.
  const stepFrom = useRef<readonly Element[] | null>(null);
  const clearFocus = () => {
    setEditingId(null);
    setSelectedId(null);
    stepFrom.current = opts.activeElements;
  };
  const { activeElements } = opts;
  const { setSelection } = set;
  useEffect(() => {
    const from = stepFrom.current;
    if (!from || from === activeElements) return;
    stepFrom.current = null;
    const ids = stepSelection(from, activeElements);
    if (ids.length > 0) setSelection(placedSelection(ids.map((id) => ({ id }))));
  }, [activeElements, setSelection]);

  const undo = () => {
    if (!canUndo) return;
    track('Document', 'Undone');
    announce('Undid the last change');
    opts.beforeStep?.();
    undoHistory();
    clearFocus();
  };

  const redo = () => {
    if (!canRedo) return;
    track('Document', 'Redone');
    announce('Redid the last change');
    opts.beforeStep?.();
    redoHistory();
    clearFocus();
  };

  return { tick, undo, redo, canUndo, canRedo };
}
