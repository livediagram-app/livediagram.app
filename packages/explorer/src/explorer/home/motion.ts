'use client';

// Home's dashboard in motion (one-explorer.md "Edit layout", "Pinned"): pieces slide to their new place when the
// order changes (FLIP: each keyed piece measured after every commit and, where it moved, played from its old place),
// and a pointer drag that moves the dragged piece itself with a transform, asking React for a render only when the
// drop place changes. Under reduced motion nothing slides; the drag still works.

import { prefersReducedMotion } from '@liveworkspace/ui';
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const SLIDE_MS = 220;
const SLIDE_EASE = 'cubic-bezier(0.2, 0, 0, 1)';

/** Each `[data-flip]` piece under `root` slides from where it was to where it is whenever `deps` change. */
export function useFlip(root: RefObject<HTMLElement | null>, deps: readonly unknown[]) {
  const last = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const base = el.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number }>();
    const reduce = prefersReducedMotion();
    for (const piece of el.querySelectorAll<HTMLElement>('[data-flip]')) {
      const key = piece.dataset.flip!;
      const r = piece.getBoundingClientRect();
      const at = { x: r.left - base.left, y: r.top - base.top };
      next.set(key, at);
      const was = last.current.get(key);
      if (!was || reduce || piece.dataset.dragging !== undefined) continue;
      const dx = was.x - at.x;
      const dy = was.y - at.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      piece.animate?.([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration: SLIDE_MS,
        easing: SLIDE_EASE,
      });
    }
    last.current = next;
    // The pieces are read from the DOM; `deps` say when to look again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export type DragPoint = { x: number; y: number };

/**
 * A pointer drag of one piece. `begin` from the grip's pointerdown: the piece (`el`) follows the pointer by a
 * transform, `over` is asked on each move for the drop place and `onOver` called only when it changes, `onDrop` on
 * release with the last place (or null after Escape). Only the transform changes per move.
 */
export function usePointerDrag<T>({
  over,
  onOver,
  onDrop,
}: {
  over: (point: DragPoint) => T | null;
  onOver?: (place: T | null) => void;
  onDrop: (place: T | null) => void;
}) {
  const live = useRef<{ stop: (drop: boolean) => void } | null>(null);
  const latest = useRef({ over, onOver, onDrop });
  latest.current = { over, onOver, onDrop };

  useEffect(() => () => live.current?.stop(false), []);

  const begin = useCallback((e: React.PointerEvent, el: HTMLElement) => {
    if (e.button !== 0 || live.current) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };
    const home = { left: el.offsetLeft, top: el.offsetTop };
    let place: T | null = null;
    let frame = 0;
    let point = start;
    el.dataset.dragging = '';
    el.style.zIndex = '30';
    el.style.willChange = 'transform';
    const paint = () => {
      frame = 0;
      // Where its layout put it now (the order may have changed under it), so it stays under the pointer.
      const dx = point.x - start.x + home.left - el.offsetLeft;
      const dy = point.y - start.y + home.top - el.offsetTop;
      el.style.transform = `translate(${dx}px, ${dy}px) scale(1.02)`;
      const next = latest.current.over(point);
      if (!sameJson(next, place)) {
        place = next;
        latest.current.onOver?.(place);
      }
    };
    const move = (ev: PointerEvent) => {
      point = { x: ev.clientX, y: ev.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const stop = (drop: boolean) => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      delete el.dataset.dragging;
      el.style.transform = '';
      el.style.zIndex = '';
      el.style.willChange = '';
      live.current = null;
      latest.current.onDrop(drop ? place : null);
    };
    const up = () => stop(true);
    const cancel = () => stop(false);
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      stop(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
    live.current = { stop };
  }, []);

  return begin;
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
