// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element, type ShapeElement } from '@livehuddle/document';
import { useClipboard } from './useClipboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

afterEach(() => {
  cleanup();
});

// docs/specs/009-elements/office.md "A copy brings them too": copying a room copies what it carries; a Cut takes only
// what it deletes; a paste selects the pasted room, not its contents.
const room = {
  ...createShape('room', 0, 0),
  id: 'room',
  width: 600,
  height: 400,
  roomDoor: 'none',
} as ShapeElement;
const plant = { ...createShape('plant', 200, 200), id: 'plant' } as ShapeElement;
const locked = { ...createShape('plant', 300, 200), id: 'locked', locked: true } as ShapeElement;

function copyThenPaste(alone: boolean) {
  const tab: Element[] = [room, plant, locked];
  let landed: Element[] = tab;
  const setSelectedId = vi.fn();
  const setMultiSelectedIds = vi.fn();
  const { result } = renderHook(() =>
    useClipboard({
      isReadOnly: false,
      readSelection: () => ({ selectedId: 'room', multiSelectedIds: new Set() }),
      editingId: null,
      setEditingId: () => {},
      activeTab: { id: 't', name: 'Tab', elements: tab },
      commit: (map: (els: Element[]) => Element[]) => {
        landed = map(tab);
      },
      setSelectedId,
      setMultiSelectedIds,
      toast: { error: vi.fn(), info: vi.fn() } as never,
      ownerId: 'owner',
      documentId: null,
    }),
  );
  act(() => result.current.copySelection(alone ? { alone: true } : {}));
  act(() => result.current.pasteFromClipboard());
  return { pasted: landed.slice(tab.length) as ShapeElement[], setSelectedId };
}

describe('copying a room', () => {
  it('copies what it carries with it and selects only the pasted room', () => {
    const { pasted, setSelectedId } = copyThenPaste(false);
    expect(pasted.map((p) => p.shape)).toEqual(['room', 'plant']);
    const [r, p] = pasted;
    expect(p!.x - r!.x).toBe(plant.x - room.x);
    expect(p!.y - r!.y).toBe(plant.y - room.y);
    expect(setSelectedId).toHaveBeenLastCalledWith(r!.id);
  });

  it('a Cut copies only the room it deletes', () => {
    const { pasted } = copyThenPaste(true);
    expect(pasted.map((p) => p.shape)).toEqual(['room']);
  });
});
