# Export, history and import for agents

**Status: built.** Four MCP tools that close the gaps a diagramming assistant meets after it has drawn something: taking
the drawing out (`export_document`), seeing and undoing what it changed (`list_changes`, `revert_change`), and bringing
a diagram drawn elsewhere in (`import_document`). Each is a thin wrapper over code livediagram already has: the shared
SVG renderer and Mermaid serialiser, the [changeset](agent-changesets.md) history and revert routes, and the editor's own
Mermaid, Excalidraw and draw.io importers. Nothing here is a second renderer or a second parser. The tools sit beside the others
in the [MCP server](../015-api/mcp-server.md#4-tools) and follow its rules: annotations, facts not instructions, an output
schema each, refusals in words that name the next call.

## Why

- **Export.** An assistant that draws a diagram is usually asked to put it somewhere else next: a README, a pull
  request, a slide, a design doc. `read_document` with `image: true` shows a PNG to the model, but hands back no file
  and no text a repository can hold. Competing diagram MCPs return SVG and Mermaid; we had the code for both and no
  tool.
- **History and undo.** Every agent write is already a changeset, recorded and revertable as one unit, and the editor's
  toast offers Undo. The CLI has `changeset ls` and `changeset revert`; the MCP had neither, so a model that made a bad
  edit could only try to edit it back by hand, which loses what a person changed in between. The revert route already
  keeps those elements.
- **Import.** People bring diagrams from other tools. `create_document` reads Mermaid, but an assistant handed an
  Excalidraw or a draw.io file had nothing to call.

## The tools

| Tool              | Behaviour   | Input                            | What it does                                                                                         |
| ----------------- | ----------- | -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `export_document` | read        | `documentId`, `tabId?`, `format` | One tab as SVG text, a PNG image, or Mermaid text                                                    |
| `list_changes`    | read        | `documentId`, `tabId?`, `limit?` | The document's recent changesets, newest first                                                       |
| `revert_change`   | destructive | `documentId`, `changesetId`      | Undoes one changeset as a new changeset, keeping what changed since                                  |
| `import_document` | write       | `text`, `format?`, `name?`       | A new document from Mermaid, Excalidraw or draw.io text (a tab per draw.io page), with a PNG preview |

`tabId` takes a tab's id or its name, as every tool that reads a tab does
([MCP server](../015-api/mcp-server.md#418-what-the-tool-list-and-an-answer-cost) "A tab by its name"); without it the
first tab is read.

### `export_document`

- `format` is `svg`, `png` or `mermaid`.
  - **`svg`**: the tab drawn by the shared renderer (`renderElementsToSvg`), with its icons, emoji and pictures resolved
    exactly as the PNG preview resolves them, so a picture is inlined within the preview's picture budget and one past
    it keeps its placeholder, said in `notes`. The SVG is the answer's `text`.
  - **`png`**: the same SVG rasterised by the Worker's resvg renderer, as the inline preview is: up to 2048 px on its
    longer side, the tab's fonts fetched as the preview fetches them. The picture is the answer's image content; the
    structured answer carries its size, not its bytes.
  - **`mermaid`**: the editor's Mermaid export (`mermaidFromTab`), a `flowchart` of the tab's boxes and arrows, the
    same text the Export dialog and the CLI's `export --format mermaid` write. What a flowchart cannot hold (a
    freehand stroke, a chart, a table's cells) is left out, as there.
- **Answer:** `{ documentId, tabId, name, format, mimeType, bytes, text?, width?, height?, url, notes? }`. `text` holds
  the SVG or Mermaid; `width` and `height` are the SVG's size in px (for `svg` and `png`).
- **Limits.** An SVG over 1,000,000 bytes (`EXPORT_SVG_MAX_BYTES`, nearly always pictures inlined) is refused, naming
  `format: "png"` or a tab with fewer pictures; it is never cut. A tab with nothing on it is refused ("The tab has
  nothing on it to export"), naming `read_document` to see its tabs.
- **Who:** anyone who may read the tab: Editor, Participant and Viewer, and a read-only token.

### `list_changes`

- Reads `GET /api/documents/:id/changesets` (`?tab=` with `tabId`, `?limit=`, 20 unless given, at most 100, the route's
  own cap).
- **Answer:** `{ documentId, changes[], url }`, each change
  `{ id, tabId, tab, rev, author, agent, yours, summary, counts { added, changed, removed }, revertOf, createdAt }`:
  `tab` the tab's name, `author` who is credited: a person's name, or for an agent's change the agent and its person,
  "Claude for Ana" ("Claude" alone when the person has no name, never "Someone"; [Agent
  changesets](agent-changesets.md#what-a-changeset-is) "Who it credits"), `agent` whether a token wrote it, `yours`
  whether it was written through one of the caller's own tokens, `revertOf` the change a revert undid, `createdAt` an
  ISO time. An empty history answers `changes: []`, never an error.
- Only agent writes and reverts are changesets: a person's own edits in the editor are not listed, and are never
  reverted by `revert_change` ([Agent changesets](agent-changesets.md#revert)).
- **Who:** anyone with a grant on the document, so Editor, Participant and Viewer, as the route answers; a link scoped
  to one tab lists that tab's changes alone.

### `revert_change`

- `POST /api/documents/:id/changesets/:changesetId/revert`: the changeset's inverse, applied as a new changeset by the
  caller, relayed live to everyone with the tab open. An element changed since (by a person or another agent) is left
  as it is and listed in `kept` with the reason; the rest are reverted. Reverting twice writes nothing.
- **Answer:** `{ documentId, tabId, reverted, kept[] of { id, reason }, changesetId, rev, url, lint }`. `tabId`,
  `changesetId` and `rev` are the new changeset's, `null` when nothing was left to revert. `lint` is the summary line every write
  answers with ([Diagram lint](diagram-lint.md)).
- **Roles.** Only an Editor may revert, the route's own rule ("anyone with edit access to the tab"):

  | Role            | `list_changes` | `revert_change`                                                                                       |
  | --------------- | -------------- | ----------------------------------------------------------------------------------------------------- |
  | Editor          | yes            | yes                                                                                                   |
  | Participant     | yes            | refused: "Only an Editor of this document can revert a change. Your access is Participant or Viewer…" |
  | Viewer          | yes            | refused, the same words                                                                               |
  | Read-only token | yes            | refused with the read-only token's own words                                                          |

  The MCP does not guess the role: the api's 403 is the gate, and the tool turns it into words that say who may do it
  and what to ask for. A 404 (no such change, swept after `CHANGESET_RETENTION_DAYS`, or on a tab a scoped link cannot
  reach) names `list_changes`.

### `import_document`

- Makes a **new document** from text in another tool's format, filed as `create_document` files one (the caller's
  My Work root or their default folder), tagged made by AI: one tab, or one per page of a draw.io file. To add a
  Mermaid diagram to an existing document, `add_tab` already takes `mermaid`.
- `format` is `mermaid`, `excalidraw` or `drawio`; left out, it is read from the text: what the draw.io importer's own
  sniff (`sniffDrawio`) calls a diagram or a library is draw.io (an `mxfile`, a bare `mxGraphModel`, a `.drawio.svg`'s
  text, draw.io's JSON export), then any other JSON object is Excalidraw, `@startuml` is PlantUML, anything else
  Mermaid.
  - **Mermaid** goes through the same graph path as `create_document`'s `mermaid` (`graphInputOf`, the editor's
    `parseMermaid`, the agents' sequence reader), laid out in the template look; what the graph could not keep is said
    in `notes`, and a Mermaid type the server does not read is refused naming the form to use, as there.
  - **Excalidraw** goes through the editor's own importer: `readExcalidrawEnvelope`, `excalidrawToBoardScene` and the
    shared board scene landing (`landBoardScene`, whiteboard profile, at the origin), exactly as the Explorer's Import
    makes a document from a `.excalidraw` file. The tab opens in Draw mode and keeps the drawing's colours. Pictures in
    the file land as empty picture frames (the MCP has no image upload step for a file's embedded pictures), counted in
    `notes` with how to fill them (`upload_image`, then `update_document`). What the landing skips is in `notes`, in the
    landing report's words.
  - **draw.io** goes through the editor's own importer, `importDrawio` (`@livediagram/drawio-import`), exactly as the
    Explorer's Import makes a document of a `.drawio` file: plain and compressed pages alike (draw.io's base64 of raw
    deflate of the URI-encoded model, in one file or mixed), a bare `mxGraphModel`, a `.drawio.svg`'s text, draw.io's
    JSON export. Each page becomes a diagram tab in the file's order, named as the page (else "Page n"), with its
    layers and background. The importer reads its XML and HTML labels with its own pure readers, so a Worker reads a
    file exactly as the editor does ([draw.io import](../020-import-export/drawio-import.md#where-it-lives)). Pictures
    embedded in the file land as empty picture frames and are noted as for Excalidraw; what the importer changed or
    left out is in `notes`, in the shared import report's words (`drawioSceneReport`), with a note that the pages
    became tabs when there are several. A draw.io library (`mxlibrary`) is refused with the importer's words (it is
    imported in the Explorer, to My shapes).
- **Answer:** `{ id, documentId, tabId, tabCount, name, format, elementCount, folder, url, notes? }`, then the inline
  PNG of the first tab, as `create_document` answers. `tabId` is the first tab's, `elementCount` counts every tab's.
- `name` is the document's name (60-character cap, shortened as every name is); without it, a Mermaid front-matter
  title, an Excalidraw scene's title, a draw.io file's `name`, else "Imported diagram". A one-tab document's tab takes
  the same name; a draw.io file's tabs keep their pages' names.
- **Limits.** `text` up to 2,000,000 characters (`IMPORT_TEXT_MAX_CHARS`), checked by the schema. Mermaid keeps its own
  layout cap ([Mermaid](../020-import-export/mermaid.md#limits)); Excalidraw keeps the tab's element cap
  (`MAX_ELEMENTS_PER_TAB`), a larger scene refused in the landing's words. draw.io keeps the importer's own limits
  (100 pages, 10,000 elements a page, the rest counted in `notes`) and its XML reader's bounds (no declared entities,
  256 levels of nesting, 1,000,000 elements), and inflates at most `IMPORT_DRAWIO_MAX_INFLATED_BYTES` (16 MB) of
  compressed pages, a sixth of what the editor allows a browser tab, since a Worker has far less memory; past it the
  answer says to split the file or import it in the editor.
- **Errors** say what to change: text that is none of them (an Excalidraw envelope that does not parse names the
  field; a Mermaid that does not parse names the line; a draw.io file is refused in the importer's own words, "Could
  not read the draw.io file: Page 'Network' couldn't be decoded."), an empty text, a format that is not read yet
  (below).

#### Not yet

| Format   | Why not yet                                    | What the tool answers                                                                                                                           |
| -------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| PlantUML | livediagram has no PlantUML importer anywhere. | "PlantUML is not read here yet: give the diagram as Mermaid (a sequence diagram as `sequenceDiagram`, a class diagram's boxes as a flowchart)." |

`format` accepts `plantuml` so the refusal can say this; the text is sniffed for it too (`@startuml` and its kin), so a
model that passes one without naming it hears why rather than a Mermaid parse error.

## Cost

Measured 2026-12-02 on a 60-node, 59-edge diagram (`apps/mcp/src/export-import.perf.test.ts`, CPU time in Node, best
of three):

| Step                                                  | Measured | Budget in the test |
| ----------------------------------------------------- | -------- | ------------------ |
| Export as SVG (the shared renderer)                   | 3.1 ms   | 60 ms              |
| Export as Mermaid                                     | 0.1 ms   | 20 ms              |
| Import Mermaid (parse and layout)                     | 7.4 ms   | 100 ms             |
| Import Excalidraw (envelope, scene, landing)          | 2.9 ms   | 60 ms              |
| Import draw.io, plain page (26 KB of XML)             | 8.2 ms   | 100 ms             |
| Import draw.io, compressed page (2.5 KB)              | 8.9 ms   | 100 ms             |
| PNG raster (resvg wasm, a 121-element tab, 1424x1668) | 77 ms    | none (see below)   |

The PNG step is resvg in WebAssembly, which the Node unit tests do not load, so it has no budget test; it was timed
once through `@liveworkspace/render-png` in Node (92 KB out). It is the same render the inline preview of every write
already pays, so `export_document` with `png` costs one preview. Nothing here adds a request beyond reading the tab;
an import adds the one create. The tool list grows by about 8 KB (130,405 bytes with the four tools, 130,670 once
draw.io was read), and its budget moves from 125,000 to 132,000
([MCP server](../015-api/mcp-server.md#418-what-the-tool-list-and-an-answer-cost)).

The largest draw.io import the tool takes, 2,000,000 characters of plain XML (about 4,500 boxes and their edges,
8,999 elements), took 646 ms of CPU in Node, once and cold; the same diagram compressed (106 KB) 360 ms. That is a
heavy call for a Worker and the price of a whole-file import, the same in kind as a large Excalidraw scene; the
element caps bound it, and a file beyond them is better imported in the editor.

## Not in scope

- Exporting a whole document in one call (every tab): one tab a call keeps each answer inside a client's result size;
  the CLI's `export --all` writes every tab to files.
- PDF export: the editor's PDF path is Canvas-bound.
- Reverting a person's own edits: only changesets are revertable, by design ([Agent changesets](agent-changesets.md#revert)).
- Importing into an existing tab, or as a new tab of an existing document, from Excalidraw or draw.io: a replace on an
  existing tab repaints it in the tab's theme ([Edit operations](edit-operations.md)), which would lose the drawing's
  colours.
- A `.drawio.png` or a Visio file: the tool takes text, and both are binary. The editor imports them.
