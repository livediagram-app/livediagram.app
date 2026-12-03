'use client';

// A small panel anchored to the control that opened it (Add Field, for one), portal-rendered so a scrolling dialog body or a narrow column never clips or squeezes it. It opens under
// its anchor, left-aligned, or above it when there is not room below, clamped on-screen. The side is chosen once:
// as its content grows (a form growing a field) it grows away from the anchor, scrolling past the room it has, and
// never flips; it follows the anchor as the page scrolls or resizes, or the anchor itself grows. Sits above the modal layer,
// so it can open from inside a dialog: the dialog closes only on a press that starts on its own backdrop, so a
// press in here never closes it. Escape (taken before the dialog's own) and a press outside close it; opening
// focuses its first control and closing hands focus back to the anchor. With `pointer`, it draws its own surface and a
// small arrow on the side facing the anchor, aimed at the anchor's middle, so it reads as coming out of that control;
// with `scrim`, a dim layer behind it sets it apart from everything else.
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Portal, useClickOutside } from '@liveworkspace/ui';
import { announceToastFloorChange } from '@liveworkspace/ui/toast';
import { voiceInputListening } from '@liveworkspace/ui/voice-input';
import { VIEWPORT_EDGE_MARGIN as EDGE } from '../../lib/clamp-to-viewport';
import { usePopoverLayer } from './popover-stack';

const GAP = 6; // space between the anchor and the panel (a pointer's arrow, half of it showing, fills it)
const ARROW = 12; // a pointer arrow's square, before its quarter turn
const ARROW_INSET = 16; // how near a corner of the panel the arrow may sit

// Where a pointer's arrow sits across the screen: at the anchor's middle, kept within the panel clear of its rounded
// corners.
export function pointerX(
  anchor: { left: number; right: number },
  panelLeft: number,
  panelWidth: number,
): number {
  const mid = (anchor.left + anchor.right) / 2;
  return Math.max(panelLeft + ARROW_INSET, Math.min(mid, panelLeft + panelWidth - ARROW_INSET));
}
// The least room a panel takes on its side, however little the window leaves it (an on-screen keyboard that shrinks
// the window must not squeeze it to nothing: useFloatingKeyboardAvoidance moves it into view instead).
export const MIN_ROOM_PX = 160;
const FOCUSABLE =
  'input, select, textarea, button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type AnchoredSide = 'below' | 'above';
export type AnchoredAlign = 'start' | 'end';

export type AnchoredPlace = {
  left: number;
  side: AnchoredSide;
  // The edge held to the anchor: `top` below it, `bottom` (from the viewport's bottom) above it, so the panel grows
  // away from the anchor as its content grows, and never jumps.
  top?: number;
  bottom?: number;
  // The room on that side; past it the panel scrolls.
  maxHeight: number;
};

