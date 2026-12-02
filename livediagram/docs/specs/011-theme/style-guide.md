# Style guide

When to use each part of a tab's style, so an agent dresses a diagram for its content and tone as a person does in
[Tab Style](canvas-and-theme-dialog.md) (owner, 2026-12-02: "each theme and style describes when to use it ... a non
formal document might use marker and a less formal font, but a system diagram would probably use professional"). It
follows livedocuments' style guide (livedocuments `docs/specs/011-theme/style-guide.md`). Code:
`packages/document/src/style-guide.ts` (the notes and looks) and `apps/mcp/src/look-picker.ts` (the choice an
agent leaves to the server).

## What it holds

- A **use when** line and a tone (formal, neutral, friendly, playful, bold) for every theme the catalogue offers
  (UML included), every [finish](../008-canvas/finish.md) and every [typeface](../004-interface-design/fonts.md). The
  catalogues stay the source of the ids; tests hold the guide to them: every id described, none unknown.
- **Looks by kind**: whole looks by the kind of diagram and its occasion, each a theme, finish and typeface that go
  together, with the words that point to it. Each one wears the colours, finish and type of one of Tab Style's Looks,
  so it reads as a look a person would pick:

| Look           | For                                                                         | Theme   | Finish       | Typeface         |
| -------------- | --------------------------------------------------------------------------- | ------- | ------------ | ---------------- |
| `architecture` | System, cloud and software architecture, infrastructure, networks, C4       | steel   | professional | Inter            |
| `uml`          | Sequence diagrams, state machines, class diagrams and other UML             | uml     | professional | Inter            |
| `data-model`   | ER diagrams, database schemas, data models                                  | mono    | professional | Roboto Mono      |
| `business`     | Strategy, org charts, roadmaps, SWOT, OKRs, timelines, plans for leadership | indigo  | professional | Inter            |
| `process`      | Flowcharts, workflows, approvals, swimlanes, pipelines                      | teal    | flexible     | Inter            |
| `product`      | User journeys, user flows, customer journeys, product and UX maps           | sky     | flexible     | Poppins          |
| `teaching`     | Lessons, explainers, concept maps, how something works                      | ocean   | flexible     | Nunito           |
| `mind-map`     | Mind maps and ideas round one topic                                         | rainbow | marker       | the finish's own |
| `workshop`     | Brainstorms, retros, kick-offs, event storming, planning sessions           | sand    | marker       | the finish's own |
| `draft`        | Rough sketches, drafts, personal notes, informal plans                      | mocha   | sketch       | the finish's own |
| `playful`      | Kids, games, parties, fun                                                   | pastel  | flexible     | Nunito           |
| `nature`       | Sustainability, gardens, the environment, wellbeing                         | forest  | flexible     | Poppins          |
| `everyday`     | The plain default: no theme colours, follows each reader's light or dark    | brand   | flexible     | none             |

The rules it teaches: keep the tones together (formal with formal); system, data and business diagrams take the
Professional finish and a neutral or technical theme; workshops, brainstorms and informal plans take Marker or Sketch
with a handwritten face and a friendly theme; a multi-colour theme (Rainbow, Pastel, Tropical, Sparkle) suits a mind
map, whose branches each take a hue. A dense system (one that opens under 45%, with 20 or more boxes or lines crossing) is split, not
crammed: an overview tab with each group as one box, each box linked to a tab of its own detail (an element's `link`
`{"kind": "tab", "tabId": …}`), as the MCP's note on such a tab suggests.

## The look an agent leaves out

`create_document` and `add_tab` pick the look from the diagram when the agent names none (owner, 2026-12-02, option
A), so a free-form diagram no longer always lands in the Default scheme:

- **What it reads**, strongest first: the graph's style (`c4`, `sequence`, `storm`, `mindmap`, `lanes`, `tree` with
  roles, `cycle`), the Mermaid type (`sequenceDiagram`, `stateDiagram`, `classDiagram`, `erDiagram`, a flowchart), the
  nodes (C4 kinds, event-storming kinds, decisions, data stores, actors, technology icons such as `aws-lambda` or
  `postgresql`), the elements (entities, sequence diagrams, lanes, BPMN, stickies, hand-drawn strokes, charts), the
  template kinds of the other tabs, and the words in the document's name, the tabs' names, the graph's title and
  subtitle and the labels.
- Each signal adds to one or more looks; the look with the most wins, ties to the table's order. A flow of plain boxes
  with no other signal is a `process`; nothing at all (an empty tab, loose text) keeps `everyday`.
- **One look a document**: the signals of every tab of the call count together, so a document's tabs match.
- **Explicit choices win**: a `theme` (a tab's, then the document's), `finish`, `font` or `style` given is kept; the
  picker fills only what is left out. `style` names a look outright (or `"auto"`, the picker's choice).
- **Template tabs keep their design**: a tab made from a template keeps its template's own look unless a theme, finish,
  font or style is given; its kind still counts towards the other tabs' look.
- **`add_tab`** takes the document's look: the theme, finish and font its first tab has set. Only when that tab has
  none of them set does the picker choose from the new tab.
- The answer says what was picked and why in one short line, and how to change it: `look: "architecture (steel,
professional, Inter): the C4 style and technology icons. Change it with style_document."`.

## Agents

- The MCP serves the guide as the `livediagram://guide/styles` resource (Markdown); the server instructions carry its
  rules in brief and point to it.
- `create_document` and `add_tab` take `style` (a look id, or `"auto"`) and `font` (a typeface id) beside `theme` and
  `finish`; `style_document` takes `style` too, setting the three together, a part named beside it winning.
- The one liveworkspace MCP's `create_item` passes a diagram's `style` and `font` on to `create_document`, and
  `style_item` a diagram's `style` to `style_document` (`liveworkspace/docs/specs/021-mcp/mcp.md`).
- The tone and note types and the picking by words are shared with livedocuments
  (`@liveworkspace/element-model/style-notes`); each product writes its own notes, since a theme suits a deck and a
  diagram for different reasons.
