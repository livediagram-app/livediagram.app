import { describe, expect, it, vi } from 'vitest';
import { createShape } from '@livehuddle/document';
import type { EditorContextMenuState } from '@/components/palette/EditorContextMenu.types';
import { useCanvasMenuProps } from './useCanvasMenuProps';

// The selection menu's state records the member right-clicked (docs/specs/009-elements/office.md "A piece's type"):
// its kind picks the Type section the menu offers.

const setContextMenu = vi.fn();
let isReadOnly = false;
const tabElements = [
  { ...createShape('room', 0, 0), id: 'room' },
  { ...createShape('plant', 200, 0), id: 'plant' },
  { ...createShape('plant', 400, 0), id: 'stale-plant', locked: true },
];
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    activeTab: { id: 't', elements: tabElements },
    imageContext: null,
    facilitator: null,
    isReadOnly,
    lockedByOther: () => false,
    remoteSelectionsByElement: new Map(),
    setContextMenu,
  }),
}));

describe('the selection menu’s state', () => {
  it('opens at the cursor naming the member right-clicked', () => {
    setContextMenu.mockClear();
    useCanvasMenuProps(vi.fn()).onMultiContextMenu!(40, 50, 'rug-b');
    expect(setContextMenu).toHaveBeenCalledExactlyOnceWith({
      mode: 'multi',
      x: 40,
      y: 50,
      elementId: 'rug-b',
    } satisfies EditorContextMenuState);
  });

  it('names no member when none was given', () => {
    setContextMenu.mockClear();
    useCanvasMenuProps(vi.fn()).onMultiContextMenu!(40, 50);
    expect(setContextMenu).toHaveBeenCalledExactlyOnceWith({ mode: 'multi', x: 40, y: 50 });
  });

  it('opens no selection menu for a Viewer', () => {
    isReadOnly = true;
    expect(useCanvasMenuProps(vi.fn()).onMultiContextMenu).toBeUndefined();
    isReadOnly = false;
  });
});

// An editor's right-click (a long press on a phone) opens the element's settings dialog (the owner, 2026-11-30).
describe('an element right-clicked', () => {
  const state = () => {
    const update = setContextMenu.mock.calls.at(-1)![0] as (
      cur: EditorContextMenuState | null,
    ) => EditorContextMenuState | null;
    return update(null);
  };

  it('opens its settings for an Editor', () => {
    setContextMenu.mockClear();
    useCanvasMenuProps(vi.fn()).onElementContextMenu!('room', 10, 20);
    expect(state()).toEqual({ mode: 'element', elementId: 'room', x: 10, y: 20, tools: true });
  });

  // canvas-and-palette.md "One settings dialog, no element menu": it never opens empty (the owner, 2026-11-30).
  it('opens nothing on a piece with no settings, and closes any menu open', () => {
    setContextMenu.mockClear();
    const props = useCanvasMenuProps(vi.fn());
    props.onElementContextMenu!('plant', 10, 20);
    expect(setContextMenu).toHaveBeenCalledExactlyOnceWith(null);
    setContextMenu.mockClear();
    props.onOpenElementTools!('plant');
    expect(setContextMenu).not.toHaveBeenCalled();
  });

  // Element locking is gone (not-in-livehuddle.md "Element locking, again"): a stray `locked` opens no Unlock, and a
  // plant with no settings opens nothing, as any plant.
  it('reads a stray `locked` as unlocked', () => {
    setContextMenu.mockClear();
    useCanvasMenuProps(vi.fn()).onElementContextMenu!('stale-plant', 10, 20);
    expect(setContextMenu).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('opens the small menu for a Participant or a Viewer', () => {
    isReadOnly = true;
    setContextMenu.mockClear();
    useCanvasMenuProps(vi.fn()).onElementContextMenu!('room', 10, 20);
    expect(state()).toEqual({ mode: 'element', elementId: 'room', x: 10, y: 20 });
    isReadOnly = false;
  });
});
