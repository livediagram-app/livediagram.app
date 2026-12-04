// @vitest-environment jsdom
// Pick an Element (liveworkspace/docs/specs/007-community/bug-reports.md "Pick an Element"): the outline follows the
// pointer, a click or a tap picks, Arrow Up / Down walk the parents, Enter picks, Escape cancels.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUG_REPORT_UI_ATTR } from './capture';
import { ElementPicker, elementUnder } from './ElementPicker';

let under: Element[] = [];

beforeEach(() => {
  document.body.innerHTML =
    '<main id="page"><section id="card"><button id="btn">Go</button></section></main>';
  // jsdom lays nothing out: what is under the pointer is set by each test.
  document.elementsFromPoint = () => under;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 5,
    top: 6,
    width: 70,
    height: 30,
  } as DOMRect);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const $ = (id: string) => document.getElementById(id)!;
const layer = () => screen.getByTestId('bug-report-picker-layer');
// jsdom's PointerEvent lacks pointerType and client points: a MouseEvent carries them.
const pointer = (
  type: string,
  init: { pointerType: string; clientX?: number; clientY?: number },
) => {
  const e = new MouseEvent(type, {
    bubbles: true,
    clientX: init.clientX ?? 1,
    clientY: init.clientY ?? 1,
  });
  Object.defineProperty(e, 'pointerType', { value: init.pointerType });
  fireEvent(layer(), e);
};

function renderPicker(touch = false) {
  const onPick = vi.fn();
  const onCancel = vi.fn();
  render(<ElementPicker onPick={onPick} onCancel={onCancel} touch={touch} />);
  return { onPick, onCancel };
}

describe('elementUnder', () => {
  it("skips Report a Bug's own UI, and finds nothing over the page's body", () => {
    const ui = document.createElement('div');
    ui.setAttribute(BUG_REPORT_UI_ATTR, '');
    document.body.append(ui);
    under = [ui, $('btn'), $('card')];
    expect(elementUnder(document, 0, 0)).toBe($('btn'));
    under = [ui, document.body];
    expect(elementUnder(document, 0, 0)).toBeNull();
    under = [];
    expect(elementUnder(document, 0, 0)).toBeNull();
  });
});

describe('ElementPicker', () => {
  it('names what to do, and offers Whole Screen and Cancel', () => {
    const { onPick, onCancel } = renderPicker();
    expect(screen.getByText('Click the part of the page that shows the bug')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    expect(onPick).toHaveBeenCalledWith('screen');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('outlines what the pointer is over and picks it on a click', () => {
    const { onPick } = renderPicker();
    under = [$('btn')];
    pointer('pointermove', { pointerType: 'mouse' });
    const outline = screen.getByTestId('bug-report-picker-outline');
    expect(outline.style.left).toBe('5px');
    expect(outline.style.width).toBe('70px');
    fireEvent.click(layer(), { detail: 1 });
    expect(onPick).toHaveBeenCalledWith($('btn'));
  });

  it('walks up to the parent with Arrow Up, back with Arrow Down, and picks with Enter', () => {
    const { onPick } = renderPicker();
    under = [$('btn')];
    pointer('pointermove', { pointerType: 'mouse' });
    fireEvent.keyDown(layer(), { key: 'ArrowUp' });
    fireEvent.keyDown(layer(), { key: 'ArrowUp' });
    // The page's body is never picked: the walk stops at its child.
    fireEvent.keyDown(layer(), { key: 'ArrowUp' });
    fireEvent.keyDown(layer(), { key: 'ArrowDown' });
    fireEvent.keyDown(layer(), { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith($('card'));
  });

  it('steps past a parent that draws no box, so the outline never vanishes', () => {
    const { onPick } = renderPicker();
    under = [$('btn')];
    pointer('pointermove', { pointerType: 'mouse' });
    // The card is display: contents (no box): Arrow Up goes from the button straight to the page.
    // Its own property, so only the card loses its box (a spy would land on the shared prototype).
    Object.defineProperty($('card'), 'getBoundingClientRect', {
      value: () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect,
    });
    fireEvent.keyDown(layer(), { key: 'ArrowUp' });
    expect(screen.getByTestId('bug-report-picker-outline').style.width).toBe('70px');
    fireEvent.keyDown(layer(), { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith($('page'));
  });

  it('cancels with Escape', () => {
    const { onCancel } = renderPicker();
    fireEvent.keyDown(layer(), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalled();
  });

  it('picks what is under a finger on a tap, and says Tap', () => {
    const { onPick } = renderPicker();
    under = [$('card')];
    pointer('pointerdown', { pointerType: 'touch' });
    expect(screen.getByText('Tap the part of the page that shows the bug')).toBeTruthy();
    pointer('pointerup', { pointerType: 'touch' });
    expect(onPick).toHaveBeenCalledWith($('card'));
    // The click a tap makes afterwards picks nothing twice.
    fireEvent.click(layer(), { detail: 1 });
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('ignores a tap on the page itself, and a mouse release', () => {
    const { onPick } = renderPicker(true);
    under = [document.body];
    pointer('pointerup', { pointerType: 'touch' });
    pointer('pointerup', { pointerType: 'mouse' });
    expect(onPick).not.toHaveBeenCalled();
  });

  it('picks by a keyboard click on what it outlined', () => {
    const { onPick } = renderPicker(true);
    under = [$('btn')];
    pointer('pointermove', { pointerType: 'pen' });
    act(() => {
      fireEvent.click(layer(), { detail: 0 });
    });
    expect(onPick).toHaveBeenCalledWith($('btn'));
  });
});
