// Portal linking + travel geometry (docs/specs/009-elements/portal-element.md): pure helpers for the portal.
//
// A portal carries `portalTarget`, the id of the portal it leads to. A LINK IS
// TWO-WAY: whatever you can step into, you can step back out of. Linking from
// the menu writes both ends (see useDataShapeSetters), and resolution below
// also honours an INCOMING link, so a portal someone points at leads back even
// if its own target was never written — by an older document, an import, or the
// API.
//
// Resolution is deliberately forgiving — a target that has been deleted,
// re-pointed at a non-portal, or points at itself resolves to "unlinked" rather
// than throwing — because a document is edited in any order and a half-wired
// portal is a normal intermediate state, not corrupt data.

import type { Element, ShapeElement, Tab } from '@livehuddle/document';

type PortalBox = { x: number; y: number; width: number; height: number; label?: string };

// Every portal on the tab, in element order — the candidate list the "where does
// this portal lead?" picker offers.
export function portalsOnTab(elements: Element[]): ShapeElement[] {
  return elements.filter((el): el is ShapeElement => el.type === 'shape' && el.shape === 'portal');
}

// A portal's display name for menus and hover cards: its own label, else a stable
// positional name ("Portal 2") so an unlabelled pair is still tellable apart.
export function portalName(elements: Element[], portal: ShapeElement): string {
  const label = portal.label?.trim();
  if (label) return label;
  const index = portalsOnTab(elements).findIndex((d) => d.id === portal.id);
  return index >= 0 ? `Portal ${index + 1}` : 'Portal';
}

// A portal together with the tab it lives on. Links cross tabs (docs/specs/009-elements/portal-element.md): a
// portal on the Overview tab can drop you into the Detail tab, which is the
// cheapest way to build a walkable multi-tab presentation. Element ids are
// unique across the whole document, so the stored `portalTarget` needs no tab
// component — the tab is looked up, not recorded.
type PortalSite = { tabId: string; tabName: string; portal: ShapeElement };

// Every portal in the document, tab by tab, in tab then element order.
export function portalSites(tabs: Tab[]): PortalSite[] {
  return tabs.flatMap((tab) =>
    portalsOnTab(tab.elements).map((portal) => ({
      tabId: tab.id,
      tabName: tab.name,
      portal,
    })),
  );
}

// The site a portal leads to, searched across every tab. Same rules as the
// single-tab resolve below: own target first, then whoever points at it.
function resolvePortalSite(tabs: Tab[], portal: ShapeElement): PortalSite | null {
  const sites = portalSites(tabs);
  const own = sites.find((s) => s.portal.id === portal.portalTarget);
  if (portal.portalTarget && portal.portalTarget !== portal.id && own) return own;
  return (
    sites.find((s) => s.portal.id !== portal.id && s.portal.portalTarget === portal.id) ?? null
  );
}

// The portal `portal` leads to, or null when it is unlinked / mis-linked. Never
// returns the portal itself: a portal to where you already are is a no-op, and
// silently doing nothing on click is the confusing case we're avoiding.
//
// Its own target wins; failing that, the first portal pointing AT it, so the
// return trip works from either end of a one-sided link.
export function resolvePortalTarget(
  elements: Element[],
  portal: ShapeElement,
): ShapeElement | null {
  const own = isPortal(elements.find((el) => el.id === portal.portalTarget));
  if (portal.portalTarget && portal.portalTarget !== portal.id && own) return own;
  const incoming = portalsOnTab(elements).find(
    (p) => p.id !== portal.id && p.portalTarget === portal.id,
  );
  return incoming ?? null;
}

function isPortal(el: Element | undefined): ShapeElement | null {
  return el && el.type === 'shape' && el.shape === 'portal' ? el : null;
}

// Where a portal actually leads, resolved the way the canvas needs it: the far
// portal, the tab it sits on, and THAT TAB'S elements.
//
// The elements matter as much as the portal. A cross-tab link lands you among a
// different set, and the caller needs them to name the far portal and to place a
// character beside it — reading the current tab's elements there would name the
// wrong portal, or none.
//
// Cross-tab resolution is tried first when the caller has the tabs to search
// (`tabs`), because a link that crosses tabs also resolves within one; falling
// back the other way would find a same-tab partner and never look further. With
// no tabs to search — an embed, an export, a surface handed one tab — it
// resolves within `elements` alone and reports the caller's own tab id.
// Whether a portal on this tab leads to one not loaded yet: its target's id is in no loaded tab, and some tab has not
// loaded (lazy tabs, docs/specs/006-document/per-tab-storage.md). Its partner is then fetched, as a lift fetches its
// floors, so walking into it after a reload still travels (portal-element.md "A tab not opened yet"). Linear in the
// portals on the open tab plus the loaded tabs' portals.
export function portalsNeedOtherTabs(
  elements: readonly Element[],
  tabs: readonly Tab[],
  loadedTabIds: ReadonlySet<string>,
): boolean {
  if (tabs.every((t) => loadedTabIds.has(t.id))) return false;
  const targets = portalsOnTab(elements as Element[])
    .map((p) => p.portalTarget)
    .filter((id): id is string => !!id);
  if (targets.length === 0) return false;
  const known = new Set(
    tabs
      .filter((t) => loadedTabIds.has(t.id))
      .flatMap((t) => portalsOnTab(t.elements).map((p) => p.id)),
  );
  for (const e of elements) known.add(e.id);
  return targets.some((id) => !known.has(id));
}

type PortalDestination = {
  portal: ShapeElement;
  tabId: string | undefined;
  elements: Element[];
};

export function resolvePortalDestination(
  from: ShapeElement,
  { elements, tabs, activeTabId }: { elements: Element[]; tabs?: Tab[]; activeTabId?: string },
): PortalDestination | null {
  const site = tabs ? resolvePortalSite(tabs, from) : null;
  if (site) {
    const tab = tabs?.find((t) => t.id === site.tabId);
    return { portal: site.portal, tabId: site.tabId, elements: tab?.elements ?? elements };
  }
  const target = resolvePortalTarget(elements, from);
  return target ? { portal: target, tabId: activeTabId, elements } : null;
}

// Where a character stands when it comes OUT of a portal: centred on the ring,
// at its base (the bottom edge), since the avatar's position is its feet.
export function portalExitPoint(portal: PortalBox): { x: number; y: number } {
  return { x: portal.x + portal.width / 2, y: portal.y + portal.height };
}

// The viewport offset that centres a portal in the viewport is the walk's camera maths too
// (@livehuddle/avatar/walk), re-exported for the portal travel.
export { viewportOffsetCentredOn } from '@livehuddle/avatar/walk';
