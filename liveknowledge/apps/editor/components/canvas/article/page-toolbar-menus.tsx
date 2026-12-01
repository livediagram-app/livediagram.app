'use client';

// The page toolbar's menus and popovers (docs/specs/007-editor/article-pages.md "The page
// toolbar"): Style, Align, Insert, the frame the colours open in, the link field, and the toolbar's
// divider and button. Each menu opens under its button, keeps the writing's caret (buttons never take
// focus; the link field does and hands it back), and closes on a choice, Escape or an outside press.
import { isComposingKey } from '@liveworkspace/ui';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  ChevronDownIcon,
  HoverCard,
  Tooltip,
  useClickOutside,
  useEscape,
  Portal,
} from '@liveknowledge/ui';
import { keyLabel } from '@liveworkspace/workbench/lib/key-label';
import {
  TOOLBAR_CONTROL_PRESSED,
  TOOLBAR_CONTROL_REST,
  TOOLBAR_DIVIDER,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';

/** A popover hung under `anchor`, in the page toolbar's keep-active zone. */
export function ToolbarPopover({
  anchor,
  onClose,
  children,
  label,
  width,
  menu = false,
}: {
  // The toolbar button (its data-anchor) the popover hangs under.
  anchor: string;
  // Holding a menu (its own role="menu"): the popover is only its frame. Else a small dialog (the
  // colours, the link field).
  menu?: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
  width?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = document.querySelector(`[data-page-toolbar] [data-anchor="${anchor}"]`);
    if (!el) return;
    const a = el.getBoundingClientRect();
    const w = box.current?.offsetWidth ?? width ?? 200;
    setPos({
      left: Math.max(8, Math.min(a.left, window.innerWidth - w - 8)),
      top: a.bottom + 6,
    });
  }, [anchor, width]);
  useClickOutside(box, () => onClose(), true, '[data-page-toolbar]');
  useEscape(() => onClose(), { capture: true, stopPropagation: true });
  return (
    <Portal>
      <div
        ref={box}
        role={menu ? 'presentation' : 'dialog'}
        aria-label={menu ? undefined : label}
        data-article-keep-active=""
        onMouseDown={(e) => {
          // A press in the popover keeps the writing's caret (the link field excepted).
          if (!(e.target as HTMLElement).closest('input')) e.preventDefault();
        }}
        className="fixed z-[var(--z-overlay)] animate-fade-in rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
        style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width }}
      >
        {children}
      </div>
    </Portal>
  );
}

/** One row of a toolbar menu: an item drawn as what it does. */
export function MenuRow({
  selected,
  onPick,
  children,
  label,
}: {
  selected?: boolean;
  onPick: () => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected ?? false}
      aria-label={label}
      onClick={onPick}
      className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-200 dark:hover:bg-slate-800 ${
        selected ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : ''
      }`}
    >
      {children}
    </button>
  );
}

/** The link field: an address, Enter to set it, Remove to take it off. */
export function LinkField({
  initial,
  onApply,
  onRemove,
  onCancel,
}: {
  initial: string;
  onApply: (href: string) => void;
  onRemove: (() => void) | null;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  // A bare domain is an https address; mailto and http(s) are kept as typed.
  const normalised = (raw: string) => {
    const t = raw.trim();
    if (!t) return '';
    if (/^(https?:\/\/|mailto:)/i.test(t)) return t;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return `mailto:${t}`;
    return `https://${t}`;
  };
  return (
    <form
      className="flex items-center gap-1.5 p-1"
      onSubmit={(e) => {
        e.preventDefault();
        const href = normalised(value);
        if (href) onApply(href);
        else onCancel();
      }}
    >
      <input
        ref={input}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }}
        placeholder="Paste or type a link"
        aria-label="Link address"
        className="h-8 w-64 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      />
      <button
        type="submit"
        className="h-8 rounded-md bg-brand-700 px-3 text-xs font-semibold text-white transition hover:bg-brand-800 dark:bg-brand-600"
      >
        Apply
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="h-8 rounded-md px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Remove
        </button>
      ) : null}
    </form>
  );
}

// The toolbar's own controls: a divider between its groups, and a button with its tooltip (its name and
// keys, and why it is unavailable while disabled), pressed or opening a menu.
export function Divider() {
  return <span aria-hidden className={TOOLBAR_DIVIDER} />;
}

export function Button({
  label,
  description,
  keys,
  pressed,
  menu,
  expanded,
  disabled,
  popup = 'menu',
  onPress,
  anchor,
  why,
  children,
}: {
  label: string;
  // One line under the name in its hover card.
  description?: string;
  disabled?: boolean;
  // Why it is unavailable, shown in its hover card while disabled.
  why?: string;
  // What its menu opens: a menu, or a small dialog (the colours).
  popup?: 'menu' | 'dialog';
  keys?: string;
  pressed?: boolean;
  // Opens a menu (a small chevron says so), open while `expanded`.
  menu?: boolean;
  expanded?: boolean;
  onPress: () => void;
  // The name a popover finds this button by, to hang under it.
  anchor?: string;
  children: ReactNode;
}) {
  const name = keys ? `${label} (${keyLabel(keys)})` : label;
  // A bold title and one line (docs/specs/030-knowledgebase/page-surface.md "The formatting bar"); why it is
  // unavailable takes the line's place while it is.
  const line = disabled && why ? why : description;
  const hint = (child: ReactElement) =>
    line ? (
      <HoverCard title={name} description={line}>
        {child}
      </HoverCard>
    ) : (
      <Tooltip label={name}>{child}</Tooltip>
    );
  return hint(
    <button
      data-anchor={anchor}
      type="button"
      aria-label={name}
      aria-pressed={menu ? undefined : pressed}
      aria-haspopup={menu ? popup : undefined}
      aria-expanded={menu ? (expanded ?? false) : undefined}
      disabled={disabled}
      onClick={onPress}
      className={`relative flex h-9 shrink-0 cursor-pointer touch-target-packed items-center justify-center gap-1 rounded-md transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-35 ${
        menu ? 'px-2' : 'w-9'
      } ${pressed || expanded ? TOOLBAR_CONTROL_PRESSED : TOOLBAR_CONTROL_REST}`}
    >
      {children}
      {menu ? <ChevronDownIcon className="shrink-0" /> : null}
    </button>,
  );
}
