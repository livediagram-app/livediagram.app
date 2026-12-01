// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setReal3DPicker } from '@/lib/real-3d/real-3d-pick';
import { useScenePresses } from './useScenePresses';

// Editing in Real 3D (docs/specs/008-canvas/3d-view.md "Editing in 3D"): a press on a piece's model is handed to its
// drawing, so it selects as it does flat; a click that did not drag also presses the piece's own control, as a click on
// its flat face does (Work Tracker 1559: a Screen showed its blue selection box and never opened).

// jsdom has no PointerEvent: a MouseEvent with a pointer id stands in.
class TestPointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? 'mouse';
    this.isPrimary = init.isPrimary ?? true;
  }
}

let main: HTMLElement;
let scene: HTMLElement;
let host: HTMLElement;
beforeEach(() => {
  if (typeof globalThis.PointerEvent === 'undefined')
    vi.stubGlobal('PointerEvent', TestPointerEvent);
  main = document.createElement('main');
  scene = document.createElement('canvas');
  host = document.createElement('div');
  host.setAttribute('data-element-id', 'screen');
  main.append(scene, host);
  document.body.append(main);
  setReal3DPicker(() => ({ id: 'screen', point: { x: 0, y: 0 }, z: 60 }));
});
afterEach(() => {
  setReal3DPicker(null);
  main.remove();
  vi.unstubAllGlobals();
});

/** A Screen's open button, as ScreenView renders it when it has something to show. */
function withMain() {
  const button = document.createElement('button');
  button.setAttribute('data-piece-main', '');
  const opened = vi.fn();
  button.addEventListener('click', opened);
  host.append(button);
  return opened;
}

const fire = (type: string, x: number, y: number, button = 0) =>
  scene.dispatchEvent(
    type === 'click'
      ? new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, button })
      : new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          button,
          pointerId: 1,
        }),
  );

function press(at: { x: number; y: number }, to = at, button = 0) {
  fire('pointerdown', at.x, at.y, button);
  fire('pointerup', to.x, to.y, button);
  fire('click', to.x, to.y, button);
}

describe('useScenePresses', () => {
  it('hands the press to the piece and its click to the piece’s own control', () => {
    const opened = withMain();
    const handed: string[] = [];
    for (const type of ['pointerdown', 'pointerup'])
      host.addEventListener(type, () => handed.push(type));
    renderHook(() => useScenePresses(true, { current: main }));
    press({ x: 50, y: 50 });
    expect(handed).toEqual(['pointerdown', 'pointerup']);
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('presses nothing after a drag, which moved the piece', () => {
    const opened = withMain();
    renderHook(() => useScenePresses(true, { current: main }));
    press({ x: 50, y: 50 }, { x: 90, y: 50 });
    expect(opened).not.toHaveBeenCalled();
  });

  it('presses nothing for a secondary click, or a click with no press seen', () => {
    const opened = withMain();
    renderHook(() => useScenePresses(true, { current: main }));
    press({ x: 50, y: 50 }, { x: 50, y: 50 }, 2);
    fire('click', 50, 50);
    expect(opened).not.toHaveBeenCalled();
  });

  it('only selects an idle Screen: it has no control to press', () => {
    const selected = vi.fn();
    host.addEventListener('pointerdown', selected);
    renderHook(() => useScenePresses(true, { current: main }));
    expect(() => press({ x: 50, y: 50 })).not.toThrow();
    expect(selected).toHaveBeenCalledTimes(1);
  });

  it('presses nothing when the click lands on another piece than the press', () => {
    const opened = withMain();
    renderHook(() => useScenePresses(true, { current: main }));
    fire('pointerdown', 50, 50);
    setReal3DPicker(() => ({ id: 'desk', point: { x: 0, y: 0 }, z: 20 }));
    const desk = document.createElement('div');
    desk.setAttribute('data-element-id', 'desk');
    main.append(desk);
    fire('click', 50, 50);
    expect(opened).not.toHaveBeenCalled();
  });

  it('leaves presses alone while walking', () => {
    const opened = withMain();
    renderHook(() => useScenePresses(false, { current: main }));
    press({ x: 50, y: 50 });
    expect(opened).not.toHaveBeenCalled();
  });
});
