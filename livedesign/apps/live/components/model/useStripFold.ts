'use client';

// How far the 3D tools fold (docs/specs/032-model/model-pages.md "The 3D tools"), as the category bar folds its
// categories (useBarFold): 0 shows every tool; once the strip shows glyphs alone (useBarLabels) and is still wider than
// the room beside the menu box, 1 folds Move, Turn, Size and Snap into one Handles menu, 2 shows the first two part
// categories and puts the rest behind More, and that is all (the views went beside the zoom, ModelViewStrip). Measured from the strip's real width before paint; the width each level took is
// kept, so a level comes back only once there is room for it again, never flickering.
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  CORNER_CARD_EVENT,
  STRIP_NAMED_EVENT,
  stripRoomBesideMenu,
  stripTakesGap,
} from '@liveworkspace/workbench/components/canvas/menu-join';
import { editorViewportOf } from '@liveworkspace/workbench/lib/editor-viewport';

const CARD = '[data-tour-id="palette"]';
export const STRIP_FOLD_MAX = 2;

/** The fold for a strip whose width at the current level is `width`, the widths each level took (`took`), and the
 *  `room` it has. Pure, for the tests. */
export function nextFold(
  level: number,
  width: number,
  took: readonly (number | undefined)[],
  room: number,
): number {
  if (width > room && level < STRIP_FOLD_MAX) return level + 1;
  const wider = took[level - 1];
  if (level > 0 && wider !== undefined && wider <= room) return level - 1;
  return level;
}

export function useStripFold(ref: RefObject<HTMLElement | null>, enabled: boolean): number {
  const [level, setLevel] = useState(0);
  // The strip's width at each level, glyphs alone, screen px.
  const took = useRef<(number | undefined)[]>([]);
  useLayoutEffect(() => {
    const card = ref.current?.closest<HTMLElement>(CARD);
    if (!enabled || !card || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      // Names showing: everything fits.
      if (!card.querySelector('[data-strip-glyphs]')) {
        took.current = [];
        if (level !== 0) setLevel(0);
        return;
      }
      const width = card.getBoundingClientRect().width;
      took.current[level] = width;
      const view = editorViewportOf(card);
      const menu = document.querySelector<HTMLElement>('[data-toolbar-menu]');
      const room = stripRoomBesideMenu(view.width, view.left, menu, stripTakesGap(card));
      const next = nextFold(level, width, took.current, room);
      if (next !== level) setLevel(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    const mo = new MutationObserver(measure);
    mo.observe(card, { attributes: true, subtree: true, attributeFilter: ['data-strip-glyphs'] });
    window.addEventListener(CORNER_CARD_EVENT, measure);
    window.addEventListener(STRIP_NAMED_EVENT, measure);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      mo.disconnect();
      window.removeEventListener(CORNER_CARD_EVENT, measure);
      window.removeEventListener(STRIP_NAMED_EVENT, measure);
      window.removeEventListener('resize', measure);
    };
  }, [ref, enabled, level]);
  return level;
}
