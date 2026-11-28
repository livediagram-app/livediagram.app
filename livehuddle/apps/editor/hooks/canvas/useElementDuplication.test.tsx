// @vitest-environment jsdom

// Cmd+D on a multi-selection. It used to hand-roll its own copy, remapping
// arrow pins and nothing else, so element-to-element references on the copies
// still named the originals. These pin that it goes through duplicateElements.

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@livehuddle/document';
import { useElementDuplication } from './useElementDuplication';

const shape = (id: string, extra: Partial<ShapeElement> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'focus-button',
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

// Duplicate puts the copy in the nearest free spot beside the original, selected (Work Tracker 636,
// lib/duplicate-placement.ts holds the rule and its cases).
describe('duplicateSelected', () => {
  it('puts the copy beside the original, clear of it, and selects it', () => {
    const arcade = shape('m', { shape: 'arcade-machine', x: 100, y: 100, width: 96, height: 144 });
    let committed: Element[] = [arcade];
    const setSelectedId = vi.fn();
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: 'm', multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements: [arcade] },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId,
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    const copy = committed[1] as ShapeElement;
    expect(copy).toMatchObject({ shape: 'arcade-machine', x: 100 + 96 + 24, y: 100 });
    expect(setSelectedId).toHaveBeenCalledWith(copy.id);
  });
});

describe('duplicateMultiSelected placement', () => {
  it('moves the copies as one group beside the selection', () => {
    const copies = duplicate([shape('x'), shape('y', { x: 100 })], ['x', 'y']);
    expect(copies.map((c) => (c as ShapeElement).x)).toEqual([150 + 24, 250 + 24]);
    expect(copies.map((c) => (c as ShapeElement).y)).toEqual([0, 0]);
  });

  it('snaps a copied Door whose Room stayed behind onto the nearest wall', () => {
    const room = shape('r', {
      shape: 'room',
      x: 0,
      y: 0,
      width: 480,
      height: 360,
      roomDoor: 'none',
    });
    // A Door and a plant standing free just outside the room's front wall: the group's copy lands right of them, the
    // Door's copy still within reach of that wall.
    const door = shape('d', { shape: 'door', x: 200, y: 380, width: 96, height: 24 });
    const plant = shape('p', { shape: 'plant', x: 320, y: 380, width: 40, height: 40 });
    const copies = duplicate([room, door, plant], ['d', 'p']);
    const doorCopy = copies.find((c) => (c as ShapeElement).shape === 'door') as ShapeElement;
    // Snapped onto the front wall: centred on its line (y = 360 - 5).
    expect(doorCopy.y + doorCopy.height / 2).toBeCloseTo(355);
  });
});

describe('duplicate with nothing to copy', () => {
  it('commits nothing for an empty selection, a missing element or a stored arrow', () => {
    const arrow = {
      id: 'l',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 10, y: 0 },
    } as Element;
    const commit = vi.fn();
    const run = (selectedId: string | null, ids: string[]) =>
      renderHook(() =>
        useElementDuplication({
          readSelection: () => ({ selectedId, multiSelectedIds: new Set(ids) }),
          activeTab: { id: 't', name: 'T', elements: [arrow] },
          commit,
          setSelectedId: vi.fn(),
          setMultiSelectedIds: vi.fn(),
        }),
      ).result.current;
    run(null, []).duplicateSelected();
    run('gone', []).duplicateSelected();
    run('l', []).duplicateSelected();
    run(null, []).duplicateMultiSelected();
    run(null, ['gone']).duplicateMultiSelected();
    expect(commit).not.toHaveBeenCalled();
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Duplicate" (Work Tracker 1452): a Room's copy brings its Doors in one
// commit, so one Undo takes the copy and its Doors away together; the Room's copy is selected.
describe('duplicateSelected: a Room', () => {
  it('copies the Room and the Doors on its walls in one commit, selecting the Room', () => {
    const room = shape('r', {
      shape: 'room',
      x: 0,
      y: 0,
      width: 480,
      height: 360,
      roomDoor: 'none',
    });
    // On the front wall (its line at y = 355).
    const door = shape('d', { shape: 'door', x: 192, y: 343, width: 96, height: 24 });
    let committed: Element[] = [room, door];
    let commits = 0;
    const setSelectedId = vi.fn();
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: 'r', multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements: [room, door] },
        commit: (m) => {
          commits++;
          committed = m(committed);
        },
        setSelectedId,
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    expect(commits).toBe(1);
    const copies = committed.slice(2) as ShapeElement[];
    expect(copies.map((c) => c.shape)).toEqual(['room', 'door']);
    expect(copies[1]).toMatchObject({ x: 192 + 470, y: 343 });
    expect(setSelectedId).toHaveBeenCalledExactlyOnceWith(copies[0]!.id);
  });
});

// docs/specs/009-elements/office.md "A copy brings them too".
describe('duplicating a room brings what it carries', () => {
  const room = shape('room', { shape: 'room', width: 480, height: 360, roomDoor: 'none' });
  const plant = shape('plant', { shape: 'plant', x: 100, y: 100, width: 40, height: 40 });
  const locked = shape('locked', {
    shape: 'plant',
    x: 200,
    y: 100,
    width: 40,
    height: 40,
    locked: true,
  });
  const other = shape('other', { shape: 'plant', x: 900, y: 100, width: 40, height: 40 });

  it('in a multi-selection, copying its contents and selecting only the copies of the selection', () => {
    let committed: Element[] = [room, plant, locked, other];
    const setMultiSelectedIds = vi.fn();
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: null, multiSelectedIds: new Set(['room', 'other']) }),
        activeTab: { id: 't', name: 'T', elements: committed },
        commit: (m) => {
          committed = m(committed);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds,
      }),
    );
    result.current.duplicateMultiSelected();
    const copies = committed.slice(4) as ShapeElement[];
    expect(copies.map((c) => c.shape).sort()).toEqual(['plant', 'plant', 'room']);
    const r = copies.find((c) => c.shape === 'room')!;
    const p = copies.find((c) => c.shape === 'plant' && c.x - r.x === 100)!;
    expect(p.y - r.y).toBe(100);
    const picked = setMultiSelectedIds.mock.calls.at(-1)![0] as Set<string>;
    expect(picked.size).toBe(2);
    expect(picked.has(p.id)).toBe(false);
  });

  it('on its own, in one commit, with only the room selected', () => {
    let committed: Element[] = [room, plant, locked];
    const commit = vi.fn((m: (els: Element[]) => Element[]) => {
      committed = m(committed);
    });
    const setSelectedId = vi.fn();
    const { result } = renderHook(() =>
      useElementDuplication({
        readSelection: () => ({ selectedId: 'room', multiSelectedIds: new Set() }),
        activeTab: { id: 't', name: 'T', elements: committed },
        commit,
        setSelectedId,
        setMultiSelectedIds: vi.fn(),
      }),
    );
    result.current.duplicateSelected();
    expect(commit).toHaveBeenCalledTimes(1);
    const copies = committed.slice(3) as ShapeElement[];
    expect(copies.map((c) => c.shape)).toEqual(['room', 'plant']);
    expect(setSelectedId).toHaveBeenCalledWith(copies[0]!.id);
  });
});
