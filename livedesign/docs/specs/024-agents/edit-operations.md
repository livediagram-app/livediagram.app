# Edit operations

**Status: built.** `@livedesign/edit-operations` reads both forms and applies every operation below, by ref or
selector, through the changeset route; the MCP's `ops` mode takes refs. A result's footer names the [lint](page-lint.md)
verdict; the [CLI](../015-api/cli.md) writes through the same changeset route.

An **edit operation** is one step of a [changeset](agent-changesets.md): a small, closed vocabulary of
intent-level verbs addressed by ref or selector, compiled by the api into element ops. Building from scratch and
editing an existing tab use the same operations; a full rebuild uses `replace`. The evidence behind the model is in
`docs/research/agent-cli/editing-models.md`.

## The vocabulary

| Operation | Line form                                                                   | Does                                                                                          |
| --------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `add`     | `add <kind> [id=<id>] key=value… [<placement>]`                             | Creates an element, sized for its label by the kind's factory                                 |
| `set`     | `set <selector> key=value… [all]`                                           | Changes the named fields; `key=` unsets one                                                   |
| `rm`      | `rm <selector> [all] [keep-arrows]`                                         | Removes; arrows pinned to it go too and are listed, or stay with free ends with `keep-arrows` |
| `move`    | `move <selector> <placement> \| by=dx,dy [all]`                             | Moves; pinned arrows follow; a frame carries its members; membership changes are reported     |
| `connect` | `connect <a> -> <b> [id=<id>] [label=…] [line=…] [again]`                   | A pinned arrow, anchors chosen facing each other; a second arrow a→b needs `again`            |
| `rewire`  | `rewire <arrow> from=<x> [to=<y>]` or `to=<y>`                              | Moves one or both ends of an arrow to other elements                                          |
| `insert`  | `insert <kind> [id=<id>] key=value… between <a> <b>`                        | Puts a node on the a→b arrow: that arrow becomes a→new, a new arrow new→b copies its style    |
| `wrap`    | `wrap <selector…> in frame [id=<id>] key=value… [tidy] [absorb\|make-room]` | Draws a frame around the members; `tidy` lays them out compactly first                        |
| `unwrap`  | `unwrap <frame>`                                                            | Removes the frame and keeps its members where they are                                        |
| `order`   | `order <selector> front\|back\|above=<x>\|below=<x>`                        | Changes stacking; frames stay behind their contents                                           |
| `layout`  | `layout <selector> [style=flow\|tree\|mindmap] [direction=down\|right]`     | Lays out only the selection, keeping its top-left corner                                      |
| `detach`  | `detach <instance>`                                                         | Replaces a component instance with its main's elements as it draws them, fresh ids            |
| `test`    | `test <selector> key=value…`                                                | Fails the changeset unless the element holds these values                                     |

- **`replace`** is the other changeset body: a whole tab from `template` or `elements`, exactly
  as the MCP takes them ([MCP server](../015-api/mcp-server.md) §4.3). It is still a changeset: previewed, based,
  On a tab that exists, a `template` lands as the editor's start lands it: the tab keeps its id, name and theme, and
  takes the template's elements and its pages and look, the tab's old pages going with its elements. An open editor
  sees them at once, as it sees an agent's page change; reverting the changeset takes back its elements only.
  attributed and revertable.
