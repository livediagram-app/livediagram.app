# Libraries

A **library** is where people keep the things they draw again and again: a team's service icons, a standard component,
a logo lock-up, a labelled box for an internal system. Someone selects it once, chooses **Save to Library**, and from
then on it is in the palette of every document in every app that can draw it. Each person has a **Personal** library,
and each team they are in has one too.

The libraries live in the media service, beside the pictures they hold, on **liveworkspace.app/api/media/app/library**.
Like the rest of the media API, only an app's own Worker calls it; a browser asks its app (`/api/library` on each app's
api), and the app says who is asking and which teams they are in.

```
packages/media/src/library*.ts   @liveworkspace/media: the item's shape, limits, kinds, the service's client and each app's door
liveworkspace/apps/media/src/library/   the service's routes, store, pictures and the read-through to the old shape libraries
packages/workbench/src/components/library/   the palette's Library and the Save to Library dialog every editor mounts
```

livediagram, livedocuments and livedesign save to it and place from it. livediagram and livehuddle also keep the
**shape libraries** people imported from draw.io before the Library existed; those stay where they are and appear in the
Library unchanged (below).

## What an item is

- **An item**: an id, a **title** (1 to 200 characters), a **folder** (0 to 80 characters; empty is the scope's top),
  its **elements** as the saving app's portable JSON, positioned from the item's top-left corner at (0, 0), its **width**
  and **height**, the **kinds** it uses (the distinct `type` of each element), the gallery **images** its image elements
  place, a **preview** (an SVG drawing of it, made by the saving app), the app it was saved in, who saved it, and when.
- **A scope** is whose library holds it: `personal` (one person's, keyed by their media owner, so a guest's stays in the
  app they are in, as their pictures do) or `team` (one team's, keyed by the team id).
- **A folder** is a name items share within one scope, nothing more: it exists while an item names it. Folders sort
  by name; items within a folder newest first.
- **No live link.** Placing an item puts a copy of its elements on the canvas, with fresh ids. Changing or deleting the
  item later changes nothing already placed.

## Who may do what

The app vouches for the caller: their media owner, and their teams with their role in each, read from their access
token's `teams` claim (accounts.md "How an app and the index know someone's teams"). The service trusts the app's word,
as it does for pictures, and checks each action against it.

**A team joined a moment ago is there at once.** A token's claim can be up to 15 minutes old, so the door doesn't stop
at it: for a signed-in person it asks accounts for their teams as they are now (`POST /api/account/internal/teams/of`,
through `@liveworkspace/index-app` `createTeamAccess` `currentTeams`, as every app's team routes do) and adds any team
the claim lacks, with the role accounts gives. The answer is remembered for 2 seconds (`MISS_RECHECK_MS`), so one
editor's burst of calls is one ask. The teams come only from accounts or the signed token, never from the browser; a
guest has none. When accounts can't be reached the claim stands. Leaving a team takes effect when the token is next
minted, as everywhere else. In the editor, each opening of Save to Library asks for the list again (one ask per opening,
never a poll), so a team joined after the palette or the dialog first loaded is offered without a reload.

| Action                              | Personal  | A team library                 |
| ----------------------------------- | --------- | ------------------------------ |
| See and place its items             | its owner | every member (admin or member) |
| Save to it                          | its owner | every member                   |
| Tidy it: rename an item or a folder | its owner | the team's admins              |
| Tidy it: delete an item             | its owner | the team's admins              |

A team the caller is not in answers `404` as missing; a member trying to tidy answers `403 { error: 'admin_only' }`.
Saving is a person's act, never a token's: an API token or a workbench session reaches the library only through its own
app's editor, which it doesn't hold.

Share roles reach a library only through the canvas it is used on: the library belongs to a person or a team, not to a
document. **Save to Library** sits on the selection toolbar beside Duplicate (a marquee selection's toolbar too), and in
livedocuments, which has no toolbar for one element, in the element menu's quick bar. It is offered to an Editor only:
a Participant's and a Viewer's toolbars carry comments and growing a map, never Duplicate, and saving copies the
document's content out of it. Placing an item is adding to the canvas, so the Library is a palette category like any
other: an Editor's palette has it, a Participant's (Participate alone) and a Viewer's (none) do not.

**Placing: a click or a drag.** A click on a tile places a copy at the middle of the view; dragging the tile onto the
canvas places it centred where it is dropped, in every app (the drag carries the item's id,
`application/x-liveworkspace-library-item`; livediagram's own shape library items keep their own drag). The drop asks
the door for the item's elements and lands them in one commit when the answer comes back, so a refused or failed
fetch places nothing at all, and says why in the Library and as an error toast on the canvas, so a failure is seen with the palette closed too. A tile's preview shows its pictures (below, "Pictures").

**The Library sits beside Search.** On the Toolbar strip it is not a category: it holds what people saved, not
what the app ships, so it is an icon-only button at the strip's far right, just before Search (`ToolbarLibraryButton`,
`packages/workbench/src/components/palette/ToolbarLibraryButton.tsx`), with the Library's glyph (`LibraryIcon`,
`packages/workbench/src/components/library/library-icons.tsx`) in every app, centred in its square, and a hover card
("Library" and its line). It
opens the Library's body in the strip's popover, as Search opens its own; opening one closes the other. In livediagram,
livedocuments and livedesign alike. In the Palette panel, where every category is a row, the Library stays its last
row (`libraryLast`, `packages/workbench/src/components/palette/library-last.ts`).

## Kinds an app lacks

Apps share most element kinds but not all (livediagram has event storming notes, livedesign has wireframe parts). Each
app's door sends the kinds it can draw (its `ELEMENT_TYPES`), and the list leaves out every item that uses a kind the app
lacks, counting them in `hidden`; the palette says "2 items from other apps can't be placed here." when any are hidden.
Placing an item runs its elements through the app's own migration and element check, and drops any that fail.

## Saved Page Designs

livedocuments keeps a tuned Page Design in the Library too ([Page Designs](../../../../livedocuments/docs/specs/011-theme/page-designs.md)
"Saved designs"), so a team shares one design across its decks. Nothing new is stored and nothing in the service changes:

- **An item of its own kind.** A saved design is an item whose one element is `{ id: 'design', type: 'page-design',
design }`, the design with its tuning as livedocuments stores it. Its kinds are `['page-design']`, so every other app
  leaves it out of its list (counted in `hidden`, as an item from another app), and livedocuments' palette leaves it out
  of the Library's tiles: it is applied from the Page Design picker, never placed. Its width and height are a tile's,
  160 by 100.
- **Its preview carries it.** The preview livedocuments makes for it is a small SVG whose `<metadata>` holds the
  design as JSON, so the list alone draws and applies every saved design, with no request a design.
- **Who may do what** is the table above: everyone in a team sees and saves, its admins rename and delete; My Work is
  its owner's. Whoever may tidy a tile (in the palette, or a saved design in the Page Design picker) gets a More
  button on its corner opening a command menu of Rename and Delete (each product's 004-interface-design/menus.md, the
  shared `LibraryItemMenu`): focus moves to Rename, the arrows, Home and End walk it, and Escape closes the menu alone,
  never the dialog it sits in, handing focus back to More.
- **Agents read them.** livedocuments' api answers `GET /api/page-designs` with the saved designs a caller can see
  (their Personal and their teams', as the door reads them), for a signed-in person and for an API token alike: the
  one door onto the Library a token reaches, and only to read. Saving, renaming and deleting stay with people, through
  the editor.

## Pictures

An item's pictures are gallery images (media.md). They are kept like this:

- **Shown in its tile**: saving sends, beside the elements, a small copy of each picture the selection shows (at most
  `LIBRARY_PICTURE_EDGE` 128 px on its longest side, as a JPEG on white, the tile's own ground), read by the editor
  from the picture it already shows. The app's renderer draws the item's preview with those copies in place of the
  file name it would otherwise show. The copies live only inside the preview, never in the gallery; a picture whose
  copy can't be made (or that would take the preview past `LIBRARY_PREVIEW_BYTES_MAX`, 32 KB) shows its name as
  before.

- **Saved to Personal**: the item names the owner's own images; nothing is copied.
- **Saved to a team**: each image element's picture that the saver owns is **copied under the team's grant** into the
  team's own gallery (owner `team:<teamId>`, deduped on the bytes' hash like any owner's), and the item names the copies.
  So the team's item keeps its pictures if the saver deletes theirs or leaves the team. A picture the saver doesn't own
  (one placed from someone else's gallery) is left as it was.
- **Placed from a team library**: each team picture is copied into the placer's own gallery (deduped), and the elements
  placed name the placer's copies, so the canvas serves them by the app's usual rule (the image's owner reads it, and the
  canvas holds a placement grant for it).
- **Kept**: every item records a reference from `library:<itemId>` to each image it names (`refs`, app `library`), so the
  daily sweep never takes a picture a library still holds. Deleting the item removes its references.
- **Counted as used**: the gallery's usage answer lists the pictures a Library item holds (`library`), and the gallery
  counts them as used: its Unused filter and count leave them out, and the card says **In Library** where it would
  have said Not used, so nobody is invited to delete a picture their Library still needs.

## The old shape libraries, read in place

livediagram's and livehuddle's shape libraries (each product's `docs/specs/013-workspace/shape-libraries.md`) stay in
each person's store, untouched; nothing is migrated at deploy. They appear in the Library as **Personal** folders, one per
shape library, named as the library is:

- **In other apps**, the service reads them through: for a signed-in person (never a guest, whose libraries never leave
  their app) it asks each of those apps' internal door, `GET /api/internal/shape-libraries?owner=<account>` with that
  app's media key, in parallel, with a timeout of `LIBRARY_LEGACY_TIMEOUT_MS` (3 s). A door that fails or is not
  configured leaves its libraries out of that answer (`legacy.unavailable` lists the apps), and the palette shows the
  rest. The service never asks the caller's own app: that app merges its own shape libraries itself, which works for its
  guests too.
- **Copied on first write.** The first tidy of a shape library's item or folder (rename or delete) copies that whole
  shape library into the person's Personal library first: every item, with fresh ids, in a folder of the library's name,
  remembering which shape library it came from. From then on the copy is what the Library shows; the old library stays
  in its store, untouched, and keeps appearing in that app's Explorer Shape Libraries page as before.
- An item read in place has the id `legacy~<app>~<libraryId>~<itemId>`; placing one reads it through the same door.

## The API

Every route is `POST` under `/api/media/app/library` with a JSON body, the app's key and `X-Media-App`, as media.md "The
API". Every body carries `actor: { owner, teams: [{ id, name, role }] }`. Answers are JSON; errors `{ error }`.

| Route            | Body (beside `actor`)                                                 | Answer                                                                |
| ---------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `/list`          | `{ kinds }`                                                           | `{ items, teams, hidden, legacy: { unavailable, copied, writable } }` |
| `/save`          | `{ scope, teamId?, folder, title, width, height, elements, preview }` | `201 { item }`                                                        |
| `/place`         | `{ id }`                                                              | `{ elements, width, height }`, pictures copied as above               |
| `/rename`        | `{ id, title }`                                                       | `{ item }`                                                            |
| `/rename-folder` | `{ scope, teamId?, from, to }`                                        | `{ renamed }`                                                         |
| `/delete`        | `{ id }`                                                              | `{ ok: true }`                                                        |

`items` are summaries without their elements (`LibraryItemSummary`): id, scope, team id, folder, title, width, height,
kinds, preview, app, created and updated times, and `legacy` for an item read in place. `legacy.copied` names the
caller's own app's shape libraries already copied, so that app leaves them out of what it merges; `legacy.writable` says
whether the caller may tidy them (an account: the first tidy copies the library, above; a guest's stay read-only).
`teams` echoes the caller's teams, for the Save dialog's choices.

Refusals: `400 invalid_body`; `400 invalid_title`, `invalid_folder`, `invalid_elements`; `404 not_found` (no such item,
or one the actor may not see); `403 admin_only`; `409 library_full` past `LIBRARY_ITEMS_PER_SCOPE_MAX` (500) items in a
scope; `413 item_too_large` past `LIBRARY_ITEM_BYTES_MAX` (256 KB of elements JSON); `403 gallery_full` when a team's
gallery can't take a copied picture; `503 media_unavailable` without a bucket.

## Each app's door

Each app's api answers its editor on `/api/library` (`GET` the list, `POST` save, `POST /:id/place`, `PUT /:id`
rename, `PUT /folders` rename a folder, `DELETE /:id`; `PUT` rather than `PATCH` so the api's write rate limit and
read-only token gate apply as to every other write) through `@liveworkspace/media`'s `handleLibraryDoor`, binding
only what is its own: its kinds, its element check and migration, its server-side SVG renderer for the preview, its
media owner rule and its teams claim. A guest has a Personal library and no teams. An app without a media key answers
`503 { error: 'library_unavailable' }`, and its palette shows no Library.

The editor asks for the list the first time something needs it: the palette's Library opening, or Save to Library. An
editor session that never opens either makes no request. The list is asked again after each save, rename or delete.
A document kept only in this browser has no owner on the api, so its editor mounts no Library (livediagram's palette
then shows My shapes as before).

## In the Explorer

Each space's **Shapes**, under its Assets tab in the Explorer ([one-explorer.md](../004-index/one-explorer.md#a-spaces-tabs)),
lists that space's Library, read through the host app's door (`GET /api/library`, the sites registry's `libraryPath`):

- **A team's page** lists the team's items alone (`scope: 'team'`, its `teamId`), and **My Work's** the Personal ones,
  above the shape libraries imported from draw.io (as the page always showed them). Another space's items are never
  on a page: the list the door answers is narrowed to the page's space in the browser, so one read serves the page.
- **As tiles**, grouped by folder (the top first, then each folder by name), each its preview, its title and the app
  it was saved in, newest first within a folder. An item another app saved that this app can't draw still lists (the
  page places nothing); the count the door leaves out (`hidden`) is not shown.
- **Tidying** follows "Who may do what": rename and delete an item on My Work's page; on a team's, only its admins see
  Rename and Delete; a member sees the items and nothing to change. Saving and placing stay in the editor's palette.
- **Empty**, the page says how to add one: select something in an editor and choose Save to Library.

In the editor, the palette's Library and the Save to Library dialog put the open item's space first: a team item's
palette lists that team's items first, then Personal, then any other team's, and Save to Library starts on that team
(Personal on a person's own item).

## Telemetry

Each app counts, under its own name, saving to the Library and placing from it, with whose library as the type and
nothing else (never a title, a folder, a team or an id):

| Event                      | When                                                               |
| -------------------------- | ------------------------------------------------------------------ |
| `Library·Created·Personal` | an item saved to Personal                                          |
| `Library·Created·Team`     | an item saved to a team's library                                  |
| `Library·Added·Personal`   | a Personal item placed (a click or a drop), once the door answered |
| `Library·Added·Team`       | a team's item placed                                               |

The workbench's provider reports both through the app's `onSaved` and `onPlaced`; each app's telemetry dashboard has a
Library chart.

## Account and guest lifecycle

- **A guest signs up**: `POST /owners/merge` moves the guest's Personal items to the account, as it moves their pictures.
- **An account is deleted**: `DELETE /owners/<owner>` deletes its Personal items with its pictures. Items it saved to a
  team stay the team's.
- **A team is deleted** (by an admin, by its last member leaving, or with the account that ran it alone): its Library
  items and its gallery (`team:<teamId>`) go, rows, references and bytes. The media Worker's daily run finds them: it
  lists the teams it holds items or pictures for and asks accounts which of them are deleted (`POST
/api/account/media/teams-deleted`, up to 100 ids a call, with the key the two share, `ACCOUNTS_KEY_MEDIA`). Only a
  team accounts answers as deleted is touched: a live team, a team accounts doesn't know, or no answer at all leaves
  everything as it is, and the next day's run asks again. A member leaving, or being removed, deletes nothing; the
  team keeps its Library. Deleting a team's Library twice changes nothing.

## Out of scope (for now)

- Live-updating components: a placed item is a copy.
- Moving the old shape libraries out of livediagram's and livehuddle's stores in bulk.
- Draw.io export of a library, and libraries from other tools.