// Where the panel goes. Its side is chosen once, when it opens (`side` absent): under the anchor, or above it when
// only above has room for it; after that the side is kept (`side` given), whatever the panel grows to, so picking
// something that adds a row never flips it across the anchor. `align`: the panel's left edge on the anchor's (start,
// the default), or its right edge on the anchor's (end: an anchor at a field's right end, so the panel stays over the
// field rather than past its dialog). The left edge is clamped on-screen. `prefer` is the side tried first: below (the
// default), or above for a panel that would cover what its anchor acts on (the selection toolbar's Facing dial sits
// over the piece it turns; the owner, 2026-11-30), falling to the other side only when it has no room.
export function placeAnchored(
  anchor: { left: number; right?: number; top: number; bottom: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  side?: AnchoredSide,
  align: AnchoredAlign = 'start',
  prefer: AnchoredSide = 'below',
): AnchoredPlace {
  const start = align === 'end' ? (anchor.right ?? anchor.left) - size.width : anchor.left;
  const left = Math.max(EDGE, Math.min(start, viewport.width - size.width - EDGE));
  const roomBelow = viewport.height - (anchor.bottom + GAP) - EDGE;
  const roomAbove = anchor.top - GAP - EDGE;
  const chosen: AnchoredSide =
    side ??
    (prefer === 'above'
      ? roomAbove >= size.height || roomAbove >= roomBelow
        ? 'above'
        : 'below'
      : roomBelow >= size.height || roomBelow >= roomAbove
        ? 'below'
        : 'above');
  const floor = Math.min(size.height, MIN_ROOM_PX);
  return chosen === 'below'
    ? { left, side: chosen, top: anchor.bottom + GAP, maxHeight: Math.max(floor, roomBelow) }
    : {
        left,
        side: chosen,
        bottom: viewport.height - (anchor.top - GAP),
        maxHeight: Math.max(floor, roomAbove),
      };
}

// Beside a host panel instead (a menu narrower than what it opens): to its right, level with the
// anchor, else to its left when the right has no room; the top is clamped on-screen.
export function placeBeside(
  anchor: { top: number },
  host: { left: number; right: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): AnchoredPlace {
  const right = host.right + GAP;
  const left =
    right + size.width <= viewport.width - EDGE
      ? right
      : Math.max(EDGE, host.left - GAP - size.width);
  const top = Math.max(EDGE, Math.min(anchor.top, viewport.height - EDGE - size.height));
  return { left, side: 'below', top, maxHeight: Math.max(0, viewport.height - top - EDGE) };
}

export function AnchoredPopover({
  anchor,
  name,
  width,
  onClose,
  onEscape,
  passEscape,
  beside,
  keepOpenWithin,
  initialFocus = 'first',
  preventScroll = false,
  pointer = false,
  scrim = false,
  align = 'start',
  prefer = 'below',
  layer = 'popover',
  hidden = false,
  children,
}: {
  anchor: HTMLElement;
  // The panel's accessible name.
  name: string;
  width: number;
  onClose: () => void;
  // Escape asked first: true when it was taken (a drill-down went back a level), the panel then staying open.
  onEscape?: () => boolean;
  // Escape left alone (not taken, not stopped) while true: a modal dialog opened from inside this panel hears it.
  passEscape?: () => boolean;
  // Open beside this panel rather than under the anchor (placeBeside).
  beside?: HTMLElement | null;
  // A press inside what this selector matches (a menu's flyout, a picker it opened, portalled elsewhere) is not a
  // press outside.
  keepOpenWithin?: string;
  // What opening focuses: its first control (the default), or the panel itself, so a touch screen opens one whose
  // first control is a text field without raising a keyboard, focus still inside it; or nothing, for a list a
  // field drives as it is typed in (a combobox), focus staying in the field.
  initialFocus?: 'first' | 'panel' | 'none';
  // Move the focus in on opening, and back to the anchor on closing, without scrolling anything: an anchor inside a
  // sideways-scrolling row (a board header's widgets) keeps the row where the person left it.
  preventScroll?: boolean;
  // Draw the popover surface and an arrow pointing at the anchor (placement under or above it only).
  pointer?: boolean;
  // Dim everything behind it (its dialog too), so it stands out; a press on the dim layer is a press outside.
  scrim?: boolean;
  // Which edge lines up with the anchor's (placeAnchored): the left (start) or the right (end).
  align?: AnchoredAlign;
  // The side tried first (placeAnchored): below unless it would cover what the anchor acts on.
  prefer?: AnchoredSide;
  // The layer it draws at: over modals (the default), or with them ('modal'), so a dialog it opens draws over it.
  layer?: 'popover' | 'modal';
  // Open but out of sight (`visibility: hidden`: no press, no focus, still laid out so what it anchors stays put), for a
  // host that steps aside while its tool works on the canvas (PopoverOrSheet `hidden`).
  hidden?: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<AnchoredPlace | null>(null);
  // The arrow's centre across the screen, aimed at the anchor's middle and kept clear of the panel's corners.
  const [arrowX, setArrowX] = useState<number | null>(null);
  // The side chosen on opening, kept from then on.
  const side = useRef<AnchoredSide | undefined>(undefined);
  const close = () => {
    onClose();
    anchor.focus({ preventScroll });
  };
  const closeRef = useRef(close);
  const escapeRef = useRef(onEscape);
  const passRef = useRef(passEscape);
  useEffect(() => {
    closeRef.current = close;
    escapeRef.current = onEscape;
    passRef.current = passEscape;
  });

  useLayoutEffect(() => {
    const place = () => {
      const node = panel.current;
      if (!node) return;
      const w = Math.min(width, window.innerWidth - 2 * EDGE);
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      const size = { width: w, height: node.scrollHeight };
      const next = beside
        ? placeBeside(
            anchor.getBoundingClientRect(),
            beside.getBoundingClientRect(),
            size,
            viewport,
          )
        : placeAnchored(
            anchor.getBoundingClientRect(),
            size,
            viewport,
            side.current,
            align,
            prefer,
          );
      side.current = next.side;
      setPos(next);
      if (pointer && !beside) setArrowX(pointerX(anchor.getBoundingClientRect(), next.left, w));
    };
    place();
    const grow = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (panel.current) grow?.observe(panel.current);
    // The anchor growing (a chip field wrapping to a second row) moves the panel with it.
    grow?.observe(anchor);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      grow?.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor, width, beside, pointer, align, prefer]);

  // The focus moves in once, as the panel opens.
  const focusOnOpen = useEffectEvent(() => {
    if (initialFocus === 'none') return;
    if (initialFocus === 'panel') panel.current?.focus({ preventScroll });
    else panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll });
  });
  useEffect(() => focusOnOpen(), []);

  // Escape closes this panel only, before the dialog's own Escape, and only while it is the top popover
  // (popover-stack.ts): a popover it opened (a colour picker, a ConfirmPopover) takes Escape first, and this one
  // stays. A listening microphone inside keeps its Escape (it stops listening only: voice-input.md "Stopping").
  const { withinAbove } = usePopoverLayer(panel, (e) => {
    if (e.key !== 'Escape' || passRef.current?.() || voiceInputListening()) return;
    e.stopPropagation();
    e.preventDefault();
    if (escapeRef.current?.()) return;
    closeRef.current();
  });
  // A press outside closes it; a press on the anchor is the anchor's own toggle, and one in a popover it opened
  // (a picker, a ConfirmPopover) is that popover's.
  useClickOutside(panel, (e) => {
    if (withinAbove(e.target)) return;
    // The scrim closes it on its own click (below): closing on the press would take the scrim away before the click,
    // and a tap's click would land on the control under it (the anchor, opening it again).
    if (e.target instanceof Element && e.target.closest('[data-anchored-popover-scrim]')) return;
    if (keepOpenWithin && e.target instanceof Element && e.target.closest(keepOpenWithin)) return;
    // A toast's press (its Undo of what was just done in here) leaves the popover open, so the undone work shows.
    if (e.target instanceof Element && e.target.closest('[data-toast-id]')) return;
    if (!(e.target instanceof Node && anchor.contains(e.target))) onClose();
  });

  const arrow = pointer && !beside && pos && arrowX !== null;
  const z = layer === 'modal' ? 'z-[var(--z-modal)]' : 'z-[calc(var(--z-popover)+1)]';
  const rises = pos?.side === 'above' && !hidden;
  // A toast already up moves beside it as it rises, and back as it goes.
  useEffect(() => {
    if (!rises) return;
    announceToastFloorChange();
    return announceToastFloorChange;
  }, [rises]);
  return (
    <Portal>
      {scrim && !hidden ? (
        // Under the arrow and the panel, at their layer: it takes every press outside, so nothing under it reacts,
        // and its click closes the popover (a press on its own anchor too, under it).
        <div
          aria-hidden
          data-anchored-popover-scrim=""
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-0 z-[calc(var(--z-popover)+1)] cursor-default bg-slate-900/25 motion-safe:animate-fade-in dark:bg-slate-950/55"
        />
      ) : null}
      {arrow ? (
        // Drawn before the panel at its layer, so the panel covers the arrow's inner half and its border reads as
        // one outline with the panel's.
        <span
          aria-hidden
          data-popover-pointer={pos.side}
          className={`pointer-events-none fixed ${z} ${hidden ? 'invisible' : ''} size-3 rotate-45 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${
            pos.side === 'below' ? 'border-l border-t' : 'border-b border-r'
          }`}
          style={{
            left: arrowX - ARROW / 2,
            ...(pos.side === 'above'
              ? { bottom: (pos.bottom ?? 0) - ARROW / 2 }
              : { top: (pos.top ?? 0) - ARROW / 2 }),
          }}
        />
      ) : null}
      <div
        ref={panel}
        role="dialog"
        aria-label={name}
        // A host popover's outside-press check leaves this one alone.
        data-anchored-popover
        tabIndex={initialFocus === 'panel' ? -1 : undefined}
        // Over its dialog, over a tour ring drawn on that dialog (TourStage layer="modal", one below), so a
        // menu opened mid-tour is never dimmed, and over a menu's flyout (z-popover) it opens from.
        data-stepped-aside={hidden ? '' : undefined}
        // Risen above its button (a footer popover, Tools): the toast stack stands beside it, never over a control
        // in it (liveworkspace/docs/specs/016-notifications/toasts.md "Placement").
        data-toast-beside={rises ? '' : undefined}
        className={`fixed ${z} ${hidden ? 'invisible' : ''} overflow-y-auto overscroll-contain rounded-lg shadow-lg outline-none ${
          pointer ? 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900' : ''
        }`}
        style={{
          width: `min(${width}px, calc(100vw - ${2 * EDGE}px))`,
          left: pos?.left ?? -9999,
          ...(pos?.side === 'above' ? { bottom: pos.bottom } : { top: pos?.top ?? -9999 }),
          ...(pos ? { maxHeight: pos.maxHeight } : {}),
          // The room inside it (less a pointer's 1px border), for content that sizes itself to fit (Tools' floor and
          // its views, footer-tools-menu.md "Tools fits the window").
          ...(pos ? { '--anchored-room': `${pos.maxHeight - (pointer ? 2 : 0)}px` } : {}),
        }}
      >
        {children}
      </div>
    </Portal>
  );
}
