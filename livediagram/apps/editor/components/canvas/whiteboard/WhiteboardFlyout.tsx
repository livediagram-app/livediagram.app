'use client';

import { isComposingKey } from '@liveworkspace/ui';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Tooltip, Portal } from '@livediagram/ui';
import { cssZoomOf, toSurfacePx } from '@liveworkspace/workbench/lib/ui-scale';

const VIEWPORT_MARGIN_PX = 12;
// How close the tip may come to a corner of the card (its rounding is 12px).
const TIP_INSET_PX = 14;

// The flyout's tip: a small rotated square on the edge facing its opener, with the card's own
// border on its two outer sides, so it reads as part of the card pointing at the button.
function FlyoutTip({
  edge,
  offset,
}: {
  edge: 'top' | 'bottom';
  // Along the edge, in px from the card's left edge.
  offset: number;
}) {
  const place = edge === 'top' ? '-top-[6px] border-l border-t' : '-bottom-[6px] border-b border-r';
  // Centred on the offset: the square is 10px.
  const at = offset - 5;
  return (
    <span
      aria-hidden
      data-flyout-tip={edge}
      style={{ left: at }}
      className={`pointer-events-none absolute h-2.5 w-2.5 rotate-45 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${place}`}
    />
  );
}

// A flyout off the dock (docs/specs/023-draw-mode/draw-mode.md "What a whiteboard shows", "Where
// the dock sits"): on the board side of the dock (below a dock at the top, above one at the
// bottom), a gap away, centred on its opener and kept inside the viewport; its tip on the edge
// facing the dock, over the opener. Pure, from screen rects and the flyout's layout size.
export function offDock(
  dock: { top: number; bottom: number },
  opener: { left: number; width: number },
  flyout: { offsetWidth: number; offsetHeight: number },
  below: boolean,
  viewport: { width: number } = { width: window.innerWidth },
): { left: number; top: number; tipLeft: number } {
  const centre = opener.left + opener.width / 2;
  const left = Math.max(
    VIEWPORT_MARGIN_PX,
    Math.min(
      centre - flyout.offsetWidth / 2,
      viewport.width - VIEWPORT_MARGIN_PX - flyout.offsetWidth,
    ),
  );
  const top = below
    ? dock.bottom + OFF_DOCK_GAP_PX
    : dock.top - OFF_DOCK_GAP_PX - flyout.offsetHeight;
  const tipLeft = Math.max(
    TIP_INSET_PX,
    Math.min(centre - left, flyout.offsetWidth - TIP_INSET_PX),
  );
  return { left, top, tipLeft };
}

// The gap between the dock and a flyout off it.
const OFF_DOCK_GAP_PX = 8;

type FlyoutPlacement = 'below' | 'above';

type Place = {
  left: number;
  top: number;
  // The card's zoom: its opener's.
  zoom: number;
  tip: { edge: 'top' | 'bottom'; offset: number };
};

// The zoom a flyout draws at: its opener's (the dock at the toolbar UI scale, a marker tile wherever it sits),
// read from the browser, or `fallback` (the dock's own scale) where the browser cannot say.
export function flyoutZoom(opener: Element, fallback: number): number {
  return cssZoomOf(opener) ?? fallback;
}

// The card at a zoom: zoomed, and no wider than the window less its margins once zoomed. Inside a zoomed box `vw`
// and `rem` are zoomed too, so the window's width is divided back out; a percentage would not do, since the root
// sizes to the card's content and ignores it. Nothing at 1 (the class's own max-width applies).
export function flyoutCardStyle(zoom: number): { zoom: string; maxWidth: string } | undefined {
  return zoom === 1
    ? undefined
    : { zoom: String(zoom), maxWidth: `min(20rem, calc((100vw - 1.5rem) / ${zoom}))` };
}

