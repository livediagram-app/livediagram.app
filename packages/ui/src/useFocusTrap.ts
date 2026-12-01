'use client';

import { useEffect, useState, type RefObject } from 'react';
import { placeFocus } from './focus-origin';

// Keep keyboard focus inside an open modal and hand it back when the modal
// closes. Spread the returned ref onto the dialog container (which needs
// `tabIndex={-1}` so it can hold focus when it has no focusable children):
//   const ref = useRef<HTMLDivElement>(null);
//   useFocusTrap(ref);
//   <div ref={ref} role="dialog" tabIndex={-1}> ... </div>
//
// On mount it focuses the first focusable control (or the container; always
// the container on a touch screen), wraps
// Tab / Shift+Tab at the ends so focus can't escape behind the modal, and on
// unmount restores focus to whatever was focused before it opened (the
// trigger button). Escape / click-outside close are left to the caller.
//
// `active` (default true) re-engages the trap when it flips true, for the
// shared Dialog primitive that stays mounted and toggles `open` rather than
// unmounting — pass `open` so focus is captured the moment the dialog shows
// and handed back when it hides.

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** The controls Tab stops on inside `node`, in page order: visible (`offsetParent === null` is display:none, a collapsed
 *  accordion), in the Tab order (`tabindex="-1"` drops one the selectors still match) and outside an `inert` subtree.
 *  The ends of a trapped loop: a modal's here, a popover's in popover-stack.ts. */
export function tabbables(node: HTMLElement): HTMLElement[] {
  return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null && el.tabIndex >= 0 && el.closest('[inert]') === null,
  );
}

/** Tab and Shift+Tab wrapped at the ends of `node`'s controls, so focus never leaves it for the page behind: the
 *  trap's own key handling, for a full-window surface that takes every key itself before the trap's listener on its
 *  container could hear it (livedesign's prototype player). Any other key is left alone. */
export function trapTab(
  e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>,
  node: HTMLElement,
): void {
  if (e.key !== 'Tab') return;
  const items = tabbables(node);
  if (items.length === 0) {
    // Nothing to focus but the container: keep focus pinned here.
    e.preventDefault();
    return;
  }
  const first = items[0]!;
  const last = items[items.length - 1]!;
  const active = node.ownerDocument.activeElement;
  if (e.shiftKey) {
    // From the container itself, Shift+Tab would leave the modal: wrap to the last control.
    if (active === first || active === node || !node.contains(active)) {
      e.preventDefault();
      last.focus({ preventScroll: true });
    }
  } else if (active === last || !node.contains(active)) {
    e.preventDefault();
    first.focus({ preventScroll: true });
  }
}

// Whether the primary pointer is a finger (phones, tablets). Read once per open, not subscribed: an open dialog
// never re-places its initial focus.
const coarsePointer = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

// Where focus lands on open: the first control ('first'), or the container itself ('container') for a panel
// whose first control is not where anyone starts; Tab then enters the
// controls from the top.
export type FocusTrapInitial = 'first' | 'container';

const MODAL = '[aria-modal="true"]';

// The modal drawn on top: the last open one in the page, as each one's portal mounted after those under it.
function topModal(doc: Document): HTMLElement | null {
  const all = doc.querySelectorAll<HTMLElement>(MODAL);
  return all[all.length - 1] ?? null;
}

// Whether `node` is drawn over every open modal: the top one itself, one holding it, or anything after it in the
// page (a popover inside it, or portaled later). A modal under another leaves focus to the one on top.
const onTop = (node: HTMLElement) => {
  const top = topModal(node.ownerDocument);
  return (
    top === null ||
    top === node ||
    node.contains(top) ||
    (top.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  );
};

export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active = true,
  initial: FocusTrapInitial = 'first',
): void {
  // What had focus as the modal began to open, read while it renders: by the time the effect below runs, a field
  // with `autoFocus` has already taken focus inside the modal, so what the effect reads is that field, gone with
  // the modal when it closes. Focus then goes back to this instead.
  const focusedNow = () => (typeof document === 'undefined' ? null : document.activeElement);
  const [opener, setOpener] = useState<Element | null>(() => (active ? focusedNow() : null));
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setOpener(focusedNow());
  }

  useEffect(() => {
    if (!active) return;
    const node = ref.current;
    if (!node) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    // Visible, focusable descendants in DOM order (tabbables).
    const focusables = () => tabbables(node);

    // A control that already took focus as the modal opened (an `autoFocus` field) keeps it; otherwise the first.
    // On a touch screen the container takes it instead: focusing the first control there highlights it and can
    // raise the on-screen keyboard for a field nobody tapped (docs/specs/007-editor/editor-app.md).
    if (!node.contains(document.activeElement)) {
      // Placed, not chosen: the first control's hint stays shut (focus-origin.ts).
      placeFocus(coarsePointer() || initial === 'container' ? node : (focusables()[0] ?? node), {
        preventScroll: true,
      });
    }

    const onKey = (e: KeyboardEvent) => trapTab(e, node);

    node.addEventListener('keydown', onKey);
    // A focused control the modal swaps out (a format card that opens its panel, a Back bar that closes it) takes
    // focus with it to <body>: a screen reader is then reading the page, not the dialog. Each change inside the
    // modal checks for that and hands focus to the container, so the reader stays in the dialog and Tab enters its
    // controls from the top. Only the modal on top takes it: one behind (the Automations screen under its rule
    // drawer) never pulls focus out from under the one being used. O(open modals) per mutation batch.
    const observer =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            const now = document.activeElement;
            if ((now === null || now === document.body) && node.isConnected && onTop(node))
              node.focus({ preventScroll: true });
          });
    observer?.observe(node, { childList: true, subtree: true });
    return () => {
      node.removeEventListener('keydown', onKey);
      observer?.disconnect();
      // Restore when focus is still inside the (closing) modal, or has been lost
      // to the page: React runs this cleanup after an unmounting modal has left
      // the DOM, by when its focused control is gone and focus sits on <body>.
      // Never yank focus away from somewhere the user has since clicked.
      const now = document.activeElement;
      const lost = now === null || now === document.body;
      // What had focus when the effect ran, while it is still on the page; else (an autoFocus field, gone with the
      // modal) what had it as the modal opened.
      const back = previouslyFocused?.isConnected
        ? previouslyFocused
        : (opener as HTMLElement | null);
      if (!lost && !node.contains(now)) return;
      // What opened it, while it is still on the page and something to focus (a tap on a dim focuses nothing, so
      // a confirm it raised began with <body>); else the modal now on top, so focus stays in what is still open.
      const top = topModal(document);
      const target = back?.isConnected && back !== document.body ? back : top !== node ? top : null;
      target?.focus?.({ preventScroll: true });
    };
  }, [ref, active, initial, opener]);
}
