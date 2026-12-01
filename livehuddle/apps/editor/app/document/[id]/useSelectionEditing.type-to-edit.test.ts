// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livehuddle/document';
import { useSelectionEditing } from './useSelectionEditing';

vi.mock('@liveworkspace/workbench/components/label-editor/plain-text-hug-measure', () => ({
  measureDrawnText: () => () => 0,
  measureDrawnMindLabel: () => () => () => ({ width: 1, height: 0 }),
}));

// docs/specs/008-canvas/canvas-and-palette.md "Type-to-edit": a printable key on a selected element opens its
// editor seeded with that character. The seed is written onto the element, so Escape (cancel) has to take it back:
// otherwise an Escape left a teammate's sticky reading one letter, for everyone in the room.

function setup(
  label: string,
  richText?: { text: string; bold?: boolean }[],
  stored: Record<string, unknown> = { type: 'sticky' },
) {
  // A history of the element list, as useDocumentHistory keeps one: commit pushes, discardLastStep pops.
  const past: Element[][] = [];
  let elements: Element[] = [
    {
      id: 'note',
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      label,
      ...(richText ? { richText } : {}),
      ...stored,
    } as Element,
  ];
  const commit = (fn: (els: Element[]) => Element[]) => {
    const next = fn(elements);
    // As the history does: a commit that changes nothing is no step.
    if (JSON.stringify(next) === JSON.stringify(elements)) return;
    past.push(elements);
    elements = next;
  };
  const discardLastStep = vi.fn(() => {
    elements = past.pop() ?? elements;
  });
  const setEditingId = vi.fn();
  const hook = renderHook(() => {
    const tab = { id: 't', name: 'Tab 1', elements } as Tab;
    return useSelectionEditing({
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set() }) as never,
      isReadOnly: false,
      documentName: 'My document',
      tabs: [tab],
      activeTab: tab,
      editingId: null,
      commit,
      discardLastStep,
      tickTabs: vi.fn(),
      lockedByOther: () => false,
      set: {
        setSelectedId: vi.fn(),
        setEditingId,
        setEditCursorAtEnd: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        setDocumentName: vi.fn(),
        setContextMenu: vi.fn(),
      },
    });
  });
  const id = elements[0]!.id;
  return {
    id,
    hook,
    discardLastStep,
    setEditingId,
    label: () => (elements[0] as Element & { label?: string }).label,
    element: () => elements[0] as Element & { width?: number; richText?: unknown },
    // A later step on the same element, as a resize commits one.
    widen: () => commit((els) => els.map((e) => ({ ...e, width: 320 }) as Element)),
    undo: () => {
      elements = past.pop() ?? elements;
      return (elements[0] as Element & { label?: string }).label;
    },
  };
}

describe('type-to-edit, then Escape', () => {
  it('puts back the label the first typed character replaced', () => {
    const s = setup('Ship the beta in May');
    expect(s.hook.result.current.typeIntoSelected(s.id, 'N')).toBe(true);
    s.hook.rerender();
    expect(s.label()).toBe('N');
    s.hook.result.current.cancelEdit();
    expect(s.discardLastStep).toHaveBeenCalledTimes(1);
    expect(s.label()).toBe('Ship the beta in May');
  });

  it('leaves a new, empty sticky empty', () => {
    const s = setup('');
    s.hook.result.current.typeIntoSelected(s.id, 'E');
    s.hook.rerender();
    s.hook.result.current.cancelEdit();
    expect(s.label()).toBe('');
  });

  it('commits the typed label in the seed’s place, so one undo puts back the label before the first key', () => {
    const s = setup('Old');
    s.hook.result.current.typeIntoSelected(s.id, 'N');
    s.hook.rerender();
    s.hook.result.current.commitLabel(s.id, 'New text');
    s.hook.rerender();
    expect(s.discardLastStep).toHaveBeenCalledTimes(1);
    expect(s.label()).toBe('New text');
    // One step back from the commit is the label before the seed, not the seed.
    expect(s.undo()).toBe('Old');
  });

  it('takes nothing back once the edit was committed', () => {
    const s = setup('Old');
    s.hook.result.current.typeIntoSelected(s.id, 'N');
    s.hook.rerender();
    s.hook.result.current.commitLabel(s.id, 'New text');
    s.hook.rerender();
    s.hook.result.current.cancelEdit();
    expect(s.discardLastStep).toHaveBeenCalledTimes(1);
    expect(s.label()).toBe('New text');
  });

  it('writes the label back, keeping a later change, when the seed is no longer the newest step', () => {
    const s = setup('Old');
    s.hook.result.current.typeIntoSelected(s.id, 'N');
    s.hook.rerender();
    // A later step changed the same element (its width): popping the newest step would undo that instead.
    s.widen();
    s.hook.rerender();
    s.hook.result.current.cancelEdit();
    expect(s.discardLastStep).not.toHaveBeenCalled();
    expect(s.label()).toBe('Old');
    expect(s.element().width).toBe(320);
  });

  it('keeps the formatting the seed dropped', () => {
    const s = setup('Bold', [{ text: 'Bold', bold: true }]);
    s.hook.result.current.typeIntoSelected(s.id, 'N');
    s.hook.rerender();
    s.widen();
    s.hook.rerender();
    s.hook.result.current.cancelEdit();
    expect(s.element().richText).toEqual([{ text: 'Bold', bold: true }]);
  });

  it('takes back no earlier edit when the key matches a one-character label, which is no step', () => {
    const s = setup('A');
    // The person's previous edit, its own step.
    s.widen();
    s.hook.rerender();
    s.hook.result.current.typeIntoSelected(s.id, 'A');
    s.hook.rerender();
    s.hook.result.current.cancelEdit();
    expect(s.discardLastStep).not.toHaveBeenCalled();
    expect(s.label()).toBe('A');
    expect(s.element().width).toBe(320);
    s.hook.result.current.typeIntoSelected(s.id, 'A');
    s.hook.rerender();
    s.hook.result.current.commitLabel(s.id, 'AB');
    s.hook.rerender();
    expect(s.discardLastStep).not.toHaveBeenCalled();
    expect(s.label()).toBe('AB');
    expect(s.element().width).toBe(320);
  });

  it('a double-click edit cancelled with Escape changes nothing', () => {
    const s = setup('Keep me');
    s.hook.result.current.beginEdit(s.id);
    s.hook.result.current.cancelEdit();
    expect(s.discardLastStep).not.toHaveBeenCalled();
    expect(s.label()).toBe('Keep me');
  });
});

// docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements": a retired element takes no typed label, so
// neither a key on a selected one nor a double-click writes into it.
describe('a retired element', () => {
  const retired: Record<string, unknown>[] = [
    { type: 'table', cells: [['a']] },
    { type: 'freehand', points: [] },
    { type: 'annotation' },
    { type: 'video' },
    { type: 'path', points: [] },
    { type: 'shape', shape: 'qa-board' },
    { type: 'arrow', from: { kind: 'free', x: 0, y: 0 }, to: { kind: 'free', x: 9, y: 9 } },
  ];
  it.each(retired)('%o takes no typed key', (stored) => {
    const s = setup('Stored label', undefined, stored);
    expect(s.hook.result.current.typeIntoSelected(s.id, 'X')).toBe(false);
    expect(s.label()).toBe('Stored label');
  });
  it('opens no editor on a double-click', () => {
    const s = setup('Stored label', undefined, { type: 'table', cells: [['a']] });
    s.hook.result.current.beginEdit(s.id);
    expect(s.setEditingId).not.toHaveBeenCalled();
  });
});
