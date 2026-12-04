// Tab locking and element locking are gone from livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "Element
// and Tab Locking" and "Element locking, again"). A tab saved while either existed may carry `locked` on itself or on
// its elements: both are dropped, so the tab and every element behave unlocked, and the tab is saved without them
// next time. The tab's own goes in the stored-tab migration (./stored-tab); an element's goes in the stored-element
// migration (./stored-elements), so a peer's element, a paste and a file lose it too. A layer's own `locked` goes with
// the layer (./retired-layers). Pure; the same object back when there is nothing to drop, so the common read
// allocates nothing.
import type { Element } from './index';

/** The tab without its own `locked`. */
export function dropRetiredLocks<T extends object>(tab: T): T {
  if (!('locked' in tab)) return tab;
  const { locked: _locked, ...rest } = tab as T & { locked?: unknown };
  return rest as T;
}

const carriesLock = (el: Element): boolean => 'locked' in el;

/** The elements without their `locked`; the same array back when none carries one. */
export function dropRetiredElementLocks(elements: Element[]): Element[] {
  if (!elements.some(carriesLock)) return elements;
  return elements.map((el) => {
    if (!carriesLock(el)) return el;
    const { locked: _locked, ...rest } = el as Element & { locked?: unknown };
    return rest;
  });
}
