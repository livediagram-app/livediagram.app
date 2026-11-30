// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SelectionPopover } from './SelectionPopover';
import { MultiSelectionToolbar } from './MultiSelectionToolbar';
// The selection toolbars (docs/specs/008-canvas/canvas-and-palette.md#selection-popover): More, the
// caption and the bin on every device, for everyone.

function setTouch(touch: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(hover: none)' ? touch : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
}

const BOUNDS = { x: 100, y: 100, width: 80, height: 40 };

function renderSingle(onLock?: () => void) {
  render(
    <SelectionPopover
      onLock={onLock}
      bounds={BOUNDS}
      canvasOffset={{ x: 0, y: 0 }}
      zoom={1}
      title="Selected Square"
      onDelete={() => {}}
      onDuplicate={() => {}}
      onOpenContextMenu={() => {}}
    />,
  );
}

function renderMulti(onLock?: () => void) {
  render(
    <MultiSelectionToolbar
      onLock={onLock}
      selectedElements={[]}
      onDuplicate={() => {}}
      onDelete={() => {}}
      onExport={() => {}}
      onOpenContextMenu={() => {}}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SelectionPopover', () => {
  it.each([false, true])('shows More and the bin, touch %s', (touch) => {
    setTouch(touch);
    renderSingle();
    expect(screen.getByRole('button', { name: 'More actions' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy();
  });

  it('names itself with the caption, which it shows', () => {
    setTouch(false);
    renderSingle();
    expect(screen.getByRole('toolbar', { name: 'Selected Square' })).toBeTruthy();
    expect(screen.getByText('Selected Square')).toBeTruthy();
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Format painter": its one way in, beside Duplicate.
describe('MultiSelectionToolbar', () => {
  it.each([false, true])('shows More and the bin, touch %s', (touch) => {
    setTouch(touch);
    renderMulti();
    expect(screen.getByRole('button', { name: 'More actions' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete selected elements' })).toBeTruthy();
  });
});

// docs/specs/004-interface-design/touch-targets.md: its 32px buttons sit 4px apart, so each reaches a
// 44px tap area both ways on a touch screen, drawn behind the buttons so each still wins its own box.
describe('SelectionPopover tap areas', () => {
  it('gives every 32px button a positioned 44px touch pad, behind it in the toolbar’s own stacking context', () => {
    setTouch(true);
    renderSingle();
    const bar = screen.getByTestId('selection-popover');
    expect(bar.className).toContain('[&_.h-8]:touch-target-packed');
    expect(bar.className).toContain('[&_.h-8]:relative');
    expect(bar.className).toMatch(/\bisolate\b/);
    // The in-flow strip that scrolls the buttons sits over the pads too (its -my-1.5 py-1.5 band), so it is a stacking
    // context of its own and the pads draw over it: a tap just above or below a button lands on that button. jsdom
    // has no layout to hit-test, so this checks the class the browser needs.
    expect(screen.getByTestId('selection-popover-strip').className).toMatch(/\bisolate\b/);
    expect(screen.getByRole('button', { name: 'Duplicate' }).className).toMatch(/\bh-8\b/);
  });
});

// docs/specs/008-canvas/element-locking.md "Locking" and "Share roles": an Editor's toolbars offer Lock beside a live
// Delete; without `onLock` (a Participant, a Viewer) there is none.
describe('Lock on the selection toolbars', () => {
  it('locks one element from its toolbar, Delete still live', () => {
    setTouch(false);
    const onLock = vi.fn();
    renderSingle(onLock);
    screen.getByRole('button', { name: 'Lock' }).click();
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Delete' }).disabled).toBe(false);
  });

  it('locks a multi-selection from its toolbar', () => {
    setTouch(false);
    const onLock = vi.fn();
    renderMulti(onLock);
    screen.getByRole('button', { name: 'Lock selected elements' }).click();
    expect(onLock).toHaveBeenCalledTimes(1);
  });

  it('shows no Lock without onLock', () => {
    setTouch(false);
    renderSingle();
    expect(screen.queryByRole('button', { name: /lock/i })).toBeNull();
    cleanup();
    renderMulti();
    expect(screen.queryByRole('button', { name: /lock/i })).toBeNull();
  });
});

// Held under the pointer (canvas-and-palette.md "Selection popover"): a Rotate that reshapes the piece leaves the
// toolbar where it was until the pointer leaves it.
describe('the toolbar under the pointer', () => {
  afterEach(cleanup);
  const at = (bounds: typeof BOUNDS) => (
    <SelectionPopover
      bounds={bounds}
      canvasOffset={{ x: 0, y: 0 }}
      zoom={1}
      title="Selected Chair"
      onTurn={() => {}}
      onDelete={() => {}}
    />
  );
  const place = () => {
    const group = screen.getByRole('toolbar').parentElement!;
    return `${group.style.left}|${group.style.top}|${group.style.transform}`;
  };

  it('stays put while the pointer is on it, and catches up once it leaves', () => {
    setTouch(false);
    const { rerender } = render(at(BOUNDS));
    const before = place();
    fireEvent.pointerEnter(screen.getByRole('toolbar'), { pointerType: 'mouse' });
    rerender(at({ ...BOUNDS, x: 400, width: 40, height: 90 }));
    expect(place()).toBe(before);
    fireEvent.pointerLeave(screen.getByRole('toolbar'), { pointerType: 'mouse' });
    expect(place()).not.toBe(before);
  });

  it('keeps a touch-held toolbar until a press lands elsewhere', () => {
    setTouch(true);
    const { rerender } = render(at(BOUNDS));
    const before = place();
    fireEvent.pointerEnter(screen.getByRole('toolbar'), { pointerType: 'touch' });
    fireEvent.pointerLeave(screen.getByRole('toolbar'), { pointerType: 'touch' });
    rerender(at({ ...BOUNDS, x: 400 }));
    expect(place()).toBe(before);
    fireEvent.pointerDown(document.body);
    expect(place()).not.toBe(before);
  });
});
