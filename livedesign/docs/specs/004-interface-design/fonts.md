# Fonts

Let users set the **typeface** of text on the canvas, per element and as
a per-tab default, from a curated set of eleven Google Fonts, and on a logo page from a curated display library
besides ("The display library" below).

## The eleven fonts

A wide spread of voices so a page can read as crisp, friendly, formal,
hand-drawn, or bold. Defined once in `../packages/model-core/src/fonts.ts` (id + label

- CSS stack + Google family spec):

| id                 | Label         | Style          |
| ------------------ | ------------- | -------------- |
| `inter`            | Inter         | Sans-serif     |
| `poppins`          | Poppins       | Geometric sans |
| `nunito`           | Nunito        | Rounded sans   |
| `oswald`           | Oswald        | Condensed sans |
| `space-grotesk`    | Space Grotesk | Techy sans     |
| `lora`             | Lora          | Serif          |
| `abril-fatface`    | Bodoni Moda   | Display serif  |
| `roboto-slab`      | Roboto Slab   | Slab serif     |
| `roboto-mono`      | Roboto Mono   | Monospace      |
| `caveat`           | Kalam         | Handwriting    |
| `permanent-marker` | Shantell Sans | Marker         |

Each CSS stack ends in a system fallback, and the stylesheet loads with
`display=swap`, so text stays visible (in the fallback face) while a font
loads, or permanently, if Google Fonts is blocked (offline / a
deployment that opts out). The editor never depends on the fonts loading.

### Legible at every size

Every face has to read at a label's smallest everyday size (12 to 14 px) and at 50% zoom, in light and dark
themes alike. Three faces once in the catalogue did not, and were replaced by a face of the same character
(2026-11, measured at 1x pixel density):

