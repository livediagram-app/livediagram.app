// @vitest-environment jsdom

import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listenToStick, type StickEvent } from '@livehuddle/avatar/walk-stick';
import { STICK_SPRING, WALK_STICK_HINT, WalkStick } from './WalkStick';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/lib/reduced-motion', () => ({ useReducedMotion: () => motion.reduced }));

// The touch walk stick (docs/specs/008-canvas/avatar-mode.md "Walking", blueprints/walk-stick.md): its drag tells the
// walk which way and how far, the knob follows the thumb inside the ring, and letting go recentres it.

let heard: StickEvent[] = [];
let stop: () => void = () => {};
const observed: Element[] = [];
beforeEach(() => {
  observed.length = 0;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(el: Element) {
        observed.push(el);
      }
      disconnect() {}
    },
  );
  heard = [];
  stop = listenToStick((e) => heard.push(e));
  motion.reduced = false;
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

// The pad's middle is at (64, 64): it is 128 px square at the origin.
function setup() {
  const view = render(
    <div>
      <WalkStick />
    </div>,
  );
  const pad = view.container.querySelector<HTMLElement>('[data-walk-stick]')!;
  pad.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 128, height: 128, right: 128, bottom: 128 }) as DOMRect;
  const knob = view.container.querySelector<HTMLElement>('[data-walk-stick-knob]')!;
  const at = (
    type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel',
    x: number,
    y: number,
    id = 1,
  ) =>
    act(() => {
      fireEvent[type](pad, { pointerId: id, clientX: x, clientY: y, button: 0 });
    });
  return { pad, knob, at };
}

describe('WalkStick', () => {
  it('is a touch control out of the keyboard order, marked as chrome over the canvas', () => {
    const { pad } = setup();
    expect(pad.getAttribute('aria-hidden')).toBe('true');
    expect(pad.hasAttribute('data-floating-panel')).toBe(true);
    expect(pad.className).toContain('touch-none');
    expect(pad.querySelector('button, [tabindex]')).toBeNull();
  });

  it('tells the walk a press and each push, the knob following the thumb', () => {
    const { pad, knob, at } = setup();
    at('pointerDown', 64, 64);
    at('pointerMove', 84, 64);
    expect(heard).toEqual([
      { kind: 'press' },
      { kind: 'move', push: { x: 0, y: 0 } },
      { kind: 'move', push: { x: 0.5, y: 0 } },
    ]);
    expect(knob.style.transform).toBe('translate3d(20px, 0px, 0px)');
    expect(pad.hasAttribute('data-held')).toBe(true);
    expect(pad.hasAttribute('data-running')).toBe(false);
  });

  it('stops the knob at the rim and lights the rim while it runs', () => {
    const { pad, knob, at } = setup();
    at('pointerDown', 64, 64);
    at('pointerMove', 64, 300);
    expect(knob.style.transform).toBe('translate3d(0px, 40px, 0px)');
    expect(heard.at(-1)).toEqual({ kind: 'move', push: { x: 0, y: 1 } });
    expect(pad.hasAttribute('data-running')).toBe(true);
  });

  it('lets go: the walk is told, and the knob springs back to the middle', () => {
    const { pad, knob, at } = setup();
    at('pointerDown', 64, 64);
    at('pointerMove', 64, 300);
    at('pointerUp', 64, 300);
    expect(heard.at(-1)).toEqual({ kind: 'release' });
    expect(knob.style.transform).toBe('');
    expect(knob.style.transition).toBe(STICK_SPRING);
    expect(pad.hasAttribute('data-held')).toBe(false);
    expect(pad.hasAttribute('data-running')).toBe(false);
  });

  it('goes straight back with reduced motion, and on a cancelled press', () => {
    motion.reduced = true;
    const { knob, at } = setup();
    at('pointerDown', 64, 64);
    at('pointerMove', 30, 64);
    at('pointerCancel', 30, 64);
    expect(heard.at(-1)).toEqual({ kind: 'release' });
    expect(knob.style.transition).toBe('none');
    expect(knob.style.transform).toBe('');
  });

  it('follows only the finger that pressed it', () => {
    const { at } = setup();
    at('pointerDown', 64, 64, 1);
    at('pointerDown', 10, 10, 2);
    at('pointerMove', 10, 10, 2);
    at('pointerUp', 10, 10, 2);
    expect(heard.map((e) => e.kind)).toEqual(['press', 'move']);
    at('pointerUp', 64, 64, 1);
    expect(heard.at(-1)).toEqual({ kind: 'release' });
    // Moves with no press held say nothing.
    at('pointerMove', 90, 64, 1);
    expect(heard.at(-1)).toEqual({ kind: 'release' });
  });

  it('keeps its press from the canvas', () => {
    const outer = vi.fn();
    const view = render(
      <div onPointerDown={outer}>
        <WalkStick />
      </div>,
    );
    const pad = view.container.querySelector<HTMLElement>('[data-walk-stick]')!;
    act(() => {
      fireEvent.pointerDown(pad, { pointerId: 3, clientX: 64, clientY: 64, button: 0 });
    });
    expect(outer).not.toHaveBeenCalled();
    act(() => {
      fireEvent.pointerUp(pad, { pointerId: 3, clientX: 64, clientY: 64 });
    });
  });

  it('holds its pointer while pressed and lets it go, and opens no menu', () => {
    const { pad, at } = setup();
    const held = new Set<number>();
    pad.setPointerCapture = (id: number) => void held.add(id);
    pad.hasPointerCapture = (id: number) => held.has(id);
    pad.releasePointerCapture = (id: number) => void held.delete(id);
    at('pointerDown', 64, 64, 7);
    expect(held.has(7)).toBe(true);
    at('pointerUp', 64, 64, 7);
    expect(held.size).toBe(0);
    const menu = fireEvent.contextMenu(pad);
    expect(menu).toBe(false);
  });

  it('takes no secondary press', () => {
    const { pad } = setup();
    act(() => {
      fireEvent.pointerDown(pad, { pointerId: 4, clientX: 64, clientY: 64, button: 2 });
    });
    expect(heard).toEqual([]);
  });

  // Work Tracker 1560: on every device, a mouse drag steers it as a thumb does, and a mouse sees what it is.
  it('steers by a mouse drag as by a thumb', () => {
    const { pad } = setup();
    act(() => {
      fireEvent.pointerDown(pad, {
        pointerId: 1,
        pointerType: 'mouse',
        clientX: 64,
        clientY: 64,
        button: 0,
      });
      fireEvent.pointerMove(pad, { pointerId: 1, pointerType: 'mouse', clientX: 64, clientY: 24 });
    });
    expect(heard.at(-1)).toEqual({ kind: 'move', push: { x: 0, y: -1 } });
    expect(pad.className).toContain('cursor-grab');
    expect(pad.className).toContain('data-[held]:cursor-grabbing');
  });

  it('stands in the row it is put in, its hover card saying how it steers', () => {
    const { pad } = setup();
    // No offsets of its own: the cluster's row places it (CanvasChrome).
    expect(pad.style.left).toBe('');
    expect(pad.style.bottom).toBe('');
    expect(pad.className).not.toContain('absolute');
    const hint = document.getElementById(pad.getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toBe(WALK_STICK_HINT.description);
  });
});
