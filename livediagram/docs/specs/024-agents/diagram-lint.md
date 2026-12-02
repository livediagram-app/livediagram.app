# Diagram lint

**Status: built**, with the [CLI](../015-api/cli.md)'s `tab lint` and `graph lint` (`--compare`).
`@livediagram/diagram-lint` checks a tab; the api serves `?view=lint`, every changeset, dry run and revert carries
the verdict, and the MCP's write tools carry the summary line.

The **diagram lint** reports what is wrong with how a tab is drawn, as text an agent can act on without looking at
an image: about 100 tokens where a preview costs about 1,000, and usable by models that cannot see. On a measured
15-node architecture, grouping by tier gave 5 crossings and 2 arrows behind boxes, which only a check or a look could
reveal (`docs/research/agent-cli/authoring-from-scratch.md`).

## Findings

Each **lint finding** has a code, a severity, the refs involved and a fix phrased as a command or operation.

| Code                | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `box-overlap`       | error    | Two boxes that arrows connect partly overlap; one wholly inside another does not count                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `arrow-dangling`    | error    | An arrow pinned to a missing element                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `arrow-behind-box`  | warning  | An arrow passes through a box it does not connect (not one drawn over boxes by choice, `routeBehind: false`; nor a mark on a line, a thin unlabelled bar such as a lifeline, an unlabelled panel holding other boxes, or a rule)                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `edge-crossings`    | warning  | More crossing arrow pairs than `LINT_CROSSINGS_PER_ARROW` × arrows (a line drawn over by choice, `routeBehind: false`, and a rule, a line with free ends and no heads, cross by design and are not counted)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `edge-overlap`      | warning  | Two arrows run on top of each other: a stretch of their lines, at least `LINT_EDGE_OVERLAP_MIN_PX` long, lies within `LINT_EDGE_OVERLAP_GAP_PX` of the other and parallel to it, so they read as one doubled line (a line drawn over by choice and a rule excepted, as for crossings; a fork or merge where both share one end, its run touching that end, reads as one line branching and is not counted). Two angled lines, neither dotted and not leaving one element together, also count when they run side by side 4 to 16 px apart for 60 px or more, a fan's ends included ("run side by side"). Its fix re-routes one of them with a line style that parts them, else moves a box |
| `label-collision`   | warning  | An arrow label overlaps a box (never a backdrop: an unlabelled panel wholly holding other boxes, a matrix's quadrant or band) or another arrow's label, or another arrow's line strikes it through (a run along its own track aside); its fix says how many characters fit on the edge's longest run, or, with no box in the way (another label or a line), where along its own line it sits clear; also an actor whose name is not set under its figure (`textAlignY` other than bottom), written over the stick figure                                                                                                                                                                   |
| `label-overflow`    | warning  | A label needs more lines than its box holds (a rich label measured at its runs' own sizes), or a card's title or subtitle is cut short with an ellipsis, or its description runs past the card's foot; or a box is narrower than its longest word (an inline icon's room taken off), which then breaks mid-way, or a frame or boundary narrower than its heading. Each fix gives the width or height that holds it                                                                                                                                                                                                                                                                         |
| `node-isolated`     | warning  | A labelled shape with no arrows on a tab that is otherwise a graph (an unlabelled one is decoration: a key's sample, a card; a marker on a card, a badge, step number, sticker or icon, is part of what it marks; a template's scaffold-layer furniture and its key are never nodes)                                                                                                                                                                                                                                                                                                                                                                                                       |
| `group-escape`      | warning  | A member lies outside its frame (a thin unlabelled bar, a lifeline, runs through fragment frames by design)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `group-split-edges` | info     | Most of a frame's arrows cross its border, when some run inside it (a frame none of whose arrows run inside is a role group, a services tier, split by design) and the flow does not pass through it (a pipeline stage: every arrow in from wholly before it and every arrow out to wholly after it, down or across)                                                                                                                                                                                                                                                                                                                                                                       |
| `duplicate-label`   | info     | Two boxes share a label (a card's title and subtitle count too, so mirrored cards differ; event-storming notes other than domain events repeat by design and never count)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `flow-backwards`    | info     | Arrows point against the flow direction (not one that closes a loop: a retry runs back by design)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `aspect-extreme`    | info     | The drawing is more than `LINT_MAX_ASPECT` times wider than tall, or the reverse, on a graph, or on a tab with no frames or lanes whose boxes some line joins (a board of columns and stickies is shaped by its design)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `colour-on-themed`  | info     | A fill or stroke the tab's theme would not paint, on an element the theme colours, bound to no preset or swatch (stickies, a mind map's branch hues and a C4 element's kind colours excepted). A changeset's lint names only the colours that write set, never a template's own (a replace landing a template, or a template's tabs at `create_document`, name none); a template's scaffold layer is never judged                                                                                                                                                                                                                                                                          |
| `text-overflow`     | warning  | Two texts print over each other, on any tab (a board's column heading wrapped onto its subtitle). Turned text and text on a curve are left out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

- A fix never lays out shapes alone on a tab with frames or lanes: `layout` would leave the groups behind, so there a
  crossing fix reroutes an arrow, and the drawing's shape is the groups' to set.
- The error codes judge the diagram's graph. Boxes no arrow connects are decoration (an icon on a card, a sticker,
  a Venn circle) and may overlap by design; a line with both ends free is a drawing, not a broken arrow. The
  editor's templates use both and lint without errors.
- The group codes judge frames, not lanes. An element belongs to the smallest frame or lane holding its centre,
  the containment the views use.
- Whether the story reads is not linted; that is what the preview is for.

## Output

```text
5 crossings · 2 behind · 0 overlaps · 1317×1196 → 2 warnings, 1 info
W arrow-behind-box   orders→bus passes behind pay            fix: drop the groups, or lines: angled
W arrow-behind-box   bus→notify passes behind pay            fix: drop the groups, or lines: angled
I group-split-edges  core: 12 of 13 arrows cross its border  fix: group by ownership, or drop the groups
```

- One summary line, then one finding a line, refs first, each ending with its fix.
- The summary line adds `· N doubled` after the overlaps when `edge-overlap` found any (`edgeOverlaps` in the
  measures); a clean tab's line is unchanged.
- `--compare direction,groups,lines` lays a graph source out in each variant and prints one line of measures each,
  marking the best.
- `--json` returns the findings as an array.
- `tab lint` and `graph lint` exit 1 when any finding is an error, else 0.

## Where it runs

- One pure package, `@livediagram/diagram-lint`, using the geometry `@livediagram/document` already has
  (`arrowRoutePoints`, `pathsCross`, `pathPassesThrough`, the element grid, refs and containment). It reads each line
  as drawn: ends sharing an anchor fanned apart as the renderers and the label pass place them, so a label sitting
  between two fanned lines is never called struck, and a spot it names for a struck label is clear on the drawing.
- Every changeset result's last line carries the lint verdict, `lint clean` or `lint 2 warnings, 1 info`
  ([Edit operations](edit-operations.md#results)); `tab lint` shows the findings. A changeset lints its whole result
  tab, not only what it touched.
- The api serves a stored tab's lint as a view, `GET /api/documents/:id/tabs/:tabId?view=lint`
  ([Document views](document-views.md)); the CLI's `tab lint` reads it.
- The CLI lints a graph or Mermaid file locally, before anything is written (`graph lint`).
- **Untangling a graph.** `untangleGraph` draws a graph source again in both directions and every line style, even
  ones the source set, lints each, and returns the variant that tangles least, only when it clearly beats the source
  as given (crossings, behind and doubled down by `LINT_UNTANGLE_MIN_SHARE` and at least `LINT_UNTANGLE_MIN_DROP`, no
  new errors). It runs only on a flow or tree layout with some tangle (a mind map, cycle, sequence, storm, lanes or C4
  layout sets its own shape), and only when a call asks to tidy: the layout already picks its direction by drawn
  crossings and its router prices each crossing, so for a source that sets neither, the variants measured no better
  and cost a layout and lint each. The MCP runs it on `tidy: true`
  ([MCP server](../015-api/mcp-server.md#43-create_document)), and a crossing warning still standing on any write
  names the next call: the finding's fix as `update_document` edits, or a tidy.
- The MCP appends the summary line to the result of every tool that writes a tab's elements: `create_document`,
  `add_tab` and `update_document`. An `update_document` whose edit changed nothing records no changeset and so has
  no changeset lint: it reads the tab's lint view instead, so the answer still lists what is wrong with the tab.

## Properties

- **Deterministic**: the same tab gives the same findings in the same order, so one fixture pins each code.
- **Bounded**: above `LINT_MAX_ARROWS` arrows the pairwise checks (`edge-crossings`, `edge-overlap`) are skipped and
  the summary says so; every other check runs.
- **Observable**: each run logs `[lint] run` with its counts, never content.

| Constant                   | Value | Why                                                       |
| -------------------------- | ----- | --------------------------------------------------------- |
| `LINT_CROSSINGS_PER_ARROW` | 0.25  | A few crossings in a dense graph are normal; many are not |
| `LINT_MAX_ASPECT`          | 3     | Beyond 3:1 a diagram reads badly on a screen and in a PNG |
| `LINT_MAX_ARROWS`          | 300   | Pairwise checks stay under a few milliseconds             |
| `LINT_EDGE_OVERLAP_GAP_PX` | 4     | Lines this close read as one doubled line                 |
| `LINT_EDGE_OVERLAP_MIN_PX` | 20    | A shorter shared stretch reads as lines meeting           |
| `LINT_UNTANGLE_MIN_SHARE`  | 0.2   | A variant must clearly beat the layout asked for          |
| `LINT_UNTANGLE_MIN_DROP`   | 2     | One crossing fewer is not worth a different layout        |
