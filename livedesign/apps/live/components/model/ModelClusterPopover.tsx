'use client';

// A popover from a model page's bottom-right cluster (docs/specs/032-model/model-pages.md "The viewport", "The print
// estimate"): View and the print estimate open their panels as every cluster popover does, hanging above the button
// with an illustrated header (HeroDialogHeader) and an arrow down to it; on a phone each is a bottom sheet, the header
// running up under its grab handle. An optional footer stays in sight at the foot however far the body scrolls.
// Escape or a press outside closes it (the button's own press toggles it).
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { HERO_TOKEN_STYLE, HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { useClickOutside, useEscape, Portal } from '@livedesign/ui';
import { BottomSheet } from '@liveworkspace/workbench/components/primitives/BottomSheet';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';

const EDGE = 8;
const GAP = 12;

export function ModelClusterPopover({
  anchor,
  anchorSelector,
  art,
  title,
  subtitle,
  width = 320,
  footer,
  onClose,
  children,
}: {
  // The button it hangs from, and a selector for it: its own press toggles the popover, so this one ignores it, while a
  // press on the cluster's other buttons closes it (one popover at a time).
  anchor: HTMLElement | null;
  anchorSelector: string;
  art: HeroArt;
  title: string;
  subtitle: string;
  width?: number;
  footer?: ReactNode;
  onClose: (restoreFocus: boolean) => void;
  children: ReactNode;
}) {
  const phone = useIsMobileViewport();
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; bottom: number; arrow: number } | null>(null);
  useLayoutEffect(() => {
    if (phone || !anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const left = Math.max(EDGE, Math.min(r.right - width, window.innerWidth - width - EDGE));
      setAt({
        left,
        bottom: window.innerHeight - r.top + GAP,
        arrow: Math.max(16, Math.min(width - 16, r.left + r.width / 2 - left)),
      });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor, phone, width]);
  useClickOutside(box, () => onClose(false), true, anchorSelector);
  useEscape(() => onClose(true), { capture: true, stopPropagation: true });

  const header = (
    <HeroDialogHeader
      art={art}
      titleId={titleId}
      title={title}
      subtitle={subtitle}
      onClose={() => onClose(true)}
      underHandle={phone}
      className="gap-2.5 px-3!"
    />
  );
  const foot = footer ? (
    <div className="shrink-0 border-t border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      {footer}
    </div>
  ) : null;

  if (phone)
    return (
      <BottomSheet
        ref={box}
        role="dialog"
        aria-labelledby={titleId}
        data-model-popover=""
        onClose={() => onClose(false)}
        zClassName="z-[var(--z-overlay)]"
        onPointerDown={(e) => e.stopPropagation()}
        flush
      >
        <div style={HERO_TOKEN_STYLE} className="flex min-h-0 flex-col">
          {header}
          <div className="min-h-0 flex-1 p-3">{children}</div>
          {foot ? <div className="sticky bottom-0">{foot}</div> : null}
        </div>
      </BottomSheet>
    );
  return (
    <Portal>
      <div
        ref={box}
        role="dialog"
        aria-labelledby={titleId}
        data-model-popover=""
        // Floating UI: the canvas leaves its presses alone.
        data-floating-panel=""
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          ...HERO_TOKEN_STYLE,
          left: at?.left ?? -9999,
          bottom: at?.bottom ?? 0,
          width,
          maxHeight: `calc(100vh - ${(at?.bottom ?? 0) + 72}px)`,
        }}
        className="fixed z-[var(--z-canvas-modal)] flex animate-fade-in flex-col rounded-lg border border-slate-200 bg-white shadow-lg shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:shadow-slate-950/40"
      >
        {/* The arrow down to its button. */}
        <div
          aria-hidden
          style={{ left: (at?.arrow ?? 0) - 7 }}
          className="absolute -bottom-[7px] h-3.5 w-3.5 rotate-45 rounded-br-sm border-b border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        />
        {header}
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3">{children}</div>
        {foot ? <div className="relative overflow-hidden rounded-b-lg">{foot}</div> : null}
      </div>
    </Portal>
  );
}
