'use client';

// The keys of a cell being edited, in place or in the formula bar (docs/specs/029-sheets/sheet.md "Editing",
// "Writing formulas"): Enter, Tab and their Shift forms save and move, Alt+Enter breaks the line, Ctrl/⌘+Enter
// fills the selection, Escape throws the edit away, F4 cycles a reference's $ parts, and the function list takes
// the arrows, Tab and Enter while it is open. Typing over a cell, an arrow key ends the edit and moves (or, at a
// place a reference can go in a formula, points at a cell).
import { isComposingKey } from '@liveworkspace/ui';
import { useCallback, useState } from 'react';
import {
  formatA1,
  formatRange,
  moveSelection,
  normaliseRange,
  single,
  type Dir,
} from '@liveplanner/sheets';
import {
  acceptFunction,
  cycleAbsolute,
  functionMatches,
  insertReference,
  referenceSlot,
} from './formula-assist';
import { useSheetController } from './sheet-controller';
import { dropdownMatches } from './rules/dropdown-assist';
import type { SheetActions } from './useSheetActions';

const ARROWS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

export type FormulaInput = {
  error: { message: string; at: number } | null;
  pick: number;
  setPick: (i: number) => void;
  matches: ReturnType<typeof functionMatches>;
  // A dropdown cell's options matching what is typed (data-validation.md "Using a dropdown"), or null.
  options: string[] | null;
  pickOption: (value: string) => void;
  caret: number;
  setCaret: (n: number) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  accept: (name: string, el: HTMLTextAreaElement | null) => void;
  // Save the open edit where it is; false (with the error shown) when it cannot be saved.
  save: () => boolean;
};

export function useFormulaInput(actions: SheetActions): FormulaInput {
  const c = useSheetController();
  const [error, setError] = useState<{ message: string; at: number } | null>(null);
  const [caret, setCaret] = useState(0);
  const [pick, setPick] = useState(0);
  // Where the arrow keys are pointing while a formula is typed over a cell (point mode), with the slot it fills and
  // the range's fixed corner (`anchor`), which Shift+arrows grow from as the selection's Shift+arrows do.
  const [point, setPoint] = useState<{
    r: number;
    c: number;
    anchor: { r: number; c: number };
    slot: { start: number; end: number };
  } | null>(null);
  const editing = c.editing;
  const draft = editing?.draft ?? '';
  const rangeNames = (c.sheet.layout.names ?? []).map((x) => x.name);
  const matches = editing ? functionMatches(draft, caret, 8, rangeNames) : null;
  // Escape closes the options and keeps the typing, until the next change.
  const [optionsClosed, setOptionsClosed] = useState(false);
  const options =
    editing && !optionsClosed && !matches
      ? dropdownMatches(c.workbook, c.sheet.id, { r: editing.r, c: editing.c }, draft)
      : null;

  const setDraft = useCallback(
    (next: string, nextCaret: number, el?: HTMLTextAreaElement | null) => {
      if (!c.editing) return;
      c.setEditing({ ...c.editing, draft: next });
      setCaret(nextCaret);
      setError(null);
      if (el) requestAnimationFrame(() => el.setSelectionRange(nextCaret, nextCaret));
    },
    [c],
  );

  const commit = (move: Dir | 'none', all = false, override?: string): boolean => {
    const r = actions.commitEdit(move, all, override);
    if (!r.ok) setError({ message: r.message, at: r.at });
    else {
      setPoint(null);
      setError(null);
    }
    return r.ok;
  };

  const accept = (name: string, el: HTMLTextAreaElement | null) => {
    if (!matches) return;
    const next = acceptFunction(draft, matches, caret, name);
    setDraft(next.draft, next.caret, el);
    setPick(0);
  };

  // A picked option is the cell's value: saved as the edit, then the active cell moves down.
  const pickOption = (value: string, move: Dir | 'none' = 'down') => {
    if (!c.editing) return;
    commit(move, false, value);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    // An input method's Enter, Escape and arrows pick or drop its word, never commit, cancel or move the edit.
    if (!editing || isComposingKey(e)) return;
    const el = e.currentTarget;
    const at = el.selectionStart ?? draft.length;
    if (options && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setPick((p) => (p + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
      return;
    }
    if (
      options &&
      (e.key === 'Tab' || (e.key === 'Enter' && !e.altKey && !e.metaKey && !e.ctrlKey))
    ) {
      e.preventDefault();
      pickOption(
        options[Math.min(pick, options.length - 1)]!,
        e.key === 'Tab' ? (e.shiftKey ? 'left' : 'right') : e.shiftKey ? 'up' : 'down',
      );
      return;
    }
    if (options && e.key === 'Escape') {
      e.preventDefault();
      setOptionsClosed(true);
      return;
    }
    if (matches && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setPick(
        (p) => (p + (e.key === 'ArrowDown' ? 1 : matches.names.length - 1)) % matches.names.length,
      );
      return;
    }
    if (
      matches &&
      (e.key === 'Tab' ||
        (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey))
    ) {
      e.preventDefault();
      accept(matches.names[Math.min(pick, matches.names.length - 1)]!, el);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setPoint(null);
      setError(null);
      actions.cancelEdit();
      return;
    }
    if (e.key === 'Enter' && e.altKey) {
      e.preventDefault();
      setDraft(`${draft.slice(0, at)}\n${draft.slice(el.selectionEnd ?? at)}`, at + 1, el);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      commit(e.ctrlKey || e.metaKey ? 'none' : e.shiftKey ? 'up' : 'down', e.ctrlKey || e.metaKey);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      commit(e.shiftKey ? 'left' : 'right');
      return;
    }
    if (e.key === 'F4') {
      e.preventDefault();
      const next = cycleAbsolute(draft, at);
      if (next) setDraft(next.draft, next.caret, el);
      return;
    }
    const dir = ARROWS[e.key];
    if (dir && editing.origin === 'type') {
      const slot = point?.slot ?? referenceSlot(draft, at);
      if (draft.startsWith('=') && slot) {
        // Point mode: the arrows move a reference through the grid (Shift grows it into a range).
        e.preventDefault();
        const from = point ?? { r: editing.r, c: editing.c };
        const moved = moveSelection(single({ r: from.r, c: from.c }), dir, c.grid).active;
        // Shift keeps the range's first corner and moves the other, so each press grows (or shrinks) it.
        const anchor = e.shiftKey && point ? point.anchor : { r: moved.r, c: moved.c };
        const text =
          e.shiftKey && point
            ? formatRange(normaliseRange(anchor, moved))
            : formatA1(moved.r, moved.c);
        const next = insertReference(draft, slot, text);
        setPoint({ r: moved.r, c: moved.c, anchor, slot: next.slot });
        setDraft(next.draft, next.caret, el);
        return;
      }
      if (!draft.startsWith('=')) {
        e.preventDefault();
        commit(dir);
      }
    }
  };

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!c.editing) return;
    c.setEditing({ ...c.editing, draft: e.target.value });
    setCaret(e.target.selectionStart ?? e.target.value.length);
    setPoint(null);
    setPick(0);
    setError(null);
    setOptionsClosed(false);
  };

  return {
    error,
    pick,
    setPick,
    matches,
    options,
    pickOption: (value: string) => pickOption(value),
    caret,
    setCaret,
    onKeyDown,
    onChange,
    accept,
    save: () => commit('none'),
  };
}
