# PlantUML import

PlantUML is the most common text diagram format after Mermaid in docs-as-code repositories: sequence, class, component
and activity diagrams sit beside the code as `.puml` files, and an agent asked to tidy a diagram is often handed one.
livediagram reads PlantUML text into the same graph and sequence shapes a Mermaid import makes, and lays it out the
same way ([Mermaid](mermaid.md#layout)), so a PlantUML diagram arrives as an editable diagram, not a picture.

The reader is pure TypeScript in `packages/document` (`readPlantUml`, beside the Mermaid reader). It runs in the
browser and in a Worker alike: no Java, no PlantUML server, nothing fetched.

## Where it is used

- **The editor**: Import to Tab offers **PlantUML** beside Mermaid. Paste the text or pick a `.puml`, `.plantuml`,
  `.pu`, `.iuml`, `.wsd` or `.txt` file (5 MB at most, as Mermaid). It replaces the active tab, as every import does.
- **The CLI**: `livediagram create -f diagram.puml`, `livediagram edit <doc> -f diagram.puml` and
  `livediagram graph lint diagram.puml` read a file that opens with `@startuml` (or holds PlantUML statements without
  it, see [Which diagram](#which-diagram)) on the caller's machine and send the graph it makes, as for a graph file
  ([CLI](../015-api/blueprints/cli.md) CLI71). The skipped lines are printed as a note on stderr.
- **The MCP's `import_document`**: `format: "plantuml"`, or text that opens with `@startuml`
  ([MCP export, history and import](../024-agents/mcp-export-history-import.md#import_document)). The skipped lines
  are said in `notes`.

## Which diagram

PlantUML has no header naming the diagram type: PlantUML itself guesses from the statements. The reader does the
same, from the first statement that settles it, in this order:

1. **Activity** (the current syntax): `start`, `stop`, an action `:text;`, `if (…)`, `while (…)`, `repeat`, `fork`,
   `switch (…)`, `partition`, a swimlane `|Lane|`.
2. **Class**: `class`, `abstract`, `enum`, `annotation`, `struct`, `exception`, `record`, or an inheritance arrow
   (`<|--`, `..|>`).
3. **Component** (and the diagrams written the same way: use case, deployment, state and object, plus the legacy
   activity syntax with `(*)`): `component`, `[Name]`, `() Name`, `node`, `folder`, `frame`, `cloud`, `rectangle`,
   `usecase`, `(Use case)`, `:Actor:`, `artifact`, `storage`, `card`, `state`, `[*]`, `object`, `(*)`.
4. **Sequence**: `participant`, `activate`, `alt`, `loop`, `note over`, `autonumber`, `return`, `== divider ==`;
   and, as in PlantUML, any diagram the steps above did not settle (`Alice -> Bob: hello` alone is a sequence).

`@startuml` / `@enduml` are read when present and optional when not; only the first diagram of a file with several is
read, and the rest is reported. `@startmindmap`, `@startwbs`, `@startgantt`, `@startjson`, `@startyaml`,
`@startsalt` and the other `@start…` kinds are refused, naming the four kinds read.

Comments (`'` lines and `/' … '/` blocks), `skinparam` (one line or a block), `<style>` blocks, `hide`, `show`,
`scale`, `!theme`, `!pragma` and the other preprocessor lines but `!include`, and `autoactivate` are styling: read
and dropped, never reported.

## What each kind becomes

### Sequence

A sequence drawn as a Mermaid sequence is ([Mermaid](mermaid.md#sequence-diagrams-agents)), in the sequence look.

- Participants: `participant`, `actor` (a stick figure), `boundary`, `control`, `entity`, `database`, `collections`,
  `queue`, with `as` aliases either way round and quoted names; colours, `order` and stereotypes dropped. `create`
  declares one.
- Messages: `->` a call, `-->` a reply (dashed), `->>`, `-\`, `-/` async, `->x` a call, `<-` turned round, `<->` a
  head at each end, `-[#red]>` its colour dropped; `++` after the target activates it, `--` deactivates the sender;
  `: text` the label, `\n` a line break.
- `activate`, `deactivate`, `destroy` (a deactivation), `return text` (a reply from the last activated participant to
  its caller, closing its bar), `autonumber`, `title`.
- Notes `note left of A`, `note right of A`, `note over A, B`, `hnote`, `rnote`, one line or up to `end note`;
  `note left` and `note right` with no participant sit by the last message's sender or target. `ref over A, B` is
  drawn as a note over them reading "ref: …".
- Fragments `alt` / `else`, `opt`, `loop`, `par`, `break`, `critical`, `group`, each closed by `end`. A `box` round
  participants is skipped, and its `end box` closes it, never a fragment.
- Skipped and reported: dividers `== … ==`, delays `...`, `newpage`, incoming and outgoing messages (`[->`, `->]`),
  `!include`.
- Limits: as a Mermaid sequence, 30 participants and 300 messages, notes and fragment lines; past them the import is
  refused naming the limit.

### Class

Each class is a record (the Entity element, as an ER import's tables are), its members its rows.

- `class`, `abstract class`, `abstract`, `interface`, `enum`, `annotation`, `struct`, `exception`, `record`, with
  quoted names, `as` aliases, generics and stereotypes. A kind other than `class` heads the title in guillemets
  (`«interface» Repository`).
- Members from the `{ … }` body (one a row; separators `--`, `..`, `==`, `__` skipped) or from `Name : member`
  lines. A member written `name : type` fills the row's name and type; anything else is the row's name as written.
- `extends` and `implements` on the declaration draw the inheritance arrows.
- Relations, the decorated end becoming the arrow's end: `<|--` and `..|>` a hollow triangle (dashed for `..`), `*--`
  a filled diamond, `o--` a hollow diamond, `-->` and `..>` an arrow, `--` and `..` a plain line. Direction words
  (`-up->`) and `[…]` styles are dropped; `[hidden]` links are dropped. Quoted multiplicities join the label:
  `places (1 to *)`. A `>` or `<` reading hint at the end of a label is dropped.
- `package` and `namespace` blocks are frames, nested up to three deep, deeper ones folded into the third as a Mermaid
  subgraph is.
- Notes on a class become that class's note.

### Component (use case, deployment, state, object)

A graph laid out as a Mermaid flowchart is.

- Elements and their shapes: `component` and `[Name]` a box; `interface`, `() Name` and `circle` a circle;
  `database` a cylinder; `actor`, `:Name:` and `person` a stick figure; `usecase` and `(Name)` a stadium; `cloud` a
  cloud; `artifact` and `file` a document; `hexagon` a hexagon; `state` a stadium; every other keyword (`node`,
  `folder`, `frame`, `package`, `rectangle`, `storage`, `queue`, `card`, `agent`, `boundary`, `control`, `entity`,
  `collections`, `stack`, `label`, `object`, `port`) a box.
- A keyword followed by `{` is a frame round what it holds (`package`, `node`, `folder`, `frame`, `cloud`,
  `rectangle`, `database`, `component`, `state`, …); `together { }` groups without a frame.
- Arrows with any run of `-`, `.` or `=`, heads `>` or `<` at either end, `..` dashed, `[dashed]` dashed, `[bold]`
  thick, `[hidden]` dropped, direction words and colours dropped; `: text` the label.
- State: `[*]` is the start circle where a line leaves it and the end where one arrives, one pair per composite
  state; `state "Long name" as S`, `S : description` (a second line under the name), `<<choice>>` a diamond,
  `<<fork>>` and `<<join>>` a bar.
- Legacy activity: `(*)` is the start where a line leaves it and the end where one arrives, `"Quoted activity"` a box,
  `-->[label]` the line's label, `===B1===` a bar, `as` an alias.
- `left to right direction` lays it out to the right.
- Notes on an element become that element's note; floating notes and notes on links are reported.

### Activity

The current activity syntax, drawn as a top-down flowchart in the order written: one run, never folded into columns
(or its lanes into repeated bands) to fit the screen, nor rearranged into tiers (graph input's `fold: false`).

- `start` a start circle, `stop` and `end` an end circle, `kill` and `detach` end the branch with nothing drawn.
- `:text;` an action box (multi-line until the `;`; the SDL endings `|`, `<`, `>`, `/`, `]`, `}` end it too).
- `if (c) then (yes)` a diamond, its branches joined after `endif`; `elseif`, `else (no)`; `is`, `equals` forms.
- `while (c) is (yes)` … `endwhile (no)` a diamond with the loop back to it; `break` leaves the loop.
- `repeat` … `repeat while (c) is (yes) not (no)` a diamond after the body, looping back to its first step.
- `fork` / `fork again` / `end fork` (and `end merge`) bars; `split` / `split again` / `end split` without bars. A
  bar is thin and solid (UML's fork and join), spans its branches from the first's centre to the last's, and each
  branch's line runs straight in or out of it. Where a decision's other branch sits level with a fork, the fork's bar
  and branches move on past that step, leaving a channel either side for the lines between.
- `switch (x)` / `case (a)` / `endswitch` a diamond, a branch per case.
- `-> label;` labels the next line.
- `partition`, `group`, `package`, `rectangle` and `card` blocks with `{ }` are frames.
- Swimlanes `|Lane|` (and `|#colour|Lane|`) lay the diagram out in lanes (graph input's `lanes` style), each step in
  the lane it was written in; with lanes, partitions are not framed and are reported. A lane named again is the same
  lane, however often the flow switches back to it. livediagram's lanes run across the page with the flow running
  along them (PlantUML stands them up as columns); the bars then stand upright across that flow.
- Notes after a step become that step's note.

## The import report

Nothing PlantUML can hold makes an import fail statement by statement: a line the reader does not draw is skipped
and **counted**, and the import carries on. Only text with nothing to draw (no participants, no elements, no steps),
a diagram kind not read, or a diagram past the layout's limits is refused.

The report lists, as a Mermaid import's does (the same `textImportOutcome` in the editor, `notes` in the MCP, a stderr
note in the CLI):

- **Skipped (n)**: "Lines livediagram does not draw from PlantUML yet, skipped: “== Setup ==”, “...” and 3 more",
  the first five quoted (cut at 40 characters) and the count of the rest. A block (a `legend`, a multi-line floating
  note) counts once, quoted by its first line.
- **Changed (n)**: package nesting folded past three deep, as for Mermaid.
- **Left out**: the diagrams after the first in a file with several (`@enduml` then `@startuml` again).

Nothing to report closes the editor's dialog, as with every import.

## Limits and cost

The reader is one pass over the lines, each read left to right by a hand-written tokenizer (no regular expression with
repeats next to each other, since pasted text is untrusted and CodeQL flags those as polynomial). The graph it makes is
held to the layout's caps ([Mermaid](mermaid.md#limits): 500 nodes, 1,000 connections) and a sequence to its own.

Measured 2026-12-05 (`packages/document/src/plantuml.perf.test.ts`, CPU time in Node, the least of five runs, every
thread of the process counted, so the first runs also pay the compiler and the collector):

| Step (a 500-line file)                                       | Measured      | Budget in the test |
| ------------------------------------------------------------ | ------------- | ------------------ |
| Read any kind                                                | 0.7 to 2.7 ms | 50 ms              |
| Read and lay out a sequence (20 participants, 200 messages)  | 3 ms          | 50 ms              |
| Read and lay out a class diagram (100 classes)               | 30 ms         | 50 ms              |
| Read and lay out a component diagram (200 in 25 packages)    | 68 ms         | 200 ms             |
| Read and lay out an activity diagram (83 decisions)          | 100 ms        | 200 ms             |
| A 50,000-character line built to stall a backtracking reader | 0 to 7 ms     | 200 ms             |

Reading is never the cost: laying a large graph out is, the layout a Mermaid flowchart of the same size takes. Once
warm (the least of 25 runs) a component diagram lays out in 27 ms and an activity diagram in 32 ms; the five-run
figures above are higher because the code is still being compiled while they run. Each of the layout's passes reads
only what lies near the line or label it places (a grid of the boxes and lines, `rect-grid.ts`), so doubling the
file about doubles the time, which the test also checks (under 3.2 times).
