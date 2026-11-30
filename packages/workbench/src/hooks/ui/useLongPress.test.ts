// @vitest-environment jsdom
// The touch long press (docs/specs/008-canvas/canvas-and-palette.md, press and hold): a finger held still fires it;
// moving, lifting or `cancel` (a second finger joining: a pinch) lets it go, and only the last press is armed.
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { LONG_PRESS_MS, useLongPress } from './useLongPress';

afterEach(() => vi.useRealTimers());

const press = (x: number, y: number, pointerType = 'touch') =>
  ({ pointerType, clientX: x, clientY: y }) as ReactPointerEvent;

function setup() {
  vi.useFakeTimers();
  const fired = vi.fn();
  const hook = renderHook(() => useLongPress(fired));
  return { fired, hook };
}

describe('useLongPress', () => {
  it('fires for a finger held still, at the press point', () => {
    const { fired, hook } = setup();
    act(() => hook.result.current.onPointerDown(press(30, 40)));
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(fired).toHaveBeenCalledWith(30, 40);
  });

  it('ignores a mouse, and lets go on cancel', () => {
    const { fired, hook } = setup();
    act(() => hook.result.current.onPointerDown(press(30, 40, 'mouse')));
    act(() => hook.result.current.onPointerDown(press(30, 40)));
    act(() => hook.result.current.cancel());
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS * 2);
    });
    expect(fired).not.toHaveBeenCalled();
    expect(hook.result.current.pressPoint).toBeNull();
  });

  it('arms only the last press: an earlier one’s listeners come off', () => {
    const { fired, hook } = setup();
    const off = vi.spyOn(window, 'removeEventListener');
    act(() => hook.result.current.onPointerDown(press(10, 10)));
    act(() => hook.result.current.onPointerDown(press(50, 50)));
    expect(off.mock.calls.filter(([type]) => type === 'pointerup')).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(fired).toHaveBeenCalledTimes(1);
    expect(fired).toHaveBeenCalledWith(50, 50);
  });

  it('keeps a press through a wobble inside the slop, and lets go of one that moves past it', () => {
    const { fired, hook } = setup();
    const move = (x: number, y: number) =>
      window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: x, clientY: y }));
    act(() => hook.result.current.onPointerDown(press(30, 40)));
    move(34, 44);
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(fired).toHaveBeenCalledTimes(1);
    act(() => hook.result.current.onPointerDown(press(30, 40)));
    move(30, 60);
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(fired).toHaveBeenCalledTimes(1);
  });

  it('lets the innermost hold claim a press: an outer one it bubbles to stands aside', () => {
    vi.useFakeTimers();
    const inner = vi.fn();
    const outer = vi.fn();
    const hook = renderHook(() => ({ inner: useLongPress(inner), outer: useLongPress(outer) }));
    const nativeEvent = new Event('pointerdown');
    const e = { pointerType: 'touch', clientX: 5, clientY: 6, nativeEvent } as ReactPointerEvent;
    act(() => {
      hook.result.current.inner.onPointerDown(e);
      hook.result.current.outer.onPointerDown(e);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(inner).toHaveBeenCalledWith(5, 6);
    expect(outer).not.toHaveBeenCalled();
    // A new press is a new claim: the outer hold still fires for a press only it sees.
    act(() =>
      hook.result.current.outer.onPointerDown({
        ...e,
        nativeEvent: new Event('pointerdown'),
      } as ReactPointerEvent),
    );
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it('takes its window listeners off when unmounted mid-hold', () => {
    const { fired, hook } = setup();
    const off = vi.spyOn(window, 'removeEventListener');
    act(() => hook.result.current.onPointerDown(press(10, 10)));
    hook.unmount();
    expect(off.mock.calls.map(([type]) => type).sort()).toEqual([
      'pointercancel',
      'pointermove',
      'pointerup',
    ]);
    vi.advanceTimersByTime(LONG_PRESS_MS);
    expect(fired).not.toHaveBeenCalled();
  });
});

describe('the lift after a long press', () => {
  it('is not also a click on what opened under the finger', () => {
    const { hook } = setup();
    const button = document.createElement('button');
    const clicked = vi.fn();
    button.addEventListener('click', clicked);
    document.body.append(button);
    act(() => hook.result.current.onPointerDown(press(30, 40)));
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    window.dispatchEvent(new Event('pointerup'));
    button.click();
    expect(clicked).not.toHaveBeenCalled();
    // The next tap is a tap again.
    button.click();
    expect(clicked).toHaveBeenCalledOnce();
    button.remove();
  });

  it('stops swallowing when the element goes away or the lift never comes', () => {
    const clicked = vi.fn();
    document.body.addEventListener('click', clicked);
    const first = setup();
    act(() => first.hook.result.current.onPointerDown(press(30, 40)));
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    first.hook.unmount();
    document.body.click();
    expect(clicked).toHaveBeenCalledOnce();
    const second = setup();
    act(() => second.hook.result.current.onPointerDown(press(30, 40)));
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS + 3000);
    });
    document.body.click();
    expect(clicked).toHaveBeenCalledTimes(2);
    document.body.removeEventListener('click', clicked);
  });

  it('leaves clicks alone when the press was let go before it fired', () => {
    const { hook } = setup();
    const clicked = vi.fn();
    document.body.addEventListener('click', clicked);
    act(() => hook.result.current.onPointerDown(press(30, 40)));
    window.dispatchEvent(new Event('pointerup'));
    document.body.click();
    expect(clicked).toHaveBeenCalledOnce();
    document.body.removeEventListener('click', clicked);
  });
});
