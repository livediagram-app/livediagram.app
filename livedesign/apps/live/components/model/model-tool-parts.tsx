'use client';

// The 3D tools' buttons and menus (docs/specs/032-model/model-pages.md "The 3D tools"), shared by the palette strip
// (ModelTools) and the bar over the selected parts (ModelSelectionToolbar).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Portal, Tooltip } from '@livedesign/ui';

const BUTTON =
  'relative flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium cursor-pointer disabled:cursor-default disabled:opacity-40';
// A named button shows its glyph alone while the strip has no room for the names (data-strip-glyphs, useBarLabels).
const GLYPHS_ALONE = '[[data-strip-glyphs]_&]:w-9 [[data-strip-glyphs]_&]:px-0';
const OFF =
  'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white disabled:hover:bg-transparent';
const ON = 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200';

export function ToolButton({
  label,
  shortcut,
  on = false,
  disabled = false,
  wide,
  onClick,
  children,
  buttonRef,
  expanded,
}: {
  label: string;
  shortcut?: string;
  on?: boolean;
  disabled?: boolean;
  // Its name beside its glyph.
  wide?: string;
  onClick: () => void;
  children: ReactNode;
  buttonRef?: (el: HTMLButtonElement | null) => void;
  expanded?: boolean;
}) {
  const name = shortcut ? `${label} (${shortcut})` : label;
  return (
    <Tooltip label={name}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={name}
        aria-pressed={expanded === undefined ? on : undefined}
        aria-haspopup={expanded === undefined ? undefined : 'menu'}
        aria-expanded={expanded}
        disabled={disabled}
        onClick={onClick}
        className={`${BUTTON} ${wide ? GLYPHS_ALONE : 'w-9 px-0'} ${on ? ON : OFF}`}
      >
        {children}
        {wide ? (
          <span className="whitespace-nowrap [[data-strip-glyphs]_&]:hidden">{wide}</span>
        ) : null}
      </button>
    </Tooltip>
  );
}

/** A tools menu: a button opening its panel under it (above it in a phone's row), closed by a pick, a press outside
 *  or Escape. `open` from outside opens it (a key). */
export function ToolMenu({
  label,
  shortcut,
  glyph,
  wide,
  disabled,
  width = 260,
  openSignal,
  up = false,
  trigger,
  panelRole = 'menu',
  children,
}: {
  // A menu of items (the default), or a dialog of fields and figures (the print estimate).
  panelRole?: 'menu' | 'dialog';
  // A button of its own in place of the palette's (the View button in the zoom cluster, the plate's button).
  trigger?: (button: {
    ref: (el: HTMLButtonElement | null) => void;
    open: boolean;
    toggle: () => void;
  }) => ReactNode;
  label: string;
  shortcut?: string;
  glyph: ReactNode;
  wide?: string;
  disabled?: boolean;
  width?: number;
  openSignal?: number;
  up?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  // A key asked for this menu (M, L): it opens, once per ask.
  const [heard, setHeard] = useState(openSignal);
  if (heard !== openSignal) {
    setHeard(openSignal);
    if (openSignal) setOpen(true);
  }
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const r = button.current.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(window.innerWidth - width - 8, r.left + r.width / 2 - width / 2),
    );
    setAt({ left, top: up ? r.top - 8 : r.bottom + 8 });
  }, [open, width, up]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    // The first item takes the focus, so the arrows and Enter work at once.
    requestAnimationFrame(() =>
      panel.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(),
    );
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [open]);
  const close = () => setOpen(false);
  // The button, held as state (a trigger of its own gets the setter, never a ref to write during render), and kept in
  // the ref the effects read.
  const [anchor, own] = useState<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    button.current = anchor;
  }, [anchor]);
  return (
    <>
      {trigger ? (
        trigger({ ref: own, open, toggle: () => setOpen((o) => !o) })
      ) : (
        <ToolButton
          label={label}
          shortcut={shortcut}
          wide={wide}
          disabled={disabled}
          expanded={open}
          on={open}
          buttonRef={own}
          onClick={() => setOpen((o) => !o)}
        >
          {glyph}
        </ToolButton>
      )}
      {open && at ? (
        <Portal>
          <div
            ref={panel}
            role={panelRole}
            aria-label={label}
            data-floating-panel=""
            data-model-menu=""
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
              const items = [
                ...(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
              ];
              const i = items.indexOf(document.activeElement as HTMLElement);
              items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
              e.preventDefault();
            }}
            className="fixed z-[60] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            style={{
              left: at.left,
              top: at.top,
              width,
              // Never past the window: a long menu (Handles, folded) scrolls.
              maxHeight: up ? at.top - 8 : window.innerHeight - at.top - 8,
              overflowY: 'auto',
              transform: up ? 'translateY(-100%)' : undefined,
            }}
          >
            {children(close)}
          </div>
        </Portal>
      ) : null}
    </>
  );
}

export function Item({
  glyph,
  name,
  line,
  shortcut,
  checked,
  disabled = false,
  onPick,
}: {
  glyph?: ReactNode;
  name: string;
  line?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={checked}
      disabled={disabled}
      onClick={onPick}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm text-slate-700 outline-none disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent hover:bg-slate-50 focus-visible:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
    >
      {glyph ? (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {glyph}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{name}</span>
        {line ? (
          <span className="block text-xs text-slate-500 dark:text-slate-400">{line}</span>
        ) : null}
      </span>
      {shortcut ? (
        <kbd className="text-xs text-slate-500 dark:text-slate-400">{shortcut}</kbd>
      ) : null}
      {checked ? <span className="text-brand-700 dark:text-brand-300">✓</span> : null}
    </button>
  );
}

export const Heading = ({ children }: { children: ReactNode }) => (
  <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
    {children}
  </p>
);
