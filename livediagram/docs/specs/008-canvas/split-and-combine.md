# Split into Shapes and Combine Shapes

A box often starts life holding a list: "site, help, accounts, index, media" under an arrow from the thing that serves
them. Turning that list into one box per item used to mean duplicating the box and retyping each item. Two verbs in
the element menu do it, and undo it, in one step each. Neither uses AI: splitting on commas, semicolons, new lines and
bullets is deterministic, instant, free and works offline (owner, 2026-12-06, Work Tracker 1598).

## Split into Shapes

**Where.** A row in the single-element menu's placement band, after Rotation and before the Appearance band, named
for what it will do: **Split into N Shapes** (N, the item count, e.g. "Split into 11 Shapes"). It shows only when
the element can be split (below) and its text holds two or more items; otherwise it is not drawn at all.

**What can be split.** A shape that carries a text label (not a self-drawing data shape: charts, progress, code and
the rest), a text element or a sticky note. Not a mind node or a flowchart step or lane (their place is their
structure, which a split would break), not an event-storming note (a lane holds it, and its kind is the notation), not
a chip riding a host (a badge, a step number, a pointer note), and not a locked element, one on a locked layer or one a
collaborator is holding.

**The items.** The label's plain text, read left to right by one tokenizer (no regular expression with repeats):

1. **New lines first.** Two or more non-empty lines make one item per line; commas inside a line stay ("Paris,
   France" on its own line is one item).
2. **Otherwise, one line** splits on semicolons when it holds any, else on bullets (`•`) when it holds two or more,
   else on commas.
3. **Bullets and numbers go.** A leading `-`, `*`, `+`, `•`, `·`, `◦`, `▪` or `‣` followed by a space, and a leading
   number or single letter closed by `.` or `)` and a space (`1.`, `2)`, `a.`), are stripped from each item.
4. **"and" joins the last item.** In a comma list of two or more items, a last item starting with `and ` or `& `
   loses it ("a, b, and c"), and a last item holding `and` once is split there ("a, b and c"). A single item with
   "and" ("salt and pepper") is never split.
5. **Blanks go.** Each item is trimmed; empty ones (a trailing comma, a blank line, `, ,`) are dropped.
6. **At most 200 items** (`MAX_SPLIT_ITEMS`). A longer list is not offered: two hundred boxes is already a wall.

The rules cut items that hold a comma of their own on one line ("Paris, France, Berlin, Germany" makes four). One undo
puts the box back, and writing one item per line keeps such commas.

**The shapes.** One per item, the same kind, style, size, rotation and layer as the original, each taking its item as
its whole label; when an item's longest word would not fit the original's width, every shape widens to fit it (one
width for all, so the grid stays even; up to 480 px; a fixed-size element keeps its size), so no word is cut in two (rich-text runs are dropped: the formatting belonged to the whole list). They sit in a tidy grid where
the original stood: `ceil(sqrt(N))` columns, rows filled left to right, `SPLIT_GRID_GAP` (24px) between them, the grid
centred on the original's centre across and starting at its top. They take the original's place in the stacking
order. The **first item keeps the original's id**, so its comments, note, link, action and attached badges stay with
it; the other items are new elements with none of those. In that sense the original goes: nothing shows the list any
more.

**Arrows.** Every arrow with an end pinned to the original stays on the first item, and a copy of it is pinned to
each of the other items at the same anchor (an arrow from www.liveworkspace.app to the list now points at each item).
The copies keep the arrow's look and label but not a bend (`curveOffset`, `curvePoints`), which belonged to the old
geometry. A self-loop on the original becomes a self-loop on each item.

**After.** The new shapes are selected together, so a nudge or a restyle applies to all of them.

## Combine Shapes

**Where.** A row in the multi-selection menu's placement band, after Rotation, named **Combine N Shapes**. It shows
when two or more members of the selection can be combined (the same kinds that can be split, by the same rules,
except that an empty label is fine); otherwise it is not drawn.

**Reading order.** The members are read in rows: sorted by their top, a member whose vertical centre falls within
half the shorter height of the row's first member joins that row, and each row reads left to right.

**The shape.** The first member in reading order is kept (its id, kind and look: a selection of different kinds or
styles takes the first one's). Its label becomes every member's label in reading order, one per line, blanks left
out; rich-text runs are dropped. It is sized to fit: at least as wide as the widest member and as its longest word
needs (so no word is cut in two; up to 480 px, past which a word wraps as it would anyway), and at least as
tall as the lines need (estimated from the label's font size and the lines' widths, as text sizing to its words is), never
smaller than it was. A fixed-size element keeps its size. It sits centred across the members'
union, at the union's top. The other members go, with any badge, step number or pointer note riding them.

**Arrows.** Every arrow pinned to a member that goes is re-pinned to the kept shape at the same anchor. A re-pinned
arrow that now runs from the kept shape to itself (it joined two members) goes. A re-pinned arrow that joins the same
two ends in the same direction as an arrow already there goes too: an arrow the combine did not touch always stays,
and of re-pinned ones the first in stacking order stays. A free end or an end on another arrow counts as the same end
only at the same point.

**After.** The combined shape is selected.

## One step, live, and who may

- **One undo step each.** The new shapes, the removed ones and every arrow change land in one commit of the active
  tab, so one undo restores the board exactly, and collaborators receive it as one change: no peer ever sees an arrow
  pinned to a shape that is not there yet.
- **Share roles** ([Share roles](../013-workspace/share-roles.md)): an **Editor** splits and combines. A
  **Participant** never does: both add or remove shapes and reshape arrows, which is the board's structure. A
  **Viewer** never does. Neither row is in the read-only element menu, and the gate is the session's `can.level`
  (`canSplitShape`, `canCombineShapes` in `apps/editor/lib/split-combine/split-combine-gate.ts`), not `isReadOnly`.
- **Telemetry**: `track('Element', 'Changed', 'SplitShapes')` and `track('Element', 'Changed', 'CombineShapes')`.

## Where it lives

- `apps/editor/lib/split-combine/split-items.ts`: the item tokenizer (`splitItems`), linear in the text.
- `apps/editor/lib/split-combine/split-shape.ts`: `splittable`, `splitShape` (pure, the grid and arrow copies).
- `apps/editor/lib/split-combine/combine-shapes.ts`: `combinable`, `readingOrder`, `combineShapes` (pure).
- `apps/editor/lib/split-combine/split-combine-gate.ts`: the role gates.
- `apps/editor/hooks/canvas/useSplitCombine.ts`: the two commits, the selection after and telemetry.
- The menu rows: `components/palette/EditorContextMenu.tsx` (Split) and `MultiPlacementSections.tsx` (Combine).
