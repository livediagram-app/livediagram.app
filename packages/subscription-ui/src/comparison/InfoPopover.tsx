'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  Glyph,
  HINT_CARD_SURFACE,
  placeHint,
  Portal,
  POPOVER_VIEWPORT_MARGIN,
  useClickOutside,
  useEscape,
  type HintLayout,
} from '@liveworkspace/ui';
import type { ReactNode } from 'react';

const GAP = 8;

/**
 * A row's "what does this mean" button and the card it opens (subscription.md "What people see": each row explains
 * itself): the limit's illustration, its name and what it counts. A tap or a click pins the card open, so it works on
 * a touch screen; a mouse resting on the button shows it too. Escape, a press outside, or the button again closes it.
 * The card is the hover card's surface, portalled and placed against the button, so the comparison's scrolling never
 * clips it.
 */
export function InfoPopover({
  label,
  title,
  art,
  points,
}: {
  label: string;
  title: string;
  // A 280 by 120 drawing (limit-art.tsx).
  art: ReactNode;
  // What it counts, a few short points.
  points: readonly string[];
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [layout, setLayout] = useState<HintLayout | null>(null);
  const open = pinned || hovered;
  const close = () => {
    setPinned(false);
    setHovered(false);
  };

  useEscape(close, { enabled: open, capture: true, stopPropagation: true });
  useClickOutside(button, close, pinned, `[data-info-note="${id}"]`);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const trigger = button.current;
      const surface = note.current;
      if (!trigger || !surface) return;
      const box = surface.getBoundingClientRect();
      setLayout(
        placeHint({
          trigger: trigger.getBoundingClientRect(),
          surface: { width: box.width, height: box.height },
          viewport: { width: window.innerWidth, height: window.innerHeight },
          gap: GAP,
          margin: POPOVER_VIEWPORT_MARGIN,
          order: ['bottom', 'top', 'right', 'left'],
        }),
      );
    };
    place();
    // The comparison scrolls inside its dialog: the note follows its button, and a resize re-places it.
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      setLayout(null);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setPinned((was) => !was)}
        // A mouse only: a touch's own pointerenter would open it under the finger and the click then close it.
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        className={`touch-target relative flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 ${
          open
            ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-white'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
        }`}
      >
        <Glyph size={14} units={14} weight={1.4}>
          <circle cx="7" cy="7" r="5.6" />
          <path d="M7 6.4v3.4" />
          <circle cx="7" cy="4.3" r="0.4" fill="currentColor" />
        </Glyph>
      </button>
      {open ? (
        <Portal>
          <div
            ref={note}
            id={id}
            role="tooltip"
            data-info-note={id}
            className={`fixed z-[var(--z-toast)] w-80 max-w-[calc(100vw-1rem)] overflow-hidden p-1.5 ${HINT_CARD_SURFACE}`}
            style={
              layout
                ? { left: layout.left, top: layout.top }
                : { left: -9999, top: -9999, visibility: 'hidden' }
            }
          >
            {/* The explainers' frame (ToolExplainer): a soft brand wash and a faint dot grid behind the drawing. */}
            <div className="relative overflow-hidden rounded-lg bg-gradient-to-b from-brand-50 to-white dark:from-brand-500/10 dark:to-slate-900">
              <svg
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full text-brand-300/40 dark:text-brand-300/10"
              >
                <defs>
                  <pattern id={`${id}-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
                    <circle cx="1.5" cy="1.5" r="1" fill="currentColor" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#${id}-dots)`} />
              </svg>
              <div className="relative flex justify-center px-4 pb-1 pt-4 [&>svg]:h-[104px] [&>svg]:w-full">
                {art}
              </div>
            </div>
            <div className="px-2.5 pb-2 pt-2.5">
              <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">{title}</p>
              <ul className="mt-1.5 flex flex-col gap-1 text-xs leading-snug text-slate-600 dark:text-slate-300">
                {points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <span
                      aria-hidden
                      className="mt-[0.4em] size-1 shrink-0 rounded-full bg-brand-400 dark:bg-brand-300"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Portal>
      ) : null}
    </>
  );
}
