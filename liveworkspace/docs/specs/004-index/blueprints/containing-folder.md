# Open Containing Folder: blueprint

Derived from [one-explorer.md "Open Containing Folder"](../one-explorer.md#open-containing-folder). The spec decides;
this file only adds engineering precision. Paths are relative to the repository root.

| File                                                             | Role                                                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/explorer/containing-folder.tsx`           | `containingPlace`, `ContainingFolderProvider`, `useOpenContainingFolder`, `CONTAINING_RING_MS`           |
| `packages/explorer/src/item-view.ts`                             | `viewOfItem`, `viewOfLocalItem`: the place rule, shared with the editors' door                           |
| `packages/explorer/src/explorer/arrived-item.ts`                 | `useArrivedItem(id, root)`: marks, scrolls and unmarks; `useRevealArrived`: brings the row into a window |
| `packages/explorer/src/explorer/menus.tsx`                       | `ItemMenu`: the row under Open (Open Team retired)                                                       |
| `packages/explorer/src/explorer/ThisBrowserItemMenu.tsx`         | Offline's menu: the row under Open                                                                       |
| `packages/explorer/src/explorer/inbox/InboxReader.tsx`           | the icon button in "Where it is"                                                                         |
| `packages/explorer/src/explorer/Explorer.tsx`                    | the page's provider: `here` is `sameView(place, view)`, root `[data-explorer]`                           |
| `packages/explorer/src/panel/ExplorerPanel.tsx`                  | the panel's provider: `here` compares the panel's section and folder, root `[data-explorer-panel]`       |
| `packages/explorer/src/panel/pane-items.tsx`, `PlaceSection.tsx` | the panel's rows carry `data-item-row`; its place list loads pages to find the item                      |
| `packages/explorer/explorer.css`                                 | the ring, under `[data-explorer]` and `[data-explorer-panel]`                                            |

CF1. `containingPlace(item, viewer)` returns null for an item in the Trash and for any item `viewOfItem` places in
Shared With Me (the person is not in its space); else `viewOfItem`'s place. `viewer` is `{ id, teamIds }` from the
Explorer's context; with no `viewerId` it returns null.

CF2. `useOpenContainingFolder(id, place)` returns null with no provider, no place, or `here(place)`; else a function
that calls the provider's `show(id, place)`. `show` keeps `{ id, place }` and calls the context's `navigate(place)`.
The provider marks `arrived ?? (shown && here(shown.place) ? shown.id : null)` through `useArrivedItem` and hands the
same id to `ArrivedItemContext`, so the list views' `useRevealArrived` brings the row into their window.

CF3. `CONTAINING_RING_MS` = 6,000: the provider drops `shown` that long after `show`. `useArrivedItem`'s cleanup takes
`data-arrived` and `aria-current` off the rows it marked, so the ring goes when the id does (the view's rows stay).

CF4. The panel's `here(place)` maps the place through `sectionOfView` and back through `paneView`, then `sameView`
with the pane's view: Offline's local folders collapse to the panel's one Offline list.

## Tests

| File                                                           | Covers                                                                                                               |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `packages/explorer/src/explorer/containing-folder.test.tsx`    | the place rule; Editor, Participant and Viewer; link-only hidden; hidden in place; the page's open and ring; Offline |
| `packages/explorer/src/panel/containing-folder-panel.test.tsx` | the panel opens the folder in its pane and marks the row                                                             |

## Defaults ledger

- `IDX60`: the spec says the ring is brief; it goes after six seconds.
