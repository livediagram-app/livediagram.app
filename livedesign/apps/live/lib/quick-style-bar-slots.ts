// Where the Quick Style bar goes (docs/specs/008-canvas/quick-style-panel.md "Where it sits"). On a desktop, the
// sidebar's place down the canvas's left (QuickStyleSidebarSlot, in the canvas chrome); on a phone, each page's place in
// its title-bar row (QuickStyleBarSlot), where the row sheets portal, and the rows its Appearance lists. A small store,
// so a selection change re-renders the bar and the pages' row, never the editor.
import { useSyncExternalStore } from 'react';
import type { AppearanceRowItem } from '@liveworkspace/workbench/components/canvas/AppearanceRowList';

type QuickStyleBarSlot = { el: HTMLElement };

const slots = new Map<string, QuickStyleBarSlot>();
let sidebar: HTMLElement | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** A page's slot appearing. */
export function setQuickStyleBarSlot(pageId: string, slot: QuickStyleBarSlot): void {
  if (slots.get(pageId)?.el === slot.el) return;
  slots.set(pageId, slot);
  emit();
}

/** A page's slot going; only its own element, so a remounted row's new slot is never dropped by the old one's
 *  cleanup. */
export function clearQuickStyleBarSlot(pageId: string, el: HTMLElement): void {
  if (slots.get(pageId)?.el !== el) return;
  slots.delete(pageId);
  emit();
}

let lane = false;

/** Whether this person's Quick Style can show on a desktop (on in Settings, not in zen, split view or an embed, the tab
 *  theirs to style): while it can, every frame of the view leaves the sidebar's lane clear, whether or not it shows,
 *  so it comes and goes without covering the page or moving it (docs/specs/008-canvas/quick-style-panel.md "It never
 *  moves the canvas"). */
export function setQuickStyleLane(on: boolean): void {
  if (lane === on) return;
  lane = on;
  emit();
}

/** The lane's state, for the sidebar's place to mark itself as the lane. */
export function useQuickStyleLane(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => lane,
    () => false,
  );
}

/** The desktop sidebar's place appearing. */
export function setQuickStyleSidebarSlot(el: HTMLElement): void {
  if (sidebar === el) return;
  sidebar = el;
  emit();
}

/** The desktop sidebar's place going; only its own element, so a remounted chrome's new place is never dropped by the
 *  old one's cleanup. */
export function clearQuickStyleSidebarSlot(el: HTMLElement): void {
  if (sidebar !== el) return;
  sidebar = null;
  emit();
}

/** The desktop sidebar's place; null where the canvas chrome draws none (a phone, zen, an embed). */
export function useQuickStyleSidebarSlot(): HTMLElement | null {
  return useSyncExternalStore(
    subscribe,
    () => sidebar,
    () => null,
  );
}

/** On a phone, the slot of the page the bar sits on; null with no page or before its row has drawn. */
export function useQuickStyleBarSlot(pageId: string | null): QuickStyleBarSlot | null {
  return useSyncExternalStore(
    subscribe,
    () => (pageId ? (slots.get(pageId) ?? null) : null),
    () => null,
  );
}

/** On a phone, the Quick Style rows for its page's Appearance sheet (docs/specs/008-canvas/quick-style-panel.md "On a
 *  phone, in Appearance"), and how to open one's own sheet. One bar, so one page at a time. */
export type QuickStylePhoneRows = {
  pageId: string;
  rows: readonly AppearanceRowItem<string>[];
  open: (id: string) => void;
};

let phone: QuickStylePhoneRows | null = null;

/** The rows going on a page's Appearance; null takes them back (only that page's, so a move never drops the new
 *  page's). */
export function setQuickStylePhoneRows(pageId: string, rows: QuickStylePhoneRows | null): void {
  if (rows) phone = rows;
  else if (phone?.pageId === pageId) phone = null;
  else return;
  emit();
}

/** The phone's Quick Style rows, and the page whose Appearance lists them; null while nothing is styled. */
export function useQuickStylePhoneRows(): QuickStylePhoneRows | null {
  return useSyncExternalStore(
    subscribe,
    () => phone,
    () => null,
  );
}
