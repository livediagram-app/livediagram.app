// When Real 3D draws (docs/specs/008-canvas/3d-engine.md "The camera is never paced, and never a frame late"): once
// per displayed frame, after every requestAnimationFrame callback of that frame has run and before it is painted.
//
// The view is moved by many frame callbacks (a wheel pan's, a pinch's, the dial's glide, the camera follow, a walk's
// step), each registered after the scene's own loop, so a scene drawn in its own animation frame callback drew the
// view as it was before them and lagged the floor by a frame on every step. A ResizeObserver's callback runs after
// the frame's callbacks and layout and before paint, so a tiny box whose width flips each frame gives the scene that
// slot. Without ResizeObserver (tests, very old browsers) it falls back to a plain animation frame.

/** The running loops' wakers: what changes the scene without touching the page (a picture decoded, a clock's minute)
 *  wakes them through `wakeSceneFrames`. */
const wakers = new Set<() => void>();

/** Wakes every sleeping frame loop (a scene changed off the page: a poster's picture arrived, a clock's hands moved). */
export function wakeSceneFrames(): void {
  for (const wake of wakers) wake();
}

// How many holds keep every loop asleep: a game panel open over the Space (social-pieces.md "The game panel") holds
// the scene still behind its dim, so the game has the screen's time.
let holds = 0;

/** Holds every frame loop asleep until the returned release (called once); the last release wakes them. */
export function holdSceneFrames(): () => void {
  holds++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds--;
    if (holds === 0) wakeSceneFrames();
  };
}

export type FrameLoop = {
  /** Stops for good. */
  stop: () => void;
  /** Starts a sleeping loop again; nothing on a running one. */
  wake: () => void;
};

/**
 * Runs `run` once per displayed frame, after the frame's animation callbacks. A `run` that answers `false` has nothing
 * left to draw: the loop sleeps, asking for no frame at all (canvas-performance.md "A still Space does nothing"),
 * until `wake` (or `wakeSceneFrames`) starts it again.
 */
export function eachFrameEnd(
  run: () => boolean | void,
  host: HTMLElement = document.body,
): FrameLoop {
  let raf = 0;
  let stopped = false;
  let asleep = false;
  if (typeof ResizeObserver === 'undefined') {
    const loop = () => {
      raf = 0;
      if (holds > 0 || run() === false) asleep = true;
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const wake = () => {
      if (stopped || !asleep) return;
      asleep = false;
      raf = requestAnimationFrame(loop);
    };
    wakers.add(wake);
    return {
      stop: () => {
        stopped = true;
        wakers.delete(wake);
        cancelAnimationFrame(raf);
      },
      wake,
    };
  }
  const tick = document.createElement('div');
  tick.setAttribute('aria-hidden', '');
  tick.dataset.frameEnd = '';
  // Out of flow, unseen and size-contained, so its flip lays out nothing else.
  tick.style.cssText =
    'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;contain:strict';
  host.appendChild(tick);
  let flip = false;
  let ticked = false;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    flip = !flip;
    ticked = true;
    tick.style.width = flip ? '2px' : '1px';
  };
  const observer = new ResizeObserver(() => {
    // The observer's first report (on observe) is not a frame.
    if (stopped || !ticked) return;
    ticked = false;
    if (holds === 0 && run() !== false) return;
    // Nothing left to draw: the frame already asked for is let go, and no other is asked for.
    asleep = true;
    cancelAnimationFrame(raf);
    raf = 0;
  });
  observer.observe(tick);
  raf = requestAnimationFrame(loop);
  const wake = () => {
    if (stopped || !asleep) return;
    asleep = false;
    raf = requestAnimationFrame(loop);
  };
  wakers.add(wake);
  return {
    stop: () => {
      stopped = true;
      wakers.delete(wake);
      cancelAnimationFrame(raf);
      observer.disconnect();
      tick.remove();
    },
    wake,
  };
}

/**
 * Whether this frame draws (3d-engine.md "Frame pacing"): a frame whose view moved always does; otherwise at most 60
 * a second while busy and 30 once calm, a little early being fine since a screen's frames never land exactly on the
 * gap. In software WebGL (`software`, adaptive-quality.ts softwareGpu) every frame is CPU time the page needs for
 * everything else, so it draws at most 30 a second while busy and 10 once calm.
 */
export function frameDue(
  sinceLastMs: number,
  busy: boolean,
  viewMoved: boolean,
  software = false,
): boolean {
  if (viewMoved) return true;
  const gap = software ? (busy ? 1000 / 30 : 1000 / 10) : busy ? 1000 / 60 : 1000 / 30;
  return sinceLastMs >= gap - 3;
}
