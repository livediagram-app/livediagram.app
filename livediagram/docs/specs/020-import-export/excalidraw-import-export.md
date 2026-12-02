# Excalidraw import & export

Excalidraw content reaches livediagram four ways, all through **one parser**:

- **Paste**: copy in Excalidraw, press Cmd/Ctrl+V on a livediagram canvas. In Draw
  mode it lands as whiteboard-native content (marker strokes, shapes,
  text boxes that hug, stickies, arrows, a frame) as if drawn there; in
  Diagram mode it lands as diagram elements.
- **Import dialog**: a `.excalidraw` file (Excalidraw's plain-JSON save format,
  also what excalidraw.com's "Save to disk" produces), or a `.png` / `.svg`
  Excalidraw exported with its scene embedded, replaces the active tab.
- **Drop**: a `.excalidraw` file, or an Excalidraw PNG / SVG with an embedded
  scene, dropped on the canvas lands like a paste.
- **New documents** (the Explorer's Import from group): each picked file becomes
  its own document with one tab that opens in Draw mode, named and dated after the file.

The parser turns Excalidraw into a [Board scene](board-scene.md), the
source-neutral intermediate every board import shares; the shared landing turns
that into elements for the tab's profile. Export is deliberately lossy
(Excalidraw has ~10 element types to our ~20+) and follows the explicit
degradation table below; nothing degrades silently outside that table.

## Where it lives

- `packages/board-scene/src/excalidraw/envelope.ts`: `readExcalidrawEnvelope(text)`, the
  envelope reader (detection, size cap, `JSON.parse`, the named rejections) and
  `looksLikeExcalidraw(text)`, the cheap prefix test a paste runs first.
- `packages/board-scene/src/excalidraw/scene.ts`: `excalidrawToBoardScene(envelope)`, the
  pure mapping from Excalidraw elements to a `BoardScene`. Helpers for colours,
  text and linear geometry sit beside it (`scene-*.ts`).
- `packages/board-scene/src/excalidraw/read-text.ts`: `sceneFromExcalidrawText(text)` (envelope,
  then scene, or the rejection's message), shared with the MCP's `import_document`.
- `apps/editor/lib/excalidraw-read.ts`: `readExcalidrawFile(file)` (a
  dropped or pasted file: its scene, `not-excalidraw`, or an error). Never
  throws. Lazy-loaded by its callers, so the parser stays out of the editor's
  first bundle.
- `apps/editor/lib/excalidraw-paste.ts`: the cheap, synchronous recognisers a paste
  or drop runs first: `excalidrawTextFromPaste(data)` and
  `isExcalidrawFileCandidate(file)`, plus the drop refusal copy.
- The Import dialog (`useTabImport`) reads the scene and hands it to the shared
  replace-the-tab commit (`useBoardSceneImport`, [Board scene](board-scene.md)),
  which lands it for the tab's profile and runs its images through the
  [Import image pipeline](import-image-pipeline.md) before the tab changes.
  `useClipboard` hands a pasted or dropped scene to the board-scene insert
  (`useBoardSceneInsert`); `usePaletteDrop` passes dropped files to it.
- `apps/editor/lib/excalidraw-embedded.ts`: `extractExcalidrawScene(input)`,
  which finds the scene JSON inside an Excalidraw PNG or SVG export (see
  "Embedded-scene PNG and SVG") and hands plain JSON text through untouched.
- `apps/editor/lib/excalidraw-export.ts`: `tabToExcalidrawText(tab)`, a pure
  `Tab -> string` serialiser plugged into the Export dialog's text-panel
  registry (`TEXT_PANELS`), like `tabToJsonText` / `tabToMarkdownText`.
- None of these is needed by the MCP package or any other app, so they stay in
  `apps/editor/lib` (Mermaid lives in `packages/document` only because the MCP
  server also renders it).

## Envelopes

Excalidraw writes three JSON envelopes; each carries an `elements` array and
an optional `files` map (`fileId` to `{ mimeType, dataURL }`, the bytes of each
image). The parser accepts all three:

| `type`                     | Where it comes from                                                      | Extra fields read                                          |
| -------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `excalidraw/clipboard`     | Copy in Excalidraw (no `version`, no `appState`)                         | none                                                       |
| `excalidraw-api/clipboard` | Copy from an app embedding Excalidraw's component                        | none                                                       |
| `excalidraw`               | A saved scene (`.excalidraw`), or the scene inside an embedded PNG / SVG | `appState.viewBackgroundColor`, `appState.gridModeEnabled` |

- Detection is by content: the text's first characters must read
  `{"type":"excalidraw…` (whitespace allowed, as a saved file is indented), the
  `type` must be one of the three, and `elements` must be an array. `version`
  is tolerated whatever it is (the format is additive in practice; unknown
  fields are ignored).
- A text longer than `EXCALIDRAW_MAX_SCENE_CHARS` is refused **before**
  `JSON.parse`: _"This Excalidraw scene is too large to import."_
- Named rejections, each with its message: not JSON (_"This Excalidraw scene isn't valid
  JSON."_), not an object (_"Expected an Excalidraw JSON object at the top level."_), not
  Excalidraw (_"This isn't an Excalidraw scene (missing "type": "excalidraw")."_),
  no elements (_"Excalidraw scene is missing its elements array."_), too large (above).
- A missing or malformed `files` reads as empty.
- `isDeleted` elements are skipped without a note (they are not content).

## Embedded-scene PNG and SVG

Excalidraw's PNG and SVG exports can carry the whole scene ("Embed scene" in
the export dialog, which also names the file `.excalidraw.png` /
`.excalidraw.svg`). Import reads the scene back out and runs it through the
same parser, images included (the embedded scene carries `files` too).

- **PNG:** a `tEXt` chunk with the keyword `application/vnd.excalidraw+json`.
  Its Latin-1 text is JSON: either an encoded wrapper
  `{ version: "1", encoding: "bstring", compressed, encoded }`, or, from older
  Excalidraw, the scene JSON itself. `encoded` is a byte string (one character
  per byte); `compressed: true` means those bytes are zlib-deflated scene JSON
  (inflated with the browser's `DecompressionStream('deflate')`), otherwise they
  are the scene's UTF-8 bytes (or, from the oldest exports, the scene text
  itself when the bytes are not valid UTF-8).
- **SVG:** the text between `<!-- payload-start -->` and
  `<!-- payload-end -->`, present when the SVG names
  `payload-type:application/vnd.excalidraw+json`. It is base64. With
  `<!-- payload-version:2 -->` the decoded bytes are the wrapper's JSON as a
  byte string; with version 1 (or no version) they are UTF-8 JSON. The wrapper
  then decodes as for PNG.
- Detection is by content, not by file name: PNG by its signature, SVG by the
  payload marker, anything else as JSON. A PNG or SVG with no
  embedded scene fails with: _"This image doesn't contain an Excalidraw scene.
  In Excalidraw, export it with Embed scene switched on."_ A corrupt payload
  fails with: _"The Excalidraw scene inside this image couldn't be read."_
- The paste panel accepts SVG text as well (an SVG is text), so an exported SVG
  can be pasted as readily as a `.excalidraw` scene.

## Paste

Copying in Excalidraw puts the `excalidraw/clipboard` envelope on the system
clipboard twice: as `application/vnd.excalidraw.clipboard+json` and as
`text/plain` (Excalidraw's `copyToClipboard`; when the copy event is not
available it falls back to `navigator.clipboard.writeText`, which writes
`text/plain` only). It writes no HTML and no image. A browser paste event
exposes the custom type only to pages in the same browser engine, so:

- The paste reads `application/vnd.excalidraw.clipboard+json` first, then
  `text/plain`, and takes the first that passes `looksLikeExcalidraw`.
- It runs after the image-file branch and before our own element payload in
  `useClipboardPaste`'s paste handler (the two envelopes cannot be confused: ours is
  `livediagram.elements`). Everything that already gates a canvas paste (a
  modal open, a text field focused, read-only, a label being edited) gates it
  too.
- A recognised paste on a **whiteboard** tab lands with the whiteboard profile;
  on a **diagram** or **event-storming** tab with the diagram profile.
- It lands through the shared board-scene insert ([Board scene](board-scene.md)):
  the scene's bounds centred on the canvas pointer when the pointer is over the
  canvas, else on the viewport centre; **one undo step**; the landed elements
  are **selected**, so the quick style panel restyles them at once; images go
  through the [Import image pipeline](import-image-pipeline.md) in insert mode.
- A paste that degraded or skipped anything shows the shared non-blocking
  paste notice; a lossless paste is silent.
- A text that looks like Excalidraw but fails to read shows the rejection's
  message as an error toast; the paste does nothing else.
- **Pasted files**: a `.excalidraw` file (by name or by the
  `application/vnd.excalidraw+json` type) is read and lands the same way. A
  pasted PNG or SVG is checked for an embedded scene first: with one, the scene
  lands; without one, it is an ordinary image paste, as before.
- **Dropped files** (on a tab that is not read-only): the same files land at the point
  they are released. A picture without a scene (a photo, a screenshot, a PNG, JPEG or SVG) lands as an image
  element centred where it was released, through the same upload as a pasted one
  ([Image import pipeline](import-image-pipeline.md)), so dragging a screenshot in works as pasting it does. Any
  other dropped file is refused with an info toast: _"Drop an Excalidraw file, or an Excalidraw image with the
  scene embedded."_ A file the Import dialog reads (a draw.io, Mermaid, Markdown or livediagram JSON file, by
  its name) is told where it goes instead: _"To bring in a draw.io file, use Import in the tab menu."_ (Import
  replaces the tab's content, so a drop never does it unasked; `lib/drop-import-hint.ts`.) A photo dropped on
  an event-storming board still goes to the wall reader first
  ([Event storming](../021-event-storming/event-storming.md)).

## Scene mapping (Excalidraw to board scene)

Checked against real clipboard copies (two boards, 827 elements: rectangles,
text, lines, freedraw, arrows, diamonds, ellipses, a frame, sticky notes).
Coordinates are canvas px and stay absolute; every item's `key` is the
Excalidraw element id (the landing re-mints ids). `authoredOn` is `unknown`:
neither envelope records a theme. Items keep the scene's z-order (below).

| Excalidraw                                         | Board scene item                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `rectangle`                                        | `shape` `rectangle`; `rounded` when `roundness` is set (type 1 legacy, 2 proportional, 3 adaptive)                                                                                                                                                                                                                                                                 |
| `ellipse`                                          | `shape` `ellipse`                                                                                                                                                                                                                                                                                                                                                  |
| `diamond`                                          | `shape` `diamond`; `rounded` when `roundness` is set                                                                                                                                                                                                                                                                                                               |
| `text` with a `containerId`                        | the container's `label` (`shape`, `sticky`) or the arrow's `label` (`connector`); consumed. A container that is not in the scene leaves it standalone                                                                                                                                                                                                              |
| `text` standalone                                  | `text` with the element's box; `sizing` from `autoResize`: `fit` when true or absent, else `wrap`; the unwrapped `originalText` (else `text`)                                                                                                                                                                                                                      |
| `freedraw`                                         | `ink`: absolute points; `p` from `pressures` when `simulatePressure` is `false` and there is one pressure per point; `closed` when the ends coincide (within `EXCALIDRAW_CLOSE_EPSILON_PX`), the repeated end point dropped; `streamline` from `strokeOptions.streamline` (Excalidraw's default 0.5 when absent); a non-transparent background is the ink's `fill` |
| `line`                                             | `polyline`: absolute points; `closed` when `polygon` is `true` or the ends coincide (3+ points); `curved` when `roundness` is set and there are 3+ points; a non-transparent background on a closed line is its `fill`; arrowheads as `heads`                                                                                                                      |
| `arrow`                                            | `connector`: absolute points; `from` / `to` the keys of the bound elements when they are in the scene; `curved` when `roundness` is set, it bends (3+ points) and it is not `elbowed` (an elbow or sharp arrow is not curved; the landing draws its bends as a curve and says so); `heads` per the table below; bound text as `label`                              |
| `stickynote`                                       | `sticky` with the element's box and `backgroundColor` as `fill`; its bound text as `text`                                                                                                                                                                                                                                                                          |
| `frame` / `magicframe`                             | `frame` with its `name`; the elements inside it (`frameId`) stay ordinary items                                                                                                                                                                                                                                                                                    |
| `image`                                            | `image` with `asset` = `fileId` (the element id when absent); a `crop` sets `crop`. Its `files` entry with a `dataURL` becomes a `data-url` asset, once per `fileId`                                                                                                                                                                                               |
| `embeddable`, `iframe`, `selection`, anything else | skipped, counted in a note by its type                                                                                                                                                                                                                                                                                                                             |

**Rounded corners.** A rounded rectangle (`roundness` type 2 or 3; type 1, the legacy one, the
same) lands with the **Large** corner preset on both profiles. Excalidraw rounds a corner by 25%
of the shorter side, capped at 32 px (type 3); our corners are never more than a quarter of the
shorter side either ([Corner radius](../008-canvas/corner-radius.md)), so through Large (24 px)
every rectangle up to 96 px across matches Excalidraw exactly, and larger ones round a little less
(24 px against 32). A 14 px rounded square lands with corners of about 3.5 px, a rounded square,
not a circle. Export mirrors it: any corner preset but None writes `roundness: { type: 3 }`.

Properties, applied wherever present:

- **Colours** are passed through as light-reference `SceneColour`s: Excalidraw
  stores light-mode colours and paints dark mode by inverting the canvas, so a
  stored `#1e1e1e` is what a dark-mode user saw as white. The landing decides
  which colours become adaptive ink or stock colours ([Board scene](board-scene.md));
  the parser never does. `#rgb` expands to `#rrggbb`, `#rrggbbaa` splits into
  hex and `alpha`, `transparent` is no colour (no fill; a `transparent` stroke
  is a shape with `stroke: null`). Any other value (a CSS name, `rgb()`) is
  unreadable: the stroke falls back to `ink`, a fill to none, and a note counts it.
- `opacity` (0 to 100) multiplies into every colour the element paints: the
  stroke's `opacity`, the fill's and the text's `alpha`. 100 is omitted.
- **Stroke width**: `strokeWidth` px for shapes, lines and arrows. Freedraw
  reports the width Excalidraw paints: `strokeWidth × 2.8` for constant-width
  strokes (`strokeOptions.variability: 'constant'`), `strokeWidth × 4.25` for
  variable ones (absent options read as variable, as in Excalidraw).
- `strokeStyle` `solid` / `dashed` / `dotted` map to `dash` 1:1.
- **Rotation**: `angle` (radians, clockwise) becomes `rotationDeg` on boxed
  items; linear items (`freedraw`, `line`, `arrow`) have it baked into their
  points, rotated about the centre of their points' bounds (as Excalidraw turns them: a line drawn leftwards or
  upwards has points below 0, so `x + width / 2` is not its centre).
- **Text**: `fontSize` px is `fontPx` exactly (sizes are continuous, 13 to 63 px
  in the real boards). `fontFamily` 1 (Virgil) and 5 (Excalifont) are `hand`;
  3 (Cascadia) and 8 (Comic Shanns) are `mono`; every other family is `sans`.
  `textAlign` and `verticalAlign` map 1:1 (Excalidraw draws bound text centred
  and middle, standalone text left and top). The text colour is the text
  element's `strokeColor`. Line breaks are kept.
- **Arrowheads**: `arrow` to `arrow`, `bar` to `bar`, `triangle` to
  `triangle`, `triangle_outline` to `triangle-hollow`, `dot` and `circle` to
  `circle`, `circle_outline` to `circle-hollow`, `diamond` to `diamond`,
  `diamond_outline` to `diamond-hollow`, `crowfoot_one` to `one`, `crowfoot_many` to `many`,
  `crowfoot_one_or_many` to `one-or-many`; any unknown head to `arrow` with a note. Each end reads its own
  head (`startArrowhead` to `arrowheadStartShape`). On an `arrow`, a missing
  `endArrowhead` field reads as Excalidraw's default `arrow`; `null` is no head.
- **Bindings**: only the bound element's id is read. Excalidraw's `fixedPoint`
  and `mode` (`orbit`, `inside`) are not: the landing pins each bound end to the
  target's anchor nearest the arrow's end point.
- `locked` is kept; `link` (a URL string) becomes `link`.
- **Z-order**: when every element carries a string `index` (Excalidraw's
  fractional order key), items are ordered by it (plain string comparison,
  which is the keys' order), the array order breaking ties; otherwise the
  array order stands.
- `appState.viewBackgroundColor` (saved scenes only) becomes the scene
  background's colour and `appState.gridModeEnabled` its `grid` pattern.

## What degrades

Each degradation is a scene note: a rule (its final, user-facing sentence), a
count and a kind, shown by the shared report (import) or paste notice (paste)
as "count · rule". The landing adds its own rules on top ([Board scene](board-scene.md):
dashed pen strokes, bar heads, sharp bends, filled pen strokes, links).

| Rule (copy)                                               | Kind     | Counted                                                            |
| --------------------------------------------------------- | -------- | ------------------------------------------------------------------ |
| "Groups were dropped"                                     | degraded | per distinct group id among the items                              |
| "Tapered strokes drawn at an even width"                  | degraded | per freedraw with `variability: 'variable'` and simulated pressure |
| "Arrowheads with no match here drawn as plain arrowheads" | degraded | per crow's-foot or unknown head                                    |
| "Arrow labels moved to the middle of their arrow"         | degraded | per arrow label whose `labelPosition` is set and not 0.5           |
| "Colours that couldn't be read use the ink"               | degraded | per unreadable colour value                                        |
| "<Type> elements were skipped"                            | skipped  | per skipped element, by its type (e.g. "Embeddable elements…")     |

An image whose `fileId` has no `dataURL` is not a note: it is the image
pipeline's `missing-bytes` placeholder, reported there.

Accepted loss, by design and without a note (it is a matter of look, not
content): the hand-drawn wobble (`roughness`, `seed`), hachure / cross-hatch /
zigzag fill styles (drawn solid), the frame's clipping of its children, a
sticky note's creation-date footer, an image's exact `crop` rectangle and its
flip (`scale` of -1), and the Excalifont typeface itself (drawn in our
hand-drawn font).

## Landing, per profile

The landing is [Board scene](board-scene.md)'s, one for every source:

- **Whiteboard profile** (in Draw mode): ink as marker strokes with
  pressure where recorded, adaptive ink and stock colours, text boxes that hug
  their text at the exact font size, stickies, whiteboard shapes, arrows
  pinned to their shapes, the frame.
- **Diagram profile** (a diagram or event-storming tab, and the Import
  dialog on such a tab): the element mapping this importer has always had:
  rectangles as `square` shapes (rounded corners as `lg`, see below), ellipses as
  `circle`, diamonds, frames, text elements, arrows with pinned ends and curve
  points, two-point lines as headless arrows, longer lines and freedraw as
  `freehand` (straight-edged for lines), images, and the scene background as
  the tab's background colour. Colours stay exact, except near-black ink
  (the landing's ink rule, [Board scene](board-scene.md)), which lands unset
  so the tab's theme ink shows: Excalidraw's `#1e1e1e` is legible on a dark
  theme as on a light one.

## Images

Every `image` element becomes one image request keyed by its `fileId`, so an
image used twice in the scene is stored once. The request's source is the
`dataURL` from `files`; a `fileId` that `files` lacks is `missing-bytes`.
The shared commit (an import's replace or a paste's insert, [Board scene](board-scene.md))
opens one import session for the document, resolves every request, fills
`imageId` / `naturalWidth` / `naturalHeight` on the elements that stored, and
only then changes the tab, so either stays one undo step. Limits, offline handling, failures and the
report are the pipeline's ([Import image pipeline](import-image-pipeline.md)).

## Import as new canvass (Explorer)

Excalidraw is a source of the Explorer page header's **Import from** group
([Folders](../013-workspace/folders.md)), beside Microsoft Whiteboard: a board
saved in Excalidraw comes in as its own document, with no editor open.

- **What it takes**: one or more `.excalidraw` files, or `.png` / `.svg` exports
  with the scene embedded, picked at once (`.excalidraw,.json,.png,.svg`).
  A saved file and a clipboard copy of the same board carry identical elements;
  only the envelope differs (`type: "excalidraw"`, `version`, `source`,
  `appState`), so a file lands exactly as the same board pasted on a whiteboard.
- **What it makes**: each file becomes **a new document with one whiteboard
  tab**, through the shared new-document target
  ([Board import](board-import.md) "new-document", `importBoardsAsDocuments`):
  the whiteboard profile, filed where New Canvas files, images through the
  [Import image pipeline](import-image-pipeline.md). Several files make one
  document each; a file that cannot be read is listed with its reason and the
  rest still land. A whiteboard ignores the file's `viewBackgroundColor` (it is
  Excalidraw's light canvas even for an author working in dark mode); the board
  keeps its own light and dark look.
- **Name**: the file name without its extension (`.excalidraw`,
  `.excalidraw.png`, `.excalidraw.svg`, `.png`, `.svg`, `.json`). Excalidraw's
  default name, `Untitled-YYYY-MM-DD-HHMM` (its local save moment), becomes
  "Excalidraw board, 12 Apr 2026".
- **Dates**: created is the moment in Excalidraw's default name, else the
  file's `lastModified`; last modified is the file's `lastModified`. Both are
  checked by the same rule as Microsoft Whiteboard's board dates
  ([Board import](board-import.md)): an impossible pair keeps what holds and is
  reported ("Board dates that couldn't be read were set to today").
- **Refusals**, listed per file: a file with no Excalidraw scene ("This file
  isn't an Excalidraw scene."), and the envelope's and embedded-scene messages.
- **Entry**: the header button "Import from Excalidraw" (tooltip "Excalidraw"),
  its icon an original glyph (a hand-drawn box and pencil on a violet tile), not
  Excalidraw's logo: the repo ships no vendor marks
  ([Iconography](../004-interface-design/iconography.md)).
- **Flow**: the button opens the dialog "Import from Excalidraw" (subtitle "Each
  file becomes its own document.", the header's one line; the intro says how it is named and dated): the intro,
  a drop zone that is also a button ("Drop .excalidraw files here, or choose
  files") and a "Choose files" button; then "Reading files…", "Importing board 3
  of 5…" ("Importing board…" for one) and "Importing images 3 of 12…"; then the
  shared report (what landed, every rule, the files left out with their
  reasons). When no picked file holds a scene, nothing is imported and the pick
  step shows the first file's reason (`role="alert"`).
- Telemetry: one `track('Tab', 'Imported', 'Excalidraw' | 'ExcalidrawPng' |
'ExcalidrawSvg')` per board that lands (by its container), as the Import
  dialog's card and Microsoft Whiteboard's import count; the shared target adds
  `Document · Created` and `Whiteboard · Created · Import`.

The editor's tab-scoped Import dialog card, paste and drop stay as they are.

## Export degradation table (Tab → `.excalidraw`)

Every element exports (nothing is dropped), but only geometry, colours, label
text, links, rotation, opacity and lock survive (`groupIds` is always empty); livediagram-only
behaviour (animations, markers, notes, comments, actions, non-URL links,
layers: the list flattens) does not. Export emits `version: 2` with
`source: "https://livediagram.app"`, `appState.viewBackgroundColor` from the
tab's background colour, and an empty `files` map. Kind by kind:

| livediagram                                                                                                | Excalidraw                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `square`                                                                                                   | `rectangle` (`borderRadius: 'none'` → sharp, else `roundness` type 3)                                                                                                                                                                                                                                                                                                                                |
| `circle`, `annotation`                                                                                     | `ellipse`                                                                                                                                                                                                                                                                                                                                                                                            |
| `diamond`                                                                                                  | `diamond`                                                                                                                                                                                                                                                                                                                                                                                            |
| `stadium`                                                                                                  | `rectangle` with rounded corners                                                                                                                                                                                                                                                                                                                                                                     |
| every other shape kind (cylinder, cloud, actor, devices, progress, charts, code block, checklist, icon, …) | `rectangle` carrying the label: the documented "labelled box" degrade                                                                                                                                                                                                                                                                                                                                |
| `frame`                                                                                                    | `rectangle` (transparent fill) with the frame label                                                                                                                                                                                                                                                                                                                                                  |
| `text`                                                                                                     | `text`                                                                                                                                                                                                                                                                                                                                                                                               |
| `sticky`                                                                                                   | `rectangle` with the sticky fill + bound label                                                                                                                                                                                                                                                                                                                                                       |
| `table`                                                                                                    | `rectangle` placeholder (cells don't survive; the label does if set)                                                                                                                                                                                                                                                                                                                                 |
| `image`                                                                                                    | `rectangle` placeholder labelled with the alt text (bytes live in R2, not the export)                                                                                                                                                                                                                                                                                                                |
| `link-card`                                                                                                | `rectangle` with the card title/URL as label + the `link`                                                                                                                                                                                                                                                                                                                                            |
| `freehand`                                                                                                 | `freedraw`; `straightEdges` → `line`. Any `closed` stroke re-appends the first point + fill, pencil sketches included. A whiteboard pen stroke's recorded pressures travel (`simulatePressure: false`); without them Excalidraw simulates pressure                                                                                                                                                   |
| `arrow`                                                                                                    | `arrow` with `startBinding`/`endBinding` for pinned ends; its points are the line as drawn here: an angled arrow's corners where the canvas draws them (every bend, its first leg in the direction it leaves its box), a curve's points on the curve itself (a single bow's middle, not its control point) with `roundness` so Excalidraw smooths it; label as bound text, arrowheads reverse-mapped |

Labels export as **bound text elements** (`containerId` + a `boundElements`
entry on the container) so they stay attached when edited in Excalidraw.
Reverse property maps mirror the import table (`thin`→1, `medium`→2,
`thick`/`extra-thick`→4; exotic dash patterns → `dashed`; degrees → radians;
0–1 opacity → 0–100). Colours resolve through `defaultFillColor` /
`defaultStrokeColor` / `defaultTextColor` so a theme-coloured diagram exports
with the colours you see, not blanks.

## UI

- **Import dialog** ([Markdown import](markdown-import.md) + [Mermaid import & export](mermaid.md)): a fourth format card, "Excalidraw",
  opening the same paste-or-file panel; the file picker accepts
  `.excalidraw`, `.json`, `.png` and `.svg`. Same replace-the-tab semantics +
  single undo step; in Draw mode the scene lands with the whiteboard
  profile, in Diagram mode with the diagram profile. While images upload the footer
  beside the buttons reads "Importing images 3 of 12…"; an import with images
  or notes ends on the shared report instead of closing.
- **Export dialog** ([Mermaid import & export](mermaid.md)): a seventh card in the text-format group with the
  view/edit/copy panel; download saves `<name>.excalidraw`
  (`application/json`).
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `track('Tab', 'Imported', type)` with
  `Excalidraw` for a scene, `ExcalidrawPng` / `ExcalidrawSvg` for an embedded
  scene, `track('Element', 'Imported', 'Excalidraw')` for a paste or drop on
  the canvas, and `track('Document', 'Exported', 'Excalidraw')`. The existing
  category/action vocabulary, no schema change.
- Help centre: the Importing a Tab + Exporting a Tab articles list the format,
  the importing article explains pasting from Excalidraw, and their registry
  keywords gain `excalidraw` so searching it finds them.

## Follow-up: excalidraw.com share links

**Status: Planned.** Not built yet; today only an Excalidraw file imports.

A share link (`https://excalidraw.com/#json=<id>,<key>`) can be imported
entirely in the browser, without our server, and is specified here for a later
change:

- The `#json=` fragment never leaves the browser, so the key stays private;
  the editor reads `<id>` and `<key>` from the pasted link.
- `GET https://json.excalidraw.com/api/v2/<id>` returns the encrypted scene.
  It answers with `Access-Control-Allow-Origin: *` and needs no preflight
  (a plain GET), so the editor can fetch it directly.
- The body is Excalidraw's chunked buffer: a 4-byte version, then
  length-prefixed chunks `[encoding metadata JSON, 12-byte IV, ciphertext]`.
  The ciphertext decrypts with AES-GCM using the key imported as a JWK
  (`{ kty: 'oct', alg: 'A128GCM', k: <key> }`) via Web Crypto, inflates with
  `DecompressionStream('deflate')`, and splits again into
  `[contents metadata JSON, scene JSON bytes]`. Links made before that format
  are one AES-GCM blob with the IV prefixed (or a zero IV); both are known.
- Images live beside it in Firebase Storage,
  `https://firebasestorage.googleapis.com/v0/b/excalidraw-room-persistence.appspot.com/o/files%2FshareLinks%2F<id>%2F<fileId>?alt=media`
  (also `Access-Control-Allow-Origin: *`), each the same chunked, encrypted,
  deflated buffer whose contents are a `data:` URL, which then enters the
  [Import image pipeline](import-image-pipeline.md) like a file's image.
- Risk: both endpoints are excalidraw.com's own, undocumented backend; a change
  there breaks the import without warning, so failures must name the source
  ("excalidraw.com didn't return this scene") rather than blame the file.

It needs a binary decoder, two legacy branches and a network failure surface
of its own.

## Non-goals

- Migrating image bytes on **export** (export gives a labelled box).
- Rasterising exotic shapes into Excalidraw `image` elements: the labelled-box
  degrade is honest and keeps the exporter pure/sync; revisit if demand shows.
- Reproducing the hand-drawn rendering style on our canvas.
- Dropping an ordinary image (no Excalidraw scene) on the canvas to add it as an
  image element: refused with the drop toast for now; image drop is a separate,
  later feature.