| id                 | Was              | Why it did not read                                                                                    | Now           |
| ------------------ | ---------------- | ------------------------------------------------------------------------------------------------------ | ------------- |
| `caveat`           | Caveat           | Lowercase 0.36 em tall (Inter's is 0.55), so 14 px drew like 9 px; strokes broke up at 12 px and 50%   | Kalam         |
| `permanent-marker` | Permanent Marker | No lowercase, and its 1, 3 and 0 read as l, ʒ and O; letters clogged into blots below 16 px            | Shantell Sans |
| `abril-fatface`    | Abril Fatface    | A display didone: its hairlines vanished and its counters filled in below 16 px, so Il1 and e/a merged | Bodoni Moda   |

- **Ids are storage keys, not names.** A face is swapped behind its id, so every saved document, template and
  look that letters text in `caveat`, `permanent-marker` or `abril-fatface` keeps working and simply draws in the
  new face; nothing is rewritten on load and agents keep writing the same ids.
- **Comparable optical size.** Each face's lowercase is between 0.46 and 0.59 em, so a px reads about the same
  size in every face and no per-face size compensation is needed.
- **One heavy weight for the two loud faces.** The marker (Shantell Sans at 700) and the display serif (Bodoni
  Moda at 800) load a single weight, as the faces they replace shipped one: regular and bold letter the same,
  never a synthesised bold. Bodoni Moda keeps its optical-size axis (`opsz` 6 to 96), so at small px it draws
  with thicker hairlines and wider counters, and at headline px it is the full fat face.
- **Fallbacks stay readable.** While a face loads, or if Google Fonts is blocked, handwriting falls back to a
  system hand that reads (Chalkboard SE, Segoe Print, Comic Sans MS) before the generic `cursive`, never to the
  UI sans first.
- **Payload** (Latin woff2, fetched only once a face is applied): Kalam 14 KB a weight (Caveat was one 75 KB
  variable file), Shantell Sans 47 KB (Permanent Marker 29 KB), Bodoni Moda 27 KB (Abril Fatface 13 KB).

## The display library

The eleven are tuned for labels at 12 to 14 px, which is right for wireframes and wrong for a wordmark set at 60 px,
where a display face is the point. So logo pages add a second closed list, the **display library**
(`DISPLAY_FONTS` in `packages/design/src/display-fonts.ts`): 90 Google Fonts families, each under the SIL Open
Font License (OFL), none of them one of the eleven, in four categories (`sans`, `serif`, `script`, `decorative`).
Each entry has the same shape as the eleven's (id, label, kind, CSS stack, Google family spec) plus its category;
it loads the weights it has of 400, 500 and 700 (a one-weight face loads its one).

- **Where it is offered**: a text element on a logo page ([Logo pages](../007-editor/logo-pages.md) "Display
  faces"). Every other page kind, the tab's Text style and every other product keep the eleven alone; the other
  products never see the library at all, since it lives in livedesign's design package.
- **One resolver**: livedesign's `resolveFontStack`, `fontIdsUsed` and `googleFontsHref` (in
  `packages/design/src/fonts.ts`, over the shared eleven in `../packages/model-core/src/fonts.ts`) read both lists,
  so the canvas, every export and the previews paint a display face exactly as they paint one of the eleven, and an
  id in neither list falls through as an unset one does. `googleFontsHref()` with no ids is still the eleven: the
  editor's one stylesheet never lists the library.
- **Loaded on use**: a display family's stylesheet is linked once a tab's element uses it (`loadDisplayFonts`, one
  `<link>` per family, never twice), so a collaborator's choice arrives with the element. The picker's rows preview
  from a `text=` subset of each face, holding only the letters of the faces' names, under a family name of its
  own (`<id> preview`) so it never stands in for the full face; a row off screen fetches nothing
  (`content-visibility: auto`).
- **Licensing**: an OFL family only. Apache-licensed faces (Permanent Marker, Luckiest Guy, Satisfy, Yellowtail and
  others) are left out, as are faces already in the eleven (Abril Fatface, Caveat).
- **Validation**: the `font` field's closed vocabulary (`ELEMENT_FIELD_VALUES.font` in livedesign) is the eleven
  then the library, so edit operations and the MCP accept a display id and refuse anything else.

## Two levels

- **Per element**: a Font option in the inline edit-text toolbar's `⋯`
  menu (and, for arrows, the right-click context menu's Text category).
  Sets `Element.font`. "Tab default" clears the override.
- **Per tab**: the **Font** tab of the Tab Style dialog
  ([Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md), opened from the Style dock
  button; it was a category of the tab / canvas context menu until the
  menu was slimmed to actions), holding:
  - **Font**: sets `Tab.font`: the default for **every** text element on
    the tab that hasn't set its own. "Default" clears it.
  - **Default size for new elements**: sets `Tab.defaultTextSize` (Scale or a px, on the
    [Text Size](#text-size) control), which
    is seeded onto each element added from the palette next (a create-time
    copy onto the element's own `textSize`, not a render-time resolve, so
    changing it later never resizes existing elements). Unset = the
    per-type factory default ('md').

A **new design's first tab** (and any blank tab minted by `createTab`)
defaults `defaultTextSize` to **small** (`sm`), so a fresh canvas starts
compact. A **new tab added to an existing design** inherits the active
tab's `font` and `defaultTextSize` (the same way it inherits the theme),
falling back to small when the active tab has no explicit size, so tabs in
one design stay consistent and a brand-new tab still defaults to small
rather than the `md` factory baseline.

## Text size

A label's size (`textSize`) is **Scale** or an **exact px**. It is chosen on one control, the
**Text Size** slider (`TextSizeControl`, the workbench's one copy at
`@liveworkspace/workbench/components/palette/TextSizeControl`), everywhere a label's size is set:

- an element's **Text** flyout, single and multi selection (Typography → Size);
- an arrow's **Caption** and a table's **Text** category, single and multi selection;
- a table cell's context menu;
- a chart's key, a Legend card and a Sankey's labels (no Scale: a key has nothing to fit);
- the Tab Style dialog's **Size of New Text** ([Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md)).

A size picked here is the size the words draw at: on a text or a shape carrying a `textScale` (a
Shift-resized text box, or content a page re-fit scaled, [Pages mode](../007-editor/pages-mode.md)
"Sizes") it drops the scale, in its preview as on commit, and an agent's `text` field does the same.

The control:

- **The slider** runs **6 to 48 px in whole px** (`TEXT_PX_MIN` / `TEXT_PX_MAX`), with labelled
  breakpoints at **6, 12, 24, 36 and 48** under the track (five, since a menu flyout's track is
  narrow). 48 sits past every
  preset (a label's Large is 32px), so any older size has a place on it. It previews as it moves (where the
  surface has a preview) and commits **once, when let go**, so a drag is one undo step; letting go
  where it began commits nothing. The arrow keys step it one px at a time.
- **The readout** beside the slider says the px (`18px`), **Scale**, or **Mixed** for a
  multi-selection whose sizes differ.
- **Scale** is an icon toggle (the double-headed arrow, tooltip "Scale") to the right of the
  slider and its readout, pressed while the size is Scale. It keeps its meaning per surface: a
  note fills its box, a table cell tracks the row height, a single-line label draws at a middling
  fixed px.

An exact px **draws at that px on every surface**: a shape label, a note, an arrow caption, a table
cell, a chart key and a Sankey's labels alike, on the canvas and in every export. Earlier designs
and templates still carry the named presets **Small / Medium / Large** (`sm` / `md` / `lg`); they
render exactly as before, each on its surface's own scale (a label's Large is 32px, a note's 22px).
The slider shows a preset at the px it draws at on that surface (a label's Large reads `32px`
with the thumb at 32). Touching the slider
replaces the preset with a px; nothing converts presets on load.

Agents write the same values through the `text` alias: `sm`, `md`, `lg`, `scale`, or a whole px
from 6 to 48 (`text=18`). Anything else is refused with that list.

A **marker's** size (`markerSize`) is not a text size: it stays the four presets (Scale / Small /
Medium / Large dots), since a marker is a glyph and not a line of type
([Shape markers](../009-elements/shape-markers.md)).

Resolution order for any text: `element.font → tab.font →
editor default` (the system sans stack). `resolveFontStack` maps a stored id
to its CSS stack; an unknown / unset id falls through to the next level.

Auto-fitting labels (`textSize: 'scale'` on a sticky) **measure in the face
they paint** (`labelMeasure(size, bold, italic, fontFamily)`), since faces
differ in width at the same px. Webfonts arrive after first paint
(`display=swap`, from a stylesheet that does not block it), so the canvas
re-renders each time a batch of faces lands (`useFontEpoch`: every
`loadingdone`, plus `document.fonts.ready` for loads settled before it
listened) and the fit re-measures in the real face instead of keeping a
size taken from the swap fallback.

Applies to every text surface: shape / text / sticky labels (committed +
live editor), table cells, and arrow labels (arrows have no per-element
font, so they take the tab default).

## Storage & behaviour

- The model stores the stable **id** (`Element.font` / `Tab.font` in
  `packages/design`), not a CSS stack, so saved designs round-trip even
  if the catalogue's exact stacks change. Both fields are optional;
  unset = inherit (element → tab → default).
- Font changes go through the normal history/commit path, so undo/redo
  and autosave cover them like any other edit. Theme changes preserve a
  tab/element's font (recolour only touches colours).
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `Element / Changed / Font` and `Tab / Changed /
Font`.

## Loading

A single Google Fonts stylesheet (`googleFontsHref()`) is linked in the
live app's root layout, with `preconnect` hints. One request defines
every `@font-face`; browsers only download a family once it's actually
applied to an element, so listing all eleven is cheap.

The stylesheet never holds up first paint: it is linked as
`media="print"` (fetched at low priority, not render-blocking) and an
inline script right after it (`WEBFONTS_SWAP_SCRIPT`) switches it to
`all` once it has loaded. It is cross-origin and about 60 KB, so on a
cold visit blocking on it delayed every editor route's first paint,
sign-in and the Explorer included, by a full round trip to Google.

Both pickers **preview each face**: the per-element font menu shows an
`Aa` glyph in the font beside its name, and the per-tab picker
(Tab Style's Text panel, the shared `TextPanel`, `packages/workbench/src/components/dialogs/tab-style/TextPanel.tsx`) shows each face as a
**specimen card**, "Aa" and its name in its own typeface, six to a carousel page
(a native `<select>` can't: browsers / macOS ignore `font-family` on `<option>`,
so the names would all look alike). Picking one letters the whole tab at once.

## Exports carry the face

An exported image is the canvas as far as its reader is concerned, so PNG /
SVG / PDF paint the same typeface the canvas does, never the UI sans.

- `describeBoxedExport` resolves the face per element (`exportFontFamily`) and
  hands it to the emitters on `ExportLabel.fontFamily`; the wrap measurement
  uses it too, or a wide face breaks at the wrong words.
- **A downloaded file carries the bytes.** `embeddedFontFaceCss`
  (`apps/live/lib/export-fonts.ts`) fetches the Latin subsets of the faces the
  tab actually used and inlines them as base64 `@font-face` rules. This is not
  belt-and-braces: the PNG path rasterises element fragments through an
  `<img>`, which blocks external resources outright, so a referenced font
  would silently come back as the fallback. Non-Latin text keeps the fallback
  face: embedding every script would multiply an export's weight for coverage
  a canvas almost never uses.
- **A headless render declares instead.** `renderElementsToSvg` (the api / mcp
  workers, which have no font-fetch budget) emits `svgFontDefs`: an `@import`
  of the Google stylesheet for the used families only. A browser opening that
  file gets the real faces; an offline vector editor gets the stack's system
  fallback.
- **The Logo Kit outlines instead** ([Logo pages](../007-editor/logo-pages.md) "Outlined text"): its `logo.svg`
  draws text as letter outlines read from the same embedded faces, since vector editors ignore `@font-face`. Every
  other SVG keeps live text.
- **Where the page has the faces, the SVG declares nothing.** A caller that draws the SVG inside the page (the
  Prototype player's screens) sets `fontsFromPage`, so the markup carries no `@import` and the stylesheet is not
  requested a second time.
- Both paths emit nothing at all when no element or tab picked a font, so an
  ordinary export is byte-identical to what it was before fonts existed.
- The PNG drawer awaits `document.fonts.ready` before painting: rasterising
  mid-swap would bake the fallback into the file.

Implementation: `../packages/model-core/src/fonts.ts` (catalogue + resolver),
`packages/workbench/src/components/dialogs/tab-style/TextPanel.tsx` (the per-tab typeface cards; element fonts use the
rich-text toolbar's own font grid in `RichTextToolbar.tsx`),
the label renderers (`element-labels.tsx`), `TableView`, and `ArrowView`
apply the resolved stack; `useElementStyle.setFontSelected` and
`useTabCanvas.setTabFont` are the mutators. See also
[Design structure](../006-design/design-structure.md) and
[Canvas and palette](../008-canvas/canvas-and-palette.md).
