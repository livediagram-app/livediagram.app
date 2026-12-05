# Import and export

Follow the references below only as needed; never upfront.

- ./markdown-import.md - when working on Markdown import: Import Markdown outlines (XMind etc.) into a themed tree diagram
- ./mermaid.md - when working on Mermaid import & export: Import/export Mermaid text (the connection graph, not just labels), file OR paste/view; parse+serialize in packages/document reusing graphToElements. Flowcharts import+export (edge styles, full shape brackets + @{shape}, & fans, click links, subgraphs-as-frames with cluster layout); state + ER diagrams import-only. Mermaid is the text form for a graph (no `.lvd` text DSL); Markdown is the summary form ([Markdown import](markdown-import.md))
- ./plantuml-import.md - when working on PlantUML import: sequence, class, component (with use case, deployment, state) and activity diagrams read by a pure tokenizer in packages/document (`readPlantUml`) into the graph or sequence a Mermaid import makes; which diagram the statements settle; skipped lines counted in the report, never an error; the editor's Import to Tab, the CLI's `-f` and the MCP's import_document
- ./excalidraw-import-export.md - when working on Excalidraw import, paste or export: one parser from Excalidraw (clipboard copies, `.excalidraw` files, embedded-scene `.png` / `.svg`) to a board scene, landed per tab profile (whiteboard-native on whiteboards); Cmd/Ctrl+V and drop on the canvas; the mapping checked against real copies, named degradations; a documented-degradation export; a specified follow-up for excalidraw.com share links
- ./import-image-pipeline.md - when working on images inside an imported board: the shared browser-side resize (2048 px, WebP) + gallery upload every importer uses, Offline Mode embedding, named failures (gallery full, unsupported, too large, no image storage) and the import report
- ./export-fidelity.md - when working on Export fidelity: An exported image is a picture of the document: whatever the canvas draws, every export draws. Three renderers for the same content (canvas, SVG emitters, PNG canvas-2D drawers) had each drifted, so labels exported two thirds of their size and twenty-two kinds exported as an empty labelled box. Held by one definition per decision in @livediagram/document, imported by both sides, plus the list of kinds the PNG path must rasterise
- ./board-import.md - when working on any board import from another tool: stages, WebP resize (WASM on Safari), gallery-cap placeholders, the import report, bulk readiness
- ./board-scene.md - when working on the board scene every board import and paste reduces to: its items, the whiteboard and diagram profiles, colour, width and text mapping, placement, the report and the paste notice
- ./whiteboard-import.md - when working on Microsoft Whiteboard import: board exports (the edit history) replayed into one dated document per board, the format (tree, changes, pen-stroke encoding), colour normalisation, the mapping to a board scene, where it lives (the Explorer) and the import flow
- ./drawio-import.md - when working on draw.io import: .drawio / .xml (compressed or not), Drive saves without an extension, .drawio.svg / .drawio.png and JSON exports into tabs (one per page), libraries into shape libraries, the Explorer import of files and folders as new documents (names, dates, the 2 MB tab limit), the mapping and degradation tables, the shared import report
- ./visio-import.md - when working on Visio or Lucidchart import: a `.vsdx` (Visio's drawing, also what Lucidchart exports) read through the bounded zip reader and parseInert into draw.io's cell tree, the Basic and Flowchart master table, masterless geometry, everything else as text boxes, connectors from glue, the limits and the refusals
- ./bpmn-import.md - when working on BPMN import: a `.bpmn` (BPMN 2.0 XML with its BPMNDI layout) into the active tab through Import to Tab, parsed with parseInert under size and element caps, the mapping to the BPMN elements, names under symbols, routed flows and the report
- ./infrastructure-import.md - when working on drawing an architecture diagram from infrastructure code: the wrangler.toml, Docker Compose, Terraform and Kubernetes import (what each draws, several files and the Wrangler environment, grouping and the cap, the skipped-keys summary), updating a tab from its files, `livediagram link from-code` and the editor's Infrastructure import
- ./blueprints/README.md - when implementing from a blueprint: the import image pipeline, Excalidraw import, draw.io import, Visio import and the infrastructure import

## The dialogs' header

The Export and Import dialogs wear the [dialog hero
header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md), their title (**Export Tab** or **Export
Selection**, **Import to Tab**) and its one line in the band, then **Help** and the close. Export draws the tab
leaving as files: a page in the bottom left, a dashed line along the foot to format tiles fanned in the bottom right,
the file going out in front in the accent; an arrow rising out of a tray is its mark. Import draws files coming in:
two files in the bottom left, a dashed line along the foot to a dashed frame in the bottom right, a file dropping
in over its edge; an arrow into a tray is its mark. Both arts are shared
(`@liveworkspace/ui/dialog-hero-art/export`, `/import`), so every product's pair reads alike. The start screen's **Import** list
and the tools' own import dialogs, **Import from draw.io**, **Import from Excalidraw** and **Import from Microsoft Whiteboard**, wear the
Import header too, each with its own one line.

An import's refusal names what it read: a picked file is "This file isn't valid JSON.", pasted text "This pasted text
isn't valid JSON." (a JSON tab), and an Excalidraw scene, pasted, dropped or picked, "This Excalidraw scene isn't valid JSON."; never
"File" for text that was pasted (Work Tracker 1060).

## File types

Every Import format says which files it takes (owner, 2026-11-19): its card in **All Formats** lists the endings as
small chips under its description (`.toml` `.yml` `.yaml` `.tf` for Infrastructure), and its panel repeats them beside
**Import File** ("Import File takes …"), or under a binary format's or Infrastructure's drop target. One table
(`apps/editor/lib/import-file-types.ts`) feeds both the picker's `accept` and these words, so they never disagree.

The same table caps each format's file, and a picked file past its cap is refused before it is read (reading a huge
file would hang the tab first) with "This file is too large to import (the limit is <n> MB).": a livediagram JSON
tab 50 MB, Markdown, Mermaid and PlantUML 5 MB (far past what their node caps keep), Excalidraw 64 MB (its scene cap), draw.io
and Visio 50 MB, BPMN 5 MB, and an infrastructure file 1 MB, which says so in its own words
([Limits](infrastructure-import.md)). A binary-capable format (draw.io, Excalidraw, Visio) is read once, as bytes.
The warning above reads "This replaces everything on <tab> with the imported content. Undo brings it back.", with no
keyboard shortcut in the text.
