# Explorer filters

Status: shipped. The grammar, matching, suggestion engine and view models live in the shared Explorer
(`packages/explorer/src/lens/` at the repo root); the Explorer page renders the chips, the field, the states and the routes over it.

## What

Every Explorer list can be narrowed by one **lens**: a single filter state written as one string of words and
**tokens**. People pick **chips**; experts type tokens like `made-by:ai edited:7d people:me`
into the Search panel's **Filter This List** ([The field](#the-field)). Both edit the same string:

- Choosing a chip value **writes its token** into the string.
- A token typed into Filter This List **lights its chip**.

One string means the lens fits a URL as it is, and a saved view later is that string with a name.

## Scope and lens

Two different things narrow a list, and they never mix:

- The **scope** is where you are: a folder, a team, My Work. It is the **breadcrumb**, never a chip and never a
  token. A scoped view lists what lives in its scope.
- The **lens** narrows whatever the current view lists.

An **aggregate view** lists designs from every place at once: **Recent**, **Search results** and
**Shared With Me**. Only aggregate views have no scope to narrow by, so only they show the **Space** chip and apply the
`space:` token. Every other design view is a **scoped view**.

## Views

| View                                                     | Route                                                      | Lens                              |
| -------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------- |
| My Work, and each of its folders                         | `/explorer/all`, `/explorer/folder?id=<id>`                | Scoped                            |
| A team, at its root or in one of its folders             | `/explorer/team?id=<id>`                                   | Scoped                            |
| Offline                                                  | `/explorer/offline`                                        | Scoped                            |
| Recent, Search results, Shared With Me                   | `/explorer/recent`, `/explorer/search`, `/explorer/shared` | Aggregate                         |
| Home, Inbox, Timeline, the Library pages, Trash, Invites | Their own                                                  | None                              |

- **Search results** (`/explorer/search`) lists every design the reader can open: their own (My Work and this
  browser), every team's they have joined, and Shared With Me, newest first, with no cap. It has no sidebar row; its
  page title is **Search results**.
- A view that lists no designs has no lens of its own; the Search panel's **All Results** opens Search results with
  the words typed there.
- **A scoped lens reaches the whole scope.** While a lens is set on a scoped view, the list holds every matching
  design in the scope, its subfolders at any depth included, as one flat list, newest first. Folder rows step
  aside while the lens is set and return when it is cleared. A row from a subfolder names its folder (the
  [Recent folder chip](recent-folder-chip.md)).
