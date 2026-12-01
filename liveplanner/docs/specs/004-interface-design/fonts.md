# Fonts

Let users set the **typeface** of text on the canvas, per element and as
a per-tab default, from a curated set of eleven Google Fonts.

## The eleven fonts

A wide spread of voices so a diagram can read as crisp, friendly, formal,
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
loads, or permanently if Google Fonts is blocked (offline / a
network that blocks it). The editor never depends on the fonts loading.

### Legible at every size

Every face has to read at a label's smallest everyday size (12 to 14 px) and at 50% zoom, in light and dark
themes alike. Three faces once in the catalogue did not, and were replaced by a face of the same character
(2026-11, measured at 1x pixel density):

| id                 | Was              | Why it did not read                                                                                    | Now           |
| ------------------ | ---------------- | ------------------------------------------------------------------------------------------------------ | ------------- |
| `caveat`           | Caveat           | Lowercase 0.36 em tall (Inter's is 0.55), so 14 px drew like 9 px; strokes broke up at 12 px and 50%   | Kalam         |
| `permanent-marker` | Permanent Marker | No lowercase, and its 1, 3 and 0 read as l, ʒ and O; letters clogged into blots below 16 px            | Shantell Sans |
| `abril-fatface`    | Abril Fatface    | A display didone: its hairlines vanished and its counters filled in below 16 px, so Il1 and e/a merged | Bodoni Moda   |

- **Ids are storage keys, not names.** A face is swapped behind its id, so every saved plan, template and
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

## Two levels

- **Per element**: a Font option in the inline edit-text toolbar's `⋯`
  menu (and, for arrows, the right-click context menu's Text category).
  Sets `Element.font`. "Tab default" clears the override.
- **Per tab**: the **Font** tab of the Tab Style dialog
  ([Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md), opened from the Style dock
  button; it was a category of the tab / canvas context menu until the
  menu was slimmed to actions), holding:
  - **Font**: sets `Tab.font`, the default for **every** text element on
    the tab that hasn't set its own. "Default" clears it.
  - **Default size for new elements**: sets `Tab.defaultTextSize` (Scale or a px, on the
    [Text Size](#text-size) control), which
    is seeded onto each element added from the palette next (a create-time
    copy onto the element's own `textSize`, not a render-time resolve, so
    changing it later never resizes existing elements). Unset = the
    per-type factory default ('md').

A **new project's first tab** (and any blank tab minted by `createTab`)
defaults `defaultTextSize` to **small** (`sm`), so a fresh canvas starts
compact. A **new tab added to an existing project** inherits the active
tab's `font` and `defaultTextSize` (the same way it inherits the theme),
falling back to small when the active tab has no explicit size, so tabs in
one project stay consistent and a brand-new tab still defaults to small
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
cell, a chart key and a Sankey's labels alike, on the canvas and in every export. Earlier projects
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

## On boards and cards

A board and its cards are read in small type: chips, pills, field values, numbers, counts and buttons at 11 to 13 px.
Most faces in the catalogue are display or hand-lettered faces that read well as a heading and poorly at that size, so
a Plan board, a Plan card element and a board in a Dashboard slot follow **one rule**:

- **Headings take the tab's font**: the board's title, its column and swimlane names, and each card's title.
- **Everything else is the editor's own face** (the UI sans): the type chip, number and priority, labels, the
  description, every field pill and value, dates, counts, Add Card and the board's controls.

So a board keeps the voice its tab picked, and its small text reads the same whatever that voice is. Three details
keep the headings themselves readable:

- A heading is drawn at its face's own weights: a face that loads one weight (the display serif, `abril-fatface`)
  is never thickened into a fake bold, which clogged its counters at card size.
- The handwriting face (`caveat`, lettered in Kalam) keeps an x-height floor (`PLAN_HANDWRITING_EX`, 0.52 em) on
  headings. Kalam's lowercase is 0.51 em, so the floor barely moves it; it was a real lift for Caveat (0.36 em),
  the face the id named before 2026-11. The small text is in the UI face and needs none.
- A Dashboard tab passes its font to the boards in its slots the same way.

### On Dashboards and views

A Dashboard is read the same way, in small type and numbers: a metric's figure, a chart's axis, a Calendar's days, a
Gantt's dates, a Sheet's cells. So a Dashboard page, and a plan view (a metric, Calendar, Gantt, Workload, Status Mix,
Priority Matrix or Card Search) wherever it is drawn, follow the board's rule:

- **Headings take the tab's font**: a view's title (or its slot's name), a Note's and a written card's heading (Key
  Date, Checklist, Links), a Title's big heading, and the boards' and cards' headings above, a card face drawn in a
  view (a Calendar's, Card Search's) included.
- **Everything else is the editor's own face**: every figure and its unit and line, a metric's small capitals label,
  a view's bars, days, dates, counts and legends, a chart's labels and axes, a Sheet's cells (a cell's own Font
  still wins), a Title's description, a Note's text, a Status card's light and words, and every button and field.

The same three details hold: a heading is drawn at its face's own weights, the handwriting face keeps its x-height floor on headings only,
and a face liveplanner does not offer letters no heading. A view on a canvas tab takes its font from its element and
tab (`element.font → tab.font`) as any element does; in a Dashboard slot it takes the Dashboard tab's.

### On Sheet tabs and charts

A Sheet and a data chart read the same wherever they are drawn, so a Sheet tab and the same Sheet in a Dashboard slot
letter alike:

- **A Sheet** (`PlanSheetView`) follows the board's rule on its own tab as in a slot: its root takes
  `planBoardFontStyle`, so its title is a heading in the tab's font and its cells, column and row headers, formula bar,
  toolbar and status bar are in the UI face. A cell's own Font still wins.
- **A data chart** (a Column, Bar, Pie or Line chart drawn from a sheet range) on a Plan canvas tab, on a Sheet or in a
  Dashboard slot letters its axis numbers, its Show Values numbers and its legend in the UI face (`planChartFontStyle`).
  A chart's own Font still wins. A chart carries no title of its own (it is a self-drawing kind with no label), so
  there is no chart heading on a canvas tab; in a Dashboard slot the slot's name is its heading, in the tab's font.

A Sankey has no Plan canvas path (the element routers carry only Plan's kinds), so its labels are unchanged.

### Text size on boards and cards

The tab's **Text Size** (Tab Appearance > Text) scales a board's and a Plan card element's text up and down, all of it
together, so the proportions between a title, a chip and a count hold. It scales the card titles, everything on a
card (chips, pills, field values, the description, the key and type tags), the column and swimlane names, a column's
WIP warning, the Add Card row and a drop gap's message. Icons, paddings, the board's title and its controls keep their
size, and so does a collapsed column's strip, whose name is clipped to the strip's fixed width.

The scale is measured against Small, the size a new tab starts at, so a board at Small looks exactly as it always has.
It follows the square root of the size's ratio to Small's 14 px (the shape-label scale, `LABEL_FONT_PX`), because a
label's steps are large and a card's text is read small:

| Tab Text Size          | Board text scale                                |
| ---------------------- | ----------------------------------------------- |
| None set, Small, Scale | 1 (as drawn today)                              |
| Medium (22 px)         | 1.25                                            |
| Large (32 px)          | 1.5                                             |
| An exact px            | √(px / 14), rounded to 0.01, kept to 0.8 to 1.5 |

So 20 px gives 1.2, 12 px gives 0.93, and 6 to 9 px all give 0.8, the smallest scale whose 11 px pills still read.
The scale reaches the board as one CSS custom property, `--plan-text-scale`, on the board's or the card's root
(`planTextScale` and `planBoardFontStyle`, `lib/plan-font.ts`), and each text size on the faces is a `calc()` of it,
so a change of size is a style change only: nothing is measured, and a card's height follows its text in layout. A
board in a Dashboard slot takes its Dashboard tab's size. Card faces drawn outside a board (the Cards panel, the card
type Display editor, a view's cards) keep scale 1.

Exports, thumbnails and agent images already draw a board in the system sans, so they are unchanged.

Only a board (and a diagram tab's elements) reads the size, so the Tab Style dialog offers Size of New Text on Board
and diagram tabs only: a Sheet's cells are a fixed 13 px, a Form has no size of its own and a Dashboard keeps scale 1
([Tab Style dialog](../011-theme/canvas-and-theme-dialog.md) "One dialog, this editor's profile").

### Not offered in liveplanner

A face that still does not read on a card heading is left out of every liveplanner font picker (the Tab Style
dialog's Typeface cards, an element's Font menu, a Sheet cell's Font menu). The list lives in liveplanner
(`PLANNER_EXCLUDED_FONT_IDS`, `@liveplanner/project` `planner-fonts.ts`), never in the shared catalogue: livediagram,
livedocuments and livedesign keep every face.

| id                 | Why it is left out                                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `permanent-marker` | Left out when it lettered Permanent Marker: no lowercase, and its 1, 3 and 0 read as ), ʒ and O at card sizes. It letters Shantell Sans since 2026-11, which reads at card sizes; it stays out until liveplanner chooses to offer a marker face on cards. |

A plan that already letters a board in an excluded face (its tab font, an element's own font, or the Marker finish,
whose face it is) keeps the setting as stored, but its boards and cards draw their headings in the UI face instead.
Other text on the canvas (a shape's label, a sticky) keeps the face: it is drawn large enough to read.

**Agents follow the pickers' rule.** An excluded face is not offered to agents either: the font vocabulary agents
write against (`ELEMENT_FIELD_VALUES.font`, `@liveplanner/project` `element-field-values.ts`) is the offered faces
only, so a refusal names only those. A **whole element** (on `create_project`, `add_tab`, `update_project`'s
`replace` and an ops `add`) may still carry an excluded face, so a plan read back writes again unchanged
(`ELEMENT_FIELD_KEPT_VALUES`); an edit operation's **`set`** writes a new value and refuses it.

## Storage & behaviour

- The model stores the stable **id** (`Element.font` / `Tab.font` in
  `packages/project`), not a CSS stack, so saved projects round-trip even
  if the catalogue's exact stacks change. Both fields are optional;
  unset = inherit (element → tab → default).
- Font changes go through the normal history/commit path, so undo/redo
  and autosave cover them like any other edit. Theme changes preserve a
  tab/element's font (recolour only touches colours).
- Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)): `Element / Changed / Font` and `Tab / Changed /
Font`.

## Loading

A single Google Fonts stylesheet (`googleFontsHref()`) is linked in the
editor app's root layout, with `preconnect` hints. One request defines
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
SVG / PDF paint the same typeface the canvas did.

- `describeBoxedExport` resolves the face per element (`exportFontFamily`) and
  hands it to the emitters on `ExportLabel.fontFamily`; the wrap measurement
  uses it too, or a wide face breaks at the wrong words.
- **A downloaded file carries the bytes.** `embeddedFontFaceCss`
  (`apps/editor/lib/export-fonts.ts`) fetches the Latin subsets of the faces the
  tab actually used and inlines them as base64 `@font-face` rules. This is not
  belt-and-braces: the PNG path rasterises element fragments through an
  `<img>`, which blocks external resources outright, so a referenced font
  would silently come back as the fallback. Non-Latin text keeps the fallback
  face: embedding every script would multiply an export's weight for coverage
  a canvas almost never uses. Faces fetched whole are kept for the session, so a second
  export downloads nothing; a fetch that failed (offline, a blocked font host) is not kept,
  so the next export tries again rather than staying in the fallback face until a reload.
- **A headless render declares instead.** `renderElementsToSvg` (the api / mcp
  workers, which have no font-fetch budget) emits `svgFontDefs`: an `@import`
  of the Google stylesheet for the used families only. A browser opening that
  file gets the real faces; an offline vector editor gets the stack's system
  fallback.
- Both paths emit nothing at all when no element or tab picked a font, so an
  ordinary export carries no font rules.
- The PNG drawer awaits `document.fonts.ready` before painting: rasterising
  mid-swap would bake the fallback into the file.

Implementation: `../packages/model-core/src/fonts.ts` (catalogue + resolver),
`packages/workbench/src/components/dialogs/tab-style/TextPanel.tsx` (the per-tab typeface cards; element fonts use the
rich-text toolbar's own font grid in `RichTextToolbar.tsx`),
the label renderers (`element-labels.tsx`), `TableView`, and `ArrowView`
apply the resolved stack; `setFontSelected` (`useTextStyleSetters.ts`) and
`useTabCanvas.setTabFont` are the mutators. See also
[Project structure](../006-project/project-structure.md) and
[Canvas and palette](../008-canvas/canvas-and-palette.md).
