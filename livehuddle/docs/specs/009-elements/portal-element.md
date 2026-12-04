# Portal element

A **Portal**: a standing ring of energy on the canvas, linked to another one. Click it, or walk an [Avatar-mode](../008-canvas/avatar-mode.md) character into it, and you come out of the portal it is linked to, on this tab or another.

livehuddle is the Portal's only home: livediagram offered it too until the owner moved it on 2026-11-19 ("Remove Portal
from livediagram and add it to livehuddle instead", Work Tracker 1318). A livediagram board saved with portals keeps
them as stored (`portalTarget` included) and shows each as a "Moved to livehuddle" card, so the stored pair is never
lost.

## Why

A big canvas is a place, and places have shortcuts. Two portals turn "scroll across the canvas hunting for the other half of this flow" into one click, and they make an Avatar-mode walkthrough feel like moving between rooms rather than panning a plane. It is the cheapest possible in-canvas navigation: no minimap coordinates, no bookmarks UI, just a thing you step into.

## The element

- A **shape kind**, `portal`, like the Selection Mode button ([Selection Mode button](mode-button.md)) and the Page ([The Page element](page-element.md)), so it inherits colours, shadow, groups, comments, export.
- Portal-shaped: 72x112, taller than wide, drawn as a tall oval: an outer bloom, a bright rim lit from the crown, a dark mouth you see "through", and a few motes caught in the swirl. **Aspect-locked on creation**, because stretched wide it stops reading as a portal; unlockable from the menu like any element.
- It **paints its own ring**, so the element box behind it is transparent and borderless (the same family as charts, rails, and code blocks). `strokeColor` is the colour of the energy, not of a border: electric blue by default, recolourable from the menu (an orange partner is the obvious second half).
- The link lives in **`ShapeElement.portalTarget`**: the id of the portal this one leads to. Element ids are unique across the document, so no tab component is stored; the tab is looked up.

## The name is menu-only

A portal has no caption on the canvas: a label across the energy read as a sticker on a window, and the ring is recognisable without one. The name lives in the element menu (**Portal → Name**), and shows in the travel hover card and in the picker.

New portals arrive **unlabelled** and are named **positionally**: "Portal 1", "Portal 2", in tab order, so a canvas full of them is navigable without anyone typing a thing. A typed name wins over the number.

## Linking

Right-click a portal → **Portal**:

- **Name**: a text field, committed on blur / Enter.
- **Leads to**: a grid of every OTHER portal in the document, this tab's first; a portal on another tab is labelled `Name · Tab`. The current target is marked active, and picking it again unlinks.
- **Create Portal**: always offered, and the only option for the first portal in a document: it drops a second portal beside this one, already linked both ways, closes the settings and selects it so you can drag it where you want.

**A link is two-way.** Whatever you can step into, you can step back out of. Writing one side writes the other, and any third portal still claiming either end is released: a portal leads to exactly one place. Resolution also honours an **incoming** link, so a one-sided pairing written by an import, an older diagram, or the API still returns you.

## Travelling

Pressing a linked portal does up to three things:

1. **Switches tab**, when the far portal is on another one, through the same path a tab link takes, so selection / edit state is cleaned up identically.
2. **Centres the camera** on the far portal.
3. **An Avatar-mode character steps out of it**, at the far portal's base (centred, bottom edge; the avatar's position is its feet). On the same tab the room is told at once, so everyone sees the character land there (and the call hears it there) in that moment, not at its next step or heartbeat. Across tabs the switch is travel ([Changing tab](../008-canvas/avatar-mode.md#changing-tab)): the landing is kept for the new tab, and nothing is said on the tab being left.

**Walking into a portal does the same thing.** The walk hook already knows which element the character is standing on; arriving on a portal fires the same travel. Two rules stop that becoming a trap:

- It fires **once on arrival**, not every frame the character stands there.
- The portal it just came OUT of is **ignored until the character steps off it**. Without that, a pair bounces the traveller back and forth forever.

**Dragging a portal never travels.** The press fires on a click and stays silent once the pointer has moved further than a wobble (`usePressWithoutDrag`), because a portal is an element as well as a control.

## A tab not opened yet

A Space loads only the tab you open; the others load as you visit them ([Per-tab storage](../006-document/per-tab-storage.md)). A portal whose partner is on a tab not loaded yet would read as unlinked, and walking into it would do nothing (QA 2026-11-30: after a reload the Ground Floor's portal to Level 2 was a dead ring). So when the open tab holds a portal whose partner no loaded tab has, the tabs not loaded yet are fetched at once, as a lift fetches its floors ([Elevator](elevator.md) "Floors not opened yet"), and the portal is live a moment later (`portalsNeedOtherTabs`, apps/editor/lib/portals.ts). Opening a portal's **Portal** settings fetches them too, so **Leads to** lists every floor's portals, not only the floors visited.

## Unlinked portals are inert and say so

A portal with no target is a dead ring: dimmed, no bloom, no clicks, and its hover card reads _"Portal (not linked). Right-click the portal and open Portal to pick the one it leads to."_ A portal that silently swallows clicks is worse than one that admits it isn't wired up. The same forgiveness runs through resolution: a target that was deleted, re-pointed at a non-portal, or points at itself resolves to unlinked rather than erroring, because a diagram is edited in any order and a half-wired portal is a normal intermediate state.

## Model + validation

`portalTarget` is validated as a **non-empty string** only. An id that doesn't resolve to a portal is NOT a structural error: the editor resolves the link at press time and renders the portal unlinked if it can't, so the validator has no business rejecting a tab because two elements are mid-rewire.

## Telemetry

Per [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md): adding one emits `Element·Added·Portal`; linking / unlinking / renaming emits `Element·Changed·Portal`. Travelling is not tracked: it is navigation, the same as panning, and would be the chattiest event in the app.

## Implementation shape

- **`apps/editor/lib/portals.ts`**: the pure half: `portalsOnTab`, `portalName`, `portalSites` + `resolvePortalSite` (the cross-tab pair), `resolvePortalTarget`, `resolvePortalDestination`, `portalExitPoint`, and `viewportOffsetCentredOn`. Unit-tested, including every way a link can be broken.
- **`apps/editor/components/canvas/PortalFace.tsx`**: the ring, its lit / dead states, and the press.
- **`apps/editor/components/palette/PortalMenuSection.tsx`**: name, candidates, create.
- **`apps/editor/hooks/canvas/usePortalSetters.ts`**: the setters, off the style hook because they commit across tabs.
- **`apps/editor/components/canvas/portal-travel.ts`**: `usePortalTravel`, a hook that owns no state, builds `enterPortal`; **`useCanvasAvatar.tsx`** (composed into `Canvas.tsx`) calls it (it has the viewport, the tabs, and the avatar hook) and hands the same action to both the portal's click and the walk-in, so the two can never drift. The walk hook exposes `teleportTo` and an on-arrival portal callback; the two meet through a ref, because each needs the other.
- Wiring: the `portal` kind in `packages/document` (union, `SHAPE_KINDS`, default size, factory, `portalTarget` validation), the self-painted render path, the palette tile in **Behaviour**, and the telemetry token.

## Out of scope

- Portals that lead to a saved viewport / zoom level rather than another portal.
- Animating the trip (a fade or a step-through) instead of cutting to the far side.
- Portals to another document entirely: that is what an element link already does.
- Locked portals, one-time portals, portals that need a key: fun, and firmly out of scope for a diagram tool.

## Element tour

The **Portal tour** is on the footer's **Start Portal Tour** button while a portal is selected, for an Editor, and walks through
it on the element itself ([Element tours](../007-editor/element-tours.md) "The Portal tour").
