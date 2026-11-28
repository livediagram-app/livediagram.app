// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { eachFrameEnd, frameDue, holdSceneFrames, wakeSceneFrames } from './frame-end';

// A browser frame in miniature: the animation callbacks in the order they were asked for, then the resize
// observations, as the rendering steps run them.
function fakeFrames() {
  let queue: FrameRequestCallback[] = [];
  const observers: { cb: ResizeObserverCallback; el?: Element; width?: string }[] = [];
  let requests = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    requests += 1;
    queue.push(cb);
    return queue.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    queue = [];
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private o: (typeof observers)[number];
      constructor(cb: ResizeObserverCallback) {
        this.o = { cb };
        observers.push(this.o);
      }
      observe(el: Element) {
        this.o.el = el;
      }
      disconnect() {
        observers.splice(observers.indexOf(this.o), 1);
      }
    },
  );
  return {
    /** How many animation frames have been asked for so far. */
    requests: () => requests,
    frame() {
      const now = queue;
      queue = [];
      for (const cb of now) cb(0);
      for (const o of observers) {
        const width = (o.el as HTMLElement | undefined)?.style.width;
        if (width === o.width) continue;
        o.width = width;
        o.cb([], o as never);
      }
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('eachFrameEnd', () => {
  it('runs after the frame callbacks asked for after it, so it sees the view they moved', () => {
    const frames = fakeFrames();
    let view = 0;
    const seen: number[] = [];
    const { stop } = eachFrameEnd(() => {
      seen.push(view);
    });
    for (let i = 1; i <= 3; i++) {
      // A pan's coalesced flush, asked for by the wheel event after the scene's own loop.
      requestAnimationFrame(() => {
        view = i;
      });
      frames.frame();
    }
    expect(seen).toEqual([1, 2, 3]);
    stop();
  });

  it('stops, and takes its box out of the page', () => {
    const frames = fakeFrames();
    const run = vi.fn();
    const { stop } = eachFrameEnd(run);
    frames.frame();
    expect(document.querySelectorAll('[data-frame-end]')).toHaveLength(1);
    stop();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('[data-frame-end]')).toHaveLength(0);
  });

  it('sleeps, asking for no frame, once its run has nothing left to draw, and runs again when woken', () => {
    const frames = fakeFrames();
    let still = false;
    const run = vi.fn(() => !still);
    const { stop, wake } = eachFrameEnd(run);
    frames.frame();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(2);
    still = true;
    frames.frame();
    const asked = frames.requests();
    for (let i = 0; i < 5; i++) frames.frame();
    expect(frames.requests()).toBe(asked);
    expect(run).toHaveBeenCalledTimes(3);
    still = false;
    wake();
    frames.frame();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(5);
    // A woken loop that is already running asks for no second frame.
    const before = frames.requests();
    wake();
    expect(frames.requests()).toBe(before);
    stop();
  });

  it('wakes every sleeping loop from wakeSceneFrames, and none once stopped', () => {
    const frames = fakeFrames();
    const run = vi.fn(() => false);
    const { stop } = eachFrameEnd(run);
    frames.frame();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(1);
    wakeSceneFrames();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(2);
    stop();
    wakeSceneFrames();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('holdSceneFrames', () => {
  it('keeps every loop asleep while held, its run never called, and wakes them on the last release', () => {
    const frames = fakeFrames();
    const run = vi.fn(() => true);
    const { stop } = eachFrameEnd(run);
    frames.frame();
    expect(run).toHaveBeenCalledTimes(1);
    const a = holdSceneFrames();
    const b = holdSceneFrames();
    frames.frame();
    const asked = frames.requests();
    for (let i = 0; i < 5; i++) frames.frame();
    expect(frames.requests()).toBe(asked);
    expect(run).toHaveBeenCalledTimes(1);
    a();
    a();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(1);
    b();
    frames.frame();
    frames.frame();
    expect(run).toHaveBeenCalledTimes(3);
    stop();
  });
});

describe('frameDue', () => {
  it('always draws a frame whose view moved, however soon after the last', () => {
    // 144 Hz: 7 ms since the last frame.
    expect(frameDue(7, true, true)).toBe(true);
    expect(frameDue(7, false, true)).toBe(true);
  });

  it('paces the rest at 60 while busy and 30 when calm', () => {
    expect(frameDue(7, true, false)).toBe(false);
    expect(frameDue(14, true, false)).toBe(true);
    expect(frameDue(17, false, false)).toBe(false);
    expect(frameDue(31, false, false)).toBe(true);
  });

  it('paces software WebGL at 30 while busy and 10 when calm, the moved view still drawn at once', () => {
    expect(frameDue(17, true, false, true)).toBe(false);
    expect(frameDue(31, true, false, true)).toBe(true);
    expect(frameDue(50, false, false, true)).toBe(false);
    expect(frameDue(98, false, false, true)).toBe(true);
    expect(frameDue(7, false, true, true)).toBe(true);
  });
});
