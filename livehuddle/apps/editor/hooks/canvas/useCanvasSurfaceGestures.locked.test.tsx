// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { markPanThrough } from '@liveworkspace/workbench/hooks/canvas/pan-through';
import { isCanvasPress, useCanvasSurfaceGestures } from './useCanvasSurfaceGestures';

// docs/specs/008-canvas/element-locking.md "What a lock does on the canvas": a press that came up through a locked
// element is the canvas's, so it starts a marquee (or a pan) and a double-click reaches the canvas.

function setup() {
  const setMarquee = vi.fn();
  const setPan = vi.fn();
  const onCanvasDoubleClick = vi.fn();
  const wrapper = document.createElement('div');
  document.body.append(wrapper);
  const { result } = renderHook(() =>
    useCanvasSurfaceGestures({
      canvasTool: 'select',
      middleMousePan: true,
      pendingDraw: null,
      readViewportOffset: () => ({ x: 0, y: 0 }),
      viewportZoom: 1,
      mainRef: { current: null },
      wrapperRef: { current: wrapper },
      spaceHeldRef: { current: false },
      setPan,
      setMarquee,
      avatar: {},
      readPeerAvatars: () => [],
      beginPendingDrawGesture: () => false,
      onDeselect: vi.fn(),
      onCanvasDoubleClick,
    } as never),
  );
  return { result, wrapper, setMarquee, setPan, onCanvasDoubleClick };
}

// An element on the content layer, with a face inside it the press lands on.
function element(wrapper: HTMLElement, locked: boolean) {
  const el = document.createElement('div');
  if (locked) el.setAttribute('data-element-locked', '');
  const face = document.createElement('span');
  el.append(face);
  wrapper.append(el);
  return face;
}

const press = (
  target: EventTarget,
  currentTarget: EventTarget,
  nativeEvent = new Event('pointerdown'),
) =>
  ({
    button: 0,
    clientX: 5,
    clientY: 6,
    target,
    currentTarget,
    nativeEvent,
  }) as unknown as ReactPointerEvent;

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('a press through a locked element', () => {
  it('starts a marquee, as a press on the bare content layer does', () => {
    const { result, wrapper, setMarquee } = setup();
    result.current.onWrapperPointerDown(press(element(wrapper, true), wrapper));
    expect(setMarquee).toHaveBeenCalledWith(expect.objectContaining({ startX: 5, startY: 6 }));
  });

  it('starts nothing for a press on an unlocked element: that press is the element’s', () => {
    const { result, wrapper, setMarquee, setPan } = setup();
    result.current.onWrapperPointerDown(press(element(wrapper, false), wrapper));
    expect(setMarquee).not.toHaveBeenCalled();
    expect(setPan).not.toHaveBeenCalled();
  });

  it('leaves a finger’s press to the pan the element marked', () => {
    const { result, wrapper, setMarquee } = setup();
    const nativeEvent = new Event('pointerdown');
    markPanThrough({ nativeEvent });
    result.current.onWrapperPointerDown(press(element(wrapper, true), wrapper, nativeEvent));
    expect(setMarquee).not.toHaveBeenCalled();
  });

  it('hands a double-click through a locked element to the canvas', () => {
    const { result, wrapper, onCanvasDoubleClick } = setup();
    const face = element(wrapper, true);
    result.current.onWrapperDoubleClick({
      target: face,
      currentTarget: wrapper,
      clientX: 5,
      clientY: 6,
      nativeEvent: new Event('dblclick'),
    } as unknown as ReactMouseEvent);
    expect(onCanvasDoubleClick).toHaveBeenCalledTimes(1);
  });
});

describe('isCanvasPress', () => {
  it('is the bare layer or a locked element, never an unlocked one', () => {
    const wrapper = document.createElement('div');
    const locked = element(wrapper, true);
    const free = element(wrapper, false);
    const ev = (target: EventTarget) => ({
      target,
      currentTarget: wrapper,
      nativeEvent: new Event('x'),
    });
    expect(isCanvasPress(ev(wrapper))).toBe(true);
    expect(isCanvasPress(ev(locked))).toBe(true);
    expect(isCanvasPress(ev(free))).toBe(false);
  });
});