- **Recent** lists the 12 newest designs that match.
- **Offline**'s designs are the reader's own: they read as Space `mine` and People `me`, and keep their
  **Offline** pill ([Explorer structure](explorer-structure.md#offline-designs)).

## The chip row

Every design view shows one row of chips under its page header and breadcrumb:

- One chip per dimension, in dimension order (Opens in, Made by AI, Edited, People), then **Space**
  on aggregate views only. The folder or team the reader is in is the breadcrumb, never a chip.
- **Clear** ends the row while the lens is set and empties `q`. It keeps its place when hidden, so nothing moves.
- A chip opens a listbox of its values under it. Choosing a value toggles it and leaves the listbox open; Escape,
  Tab, a click outside or the chip again closes it, focus returning to the chip.
- Under the row, every reported issue reads as one line, its word named (the messages of the
  [Token grammar](#token-grammar)).
- On a phone the row scrolls sideways in one line, with no scrollbar under it (the chip cut at the edge shows there is more).

## Dimensions

Each dimension is a closed list of values. The interface says what a value means; it never calls an editor mode a "type".

| Dimension | Key        | Chip label  | Values and their labels                                                                          |
| --------- | ---------- | ----------- | ------------------------------------------------------------------------------------------------ |
| Text      | (none)     | (the field) | Free words                                                                                       |
| Opens in  | `opens-in` | Opens in    | `pages` Pages: the editor mode the design was created to open in                                 |
| Made by   | `made-by`  | Made by AI  | `ai` Made by AI: the design's `source` is an AI tool through the MCP server (not the CLI)        |
| Edited    | `edited`   | Edited      | `today` Today, `7d` Last 7 days, `30d` Last 30 days, `12m` Last 12 months, `this-year` This year |
| People    | `people`   | People      | `me` Me, `others` Others: the owner of a design; the actor of a Timeline event                   |
| Space     | `space`    | Space       | `mine` My Work, `shared` Shared With Me, `team:<id>` the team's name. Aggregate views only       |

- **Opens in** reads the creation intent recorded on the design (Default folders: `opensIn` on the design summary), one value per editor mode (`EDITOR_MODES`). A design whose recorded value is unknown (made before the intent was recorded) matches no value; it shows whenever the dimension is not set.
- **Made by AI is a filter, not a place.** AI-made designs are no bucket of their own: they live at the root of
  their space or in a folder like any other design, and `made-by:ai` finds them anywhere. Every row and card of an
  AI-made design carries a **Made by AI** badge (a sparkle and the words), so what the filter reads is visible. The
  old Generated view's address, `/explorer/generated`, opens Search results filtered by `made-by:ai`.
- **Edited** reads the design's last save, in local time. Today starts at midnight; Last 7 days and Last 30 days count
  back that many days from now; Last 12 months counts back 12 calendar months from now; This year starts at midnight on
  1 January. A save in the future (a skewed clock) counts as edited.
- **People** on a design is its owner: `me` when the reader owns it, `others` otherwise. Every row of Shared With Me
  is `others`.
- **Space** on a design is `mine` for one in My Work or in this browser ([Offline Mode](../006-design/offline-mode.md),
  the designs the sidebar marks "Offline"), `team:<id>` for one in a team, `shared` for a row of Shared With Me. A
  token names a team by id; every label shows the team's **name**, never the id.
- A row that cannot answer a dimension (a Shared With Me row carries no provenance or mode) matches no
  value of it.
- **More filters** (sharing) join later behind a "More filters" disclosure.

## Matching

- A dimension may hold **several values**: they combine with **or** (`edited:today,7d` lists both). Dimensions combine with **and**.
- Text matches the design's **name**: every word must appear in it, ignoring case and accents.
- The empty lens matches everything.

## Token grammar

The string is words separated by whitespace.

- A word of the form `<key>:<values>` whose key is a dimension key is a **token**. `<values>` is one value or a
  **comma list** of them (`edited:today,7d`). Keys and values are read without regard to case and written lower case;
  a team id keeps its case.
- A dimension may also be **repeated** (`people:me people:others`): its tokens' values join, exactly as
  one comma list does. A value listed twice counts once.
- Every other word is **text**.
- A word shaped like a token that is not one stays **text**, whole, and is **reported by a named reason**, never
  dropped. A comma list is reported by its first bad value:

| Reason              | When                                                                      | Message                                                   |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------- |
| `unknown_dimension` | The key is no dimension (`colour:red`)                                    | “colour:red” isn’t a filter, so it’s searched as text.    |
| `missing_value`     | Nothing after the colon, or an empty list entry (`edited:`, `edited:7d,`) | “edited:” needs a value, so it’s searched as text.        |
| `unknown_value`     | A value is not in the list (`edited:never`)                               | “never” isn’t an Edited option, so it’s searched as text. |
| `unknown_team`      | `space:team:<id>` names no team of the reader                             | That team isn’t one of yours, so it’s searched as text.   |

- A valid token that cannot apply is kept in the string, not applied, and reported:

| Reason           | When                                              | Message                                                           |
| ---------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| `space_not_here` | A `space:` token on a scoped view                 | The breadcrumb sets the space here, so Space filters don’t apply. |
| `too_long`       | The string passes 512 characters; the rest is cut | The search is cut to 512 characters.                              |

- A word **being typed** (the caret is in it or at its end, in the field) that starts with a dimension key and a colon
  is **pending**: neither applied nor text, and not reported until the caret leaves it.

The **canonical** string writes **one token per dimension, its values as a comma list**: the tokens in dimension order
(Opens in, Made by, Edited, People, Space), each list in its dimension's value order (teams after My
designs and Shared With Me, by id), then the text words, single spaces between. Parsing accepts both spellings;
writing produces only this one. Writing a chip edits the string in place: the dimension's tokens merge into one,
written where the first stood, or added after the last token; clearing a chip removes every token of its dimension.

## The field

The lens has no field of its own (Work Tracker 1574). The header's search box and Home's hero's are launchers of the
one Search panel ([site.md "Search"](../../../../liveworkspace/docs/specs/010-site/site.md#the-explorer-explorer)):
they search nothing inline. Words and tokens typed in the panel reach a list through its **More** group:

- **Filter This List by "<words>"**, on a list that takes a lens (My Work, a folder, a team, Recent, Shared With Me,
  Offline, Search results): the list on screen with `?q=<words>`, read by the same grammar, so
  `made-by:ai edited:7d` lights those chips. A token the view cannot apply (Space on a scoped view) is muted on its
  chip and says why.
- **All Results for "<words>"**, everywhere: Search results with `?q=<words>`.

The chip row is the lens's control on screen: each chip writes its token, **Clear** empties the lens, and the words
the lens holds are reported beside it.

### Accessibility

- After the lens changes, a polite **live region** announces the count once it settles: "12 of 40 designs",
  "40 designs", or "No designs match".
- Chips sit in a `group` named "Filters". A chip is **multi-select**: a button with `aria-haspopup="listbox"` and
  `aria-expanded`, named "Edited: Today, Last 7 days" when set and "Edited, any" when not, opening a listbox with
  `aria-multiselectable="true"`. Its options are `option`s with `aria-selected`; choosing one toggles it, and the
  first option, "Any", clears every value. **Made by AI**, a dimension of one value, is a toggle button with
  `aria-pressed`.
- A set chip shows its values as text and each chosen option a check, never by colour alone. Text and focus rings meet WCAG 2.2 AA
  contrast; every chip is at least 24 by 24 CSS pixels. Nothing animates under reduced motion.

## URL and carry-over

- The lens lives in the view's URL as `?q=<string>`, whitespace collapsed, removed when empty. Every change replaces
  the current history entry (no entry per keystroke). The lens changes only by a
  chip, Clear or a link, one write each.
- Moving between aggregate views **carries** the lens. Entering a scoped view, or a view with no lens, starts with an
  empty lens; each view's URL keeps its own. Back and Forward restore the lens of the entry they land on.
- The lens is **not** stored: a new session starts unfiltered. Saved views come later.

## States

| State          | Shows                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| Empty          | The view's own empty copy, unchanged: there is nothing here at all                                   |
| Filtered empty | "No designs match these filters", the reported reasons under it, and **Clear Filters** (empties `q`) |
| Failed         | "Couldn’t load designs" and **Try again**; the lens stays as it was                                  |

- **Failed** replaces the list when the view's last read failed: the reader's own designs for their own views,
  Recent and Search results; the shared list for Shared With Me. A failed read never reads as Empty.
  When only the shared list failed, the other views still list what loaded, and a notice says the designs shared
  with the reader could not load.
- The live region speaks only on design views, and only after the lens changes.

## Telemetry

Each time a dimension gains a value it did not hold, from a chip, an accepted suggestion or a typed token, the Explorer emits
`Explorer / Selected / <Dimension>` once, with `<Dimension>` from the closed set `Text`, `OpensIn`,
`MadeBy`, `Edited`, `People`, `Space` ([Telemetry](../017-telemetry/telemetry.md)). Text counts when it goes from empty to
non-empty. Never a value, a word or an id. A lens arriving with a link, or restored by Back, counts for nothing: only
the reader's own change does.

## Help

The help centre's [Search and filter designs](../../../../liveworkspace/apps/help/app/explorer/filters/page.mdx) article describes the
field, the chips and the typed filters; Search results opens it from its Help button.
