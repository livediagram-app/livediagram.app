'use client';

// A popover from a model page's bottom-right cluster (docs/specs/032-model/model-pages.md "The viewport", "The print
// estimate"): Parts, View, Snap, Ask AI and the print estimate open their panels through the shared PopoverOrSheet,
// as every cluster popover does: hanging above the button with an arrow to it on a desktop, a drawer on a phone. Each
// wears an illustrated header (HeroDialogHeader); an optional footer stays in sight however far the body scrolls.
// Escape or a press outside closes it (the button's own press toggles it).
import { useId, type ReactNode } from 'react';
import { HERO_TOKEN_STYLE, HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';

export function ModelClusterPopover({
  anchor,
  art,
  title,
  subtitle,
  width = 320,
  footer,
  onClose,
  scrolls = true,
  children,
}: {
  // The button it hangs from: its own press toggles the popover.
  anchor: HTMLElement | null;
  art: HeroArt;
  title: string;
  subtitle: string;
  width?: number;
  footer?: ReactNode;
  onClose: (restoreFocus: boolean) => void;
  // False where the content scrolls itself (Ask AI's thread, which follows its newest answer): one scrollbar, not two.
  scrolls?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  if (!anchor) return null;
  return (
    <PopoverOrSheet anchor={anchor} name={title} width={width} onClose={() => onClose(false)}>
      {(sheet) => (
        <div
          data-model-popover=""
          // Floating UI: the canvas leaves its presses alone.
          data-floating-panel=""
          onPointerDown={(e) => e.stopPropagation()}
          style={HERO_TOKEN_STYLE}
          className={`flex min-h-0 flex-col ${sheet ? '' : 'max-h-[min(70vh,640px)]'}`}
        >
          <HeroDialogHeader
            art={art}
            titleId={titleId}
            title={title}
            subtitle={subtitle}
            onClose={() => onClose(true)}
            underHandle={sheet}
            className="gap-2.5 px-3!"
          />
          <div
            className={`min-h-0 flex-1 overflow-x-hidden p-3 ${scrolls ? 'overflow-y-auto' : 'flex flex-col overflow-y-hidden'}`}
          >
            {children}
          </div>
          {footer ? (
            <div className="shrink-0 border-t border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              {footer}
            </div>
          ) : null}
        </div>
      )}
    </PopoverOrSheet>
  );
}
