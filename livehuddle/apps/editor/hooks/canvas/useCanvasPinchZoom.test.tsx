// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import {
  WHEEL_SETTLE_MS,
  canvasGestureNow,
  resetCanvasGesturesForTests,
} from '@liveworkspace/workbench/lib/canvas-gesture';
import { useCanvasPinchZoom } from './useCanvasPinchZoom';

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

// An element that scrolls itself: a plain wheel there is theirs, but a Ctrl or Cmd wheel still zooms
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

// docs/specs/008-canvas/avatar-mode.md "The camera": in Avatar mode the wheel and the pinch zoom about the character.
describe('useCanvasPinchZoom zoom anchor', () => {
  // The wrapper's centre sits at (200, 100); the character stands on screen at (300, 150).
  beforeEach(() => {
    canvas.getBoundingClientRect = vi.fn(
      () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect,
    );
  });
  const anchored = () => {
    viewport = createViewportStore(1);
    return renderHook(() =>
      useCanvasPinchZoom({
        canvasMainRef: { current: canvas },
        viewport,
        zoomAnchor: () => ({ x: 300, y: 150 }),
      }),
    );
  };
  // The canvas point under the anchor, before and after, must match.
  const under = () => {
    const { zoom, offset } = viewport.get();
    return { x: (300 - 200) / zoom - offset.x, y: (150 - 100) / zoom - offset.y };
  };

  it('holds the anchor still on a Ctrl-wheel, wherever the pointer is', () => {
    anchored();
    const before = under();
    wheel({ deltaY: -40, ctrlKey: true, clientX: 10, clientY: 10 });
    expect(viewport.get().zoom).toBeGreaterThan(1);
    expect(under().x).toBeCloseTo(before.x);
    expect(under().y).toBeCloseTo(before.y);
  });

  it('holds the anchor still through a pinch, and the fingers moving together never pan', () => {
    anchored();
    const before = under();
    touch('touchstart', [
      [50, 50],
      [150, 50],
    ]);
    touch('touchmove', [
      [0, 90],
      [200, 90],
    ]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(viewport.get().zoom).toBe(2);
    expect(under().x).toBeCloseTo(before.x);
    expect(under().y).toBeCloseTo(before.y);
  });
});

// docs/specs/008-canvas/avatar-mode.md "Walking": a thumb on the walk stick is the stick's, so two fingers beside it
// still pinch, and one beside it never does.
describe('useCanvasPinchZoom beside the walk stick', () => {
  let stick: HTMLElement;
  beforeEach(() => {
    canvas.getBoundingClientRect = vi.fn(
      () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect,
    );
    stick = document.createElement('div');
    stick.setAttribute('data-walk-stick', '');
    canvas.append(stick);
  });
  type Finger = { x: number; y: number; on?: Element };
  const fingers = (
    type: string,
    points: Finger[],
    from: EventTarget = canvas,
    changed: Finger[] = [],
  ) =>
    act(() => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      const list = (ps: Finger[]) =>
        ps.map(({ x, y, on }) => ({ clientX: x, clientY: y, target: on ?? canvas }));
      Object.defineProperty(e, 'touches', { value: list(points) });
      Object.defineProperty(e, 'changedTouches', { value: list(changed) });
      from.dispatchEvent(e);
    });

  it('pinches with two fingers while a thumb holds the stick, and keeps on once it lifts', () => {
    setup();
    const thumb = { x: 40, y: 180, on: stick };
    fingers('touchstart', [thumb, { x: 250, y: 100 }, { x: 350, y: 100 }]);
    fingers('touchmove', [thumb, { x: 200, y: 100 }, { x: 400, y: 100 }]);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(viewport.get().zoom).toBe(2);
    expect(canvasGestureNow()).toBe('zoom');
    fingers(
      'touchend',
      [
        { x: 200, y: 100 },
        { x: 400, y: 100 },
      ],
      stick,
      [thumb],
    );
    expect(canvasGestureNow()).toBe('zoom');
    fingers('touchend', [{ x: 200, y: 100 }], canvas, [{ x: 400, y: 100 }]);
    expect(canvasGestureNow()).toBe('idle');
  });

  it('never pinches with one finger beside the stick, nor with a finger landing on it', () => {
    setup();
    fingers('touchstart', [
      { x: 40, y: 180, on: stick },
      { x: 250, y: 100 },
    ]);
    expect(canvasGestureNow()).toBe('idle');
    fingers(
      'touchstart',
      [
        { x: 250, y: 100 },
        { x: 350, y: 100 },
        { x: 40, y: 180, on: stick },
      ],
      stick,
    );
    expect(canvasGestureNow()).toBe('idle');
  });
});
