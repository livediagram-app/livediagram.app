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
| `apps/mcp/src/image-result.ts`                          | `tabPicture`: the tab's SVG and PNG from one render, shared by the preview and the PNG export                                                              |
| `../packages/render-png/src/stated-size.ts`             | `statedSize`: an SVG's root size, read without loading the wasm (`@liveworkspace/render-png/stated-size`)                                                  |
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

1. `loadTab(env, token, documentId, tabId)`: the tab as stored, its name resolved the shared way; a document with no
   tab to default to, or an empty tab, is `EMPTY_EXPORT`.
2. `mermaid`: `mermaidFromTab(tab)`.
3. `svg`: `tabSvg(tab, { env, token })` (`image-result.ts`), the preview's own path, images within the preview budget;
   `leftOut` becomes a note (`previewLeftOutNote`). Over `EXPORT_SVG_MAX_BYTES`: `svgTooLarge`. Width and height are
   `statedSize(svg)`.
4. `png`: `tabPicture(tab, auth)`, one SVG render rasterised once (`svgToPngBase64` with the tab's preview fonts). The
   image block follows the structured answer; `bytes` is the decoded base64 length; width and height are the SVG's
   stated size shrunk to `PREVIEW_MAX_SIDE_PX` as the renderer shrinks it.

## `list_changes` and `revert_change`

- `list_changes` reads the document (for tab names), then the changesets route; `tabId` is resolved with the shared
  `refuseUnknownTab` so a wrong one names the tabs. Each change's `author` is the route's `credit` (CS49), else the
  author's name from an api that predates it.
- `revert_change` posts the revert, one request; the answer's tab is the written changeset's (`null` when nothing
  was written). A refusal is mapped before the shared `apiRefusalOf` (`revertRefusal`): `403` without the read-only
  token's code is `REVERT_NEEDS_EDITOR`; `404` is `NO_SUCH_CHANGE`. The read-only token's code keeps its shared words,
  and a 5xx goes the shared error path.

## `import_document`

- `sniffImportFormat(text)`: `drawio` when `sniffDrawio({ kind: 'text', text })` names a diagram or a library; else
  `excalidraw` for a JSON object; `plantuml` on `@startuml` (and `@startmindmap`, `@startwbs`, `@startgantt`); else
  `mermaid`.
- `importedTabs(text, format, tabId, mintId?)`, async (draw.io inflates with `DecompressionStream`), answers
  `{ ok, tabs, title, notes }` (a lone tab named `IMPORT_DEFAULT_NAME`; the tool names it):
  - `mermaid`: `graphInputOf({ mermaid })`, then `buildGraphTab`; notes from the graph input.
  - `plantuml`: `readPlantUml(text)` (`@livediagram/document`), its graph through `graphInputOf({ graph })` (the
    graph input's checks and icon notes), then `buildGraphTab`; `plantUmlNotes` (the skipped lines counted, folded
    packages, later diagrams) lead the notes; its `title` names the document.
  - `excalidraw`: `sceneFromExcalidrawText`, then `landBoardScene(scene, { profile: 'whiteboard', placement: { kind:
'origin' }, mintId })`; the tab is `{ id, name, opensIn, backgroundPattern, elements, templateChosen: true }`, as
    the editor's `importBoardsAsDocuments` builds it. Image requests are counted into a note; the report's skipped and degraded rules become
    `Left out (n): ...` and `Changed (n): ...` notes.
  - `drawio`: `importDrawio({ kind: 'text', text }, { tabIdForPage, maxInflatedBytes: IMPORT_DRAWIO_MAX_INFLATED_BYTES })`,
    the first page's tab id the one minted for the call, the rest `mintId()`. Each page is a tab
    `{ id, name: truncateName(page name or "Page n"), elements, layers?, backgroundColor?, templateChosen: true }`, as
    the editor's `drawioDocumentSource` builds them. A refusal with reason `too-large` answers `DRAWIO_TOO_LARGE`
    (the 16 MB Worker budget, not the editor's 50 MB words); any other is "Could not read the draw.io file: " and the
    importer's message. Notes: the pages-became-tabs line when there are several, the pictures line
    (`read.images.length`), then `drawioSceneReport(read.report, read.pages)`'s skipped and degraded rules as for
    Excalidraw. The title is the mxfile's `name` (`read.meta.name`).
- The name: the call's, else the text's title (Mermaid front matter, the scene's title), else `IMPORT_DEFAULT_NAME`,
  through `truncateName`.
- One tab takes the document's name; several keep their own. Then `POST /documents` with every tab, `source: 'mcp'`
  and `creationIntentOf(first tab, null)`, and `imageResult` for the first tab's preview. `tabCount` and the summed
  `elementCount` go in the answer.

## Constants

| Name                               | Value              | Where                                          |
| ---------------------------------- | ------------------ | ---------------------------------------------- |
| `EXPORT_SVG_MAX_BYTES`             | 1,000,000          | `agent-verbs/src/mcp/export-history-import.ts` |
| `IMPORT_TEXT_MAX_CHARS`            | 2,000,000          | the same                                       |
| `CHANGES_DEFAULT_LIMIT`            | 20                 | the same                                       |
| `IMPORT_DEFAULT_NAME`              | "Imported diagram" | the same                                       |
| `IMPORT_DRAWIO_MAX_INFLATED_BYTES` | 16 MiB             | `apps/mcp/src/import-tab.ts`                   |

## Tests

| What                                                                                                                                                                                                          | Where                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| The verbs' schemas: formats, limits, defaults                                                                                                                                                                 | `packages/agent-verbs/src/mcp/export-history-import.test.ts`                            |
| Each tool's answer against its output schema                                                                                                                                                                  | `apps/mcp/src/output-schema.test.ts`                                                    |
| Registration, annotations, telemetry, the tool list's byte budget                                                                                                                                             | `apps/mcp/src/tools.test.ts`, `apps/mcp/src/tool-list-budget.test.ts`                   |
| Export: each format, an empty tab, an SVG past the cap, a tab by name                                                                                                                                         | `apps/mcp/src/export-tool.test.ts`                                                      |
| History: list, tab filter, empty; revert as Editor, Participant, Viewer, read-only token; 404                                                                                                                 | `apps/mcp/src/history-tools.test.ts`                                                    |
| The revert route by role: an Editor link reverts, a Participant and a Viewer are refused, all three list                                                                                                      | `apps/api/src/routes/changesets.test.ts`                                                |
| Import: sniffing, Mermaid, Excalidraw, draw.io (the plain, compressed and mixed fixtures; refusals; the inflate budget), PlantUML read (each kind, skipped lines in notes, other kinds refused), images noted | `apps/mcp/src/import-tool.test.ts`                                                      |
| The draw.io reader in a Worker's shape: XML bounds, HTML labels against the browser's parser, the mixed fixture                                                                                               | `packages/drawio-import/src/{xml,html-fragment,label-parity,envelope,fixtures}.test.ts` |
| CPU budgets on a 60-node diagram                                                                                                                                                                              | `apps/mcp/src/export-import.perf.test.ts`                                               |

## Measured

2026-12-02, Node, CPU time, best of three, on the perf test's 60-node, 59-edge diagrams: SVG export 3.1 ms, Mermaid
export 0.1 ms, Mermaid import 7.4 ms, Excalidraw import 2.9 ms, draw.io import 8.2 ms plain and 8.9 ms compressed
(budgets 60, 20, 100, 60 and 100 ms). The largest draw.io text the tool takes (2,000,000 characters, 8,999 elements)
took 646 ms cold. PNG raster of a
121-element tab (1424x1668, 92 KB) 77 ms wall in Node's resvg wasm, timed once outside the suite. The tool list:
130,670 bytes compacted (budget 132,000).
