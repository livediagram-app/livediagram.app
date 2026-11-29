'use client';

// The walk stick's place (blueprints/walk-stick.md "Presentation and UX"): measures the bottom row and writes the
// stick's `bottom` straight onto it (stickBottom), again whenever the row or its items change size or the window
// resizes. No React state: a move of the row renders nothing.

import { useLayoutEffect, type RefObject } from 'react';
import { atLeastInset } from '@livehuddle/ui';
import { stickBottom } from './walk-stick-place';

// The row's items: the Call dock's card and each of the cluster's buttons.
const ROW_ITEMS = '[data-call-dock] > *, [data-cluster-buttons] > *';

export function useWalkStickPlace(
  stickRef: RefObject<HTMLElement | null>,
  rowRef: RefObject<HTMLElement | null> | undefined,
): void {
  useLayoutEffect(() => {
    const stick = stickRef.current;
    const row = rowRef?.current ?? null;
    if (!stick) return;
    const canvas = stick.offsetParent ?? stick.parentElement;
    const place = () => {
      const s = stick.getBoundingClientRect();
      const items = row
        ? [...row.querySelectorAll<HTMLElement>(ROW_ITEMS)].map((el) => el.getBoundingClientRect())
        : [];
      const bottom = stickBottom({
        canvasBottom: canvas?.getBoundingClientRect().bottom ?? window.innerHeight,
        stickLeft: s.left,
        stickRight: s.right,
        items,
      });
      const value = atLeastInset(`${bottom}px`, 'bottom');
      if (stick.style.bottom !== value) stick.style.bottom = value;
    };
    place();
    const observer = new ResizeObserver(place);
    if (row) {
      observer.observe(row);
      for (const el of row.querySelectorAll(ROW_ITEMS)) observer.observe(el);
    }
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [stickRef, rowRef]);
}
