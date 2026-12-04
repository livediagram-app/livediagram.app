'use client';

// Pick an Element (liveworkspace/docs/specs/007-community/bug-reports.md "Pick an Element"): a clear layer over the
// page that outlines whatever is under the pointer and picks it on a click, or picks what is under a finger on a tap.
// A bar at the top centre names what to do, with Whole Screen and Cancel. Arrow Up grows the outline to the parent,
// Arrow Down steps back, Enter picks, Escape cancels. The layer, the outline and the bar wear BUG_REPORT_UI_ATTR, so
// they are never picked and never drawn.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@liveworkspace/ui';
import { BUG_REPORT_UI_ATTR, type CaptureTarget } from './capture';

const UI = { [BUG_REPORT_UI_ATTR]: '' };

/** The element under a point, below the picker's own layer and Report a Bug's UI. */
export function elementUnder(doc: Document, x: number, y: number): Element | null {
  for (const el of doc.elementsFromPoint(x, y)) {
    if (el.closest(`[${BUG_REPORT_UI_ATTR}]`)) continue;
    if (el === doc.documentElement || el === doc.body) return null;
    return el;
  }
  return null;
}

type Outline = { left: number; top: number; width: number; height: number };

const outlineOf = (el: Element): Outline => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

const isBoxless = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width === 0 || r.height === 0;
};

export function ElementPicker({
  onPick,
  onCancel,
  touch: touchFirst = false,
}: {
  onPick: (target: CaptureTarget) => void;
  onCancel: () => void;
  /** The device is touch first (a coarse pointer): the bar says Tap. */
  touch?: boolean;
}) {
  // The path the outline walked: the element under the pointer, then each parent Arrow Up added.
  const [path, setPath] = useState<Element[]>([]);
  const target = path.at(-1) ?? null;
  const [outline, setOutline] = useState<Outline | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [touch, setTouch] = useState(touchFirst);

  const point = useCallback((x: number, y: number) => {
    const el = elementUnder(document, x, y);
    setPath(el ? [el] : []);
    return el;
  }, []);

  useEffect(() => {
    setOutline(target ? outlineOf(target) : null);
  }, [target]);

  useEffect(() => {
    layer.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      } else if (e.key === 'ArrowUp' && target) {
        e.preventDefault();
        // A parent that draws no box of its own (display: contents, or a zero-size wrapper) would hide the
        // outline: step past it to the next one that does.
        let parent = target.parentElement;
        while (parent && parent !== document.body && isBoxless(parent))
          parent = parent.parentElement;
        if (parent && parent !== document.body && parent !== document.documentElement)
          setPath((p) => [...p, parent]);
      } else if (e.key === 'ArrowDown' && path.length > 1) {
        e.preventDefault();
        setPath((p) => p.slice(0, -1));
      } else if (e.key === 'Enter' && target && e.target === layer.current) {
        e.preventDefault();
        onPick(target);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [target, path.length, onPick, onCancel]);

  return createPortal(
    <div {...UI} className="fixed inset-0 z-[var(--z-toast)]">
      <div
        ref={layer}
        tabIndex={-1}
        role="application"
        aria-label="Pick the part of the page that shows the bug"
        aria-describedby="bug-report-picker-hint"
        data-testid="bug-report-picker-layer"
        className="absolute inset-0 cursor-crosshair outline-none"
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.pointerType === 'pen') point(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') setTouch(true);
        }}
        onPointerUp={(e) => {
          // A tap picks what is under the finger; nothing hovers on a touch screen.
          if (e.pointerType !== 'touch') return;
          const el = point(e.clientX, e.clientY);
          if (el) onPick(el);
        }}
        onClick={(e) => {
          if (touch && e.detail !== 0) return;
          const el = target ?? point(e.clientX, e.clientY);
          if (el) onPick(el);
        }}
      />
      {outline ? (
        <div
          aria-hidden
          data-testid="bug-report-picker-outline"
          className="pointer-events-none absolute rounded-[3px] bg-brand-500/10 shadow-[0_0_0_2px_var(--color-brand-500),0_0_0_5px_rgb(255_255_255/0.55)] transition-[left,top,width,height] duration-micro ease-out motion-reduce:transition-none dark:shadow-[0_0_0_2px_var(--color-brand-400),0_0_0_5px_rgb(15_23_42/0.6)]"
          style={outline}
        />
      ) : null}
      <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3 pt-[env(safe-area-inset-top,0px)]">
        <div
          role="toolbar"
          aria-label="Pick an Element"
          className="pointer-events-auto flex max-w-full animate-fade-in items-center gap-2 rounded-full border border-slate-200 bg-white/95 py-1.5 pl-4 pr-1.5 text-sm text-slate-700 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
        >
          <span id="bug-report-picker-hint" className="min-w-0 truncate">
            {touch
              ? 'Tap the part of the page that shows the bug'
              : 'Click the part of the page that shows the bug'}
          </span>
          <Button size="sm" variant="secondary" onClick={() => onPick('screen')}>
            Whole Screen
          </Button>
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
