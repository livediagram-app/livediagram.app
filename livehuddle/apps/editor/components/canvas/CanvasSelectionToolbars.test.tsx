// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape } from '@livehuddle/document';
import {
  beginCanvasGesture,
  resetCanvasGesturesForTests,
  type CanvasGesture,
} from '@liveworkspace/workbench/lib/canvas-gesture';
import { CanvasSelectionToolbars } from './CanvasSelectionToolbars';
import type { CanvasProps } from './Canvas.types';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';

// docs/specs/008-canvas/canvas-performance.md: the selection chrome is hidden while a selection is
// moved, resized or reshaped, and comes back when the gesture ends.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const shape = createShape('focus-button', 100, 100);
const other = createShape('focus-button', 300, 100);

function renderToolbars(multi: boolean, over: Partial<CanvasProps> = {}) {
  const elements = over.elements ?? [shape, other];
  const [first, second] = elements;
  const readOnly = over.readOnly ?? false;
  const props = {
    elements,
    readOnly,
    canvasTool: 'select',
    onDuplicateSelected: vi.fn(),
    onDeleteSelected: vi.fn(),
    onBeginEdit: vi.fn(),
    ...over,
  } as unknown as CanvasProps;
  const store = createSelectionStore();
  if (multi) store.setMultiSelectedIds(new Set([first!.id, second!.id]));
  else store.setSelectedId(first!.id);
  const selectionInput = {
    elements,
    editingId: null,
    readOnly,
  };
  return render(
    <SelectionStoreProvider store={store}>
      <ViewportStoreProvider store={createViewportStore(1)}>
        <CanvasSelectionToolbars props={props} selectionInput={selectionInput} />
      </ViewportStoreProvider>
    </SelectionStoreProvider>,
  );
}

// The wrapper that fades: the toolbar's transformed overlay.
const overlayOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[style*="visibility"]')!;

afterEach(() => {
  cleanup();
  resetCanvasGesturesForTests();
});

describe('selection chrome while a selection moves', () => {
  for (const multi of [false, true]) {
    const which = multi ? 'multi-selection toolbar' : 'selection popover';

    for (const kind of ['move', 'resize', 'reshape'] as CanvasGesture[]) {
      it(`hides the ${which} during a ${kind} and shows it after`, () => {
        const { container } = renderToolbars(multi);
        expect(overlayOf(container).style.visibility).toBe('visible');
        let end = () => {};
        act(() => {
          end = beginCanvasGesture(kind);
        });
        expect(overlayOf(container).style.visibility).toBe('hidden');
        act(() => end());
        expect(overlayOf(container).style.visibility).toBe('visible');
      });
    }

    it(`keeps the ${which} during a pan`, () => {
      const { container } = renderToolbars(multi);
      act(() => {
        beginCanvasGesture('pan');
      });
      expect(overlayOf(container).style.visibility).toBe('visible');
    });
  }
});

