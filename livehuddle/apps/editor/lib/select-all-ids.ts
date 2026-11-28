// Select All's reach (the canvas's Cmd/Ctrl+A): every element on the tab but the locked ones, which nothing selects
// (docs/specs/008-canvas/element-locking.md).
import { isLocked, type Tab } from '@livehuddle/document';

export function selectAllIds(tab: Pick<Tab, 'elements'>): Set<string> {
  return new Set(tab.elements.filter((el) => !isLocked(el)).map((el) => el.id));
}
