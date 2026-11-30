// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import {
  WHEEL_SETTLE_MS,
  canvasGestureNow,
  resetCanvasGesturesForTests,
} from '@/lib/canvas-gesture';
import { useCanvasPinchZoom } from './useCanvasPinchZoom';
import { maximisePlanElement, releasePlanElement } from '@/hooks/plan/maximised-plan';
import { getSheetZoom, setSheetZoom } from '@/hooks/sheets/sheet-zoom';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/canvas-performance.md: a wheel pan or zoom is a canvas gesture that ends
// WHEEL_SETTLE_MS after the last wheel event; a touch pinch is a zoom from start to end.

let canvas: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  canvas = document.createElement('main');
  document.body.append(canvas);
});

afterEach(() => {
  vi.useRealTimers();
  canvas.remove();
  resetCanvasGesturesForTests();
});

let viewport = createViewportStore(1);
function setup() {
  viewport = createViewportStore(1);
  return renderHook(() => useCanvasPinchZoom({ canvasMainRef: { current: canvas }, viewport }));
}

const wheel = (init: WheelEventInit) =>
  act(() => {
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }));
  });

describe('useCanvasPinchZoom gestures', () => {
  it('opens a pan on a plain wheel and closes it once the wheel settles', () => {
    setup();
    wheel({ deltaY: 10 });
    expect(canvasGestureNow()).toBe('pan');
    act(() => {
      vi.advanceTimersByTime(WHEEL_SETTLE_MS - 1);
    });
    wheel({ deltaY: 10 });
    act(() => {
      vi.advanceTimersByTime(WHEEL_SETTLE_MS - 1);
    });
    expect(canvasGestureNow()).toBe('pan');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(canvasGestureNow()).toBe('idle');
  });

  it('opens a zoom on a Ctrl-wheel, switching from a pan in flight', () => {
    setup();
    wheel({ deltaY: 10 });
    wheel({ deltaY: -10, ctrlKey: true });
    expect(canvasGestureNow()).toBe('zoom');
    act(() => {
      vi.advanceTimersByTime(WHEEL_SETTLE_MS);
    });
    expect(canvasGestureNow()).toBe('idle');
  });

  it('closes a settling wheel gesture on unmount', () => {
    const { unmount } = setup();
    wheel({ deltaY: 10 });
    unmount();
    expect(canvasGestureNow()).toBe('idle');
  });
});

// The view lives in the viewport store (docs/specs/008-canvas/blueprints/viewport-store.md): a wheel
// reads it when it fires and writes it back.
describe('useCanvasPinchZoom view', () => {
  it('zooms in on a Ctrl-wheel, as one change of the view', () => {
    setup();
    const listener = vi.fn();
    viewport.subscribe(listener);
    wheel({ deltaY: -40, ctrlKey: true, clientX: 0, clientY: 0 });
    expect(viewport.get().zoom).toBeGreaterThan(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('pans by the wheel delta in canvas units, once the frame comes', () => {
    setup();
    act(() => viewport.setZoom(2));
    wheel({ deltaX: 20, deltaY: 40 });
    wheel({ deltaX: 20, deltaY: 0 });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: -20, y: -20 });
  });

  it('lands a pan still waiting for its frame before a Ctrl-wheel zoom, keeping the zoom about the cursor', () => {
    setup();
    wheel({ deltaX: 20, deltaY: 0 });
    wheel({ deltaY: -40, ctrlKey: true, clientX: 100, clientY: 0 });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    const { zoom, offset } = viewport.get();
    // The pan (-20) first, then the zoom about x = 100 (the wrapper's centre is 0 here).
    expect(zoom).toBeGreaterThan(1);
    expect(offset.x).toBeCloseTo(100 * (1 / zoom - 1) - 20);
  });
});

// An element that scrolls sideways itself (the Gantt timeline) keeps a sideways or Shift wheel.
describe('useCanvasPinchZoom and a sideways scroller', () => {
  it('leaves a sideways or Shift wheel to it, and still pans on a vertical one', () => {
    setup();
    const timeline = document.createElement('div');
    timeline.setAttribute('data-own-wheel-x', '');
    canvas.append(timeline);
    const on = (init: WheelEventInit) =>
      act(() => {
        timeline.dispatchEvent(
          new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }),
        );
      });
    on({ deltaX: 30, deltaY: 0 });
    on({ deltaY: 30, shiftKey: true });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: 0 });
    on({ deltaX: 0, deltaY: 30 });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: -30 });
  });
});