// docs/specs/002-project-scope/not-in-livehuddle.md "Format Painter and Clear Styles": no Format Painter on the
// toolbar, and a retired element takes no typed label.
describe('no Format Painter', () => {
  it('is not offered, nor Add Text on a retired element', () => {
    const qa = { ...shape, id: 'qa', shape: 'qa-board' } as unknown as typeof shape;
    renderToolbars(false, { elements: [qa, other] });
    expect(screen.queryByRole('button', { name: 'Format Painter' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Add Text|Edit Text/ })).toBeNull();
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Selection popover": a piece that turns turns from the toolbar in one
// press (the owner, 2026-11-29: "rotating is annoying atm"), and one with settings of its own opens them in one. No
// toolbar restacks anything (not-in-livehuddle.md "Element looks, layers, opacity and rotation").
describe('turning and settings on the toolbars', () => {
  const sofa = { ...createShape('sofa', 100, 100), id: 'sofa' };
  const plant = { ...createShape('plant', 400, 100), id: 'plant' };
  const room = { ...createShape('room', 600, 100), id: 'room' };
  const names = () =>
    screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);

  // The owner, 2026-11-30: facing is the toolbar's, never a settings dialog's, so a Sofa has no Settings.
  it('leads with Rotate Left, Facing and Rotate Right, no Settings for a piece whose only setting is its facing', () => {
    renderToolbars(false, {
      elements: [sofa, plant],
      onOpenElementContextMenu: vi.fn(),
      onTurnSelected: vi.fn(),
      onOpenElementTools: vi.fn(),
    });
    expect(names()).toEqual([
      'Rotate Left',
      'Facing: Down',
      'Rotate Right',
      'Duplicate',
      'Delete',
    ]);
  });

  it('turns the selection a quarter each way', () => {
    const onTurnSelected = vi.fn();
    renderToolbars(false, { elements: [sofa, plant], onTurnSelected });
    act(() => screen.getByRole('button', { name: 'Rotate Left' }).click());
    act(() => screen.getByRole('button', { name: 'Rotate Right' }).click());
    expect(onTurnSelected.mock.calls).toEqual([[-1], [1]]);
  });

  // The owner, 2026-11-30: the facing as a dial, in the quick toolbar too.
  it('faces the piece any way from the Facing dial, in one turn of the right size', () => {
    const onTurnSelected = vi.fn();
    renderToolbars(false, { elements: [sofa, plant], onTurnSelected });
    act(() => screen.getByRole('button', { name: 'Facing: Down' }).click());
    act(() => screen.getByRole('radio', { name: 'Face Up' }).click());
    act(() => screen.getByRole('radio', { name: 'Face Right' }).click());
    expect(onTurnSelected.mock.calls).toEqual([[2], [-1]]);
  });

  it('shows no Rotate on a piece that does not turn, nor to a Participant or a Viewer', () => {
    renderToolbars(false, { elements: [plant, sofa], onTurnSelected: vi.fn() });
    expect(screen.queryByRole('button', { name: 'Rotate Left' })).toBeNull();
    cleanup();
    renderToolbars(false, { elements: [sofa, plant], onTurnSelected: vi.fn(), readOnly: true });
    expect(screen.queryByRole('button', { name: 'Rotate Right' })).toBeNull();
  });

  it('offers the multi-selection Rotate while it holds a piece that turns', () => {
    const onTurnSelected = vi.fn();
    renderToolbars(true, { elements: [sofa, plant], onTurnSelected });
    act(() => screen.getByRole('button', { name: 'Rotate Right' }).click());
    expect(onTurnSelected).toHaveBeenCalledWith(1);
    cleanup();
    renderToolbars(true, {
      elements: [plant, { ...plant, id: 'plant-2' }],
      onTurnSelected: vi.fn(),
    });
    expect(screen.queryByRole('button', { name: 'Rotate Right' })).toBeNull();
  });

  it("opens a Room's settings in one press, named for it", () => {
    const onOpenElementTools = vi.fn();
    renderToolbars(false, { elements: [room, plant], onOpenElementTools });
    act(() => screen.getByRole('button', { name: 'Room Settings' }).click());
    expect(onOpenElementTools).toHaveBeenCalledWith('room');
  });

  // canvas-and-palette.md "One settings dialog, no element menu" (the owner, 2026-11-30: "Fish Tank has a modal with no
  // options in it"): no Settings where the dialog would hold Lock alone.
  it('gives no settings button to a piece with nothing to set, and turns a Fish Tank from the toolbar alone', () => {
    renderToolbars(false, { elements: [plant, sofa], onOpenElementTools: vi.fn() });
    expect(screen.queryByRole('button', { name: /Settings$/ })).toBeNull();
    cleanup();
    const tank = { ...createShape('fish-tank', 100, 100), id: 'tank' };
    renderToolbars(false, {
      elements: [tank, plant],
      onOpenElementTools: vi.fn(),
      onTurnSelected: vi.fn(),
    });
    expect(screen.queryByRole('button', { name: 'Fish Tank Settings' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Rotate Right' })).toBeTruthy();
  });

  it('gives a piece with settings its button, but none to a Viewer', () => {
    renderToolbars(false, { elements: [room, plant], onOpenElementTools: vi.fn() });
    expect(screen.getByRole('button', { name: 'Room Settings' })).toBeTruthy();
    cleanup();
    renderToolbars(false, { elements: [room, plant], onOpenElementTools: vi.fn(), readOnly: true });
    expect(screen.queryByRole('button', { name: /Settings$/ })).toBeNull();
  });

  it('never restacks', () => {
    for (const multi of [false, true]) {
      renderToolbars(multi, { elements: [sofa, plant], onTurnSelected: vi.fn() });
      for (const name of ['Bring to Front', 'Send to Back'])
        expect(screen.queryByRole('button', { name })).toBeNull();
      cleanup();
    }
  });
});

// docs/specs/009-elements/poster.md "Choosing its picture": a selected Poster's toolbar carries Choose Picture (Change
// once it has one) for an Editor alone; it opens the image picker for that poster.
describe("a Poster's picture button", () => {
  const poster = { ...createShape('poster', 100, 100), id: 'p' };
  const context = (posterPicker: boolean, onOpenPicker = vi.fn()) => ({
    imageContext: { ownerId: 'u', documentId: 'd', shareCode: null, onOpenPicker, posterPicker },
  });

  it('is offered to an Editor and opens the picker for the poster', () => {
    const onOpenPicker = vi.fn();
    renderToolbars(false, { elements: [poster], ...context(true, onOpenPicker) });
    act(() => screen.getByRole('button', { name: 'Choose Picture' }).click());
    expect(onOpenPicker).toHaveBeenCalledWith('p');
  });

  it('says Change once the poster has a picture', () => {
    renderToolbars(false, {
      elements: [{ ...poster, imageId: 'img_a' }],
      ...context(true),
    });
    expect(screen.getByRole('button', { name: 'Change Picture' })).toBeTruthy();
  });

  it('is not offered to a Participant or a Viewer, nor on any other piece', () => {
    renderToolbars(false, { elements: [poster], ...context(false) });
    expect(screen.queryByRole('button', { name: 'Choose Picture' })).toBeNull();
    cleanup();
    renderToolbars(false, { elements: [poster], readOnly: true, ...context(true) });
    expect(screen.queryByRole('button', { name: 'Choose Picture' })).toBeNull();
    cleanup();
    renderToolbars(false, { elements: [shape], ...context(true) });
    expect(screen.queryByRole('button', { name: 'Choose Picture' })).toBeNull();
  });
});