// A Draw tool's settings (a pen, the eraser, Shapes, a slot's menu, Settings). Always portalled
// and placed in screen px from its opener, escaping the dock's scroll clip: off the dock's board
// side. Its card draws at its opener's zoom, so at every toolbar UI scale its tiles match the bar's
// (docs/specs/007-editor/ui-scale.md); the unzoomed root it sits in is what is placed and kept in
// the window, so the clamp works in screen px. The dock never moves for it. Focus
// moves into it on open; Escape closes it and hands focus back to its opener; a press outside
// closes it without stealing focus.
export function WhiteboardFlyout({
  id,
  label,
  anchor,
  placement,
  revision,
  onClose,
  onPointerEnter,
  onPointerLeave,
  takeFocus = true,
  restoreFocus = false,
  hideTitle = false,
  scope = '[data-whiteboard-dock]',
  scale = 1,
  children,
}: {
  id: string;
  label: string;
  // The opener's data-dock-item: the flyout is placed against it and points at it.
  anchor: string;
  placement: FlyoutPlacement;
  // Changes when the opener moves under an open flyout (the dock's groups scrolled): placed again.
  revision?: number;
  onClose: (returnFocus: boolean) => void;
  // A hover-opened flyout stays while the pointer is over it.
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  // False for a flyout the pointer opened: hovering never moves the keyboard focus (the Shapes
  // flyout's field is the one exception).
  takeFocus?: boolean;
  // On closing, give the focus back to the board when it is still in the flyout or nowhere: a
  // hover-opened Shapes flyout took it without being asked.
  restoreFocus?: boolean;
  // A flyout whose sections carry their own headings shows no title (it keeps
  // `label` as its accessible name).
  hideTitle?: boolean;
  // The toolbar its opener sits in: the whiteboard dock, or a logo page's toolbars.
  scope?: string;
  // The zoom the opener's surface is drawn at (the dock's toolbar UI scale), for a browser without
  // `currentCSSZoom`.
  scale?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Where it sits, in viewport px, and where its tip points; null until measured (hidden for that
  // one frame rather than flashing at the corner). Layout sizes, not the bounding rect: the pop-in
  // starts at scale(0).
  const [place, setPlace] = useState<Place | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    const card = cardRef.current;
    const wrapEl = document.querySelector<HTMLElement>(scope);
    const opener = wrapEl?.querySelector<HTMLElement>(`[data-dock-item="${anchor}"]`);
    if (!node || !card || !wrapEl || !opener) return;
    // The card takes its opener's zoom before it is measured, since its size depends on it; the render this
    // placing causes writes the same value.
    const zoom = flyoutZoom(opener, scale);
    Object.assign(card.style, flyoutCardStyle(zoom) ?? { zoom: '', maxWidth: '' });
    const wrap = wrapEl.getBoundingClientRect();
    const btn = opener.getBoundingClientRect();
    const below = placement === 'below';
    // The root is unzoomed, so its layout size is the zoomed card's size in screen px.
    const at = offDock(wrap, btn, node, below);
    setPlace({
      left: at.left,
      top: at.top,
      zoom,
      tip: { edge: below ? 'top' : 'bottom', offset: toSurfacePx(at.tipLeft, zoom) },
    });
  }, [anchor, placement, revision, scope, scale]);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const restoreRef = useRef(restoreFocus);
  useEffect(() => {
    restoreRef.current = restoreFocus;
  });

  // The focus moves in once the flyout is placed: it is hidden for its first, unmeasured frame, and a
  // browser will not focus a hidden element, which would leave the focus (and so Escape) on the
  // opener. Once only: a re-place (`revision`) keeps the focus where the user has taken it.
  const placed = place !== null;
  useEffect(() => {
    if (!placed || !takeFocus) return;
    const node = ref.current;
    // A field first (More shapes opens typing), then the choice in force, then the first button.
    const initial =
      node?.querySelector<HTMLElement>('input') ??
      node?.querySelector<HTMLElement>('[aria-pressed="true"]') ??
      node?.querySelector<HTMLElement>('button');
    initial?.focus({ preventScroll: true });
  }, [placed, takeFocus]);

  useEffect(() => {
    const node = ref.current;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target || node?.contains(target)) return;
      // The opener toggles the flyout itself; closing here as well would
      // reopen it on the same press.
      if ((target as Element).closest?.(`[aria-controls="${id}"]`)) return;
      // A menu the flyout opened (a portal, such as a custom colour's Remove) is the flyout's own.
      if ((target as Element).closest?.('[data-flyout-child]')) return;
      onCloseRef.current(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      if (!restoreRef.current || !takeFocus) return;
      const now = document.activeElement as HTMLElement | null;
      if (now && now !== document.body && !node?.contains(now)) return;
      now?.blur?.();
    };
  }, [id, takeFocus]);

  return (
    <Portal>
      <div
        ref={ref}
        id={id}
        role="group"
        aria-label={label}
        data-floating-panel=""
        data-side={placement}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          if (isComposingKey(e)) return;
          onClose(true);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerEnter={(e) => (e.pointerType !== 'touch' ? onPointerEnter?.() : undefined)}
        onPointerLeave={(e) => (e.pointerType !== 'touch' ? onPointerLeave?.() : undefined)}
        style={{
          left: place?.left ?? 0,
          top: place?.top ?? 0,
          visibility: place ? undefined : 'hidden',
        }}
        className="pointer-events-auto fixed z-[var(--z-popover)] w-max max-w-[calc(100vw-1.5rem)]"
      >
        <div
          ref={cardRef}
          data-flyout-card=""
          style={flyoutCardStyle(place?.zoom ?? scale)}
          className="relative max-w-[min(20rem,calc(100vw-1.5rem))] animate-pop-in rounded-xl border border-slate-200 bg-white p-3 shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
        >
          {/* The tip points at the button that opened it, wherever the card sits. */}
          {place ? <FlyoutTip edge={place.tip.edge} offset={place.tip.offset} /> : null}
          {hideTitle ? null : <FlyoutHeading className="mb-2">{label}</FlyoutHeading>}
          {children}
        </div>
      </div>
    </Portal>
  );
}

// A row of choices in a flyout. `selected` drives aria-pressed and the ring.
export function FlyoutOption({
  label,
  selected,
  onPick,
  children,
  wide = false,
  shortcut,
}: {
  label: string;
  selected: boolean;
  onPick: () => void;
  children: ReactNode;
  wide?: boolean;
  // The key that picks this option from anywhere on the board.
  shortcut?: string;
}) {
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      aria-keyshortcuts={shortcut}
      onClick={onPick}
      className={`relative flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg text-sm text-slate-700 transition focus-visible:outline-2 focus-visible:outline-brand-500 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 ${wide ? 'px-3' : 'w-10'} ${selected ? 'bg-brand-50 ring-2 ring-brand-500 dark:bg-brand-500/15' : ''}`}
    >
      {children}
      {shortcut ? (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0.5 right-1 text-[8px] font-medium uppercase leading-none text-slate-500 pointer-coarse:hidden dark:text-slate-400"
        >
          {shortcut}
        </span>
      ) : null}
    </button>
  );
  // A wide option writes its name beside its glyph, so it needs no tooltip; a glyph-only one keeps it.
  return wide ? button : <Tooltip label={label}>{button}</Tooltip>;
}

// The flyouts' small-capitals heading: a flyout's title, or a section's.
export function FlyoutHeading({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      data-flyout-heading=""
      className={`text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 ${className}`}
    >
      {children}
    </p>
  );
}