// A Sheet's grid or a board's body scrolls itself: a plain wheel there is theirs, but a Ctrl or Cmd wheel still zooms
// the canvas.
describe('useCanvasPinchZoom over an element that scrolls', () => {
  it('leaves a plain wheel to it and zooms on a Ctrl or Cmd wheel', () => {
    setup();
    const grid = document.createElement('div');
    grid.style.overflowY = 'auto';
    Object.defineProperty(grid, 'scrollHeight', { value: 900 });
    Object.defineProperty(grid, 'clientHeight', { value: 300 });
    canvas.append(grid);
    const on = (init: WheelEventInit) =>
      act(() => {
        grid.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }));
      });
    on({ deltaY: 30 });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: 0 });
    on({ deltaY: -40, ctrlKey: true });
    expect(viewport.get().zoom).toBeGreaterThan(1);
    const z = viewport.get().zoom;
    on({ deltaY: -40, metaKey: true });
    expect(viewport.get().zoom).toBeGreaterThan(z);
  });
});

// docs/specs/026-plan/plan-board.md "Nothing under it moves", docs/specs/029-sheets/sheet.md "Zoom": while a board,
// view or Sheet covers the canvas, no wheel moves the canvas behind it; a Ctrl wheel zooms a covering Sheet's cells.
describe('useCanvasPinchZoom under a covering element', () => {
  afterEach(() => {
    act(() => {
      releasePlanElement('s1');
      setSheetZoom(1);
    });
  });

  it('zooms a maximised Sheet’s cells, never the canvas, and never pans it', () => {
    setup();
    act(() => maximisePlanElement('s1', 'Sheet'));
    wheel({ deltaY: -100, ctrlKey: true, clientX: 0, clientY: 0 });
    expect(viewport.get().zoom).toBe(1);
    expect(getSheetZoom()).toBeGreaterThan(1);
    wheel({ deltaX: 20, deltaY: 40 });
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: 0 });
  });

  it('leaves the canvas still under a maximised board', () => {
    setup();
    act(() => maximisePlanElement('s1', 'Board'));
    wheel({ deltaY: -100, ctrlKey: true, clientX: 0, clientY: 0 });
    expect(viewport.get().zoom).toBe(1);
    expect(getSheetZoom()).toBe(1);
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Touch (iOS / iPad)": a two-finger pinch zooms about the
// fingers and follows them as they move, changing the view at most once a frame.
const touch = (type: string, points: [number, number][]) =>
  act(() => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    const touches = points.map(([clientX, clientY]) => ({ clientX, clientY }));
    Object.defineProperty(e, 'touches', { value: touches });
    canvas.dispatchEvent(e);
  });

describe('useCanvasPinchZoom touch pinch', () => {
  // The wrapper's centre sits at (200, 100).
  beforeEach(() => {
    canvas.getBoundingClientRect = vi.fn(
      () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect,
    );
  });

  it('keeps the canvas point under the fingers there while zooming', () => {
    setup();
    touch('touchstart', [
      [250, 100],
      [350, 100],
    ]);
    touch('touchmove', [
      [200, 100],
      [400, 100],
    ]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    const { zoom, offset } = viewport.get();
    expect(zoom).toBe(2);
    // The point at screen (300, 100) shows canvas (300 - 200) / z - t: the same before and after.
    expect((300 - 200) / zoom - offset.x).toBeCloseTo((300 - 200) / 1 - 0);
    expect(offset.y).toBeCloseTo(0);
  });

  it('follows the fingers when they move together', () => {
    setup();
    touch('touchstart', [
      [250, 100],
      [350, 100],
    ]);
    touch('touchmove', [
      [270, 140],
      [370, 140],
    ]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(viewport.get()).toEqual({ zoom: 1, offset: { x: 20, y: 40 } });
  });

  it('changes the view once a frame, from the latest fingers, and measures the canvas once', () => {
    setup();
    const views: number[] = [];
    viewport.subscribe(() => views.push(viewport.get().zoom));
    touch('touchstart', [
      [250, 100],
      [350, 100],
    ]);
    touch('touchmove', [
      [240, 100],
      [360, 100],
    ]);
    touch('touchmove', [
      [230, 100],
      [370, 100],
    ]);
    touch('touchmove', [
      [225, 100],
      [375, 100],
    ]);
    expect(views).toEqual([]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(views).toEqual([1.5]);
    expect(canvas.getBoundingClientRect).toHaveBeenCalledTimes(1);
  });

  it('lands on the last fingers when they lift inside a frame', () => {
    setup();
    touch('touchstart', [
      [250, 100],
      [350, 100],
    ]);
    touch('touchmove', [
      [200, 100],
      [400, 100],
    ]);
    touch('touchend', []);
    expect(viewport.get().zoom).toBe(2);
    expect(canvasGestureNow()).toBe('idle');
  });

  it('opens a zoom gesture for the pinch', () => {
    const { result } = setup();
    touch('touchstart', [
      [250, 100],
      [350, 100],
    ]);
    expect(canvasGestureNow()).toBe('zoom');
    expect(result.current.isPinchingRef.current).toBe(true);
    touch('touchend', []);
    expect(result.current.isPinchingRef.current).toBe(false);
  });
});
