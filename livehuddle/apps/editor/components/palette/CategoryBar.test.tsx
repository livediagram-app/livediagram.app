// @vitest-environment jsdom
// The category bar and its flyouts (docs/specs/007-editor/toolbar-layout.md "The category bar"): hover intent, the
// keyboard and the guard that keeps a flyout open mid-drag, on the meeting palette's bar.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import { ToolbarPalette } from './ToolbarPalette';
import { HOVER_CLOSE_MS, HOVER_OPEN_MS } from './CategoryBar';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

function show() {
  const h = Object.fromEntries(
    PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
  ) as unknown as PaletteAddHandlers;
  render(<ToolbarPalette canvasTool="select" pendingDraw={null} {...h} />);
  return h;
}

const button = (name: string) => screen.getByRole('button', { name });
const flyout = () => document.querySelector<HTMLElement>('[data-category-flyout]');
const heading = () => flyout()?.querySelector('h3')?.textContent;
const mouse = { pointerType: 'mouse' };
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('hover intent', () => {
  it('opens a category the pointer rests on, not one it sweeps across', () => {
    show();
    fireEvent.pointerEnter(button('Office'), mouse);
    fireEvent.pointerLeave(button('Office'), mouse);
    fireEvent.pointerEnter(button('Travel'), mouse);
    wait(HOVER_OPEN_MS - 10);
    expect(flyout()).toBeNull();
    wait(20);
    expect(heading()).toBe('Travel');
  });

  it('moves an open flyout to the next category at once, and ignores a touch', () => {
    show();
    fireEvent.pointerEnter(button('Office'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.pointerEnter(button('Rooms'), mouse);
    expect(heading()).toBe('Rooms');
    fireEvent.pointerEnter(button('Travel'), { pointerType: 'touch' });
    expect(heading()).toBe('Rooms');
  });

  it('closes once the pointer has left both the bar and the flyout, after a grace', () => {
    show();
    fireEvent.pointerEnter(button('Office'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.pointerLeave(button('Office'), mouse);
    // Crossing the gap into the flyout keeps it.
    fireEvent.pointerEnter(flyout()!.firstElementChild!, mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(flyout()).not.toBeNull();
    fireEvent.pointerLeave(flyout()!.firstElementChild!, mouse);
    wait(HOVER_CLOSE_MS);
    expect(flyout()).toBeNull();
  });

  it('keeps a category opened by a click open when the pointer leaves, until a press outside', () => {
    show();
    fireEvent.click(button('Office'), { detail: 1 });
    fireEvent.pointerLeave(button('Office'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Office');
    // Pointing at another category still moves it there, and it stays pinned.
    fireEvent.pointerEnter(button('Travel'), mouse);
    expect(heading()).toBe('Travel');
    fireEvent.pointerLeave(button('Travel'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Travel');
    fireEvent.pointerDown(document.body);
    expect(flyout()).toBeNull();
  });

  it('pins a category the hover opened once it is clicked', () => {
    show();
    fireEvent.pointerEnter(button('Office'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.click(button('Office'), { detail: 1 });
    fireEvent.pointerLeave(button('Office'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Office');
  });

  it('keeps a click on a category the hover opened from closing it', () => {
    show();
    fireEvent.pointerEnter(button('Office'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.click(button('Office'), { detail: 1 });
    expect(heading()).toBe('Office');
  });

  it('closes the open category on a second tap', () => {
    show();
    fireEvent.pointerDown(button('Office'), { pointerType: 'touch' });
    fireEvent.click(button('Office'), { detail: 1 });
    expect(heading()).toBe('Office');
    fireEvent.pointerDown(button('Office'), { pointerType: 'touch' });
    fireEvent.click(button('Office'), { detail: 1 });
    expect(flyout()).toBeNull();
    // And a third opens it again.
    fireEvent.pointerDown(button('Office'), { pointerType: 'touch' });
    fireEvent.click(button('Office'), { detail: 1 });
    expect(heading()).toBe('Office');
  });

  it('moves a tap on another category there rather than closing', () => {
    show();
    fireEvent.pointerDown(button('Office'), { pointerType: 'touch' });
    fireEvent.click(button('Office'), { detail: 1 });
    fireEvent.pointerDown(button('Travel'), { pointerType: 'touch' });
    fireEvent.click(button('Travel'), { detail: 1 });
    expect(heading()).toBe('Travel');
  });

  it('keeps a second mouse click on the open category from closing it', () => {
    show();
    fireEvent.pointerDown(button('Office'), mouse);
    fireEvent.click(button('Office'), { detail: 1 });
    fireEvent.pointerDown(button('Office'), mouse);
    fireEvent.click(button('Office'), { detail: 1 });
    expect(heading()).toBe('Office');
  });

  it('stays open while a tile is dragged out, and closes on the drop', () => {
    show();
    fireEvent.pointerEnter(button('Office'), mouse);
    wait(HOVER_OPEN_MS);
    const body = flyout()!.firstElementChild!;
    fireEvent.dragStart(within(flyout()!).getByRole('button', { name: 'Add Chair' }), {
      dataTransfer: { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: '' },
    });
    fireEvent.pointerLeave(body, mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(flyout()).not.toBeNull();
    fireEvent.dragEnd(within(flyout()!).getByRole('button', { name: 'Add Chair' }));
    expect(flyout()).toBeNull();
  });
});

describe('the keyboard', () => {
  it('walks the bar with the arrows, and Down opens a category with its first tile focused', () => {
    show();
    button('Rooms').focus();
    fireEvent.keyDown(button('Rooms'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(button('Office'));
    fireEvent.keyDown(button('Office'), { key: 'ArrowLeft' });
    fireEvent.keyDown(button('Rooms'), { key: 'ArrowLeft' });
    // Wraps round to the last: Travel, Stickers being search-only.
    expect(document.activeElement).toBe(button('Travel'));
    fireEvent.keyDown(button('Travel'), { key: 'ArrowDown' });
    expect(heading()).toBe('Travel');
    expect(document.activeElement?.hasAttribute('data-flyout-item')).toBe(true);
  });

  it('moves an open flyout along with the focus, and toggles from Enter', () => {
    show();
    fireEvent.click(button('Office'), { detail: 0 });
    expect(heading()).toBe('Office');
    fireEvent.keyDown(button('Office'), { key: 'ArrowRight' });
    expect(heading()).toBe('Home');
    fireEvent.click(button('Home'), { detail: 0 });
    expect(flyout()).toBeNull();
  });

  it('walks the tiles with the arrows', () => {
    show();
    fireEvent.click(button('Travel'), { detail: 0 });
    // Travel opens on its Arrive group (palette-top-level-categories.md "Groups in a flyout").
    const pad = within(flyout()!).getByRole('button', { name: 'Add Avatar Pad' });
    expect(document.activeElement).toBe(pad);
    fireEvent.keyDown(pad, { key: 'ArrowRight' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Add Avatar Mode Button');
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(
      within(flyout()!).getByRole('button', { name: 'Add Signpost' }),
    );
  });

  it('hands the focus back to the category on Escape', () => {
    show();
    fireEvent.click(button('Office'), { detail: 0 });
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(flyout()).toBeNull();
    expect(document.activeElement).toBe(button('Office'));
  });
});

// One popover at a time (docs/specs/007-editor/toolbar-layout.md "One popover at a time"): a category opening, by
// hover intent or the focus, closes the strip's other popovers; a pointer only passing over the bar closes nothing.
describe('a category opening closes the strip’s other popovers', () => {
  const restOn = (name: string) => {
    fireEvent.pointerEnter(button(name), mouse);
    wait(HOVER_OPEN_MS + 10);
  };
  const searchPopover = () => document.querySelector('[data-toolbar-search]');

  it('closes Search on a rest, and keeps a typed query through a pass', () => {
    show();
    fireEvent.click(button('Search elements'));
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Search elements' });
    fireEvent.change(field, { target: { value: 'pie' } });
    fireEvent.pointerEnter(button('Office'), mouse);
    wait(HOVER_OPEN_MS - 30);
    fireEvent.pointerLeave(button('Office'), mouse);
    wait(HOVER_OPEN_MS);
    expect(flyout()).toBeNull();
    expect(searchPopover()).not.toBeNull();
    expect(field.value).toBe('pie');
    restOn('Travel');
    expect(flyout()).not.toBeNull();
    expect(searchPopover()).toBeNull();
  });

  it('closes Search when a category button takes the focus', () => {
    show();
    fireEvent.click(button('Search elements'));
    expect(searchPopover()).not.toBeNull();
    fireEvent.focus(button('Office'));
    expect(searchPopover()).toBeNull();
  });
});
