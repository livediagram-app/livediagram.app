// Element locking (docs/specs/008-canvas/element-locking.md): a locked element is out of reach of the pointer for
// editing. `locked: true` is the lock; unlocking removes the field rather than writing `false`. Pure.
import type { Element } from './index';

/** True when the element is locked. */
export const isLocked = (el: Element): boolean => (el as { locked?: unknown }).locked === true;

/** The ids of the locked elements: one pass, an empty set when none is (the common board). */
export function lockedElementIds(elements: readonly Element[]): ReadonlySet<string> {
  let out: Set<string> | null = null;
  for (const el of elements) if (isLocked(el)) (out ??= new Set()).add(el.id);
  return out ?? NO_IDS;
}
const NO_IDS: ReadonlySet<string> = new Set();

/** The element locked or unlocked; the same object back when it already is. */
export function withLock<E extends Element>(el: E, locked: boolean): E {
  if (isLocked(el) === locked && (locked || !('locked' in el))) return el;
  if (locked) return { ...el, locked: true };
  const { locked: _drop, ...rest } = el as E & { locked?: boolean };
  return rest as E;
}
