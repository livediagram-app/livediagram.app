// Lock and Unlock (docs/specs/008-canvas/element-locking.md): an Editor's alone. Locking takes the selection out of the
// pointer's reach and deselects it; unlocking one element (the Locked element menu) or every one (the canvas menu's
// Unlock All Elements) gives it back. Each is one `commit`, so it is one undo step, syncs to the room and saves.
import { isLocked, withLock, type Element } from '@livehuddle/document';
import { track } from '@/lib/telemetry';

type ElementLockingDeps = {
  // An Editor's session with the tab loaded; false, every action does nothing.
  canLock: boolean;
  currentSelectionIds: () => Set<string>;
  elements: () => readonly Element[];
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  deselect: () => void;
};

export function useElementLocking({
  canLock,
  currentSelectionIds,
  elements,
  commit,
  deselect,
}: ElementLockingDeps) {
  const lockSelected = () => {
    if (!canLock) return;
    const ids = currentSelectionIds();
    if (ids.size === 0) return;
    commit((els) => els.map((el) => (ids.has(el.id) ? withLock(el, true) : el)));
    deselect();
    track('Element', 'Locked', 'Selection');
  };

  const unlockElement = (id: string) => {
    if (!canLock) return;
    if (!elements().some((el) => el.id === id && isLocked(el))) return;
    commit((els) => els.map((el) => (el.id === id ? withLock(el, false) : el)));
    track('Element', 'Unlocked', 'Single');
  };

  const unlockAll = () => {
    if (!canLock) return;
    if (!elements().some(isLocked)) return;
    commit((els) => els.map((el) => (isLocked(el) ? withLock(el, false) : el)));
    track('Element', 'Unlocked', 'All');
  };

  return { lockSelected, unlockElement, unlockAll };
}
