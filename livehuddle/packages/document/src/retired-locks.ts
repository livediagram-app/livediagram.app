// Tab locking is gone from livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "Element and Tab Locking"). A
// tab saved while it existed may carry `locked` on itself: it is dropped, so the tab behaves unlocked. Run on every
// stored or incoming tab by the stored-tab migration (./stored-tab), as ./retired-layers is, so no data migration is
// needed. An ELEMENT's `locked` is kept: element locking came back (docs/specs/008-canvas/element-locking.md). A
// layer's own `locked` goes with the layer (./retired-layers). Pure; the same object back when there is nothing to
// drop, so the common read allocates nothing.

/** The tab without its own `locked`; its elements' locks are left alone. */
export function dropRetiredLocks<T extends object>(tab: T): T {
  if (!('locked' in tab)) return tab;
  const { locked: _locked, ...rest } = tab as T & { locked?: unknown };
  return rest as T;
}
