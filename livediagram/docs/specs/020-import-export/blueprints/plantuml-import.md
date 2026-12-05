# PlantUML import: blueprint

Derived from [PlantUML import](../plantuml-import.md).

| File                                                              | Role                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `packages/document/src/plantuml-scan.ts`                          | `plantUmlStatements` (first diagram, comments, styling, title), `plantUmlKind`, token readers                        |
| `packages/document/src/plantuml-sequence.ts`                      | `readPlantUmlSequence`: participants, messages, activations, `return`, notes, fragments                              |
| `packages/document/src/plantuml-class.ts`                         | `readPlantUmlClass`: records and rows, relations, packages; `readElementNote`                                        |
| `packages/document/src/plantuml-component.ts`                     | `readPlantUmlComponent`: elements and short forms, frames, links, `[*]` and `(*)`, state lines                       |
| `packages/document/src/plantuml-activity.ts`                      | `readPlantUmlActivity`: the tails and the block stack, lanes, partitions                                             |
| `packages/document/src/plantuml-links.ts`                         | `readLink`, `edgeOf` (the decorated end as the arrow's end), `PlantUmlGraph`                                         |
| `packages/document/src/plantuml.ts`                               | `readPlantUml` (the caps, `PlantUmlRead`), `skippedPlantUmlLines`, `plantUmlNotes`                                   |
| `packages/document/src/graph-authoring.ts`                        | `GraphEdge.head` takes `triangle-hollow`, `diamond`, `diamond-hollow`; the `bar` and `bar-upright` node shapes       |
| `packages/document/src/graph-bars.ts`                             | `fitBars` (a bar spans its branches, moved past a level step) and `straightBarEnds` (branch lines straight in)       |
| `packages/document/src/graph-input.ts`                            | `GraphInput.fold: false`: no `wrapToScreen`, `wrapLanes` or tiers; the bar passes                                    |
| `packages/document/src/graph-branches.ts`                         | `withExactEnds` merges only ends drawn alike (line and marker), so different heads into one class keep their points  |
| `packages/document/src/rect-grid.ts`                              | `RectGrid`: boxes and lines filed by cell, so the layout's label, crossing and parting passes read only what is near |
| `packages/edit-operations/src/graph-body.ts`                      | The api's graph check accepts those heads and `fold` (the CLI sends PlantUML as a graph)                             |
| `apps/editor/hooks/persistence/useTabImport.ts`                   | The `plantuml` format: lazy import, `layoutGraph` with whole labels, one replace, telemetry                          |
| `apps/editor/lib/text-import-report.ts`                           | `plantUmlImportOutcome`, `PLANTUML_REPORT_SUBTITLE`                                                                  |
| `apps/editor/lib/import-file-types.ts`, `lib/drop-import-hint.ts` | The picker's endings and cap; a dropped `.puml` pointed at Import                                                    |
| `apps/editor/components/dialogs/ImportTabDialog.tsx`              | The PlantUML card and its `puml` badge                                                                               |
| `packages/agent-verbs/src/source-kind.ts`                         | `classifySource`: `plantuml` (a graph body and notes) or `unreadable`; `sayPlantUml`                                 |
| `apps/mcp/src/import-tab.ts`                                      | `fromPlantUml`: `readPlantUml`, `graphInputOf({ graph })`, `buildGraphTab`, the notes                                |

## Behaviour and state

1. **Scan**: block comments removed first (their line breaks kept); lines trimmed; the first `@start…` opens, the first
   `@end…` closes, a later `@start…` counts a later diagram. Styling words, `<style>` and `skinparam {` blocks, `'`
   comments and `!` lines go; `!include`, `newpage`, `legend`, `header`, `footer` and `caption` are counted as skipped.
   `title` (one line or to `end title`) is kept.
2. **Kind**: the first statement that settles it; activity and class win at once, then the first of component or
   sequence; `interface` alone is class; nothing settled is sequence.
3. **Read**: each kind's reader walks the statements once. A statement no branch takes is pushed, as written, to
   `skipped`. Multi-line notes, refs, descriptions, object bodies and actions consume their lines.
4. **Finish**: a graph with no nodes (a sequence with no participants) is refused with its kind's words; the layout's
   caps (`graphTooLargeError`) and the sequence caps refuse a larger one. The title heads the graph (or the sequence).

## Tests

| What                                                                                    | Where                                                                                   |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Kind detection, comments and styling, each kind's statements, refusals, the report line | `packages/document/src/plantuml.test.ts`                                                |
| Fork and join bars and their straight lines, lanes reused, distinct heads into a class  | `packages/document/src/plantuml.test.ts`                                                |
| 500-line files of each kind, the full import, worst-case lines in linear time           | `packages/document/src/plantuml.perf.test.ts`                                           |
| The editor's import and its report                                                      | `apps/editor/hooks/persistence/useTabImport.plantuml.test.ts`                           |
| The card, its endings and the paste                                                     | `apps/editor/components/dialogs/ImportTabDialog.test.tsx`                               |
| The CLI's `-f`                                                                          | `packages/agent-verbs/src/{source-kind,verbs/edit,verbs/lifecycle,verbs/graph}.test.ts` |
| The MCP's import_document                                                               | `apps/mcp/src/import-tool.test.ts`                                                      |