- **Ids** given with `id=` name the new element, so later operations in the same changeset can refer to it. An id is
  a slug id (`^[a-z][a-z0-9_-]{0,23}$`, as [Design views](design-views.md#refs) defines it). Without one, a new
  element takes the slug of its label, or of its kind when it has none (`arrow`, `arrow-2`).
- **Fields** are named by the aliases below or by any stored field of the element's type, as the
  [element format](../015-api/mcp-server.md) names it. Fields that travel live between people (comment threads,
  checklist ticks) are not changed by edit operations; comments have their own endpoints. A named `x`, `y`,
  `width` or `height` is a stored, absolute coordinate.
- **Values** use the design's vocabulary: `shape=stadium` (off-vocabulary shapes coerced as the MCP does),
  `fill=green` (a theme slot: `theme`, the theme's own colour, or one of the six hues the Quick Style bar offers
  for that theme, which follow a theme change; a hex value is accepted with the warning `colour_overrides_theme`,
  a sticky's colours excepted, which take the sticky palette's names), `text=sm`, `note="…"`, `line=angled`. A shape's
  label over 40 characters keeps the heading and moves the full text into the note; an arrow's
  label is cut; a sticky's or a text's label is its content and is kept whole. Every style key a
  [view](design-views.md) prints (`stroke=`, `text-color=`, `border=`, `font=` beside `fill=`, `text=`, `line=`)
  writes back unchanged.
- **Closed vocabularies.** A stored field with a closed list of values (`textSize`, `textAlignX`, `textAlignY`,
  `iconPosition`, `arrowStyle`, `arrowEnds`, `arrowheadShape`, `strokeStyle`, `borderRadius`, `iconWeight`, `font` (the editor's
  faces and the logo pages' display library: a family name such as "serif" drew in the tab's font in silence), and the card and block kinds'
  `accentEdge`, `cardMedia`, `chipLook`, `attachAt`, `pyramidVariant`;
  `ELEMENT_FIELD_VALUES` in `@livedesign/design`) refuses a value off it as `invalid_value`, naming the values it
  takes (a `textSize` may also be a pixel number, as a Step number stores one), as the MCP's whole-element check does: `textSize=xl` used to be stored and drawn as tiny overlapping text.
- **Components** ([Components](../009-elements/components.md)). An instance is placed with an ordinary `add`:
  `add instance componentId=<id> [width= height=] [<placement>]`, the main's frame its box when no size is given
  (the [`components` view](design-views.md#the-views) lists the ids). A main the design does not hold is refused
  (`invalid_value`, naming the mains). Its overrides are an ordinary field: `set <instance>
componentOverrides={"<main element id>":{"label":"Home","fillColor":"#0ea5e9"}}` names every override (fields
  `label`, `fillColor`, `strokeColor`, `textColor`, `iconId`), and `componentOverrides=` clears them. `detach`
  replaces an instance, in its place in the stack, with the main's elements as that instance draws them (its
  overrides, scale, rotation and layer), each with a fresh slug id; arrows pinned to it keep that end as a free
  point. `detach` of an element that is not an instance, or whose main the design does not hold, is refused
  (`invalid_value`). An edit session's fields (`componentEditBy`, `componentMember`) are a person's and refused.
  Making a component and changing a main are not edit operations: they write the library
  ([CLI](../015-api/cli.md) `component make` / `component set`, the MCP's `change_components`).
- **Locks.** A changeset on a locked tab is refused, and so is an operation that changes a locked element or an
  element on a locked layer (`element_locked`).

## Two forms, one model

- **Line form**, one operation a line, values with spaces quoted, `#` starting a comment line. What agents write in a
  heredoc.
- **JSON form**, one object a line (`{"op":"set","target":"n3","fields":{"label":"Sign in"}}`). What scripts produce.
- One parser turns the line form into the JSON form; the api accepts both.
- The MCP's `ops` mode compiles to these operations: its `add` is `add` with a whole element, `update` is `set`,
  `remove` is `rm`, so removing a node removes its arrows and updating an unknown id is refused.

## Selectors

A selector is a ref, or `key:value` tokens joined by spaces (all must match), in the token style of the Explorer's
filters ([Explorer filters](../013-workspace/explorer-filters.md)), one value a token:

| Selector                       | Matches                                                                   |
| ------------------------------ | ------------------------------------------------------------------------- |
| `146b`, `orders`               | That element (ref, prefix or id)                                          |
| `"Orders service"`             | The element with that label, ignoring case; `label~orders` is a substring |
| `type:sticky`, `shape:diamond` | By kind as the outline prints it or element type, or by shape             |
| `in:c991`                      | Members of a frame                                                        |
| `n3->n4`, `from:n3`, `to:n4`   | Arrows by their ends                                                      |
| `downstream:n3`, `upstream:n4` | Elements reachable along arrows                                           |
| `selected`                     | What the agent's owner has selected in an open editor                     |

A selector must match exactly one element unless the operation says `all`. No match is refused with the nearest
labels; several matches are refused with the candidates. `selected` with nothing selected is refused. `wrap` and
`layout` act on many by nature: `wrap`'s members are each ref or quoted label given, plus whatever its other tokens
match together.

**Membership** is the smallest frame holding an element's centre, the rule [views](design-views.md) nest
by; it decides `in:`, what `wrap` would capture, what a moved frame carries and the membership lines of a result.
The editor's drag carries by the same rule ([Canvas and palette](../008-canvas/canvas-and-palette.md)), so an agent's
`move` and a person's drag take the same elements along.

## Placement

`add` and `move` take one of: `right-of:<x>`, `left-of:<x>`, `above:<x>`, `below:<x>` (with `gap:<n>`),
`after:<x>` (along the flow of x's outgoing arrows), `inside:<frame>` (the next free slot), `align:<x>` (sharing x's
centre on the axis the element is already nearer it), `at:x,y`. `inside:<frame>` may also go with a side
(`inside:<frame> right-of:<x>`): beside x, which must be inside that frame (refused, naming the frame,
otherwise), the way a model writes "in the group, next to x". A side may also take `align:<x>`
(`below:<frame> align:<x>`): beside the reference, centred on x across the side, so a box goes under a group, outside
it, lined up with one of its members. Without one, a new element goes beside the last one added, or right of the
content. To place beside a group but outside it, place against the frame itself. An occupied spot moves along the placement axis until free. Coordinates shown and
taken are rounded and relative to the tab's content origin.

## Layout on edit

The layout an agent did not ask to change stays put:

- `set` changes no geometry it is not given, except a box growing around its centre to fit a longer label
  (reported).
- **A new box matches its siblings.** `add` and `insert` of a shape given no size take the text size most boxes of
  that shape on the tab wear and at least their median size (grown only for a longer label), so a step added to a
  drawn flow is not a small box wrapping its label mid-word. Siblings shorter than the palette's box of their shape
  wear the template look, and the label is measured as that look measures, from their size: a short label takes
  their size exactly, never the palette's taller square, and keeps their height while its label holds one line. On
  a tab with no box of that shape, it takes the template's proportions
  (180×64 for a square). Either way the label is measured at the box's
  own text size, and a label written over several lines line by line.
- **A new box placed beside a member joins its frame**: `add` with a placement against an element inside a
  container grows that container (`widened`, `taller`) to hold the new box with its padding, as an insertion does,
  instead of the box landing just outside it. The box lands beside its neighbour, making way only for what the
  container holds, and what sat past the container on the side it grew, within its span, moves on by the growth, never
  taken in. A box `inside:` a container that holds something grows it the same way.
- **A new arrow takes the tab's line.** `connect` with no `line=` draws with the line most of the tab's pinned arrows
  use: angled (anchors along the axis the two boxes lie on, bent twice, down, across and down) or curved; a
  given `line=` wins. **An angled arrow joins its source's trunk**: where the source already sends an exact-ended
  angled arrow out of the side that faces the new target (a gateway fanning down to its services), the new arrow
  leaves from that point too and bends in the trunk's channel, into the target's facing side, so a service added
  to the row hangs off the gateway's bar like its siblings rather than running sideways behind them.
- **A member moved out leaves no hole.** `move` that takes a box out of its frame gives back the room it
  had stretched: on each side but the top (the heading's), where the box reached past what stays, the container
  comes in to what stays with its padding (`narrower`, `shorter`), and what lay past that edge moves back with it,
  as growing moved it on. A container left empty keeps its size.
- **A re-ended arrow is re-routed.** `set` of an arrow's `from` or `to` drops its old bends (unless it writes new
  ones), and an angled arrow bends twice between its new ends, meeting both square. So does an arrow a `move`
  re-anchors with one end's box moved and the other not: kept, its old bend ran the line through the moved box.
  An arrow whose two ends moved together moved whole, and keeps its route.
- `insert` places the node at the midpoint and **makes room**: everything beyond it along the flow, within the same
  frame, or outside them within b's connected group along arrows, shifts by the node's size and the gap
  (reported as moves), whatever room there already was. A frame holding shifted members grows with them.
  Several a→b arrows are refused as `target_ambiguous`.
- `wrap` refuses to capture an element that is not a member (`frame_captures`) unless told `absorb` or `make-room`.
- Only `layout` and `replace` lay out many elements, and only those they name.

## Results

A changeset answers with what it did, one line per element, the same text for a dry run and a write:

```text
~ n3  label "Login"→"Sign in" · shape square→stadium · widened 140→160
+ verify  square "Verify email" @40,300 140×60
~ f2  taller 200→300
~ a3  to n4→verify
+ arrow  verify→n4 (style of a3)
» n4 n5 n6 n7 n8  +0,+100 (make room)
f2  +verify
rev 41→42 · cs_8k2m4q7d1x · lint clean · revert: livedesign changeset revert 3f9c2a71-… cs_8k2m4q7d1x
```

`+` added, `~` changed (before→after), `-` removed, `»` moved without being named, a container ref followed by its
membership changes, `!` a warning. The last line carries the revision, the changeset, the
[lint](page-lint.md) summary and the revert command.

## Rejections

A rejected changeset applies nothing and names the operation, the code, the offending value and the way out:

```text
error target_ambiguous · op 2 · set "Pay" fill=green
  "Pay" matches 3 elements:
    n7  square "Pay" in f2
    n9  sticky "Pay"
    a4  arrow n3→n7 "Pay"
  hint: use a ref, narrow with type:square, or add all
nothing was applied
```

| Code                 | When                                                                                                                                                                                                                                              | Names                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `parse_error`        | A line does not parse                                                                                                                                                                                                                             | The column and what was expected       |
| `unknown_operation`  | Not in the vocabulary                                                                                                                                                                                                                             | The vocabulary                         |
| `target_not_found`   | A selector matches nothing; up to 10 such operations are named in one answer, the rest read on past it (any other refusal stops at once and is named after them); a miss on what a skipped operation would have made names that operation instead | The nearest labels and refs            |
| `target_ambiguous`   | Several matches without `all`                                                                                                                                                                                                                     | The matches                            |
| `unknown_field`      | A field the kind does not have                                                                                                                                                                                                                    | The kind's fields                      |
| `invalid_value`      | A value outside the vocabulary or range                                                                                                                                                                                                           | The allowed values                     |
|                      | An `iconId` that names no icon                                                                                                                                                                                                                    | Icons like it (`flame` → `emoji-fire`) |
| `id_taken`           | `id=` collides                                                                                                                                                                                                                                    | A free id                              |
| `arrow_exists`       | `connect a -> b` when an a→b arrow exists, without `again`                                                                                                                                                                                        | The existing arrow                     |
| `not_connected`      | `insert between a b` with no a→b arrow                                                                                                                                                                                                            | The arrows touching a and b            |
| `frame_captures`     | `wrap` would capture a non-member                                                                                                                                                                                                                 | The bystanders                         |
| `element_locked`     | The tab, a target or its layer is locked                                                                                                                                                                                                          | Each locked element or the tab         |
| `test_failed`        | A `test` does not hold                                                                                                                                                                                                                            | Expected and actual                    |
| `changeset_conflict` | A target changed since the base                                                                                                                                                                                                                   | Each element as read and as now        |
| `elements_held`      | A target is selected by a person                                                                                                                                                                                                                  | Each element and who holds it          |
| `invalid_result`     | The result fails validation                                                                                                                                                                                                                       | The element, field and rule            |
| `not_expressible`    | A strict source's tab would hold residue (`422`)                                                                                                                                                                                                  | Each element and field                 |
| `too_large`          | Over `CHANGESET_MAX_OPERATIONS` or the tab cap                                                                                                                                                                                                    | The cap                                |

A `parse_error` on an `add` whose stray word reads as a placement (`right:n3` for `right-of:n3`) names the placements
there are, in its expectation and its hint, rather than the hint for quoting a value with spaces.

## Where the engine lives

One pure engine, `@livedesign/edit-operations`, on top of `@livedesign/design`:

- `applyEditOperations(tab, operations, options) → { tab, results, elementOps, inverse, warnings, targets, createdIds } | { errors }`,
  and `applyReplace` beside it for a `replace` body, with the same answer. `targets` are the existing elements the
  operations resolved, which the changeset fingerprints and checks for holds; `createdIds` are the elements it
  created.
- Refs, slug ids, kind words, membership and the content origin come from `@livedesign/design`, shared with the
  views and the lint, as do the label cap and the MCP's normalisation.
- The api runs it for every changeset, handing it the design's mains (`components`) only when an operation places
  or detaches an instance; the CLI runs it only to parse and to print.
