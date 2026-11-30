'use client';

import { haptic } from '../../lib/haptics';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useLatest } from './useLatest';

// Touch long-press detector. Touch devices never fire `contextmenu`, so a
// press-and-hold is the conventional way to open an element's context menu
// on a phone / tablet (docs/specs/008-canvas/canvas-and-palette.md). Returns an `onPointerDown` to spread onto
// the element: on a TOUCH press it arms a timer and, if the finger neither
// moves past a small slop nor lifts before it fires, calls `onLongPress`
// with the press coordinates. Mouse / pen presses are ignored (they have
// right-click), so this never interferes with desktop drag / select.
//
// Movement cancels it (the press became a drag), as does lifting early, so
// it composes with the existing drag handlers: spread this BEFORE the
// element's own onPointerDown and both run.
export const LONG_PRESS_MS = 500;
const MOVE_SLOP_PX = 10;
// Hold this long before the "hold" indicator appears, so a quick tap never
// flashes it — only a deliberate press shows the ring, which then completes as
// the long-press fires at LONG_PRESS_MS.
const REVEAL_DELAY_MS = 180;

// One press, one long press: the innermost hold that sees a press claims it, and every outer one it bubbles to
// (the element around a table cell, the canvas under an element) stands aside, as a right-click's innermost
// `contextmenu` handler stops it. Without this a held table cell armed both its own hold and its table's, and the
// table's menu opened over the cell's (Work Tracker 1285). Keyed on the native event, so it lives as long as it.
const CLAIMED = new WeakSet<Event>();

// The click a browser sends as the held finger lifts is not a tap: it would land on whatever just opened under the
// finger (a settings sheet's button, a menu row) and press it (QA 2026-11-30: a long press opened a Room's settings and
// the lift pressed its Add Another Room Sign, closing the sheet). So once a long press fires, the click that ends that
// press is swallowed: the first click after the finger lifts, within a moment of it.
export const CLICK_AFTER_LIFT_MS = 400;
// A finger that never reports its lift (it left the window, or the page lost the pointer) must not leave a later tap
// eaten minutes on: the swallow gives up this long after it is armed.
const LIFT_WAIT_MS = 3000;

/** Swallows the click the finger's lift sends; returns a disarm for an owner that goes away first. */
export function swallowNextClick(): () => void {
  let until = Infinity;
  let afterLift: ReturnType<typeof setTimeout> | null = null;
  const swallow = (e: MouseEvent) => {
    if (performance.now() > until) return done();
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  const lifted = () => {
    until = performance.now() + CLICK_AFTER_LIFT_MS;
    afterLift = setTimeout(done, CLICK_AFTER_LIFT_MS);
  };
  const giveUp = setTimeout(() => done(), LIFT_WAIT_MS);
  const done = () => {
    clearTimeout(giveUp);
    if (afterLift !== null) clearTimeout(afterLift);
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('pointerup', lifted, true);
    window.removeEventListener('pointercancel', done, true);
  };
  window.addEventListener('click', swallow, true);
  window.addEventListener('pointerup', lifted, true);
  window.addEventListener('pointercancel', done, true);
  return done;
}

export function useLongPress(onLongPress: (clientX: number, clientY: number) => void): {
  onPointerDown: (e: ReactPointerEvent) => void;
  // Screen coords of an in-progress press once it has been held past the
  // reveal delay, for the caller to render a "hold" affordance. null when no
  // press is being held (or it is still within the quick-tap window).
  pressPoint: { x: number; y: number } | null;
  // Lets go of a press still being held (a second finger joined it: a pinch, not a long press).
  cancel: () => void;
} {
  const timers = useRef<{
    fire: ReturnType<typeof setTimeout> | null;
    reveal: ReturnType<typeof setTimeout> | null;
  }>({ fire: null, reveal: null });
  const [pressPoint, setPressPoint] = useState<{ x: number; y: number } | null>(null);
  // Read the latest callback without re-arming listeners each render.
  const cbRef = useLatest(onLongPress);

  // The armed press's own cleanup, so `cancel` can take its listeners off too.
  const armed = useRef<(() => void) | null>(null);
  // The fired press's click swallow, taken off with the element (a test's next render, a sheet that closed).
  const swallowing = useRef<(() => void) | null>(null);

  const clearTimers = () => {
    if (timers.current.fire !== null) clearTimeout(timers.current.fire);
    if (timers.current.reveal !== null) clearTimeout(timers.current.reveal);
    timers.current = { fire: null, reveal: null };
  };

  // Let go of a press on unmount so one that outlives the element (deleted
  // mid-hold) never fires into a stale callback, and its window listeners
  // come off now rather than when the finger lifts.
  useEffect(
    () => () => {
      armed.current?.();
      swallowing.current?.();
      clearTimers();
    },
    [],
  );

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'touch') return;
    const native = e.nativeEvent as Event | undefined;
    if (native) {
      if (CLAIMED.has(native)) return;
      CLAIMED.add(native);
    }
    const startX = e.clientX;
    const startY = e.clientY;
    clearTimers();
    const cancelOnMove = (ev: PointerEvent) => {
      if (
        Math.abs(ev.clientX - startX) > MOVE_SLOP_PX ||
        Math.abs(ev.clientY - startY) > MOVE_SLOP_PX
      )
        cleanup();
    };
    const cleanup = () => {
      armed.current = null;
      clearTimers();
      setPressPoint(null);
      window.removeEventListener('pointermove', cancelOnMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
    };
    armed.current?.();
    armed.current = cleanup;
    window.addEventListener('pointermove', cancelOnMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
    timers.current.reveal = setTimeout(
      () => setPressPoint({ x: startX, y: startY }),
      REVEAL_DELAY_MS,
    );
    timers.current.fire = setTimeout(() => {
      cleanup();
      // The finger cannot see the menu open under it: a short buzz says it did (lib/haptics).
      haptic('press');
      swallowing.current?.();
      swallowing.current = swallowNextClick();
      cbRef.current(startX, startY);
    }, LONG_PRESS_MS);
  };

  const cancel = () => armed.current?.();

  return { onPointerDown, pressPoint, cancel };
}
