// @vitest-environment jsdom

// Cmd+D on a multi-selection. It used to hand-roll its own copy, remapping
// arrow pins and nothing else, so element-to-element references on the copies
// still named the originals. These pin that it goes through duplicateElements.

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@liveplanner/project';
import { useElementDuplication } from './useElementDuplication';

const shape = (id: string, extra: Partial<ShapeElement> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 50,
  height: 50,
  ...extra,
});

function duplicate(elements: Element[], selected: string[]): Element[] {
  let committed: Element[] = elements;
  const { result } = renderHook(() =>
    useElementDuplication({
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(selected) }),
      activeTab: { id: 't', name: 'T', elements },
      commit: (m) => {
        committed = m(committed);
      },
      setSelectedId: vi.fn(),
      setMultiSelectedIds: vi.fn(),
    }),
  );
  result.current.duplicateMultiSelected();
  return committed.slice(elements.length);
}

describe('duplicateMultiSelected', () => {
  it('re-parents a copied mind-map child onto the copied parent', () => {
    const copies = duplicate(
      [shape('root'), shape('child', { mindParentId: 'root' })],
      ['root', 'child'],
    ) as ShapeElement[];
    const rootCopy = copies.find((c) => c.mindParentId === undefined)!;
    const childCopy = copies.find((c) => c.mindParentId !== undefined)!;
    expect(rootCopy.id).not.toBe('root');
    expect(childCopy.mindParentId).toBe(rootCopy.id);
  });

  it('brings along a connector between two copied boxes', () => {
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'x', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'y', anchor: 'w' },
    } as Element;
    const copies = duplicate([shape('x'), shape('y'), arrow], ['x', 'y']);
    expect(copies.filter((c) => c.type === 'arrow')).toHaveLength(1);
  });
});

describe('duplicateSelected', () => {
  it('lets a lone copy of an attached badge go of its host, offset beside the original', () => {
    const host = shape('h', { width: 200, height: 100 });
    const badge = {
      ...shape('b', { shape: 'badge', x: -12, y: -12, width: 24, height: 24, label: '1' }),
      attachedTo: 'h',
      attachAt: 'top-left',
    } as Element;
    let committed: Element[] = [host, badge];
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: 'b', multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements: committed },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    const copy = committed[2] as ShapeElement;
    expect(copy.attachedTo).toBeUndefined();
    expect(copy.attachAt).toBeUndefined();
    expect(copy.x).not.toBe(-12);
  });
});

// docs/specs/006-project/layers.md: a Duplicate never adds to a hidden or locked layer. A connector or badge riding along with the
// selection from such a layer was copied onto it, where the copy could not be seen, or moved, or deleted.
describe('a duplicate with riders on a hidden or locked layer', () => {
  const layers = [
    { id: 'open', name: 'Layer 1' },
    { id: 'shut', name: 'Layer 2', locked: true },
    { id: 'hidden', name: 'Layer 3', visible: false },
  ];
  const connector = (id: string, layerId: string) =>
    ({
      id,
      type: 'arrow',
      layerId,
      from: { kind: 'pinned', elementId: 'x', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'y', anchor: 'w' },
    }) as Element;

  function run(elements: Element[], selectedId: string | null, multi: string[]): Element[] {
    let committed: Element[] = elements;
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId, multiSelectedIds: new Set(multi) }),
        activeTab: { id: 't', name: 'T', elements, layers },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
      }),
    );
    if (multi.length > 0) result.current.duplicateMultiSelected();
    else result.current.duplicateSelected();
    return committed.slice(elements.length);
  }

  it('puts connectors copied off a locked or hidden layer on the copied boxes layer', () => {
    const copies = run(
      [
        shape('x', { layerId: 'open' }),
        shape('y', { layerId: 'open' }),
        connector('a', 'shut'),
        connector('b', 'hidden'),
      ],
      null,
      ['x', 'y'],
    );
    expect(copies).toHaveLength(4);
    expect(copies.map((c) => c.layerId)).toEqual(['open', 'open', 'open', 'open']);
  });

  it("puts a badge copied off a locked layer on its host copy's layer", () => {
    const badge = {
      ...shape('b', { shape: 'badge', width: 24, height: 24, label: '1', layerId: 'shut' }),
      attachedTo: 'h',
      attachAt: 'top-left',
    } as Element;
    const copies = run([shape('h', { layerId: 'open' }), badge], 'h', []);
    expect(copies.map((c) => c.layerId)).toEqual(['open', 'open']);
  });
});
