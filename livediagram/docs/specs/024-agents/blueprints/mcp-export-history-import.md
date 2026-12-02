# Blueprint: export, history and import for agents

Implements [Export, history and import for agents](../mcp-export-history-import.md).

## Files

| File                                                    | Holds                                                                                                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/agent-verbs/src/mcp/export-history-import.ts` | The four tool verbs (`mcpExportDocument`, `mcpListChanges`, `mcpRevertChange`, `mcpImportDocument`), their input and output shapes, the limits             |
| `packages/agent-verbs/src/verbs/mcp-tools.ts`           | `MCP_TOOL_VERBS`: the four after `restore_document`                                                                                                        |
| `apps/mcp/src/export-tool.ts`                           | `registerExportTool`: load the tab, render, answer                                                                                                         |
| `apps/mcp/src/history-tools.ts`                         | `registerHistoryTools`: `list_changes` and `revert_change`, and the revert refusal words                                                                   |
| `apps/mcp/src/import-tool.ts`                           | `registerImportTool`: sniff the format, build the tab, create the document                                                                                 |
| `apps/mcp/src/import-tab.ts`                            | `sniffImportFormat`, `importedTab`: text to a tab, pure (no api), so the perf test and unit tests reach it                                                 |
| `packages/board-scene/`                                 | `@livediagram/board-scene`: the board scene landing and the Excalidraw reader, moved out of `apps/editor/lib` so the editor and the MCP share one importer |

## The board scene package

`@livediagram/board-scene` holds what was `apps/editor/lib/board-scene/`, the Excalidraw reader's pure part
(`excalidraw-types`, `-envelope`, `-scene`, `-scene-style`, `-scene-geometry`, `-scene-notes`, and
`sceneFromExcalidrawText`), `import-coords` and the pen widths the landing measures against
(`WHITEBOARD_PEN_WIDTHS`, which `apps/editor/lib/whiteboard-prefs.ts` re-exports). Subpaths export each module
(`@livediagram/board-scene/land`, `@livediagram/board-scene/excalidraw/scene`, ...), so a caller pulls only what it
uses. It has no DOM and no editor imports:

- the landing's trace lines go through an optional `trace` on `LandOptions` (the editor passes its `debugLog`; the
  MCP passes nothing), since the workbench logger reads `localStorage` and `process.env`;
- the image types (`ImportImageRequest`, `ImportImageSource`) are type imports from `@liveworkspace/workbench`, erased
  from the bundle;
- `normaliseUrl` comes from `@liveworkspace/workbench/lib/url-safety`, which is pure.

What stays in the editor: reading a dropped or pasted file (`excalidraw-read.ts`'s `readExcalidrawFile`,
`excalidraw-embedded.ts` for PNG and SVG containers), the export, the hooks, the image upload and the text hug.

## `export_document`

1. `loadTab(env, token, documentId, tabId)`: the tab as stored, its name resolved the shared way.
2. Empty tab: refuse.
3. `svg`: `tabSvg(tab, { env, token })` (`image-result.ts`), the preview's own path, images within the preview budget;
   `leftOut` becomes a note. Over `EXPORT_SVG_MAX_BYTES`: refuse. Width and height are read from the root `<svg>`'s
   `width` and `height`.
4. `png`: `tabPreview(tab, auth)`, the inline preview's blocks, after the structured answer.
5. `mermaid`: `mermaidFromTab(tab)`.

## `list_changes` and `revert_change`

- `list_changes` reads the document (for tab names), then the changesets route; `tabId` is resolved with the shared
  `refuseUnknownTab` so a wrong one names the tabs.
- `revert_change` posts the revert. A refusal is mapped before the shared `apiRefusalOf`: `403` without the read-only
  token's code is `REVERT_NEEDS_EDITOR`; `404` is `NO_SUCH_CHANGE`. The read-only token's code keeps its shared words.

## `import_document`

- `sniffImportFormat(text)`: `excalidraw` when `looksLikeExcalidraw(text)`; `drawio` on `<mxfile` or `<mxGraphModel`
  (after leading space or an XML declaration); `plantuml` on `@startuml`; else `mermaid`.
- `importedTab(text, format, tabId)`:
  - `mermaid`: `graphInputOf({ mermaid })`, then `buildGraphTab`; notes from the graph input.
  - `excalidraw`: `sceneFromExcalidrawText`, then `landBoardScene(scene, { profile: 'whiteboard', placement: { kind:
'origin' }, mintId })`; the tab is `{ id, name, opensIn, backgroundPattern, elements, templateChosen: true }`, as
    the editor's `importBoardsAsDocuments` builds it. Image requests are counted into a note; skipped rules from the
    report become notes.
- Then `POST /documents` with `source: 'mcp'` and `creationIntentOf(tab, null)`, and `imageResult` for the preview.

## Constants

| Name                    | Value              | Where                                          |
| ----------------------- | ------------------ | ---------------------------------------------- |
| `EXPORT_SVG_MAX_BYTES`  | 1,000,000          | `agent-verbs/src/mcp/export-history-import.ts` |
| `IMPORT_TEXT_MAX_CHARS` | 2,000,000          | the same                                       |
| `CHANGES_DEFAULT_LIMIT` | 20                 | the same                                       |
| `IMPORT_DEFAULT_NAME`   | "Imported diagram" | the same                                       |

## Tests

| What                                                                                                     | Where                                                        |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| The verbs' schemas: formats, limits, defaults                                                            | `packages/agent-verbs/src/mcp/export-history-import.test.ts` |
| Export: each format, an empty tab, an SVG past the cap, a tab by name                                    | `apps/mcp/src/export-tool.test.ts`                           |
| History: list, tab filter, empty; revert as Editor, Participant, Viewer, read-only token; 404            | `apps/mcp/src/history-tools.test.ts`                         |
| The revert route by role: an Editor link reverts, a Participant and a Viewer are refused, all three list | `apps/api/src/routes/changesets.test.ts`                     |
| Import: sniffing, Mermaid, Excalidraw, draw.io and PlantUML refusals, a bad envelope, images noted       | `apps/mcp/src/import-tool.test.ts`                           |
| CPU budgets on a 60-node diagram                                                                         | `apps/mcp/src/export-import.perf.test.ts`                    |

## Measured

Filled at fold-back from `export-import.perf.test.ts`.
