# Canvas and palette

The editor app's canvas is where users actually build diagrams. The **palette** sits on top of the canvas with controls for adding elements.

## Palette

A strip pinned to the **top centre of the canvas** ([Toolbar layout](../007-editor/toolbar-layout.md)): the selection-mode picker, the category picker, the current category's tiles (one per primitive that can be added to the canvas), More and Search.

### Canvas tools

The strip's first control is the [Edit | Walk toggle](avatar-mode.md#the-edit--walk-toggle), an Editor's (owner,
2026-11-06; it replaced the selection-mode picker). There are two ways to be on the canvas, and no other modes to pick:

- **Edit** (shortcut `E`, and `V` as in Figma / Excalidraw / Miro / tldraw; `S` is kept working as a legacy alias,
  except where the strip shows its Search, which `S` opens instead,
  [Toolbar layout](../007-editor/toolbar-layout.md#search-every-element-type)): selecting and building. On a desktop a
  drag on empty canvas draws a marquee for multi-select. On a touch screen (a phone, a tablet) a drag on empty canvas
  pans instead, as it always has there (`pan`, the device's default, `useCanvasTool`; an embed pans too), and a tap
  still selects.
- **Walk** (shortcut `W`, from Edit): [Avatar mode](avatar-mode.md), a walking pixel character you steer around the
  canvas (click to walk, arrow keys to steer, `Space` to hop and wave a flag, right-click the character to change who
  it is), with the canvas read-only for the duration and the character broadcast to peers so a whole room can walk
  around together.

**Panning needs no mode.** Hold `Space` and drag, scroll with a trackpad (two fingers) or the wheel, or drag with the
middle button, from Edit; on a touch screen drag on empty canvas, and pinch to zoom. Hand left as a mode with the
picker, and `H` does nothing.

**There is no Eraser.** Select what should go and press `Delete` or `Backspace` (or the selection toolbar's Delete); a
marquee takes many at once. The Eraser tool, its panel and its `E` and `0` keys left livehuddle with the picker
([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#hand-eraser-and-format-as-modes)).

**The Format painter** is not in livehuddle (owner, 2026-11-27: [Format Painter and Clear Styles](../002-project-scope/not-in-livehuddle.md#format-painter-and-clear-styles)): no mode, no
toolbar button and no Format panel.

The **Highlighter** is not a canvas tool: it is a one-shot tile in the palette's **Draw** category beside the two pens ([Highlighter](highlighter.md)), because what it makes is an element. It was a held tool in this dropdown (with its own panel) for a while.

The **Laser** and the **Spotlight** (presenter pointers), **Isometric view** and the **Zen mode** toggle are not in livehuddle ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-presenting-tools-isometric-and-zen)): in a Space your character is the pointer.

## Explorer

Opens as a popover from the **menu button** at the top left of the canvas ([Toolbar layout](../007-editor/toolbar-layout.md)), on a desktop and a phone alike. That button is the only way in: the Explorer never shows docked or open on its own (not when a document opens, not from a remembered state), and the status screens (deleted, couldn't load, not found) show no Explorer and no menu button at all, only their card, whose own links reach the Explorer page. Title: `EXPLORER`.

The panel is the platform's: `ExplorerPanel` from `@liveworkspace/explorer`, the same lists, menus and dialogs as the
Explorer at `/explorer`, answered by the index ([One Explorer](../../../../liveworkspace/docs/specs/004-index/one-explorer.md)).
livehuddle's part (`apps/editor/components/panels/Explorer.tsx`) is the host around it:

- The open canvas shows on top, read once from the index when the panel opens; every list is one request a page,
  loaded only once its section is chosen.
- The person's Image Gallery comes through this app's API (Shape Libraries left livehuddle in Work Tracker #423
  part 4), and Import from, which lists no source for livehuddle, would open this app's `/import` page.
- Under the open canvas's card, a one-line sign-in note (`SignInPrompt`, `apps/editor/components/chrome/SignInPrompt.tsx`)
  for a session that is not signed in, with a Sign in link and a dismiss kept per browser.
  Signed in, it renders nothing.
- The footer is the product's surfaces (`ProductNavLinks`).
- Organising from the panel reports through `trackOrganise` (`apps/editor/lib/explorer-organise.ts`).

## Text alignment

Each boxed element carries an optional pair of fields controlling where its label sits inside the box:

- `textAlignX: 'left' | 'center' | 'right'`: horizontal alignment.
- `textAlignY: 'top' | 'middle' | 'bottom'`: vertical alignment.

Defaults:

- **Shape, Text:** `center` / `middle`.
- **Sticky note:** `left` / `top` (natural for multi-line notes).

Selectable from the element's edit-text toolbar (and the right-click context menu) as a **3 × 3 grid** of small icon buttons: each cell represents one combination of horizontal and vertical alignment. The currently active cell is visibly highlighted.

Behaviour per label renderer:

| Renderer           | How alignment is applied                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Scaling (auto-fit) | The SVG `preserveAspectRatio` is set to the matching `x{Min/Mid/Max}Y{Min/Mid/Max} meet` so the text scales into the chosen corner. |
| Fixed-size single  | CSS `align-items` + `text-align` on a flex container.                                                                               |
| Sticky multi-line  | CSS `align-items` for vertical + `text-align` on the inner block.                                                                   |

The label editor (input/textarea) inherits the horizontal alignment so the cursor appears where the committed text will land.

## Colours

Boxed elements carry three optional colour fields:

- `fillColor`: background fill. **Shapes and sticky notes** only.
- `strokeColor`: outline / border colour. **Shapes and sticky notes** only.
- `textColor`: label colour. **All boxed elements** (shape, text, sticky).

All stored as CSS-compatible colour strings (typically `#rrggbb`).

A **stock colour** (Ink, Grey, Blue, Red, Orange, Yellow, Green, Teal, Violet, Pink) is stored by name instead, in
`penColour` (the line) or `penTextColour` (the text), and drawn in its version for the canvas; an
own colour in `strokeColor` / `textColor` wins over a name
([Editor modes](../007-editor/editor-modes.md#what-a-tab-written-elsewhere-keeps)). The context menu's **Text**, **Border**, **Line**
and caption colour rows offer the strong standard colours (Ink first,
[Colour picker](../004-interface-design/colour-picker.md)) by name wherever the element can store a
name (shapes, text, notes' text, arrows, pen strokes); choosing one stores its name, and choosing any
other colour clears it. An element with no name field takes the colour's light-paper hex. Text with no
colour of its own is drawn in Ink.

### Default scheme, dark half

The Default colour scheme's dark half is the canvas a dark-mode reader sees on an un-themed tab: a blue-slate one
hue with the dark chrome ([Colour scheme](../004-interface-design/color-scheme.md#dark-palette-steel)). Unpainted
elements take its ink (`defaultFillColor` / `defaultStrokeColor` / `defaultTextColor` with the `dark` surface).

| Role                   | Colour    | Note                                                          |
| ---------------------- | --------- | ------------------------------------------------------------- |
| Canvas                 | `#0d121a` | `DARK_CANVAS_BACKGROUND_COLOR`                                |
| Pattern (grid, lines…) | `#1c2735` | `#2e4057` at 45 % over the canvas, stored as the opaque blend |
| Element fill           | `#141b26` | A step above the canvas                                       |
| Element stroke         | `#64748b` | slate-500: 3.95:1 on the canvas, 3.63:1 on the fill (≥ 3:1)   |
| Element text           | `#ffffff` | 17.3:1 on the fill                                            |
| Annotation fill        | `#1c2533` | A shade above the element fill, so a marker reads as a chip   |
| Arrow stroke           | `#64748b` | Matches the shapes it connects                                |
| Arrow label            | `#94a3b8` | slate-400, 7.3:1 on the canvas; colour only, no plate         |

The pattern kinds and the single-level grid are the same in both halves; only colours differ. An arrow label with no
`textColor` of its own follows the arrow's stroke on light paper and on any arrow the user coloured; on dark paper an
uncoloured arrow's label is `#94a3b8`, a step lighter than its line so the words read before the wire. The canvas and
the SVG export share one `defaultArrowLabelColor`, so an export shows the same caption.

A tab saved with the Default scheme in dark mode stores the dark half it was saved under. Tabs saved against the
previous dark half (`#2b2b33` with a `#636373` grid) are still recognised as Default and adopt the current dark half
on load ([Retired colour schemes](../011-theme/retired-schemes.md)).

**Sticky text auto-fits.** On a multi-line label (sticky), `scale` means FILL THE NOTE: a pure binary search (`fitMultilineFontPx`, over the same wrap + measure helpers the SVG export uses) finds the px at which the wrapped text just fits its box, between 10 and 44px. Short text runs large, a long sentence shrinks, exactly like writing on real paper; past the floor the box clips as before. The display label and the inline editor call the SAME helper with the same inputs: that is what keeps double-click shift-free, and the editor re-fits live as you type.

**A note writes in its own ink**: its words (plain, formatted runs and the editor alike) take the note's `textColor`, else the note default (amber-950), so a sticky colour with light ink (Charcoal, Ink) or an imported note reads on its own paper.

**Sticky notes read as paper**: square corners (die-cut, never rounded; the canvas and the SVG export agree on `rx=0`), **no border by default** (the sheet's edge against its shadow is the border; a user-set `strokeColor` still draws one (the Border swatch stays functional) and the canvas + export agree, `stroke="none"` otherwise), and the default shadow says the note is glued along its TOP STRIP with the rest of the sheet lifting ever so slightly off the canvas. **Nothing about the note itself changes**: same flat rectangle, same fill, and **no mask or clip is involved anywhere, so no hard shadow edge can exist**: `.lvd-sticky-peel::before` (globals.css) hangs a caster behind the note whose FILL is a long vertical gradient (`#0f172a00` above ~10%, full slate-32% ink from 77%) under one small 2px blur, running 3px proud of the sides and 5px below: a whisper of shadow hugs the sides and deepens continuously toward the bottom (a continuous ramp never reads as a band or start-line, where masked fades and clipped trapezoids both did) before throwing under the bottom edge. `::after` repaints the sheet over the caster's interior (negative-z pseudos paint above their element's background), leaving only the shadow that escapes the edges, plus a pressed-glue wash at the top strip (a flat 3% band to 14%, releasing by 33%) and a 1px definition halo (`0 0 1px`) so the sheet's edge reads against any backdrop; the halo lives on the pseudo because an inline wrapper box-shadow would override the Tailwind selection ring. The recipe was hand-tuned on a live canvas in a 25-variant bake-off against Miro's renderer output. **The blur is drawn, not run**: the caster is a ramp down its height times a box across it, so its blur is the product of the two blurs, and `../packages/workbench/src/lib/sticky-peel-image.ts` computes that picture once per page from the recipe (screenshots of the old and new peel differ by at most 6 of 255 levels in Chrome and Safari, light and dark) and the canvas root hands it to `::before` as a stretched border-image (`--lvd-sticky-peel`, a short blob URL); the sides stretch to the note's height, keeping the ramp's proportions. A live `filter: blur()` was run again by Safari for every note on screen on every frame of a pan or zoom ([Canvas performance](canvas-performance.md) "A pan or zoom repaints no filter"). **On a dark canvas the peel deepens**: the slate ink is tuned against light paper and all but disappears on a dark wall, so the canvas surface flags itself (`data-dark-canvas`, see `isDarkCanvas`) and a stronger, slightly longer black throw takes over: same construction, no mask, no hard edge. A user-set element shadow ([Element shadows](element-shadows.md)) replaces the peel outright (the class is dropped with it): an explicit choice wins.

Defaults follow the design system per type:

| Type   | Fill        | Stroke      | Text          |
| ------ | ----------- | ----------- | ------------- |
| Shape  | `brand-50`  | `brand-500` | `brand-800`   |
| Sticky | `amber-100` | `amber-200` | amber-950-ish |
| Text   | transparent | transparent | `slate-800`   |
| Arrow  | n/a         | n/a         | n/a           |

Setting a colour applies to every member of the current selection that supports it.

The **Text colour** picker lives in the element's right-click context menu under **Colours**, alongside **Background** and **Border** (shown only for elements that support them), plus two rows that appear on the elements that have the surface: **Heading** on a lane or table ([The lane](../009-elements/lane.md)) and **Pointer** on an arrow, which colours the arrowheads independently of the line. An arrow with a pointer colour carries its OWN SVG marker, because the shared markers paint with `context-stroke`, which is by definition the line's colour. Where the browser cannot paint a marker with `context-stroke` (WebKit: Safari, and so every browser on an iPhone or iPad, which paints the head its default black, lost on a dark canvas), every arrow carries its own marker, painted its line's colour (`markersTakeLineColour`, asked once through `CSS.supports('fill', 'context-stroke')`).

Every row is led by an **icon drawing the surface it paints** (a letter over a bar, a filled box, an outlined box, a banded box, an arrowhead). Those labels are four words of similar length and shape; in a dense menu the glyph is what separates them at a glance, before anyone reads one.

**Every row opens the one colour picker** ([Colour picker](../004-interface-design/colour-picker.md)) in a popover beside it, since the menu is narrower than the picker: no colour first ("No text colour", a checkerboard on the row's chip), the **Theme** group, the standard colours (strong on Text, Border, Line, Pointer and Icon; soft on Background, Heading, a caption's background), **Custom colours** (the document's own custom colours) and **Add a custom colour** (four coloured dots), the custom colour editor with its eyedropper. A pick commits and closes it; hovering or focusing a swatch previews it.

**No colour.** "No colour" is the one option no theme provides and several elements want: a shape showing the canvas through it, a border that is simply absent.

The same picker is offered wherever an element's colour is chosen. Its rows hover-preview over the selection like every other row, without committing, so sweeping the colours costs no undo entries.

**The Theme Palette.** The active theme's colours (`themePresetColors` in `apps/editor/lib/themes.ts`), so they match it rather than a fixed rainbow, each named by a colour word (`colourWords`: "Blue", "Light blue", "Deep blue"). The set is a **ramp**, not just the single theme colour: the theme's accent hue is spun into light → base → dark variants, plus the fill / text colours, then a neutral ramp (white → light grey → slate → ink). A multi-colour theme ([Multi-colour (rainbow) themes](../011-theme/multicolour-themes.md)) instead leads with a tint + base of every branch hue. Deduped, capped at 20. Tints / shades are computed via `tint` / `shade` in `packages/document/src/colors.ts`.

**Pick a colour off the screen.** The custom colour editor behind **Add a custom colour** has a **pipette**: click it, then click anything on screen (an image on the canvas, a logo in another window, an element already coloured the way you want) and the editor takes that colour. It uses the browser's `EyeDropper` (`../packages/workbench/src/hooks/ui/useEyeDropper.ts`) and is offered only where the browser has one (Chromium); elsewhere there is no pipette rather than a button that can't work.

Arrows don't expose any colour pickers yet.

Future iterations: stroke width, dash patterns, gradient fills, named theme colours, transparency.

## Aspect ratio lock

Each boxed element can have its **aspect ratio locked**. Stored as `aspectLocked?: boolean` (defaults to `false`).

- Toggled from the **Lock Aspect Ratio** button in the selection popover.
- When on, every resize handle keeps the width-to-height ratio of the moment the drag started (the same constraint Shift applies, see [Resize](#resize)):
  - A corner is led by the axis the pointer has moved further along, in canvas pixels; an edge handle by its own axis.
  - The leading side follows the pointer; the other is derived from the source ratio.
- The opposite-corner anchor still stays put; an edge handle anchors the opposite edge, the other axis centred on it.
- The format painter copies aspect-lock state (it is in the painter's **Size** group, [Format Panel](format-panel.md)).

### Current Tab section

> **Where these controls live:** there is no floating editor side panel. Every control in this Current Tab section and the Selected Element section below lives in **right-click context menus** (the [Quick style panel](quick-style-panel.md) repeats only the most-used few, beside a selection): the element/multi-selection menu and the **tab menu** (the ellipsis / tab right-click menu, also opened by right-clicking the empty canvas). The tab menu is a **single unified menu** at every entry point, so the tab and canvas menus are identical rather than separate; the tab's theme, canvas background and font live in the **Tab Style** dialog ([Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md)), which livehuddle does not offer ([Tab style](../002-project-scope/not-in-livehuddle.md#tab-style); the stored values still draw), not in the menu. (Adding elements is done from the palette + quick-connect, so the menu has no Add section.) (There is no footer canvas-menu button: right-click is the desktop entry point, and a **press-and-hold (long-press) on the empty canvas** opens the same menu on touch devices.) Every context menu shares one width (`w-56`). Plus the **Tab Style** dialog (Looks, then the Colours, Finish, Text and Canvas panels, see [Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md)). The descriptions below document the controls themselves, not where they sit.

> **Element menu anchor:** an element's context menu opens from the element's **top-right corner** rather than the cursor / finger / toolbar, so the menu sits beside the element (down + right) instead of covering the thing being edited. This is shared (one helper, `../packages/workbench/src/lib/context-menu-anchor.ts`) by all three entry points: **right-click** (desktop), **long-press** (touch), and the selection toolbar's **⋯ "More"** button (which does not drop the menu under itself). If the fixed-width (`w-56`) menu wouldn't fit to the right of the element, it flips to the element's **top-left** corner and opens leftward; either way it's held a few px off the edge so a thick border / selection ring isn't tucked under it, and it still clamps back on-screen vertically near a viewport edge. The empty-canvas / tab menu still opens at the cursor. **Arrows anchor the same way**, using the top-right corner of the arrow's on-screen bounding box (the wide hit band's rect, so zoom / pan are baked in): right-click, long-press, and a right-click on the arrow's label all open beside the arrow rather than under the pointer, falling back to the pointer position only if the arrow's DOM node can't be measured.

Tab-level styling + tools: **Theme**, **Canvas** (background) and **Font** live in the **Tab Style** dialog ([Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md)); **Auto-align** and the **Session** tools live in the canvas / tab context menu; **Remove all content** lives in the tab's context menu. What each does:

- **Theme**: the theme browser (`ThemeBrowser`): every theme in one flat list, nine to a carousel page, the same in the palette accordion, the Tab Style dialog's Colours panel and the New-document picker. Picking a theme writes `theme: ThemeId` onto the tab AND updates the tab's `backgroundColor`, `backgroundPattern`, and `patternColor`. The backdrop follows the **same preserve-customs rule as element colours** (`switchThemeBackdrop` in `apps/editor/lib/themes.ts`): each field adopts the new theme's value only when it's unset or still matches the _previous_ theme's value, so a deliberately-chosen pattern survives a theme switch. Newly added boxed elements inherit the theme's `elementFill / elementStroke / elementText` colours (sticky notes keep their amber identity regardless). The catalogue (`packages/document/src/themes-data.ts`) ships **12 default schemes** (Default, Pink, Forest, Sunset, Lavender, Mono, Ocean, Sky, Midnight, Cream, Rose, Sand) plus **12 marked `extra`** (Olive, Indigo, Steel, Mocha, the dark schemes Pine, Plum, Abyss, Espresso, the three multi-colour themes Rainbow, Pastel, Tropical (see [Multi-colour (rainbow) themes](../011-theme/multicolour-themes.md)) and the formal **UML** theme, see [Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md)). `extra?: boolean` is catalogue metadata only; no theme surface gates on it. Every theme works in light and dark mode: each person sees a tab in their own appearance's half ([Light and dark halves](../011-theme/light-and-dark.md)). Most themes paint every element one colour; the **multi-colour** themes tint each branch of the diagram's hierarchy a different hue. A theme card previews its colours via the shared `ThemeSwatch`, in the reader's half: one dot for single-colour themes, a row of stripes for multi-colour ones, and a stripe per shape-kind colour for UML.
- **Canvas**: the tab's **floor** ([Floors](../011-theme/floors.md)): None and fourteen floor surfaces (carpet, carpet tiles, wood, parquet, tiles, marble, terrazzo, concrete, decking, stone paving, cobbles, grass, sand, mud), each a small SVG tile in its own colours with a light and a dark version, picked in the Tab Style dialog's Canvas panel. Stored as `backgroundPattern?: BackgroundPattern`, livehuddle's own type (`packages/document/src/background-pattern.ts`): the shared patterns of `@liveworkspace/model-core/basics` (kept so a tab saved with one still reads, and is moved onto its floor on load), Isometric, and the floors. Five **seasonal motifs** (Sparkles, Eggs, Cobwebs, Snowflakes, Candy Stripes) are worn only through a seasonal look ([Seasonal looks](../011-theme/canvas-and-theme-dialog.md#seasonal-looks)). The backdrop lives in **world space**: it pans and zooms with the canvas content (`worldPatternOrigin` in `apps/editor/lib/canvas-backgrounds.ts` (bound over the shared builders in `packages/workbench/src/lib/canvas-backgrounds.ts`) maps its origin exactly as the element layer maps world `(0, 0)`, and its tiles scale by the zoom), so an element stays on the same part of the floor at any zoom. Raw screen-pixel pan offsets that ignore zoom would look right only at 100%; a phone opens at 60%. Plus the Canvas colour (under the floor), a Strength slider (`backgroundOpacity`, fading the floor into the canvas colour) and a size slider (`backgroundPatternScale`, 50–200%, default 100%) that multiplies the tile's `background-size` (never the pan phase). The diagram patterns (dot grid, graph paper, lines, the animated backdrops) are [not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-diagram-canvas-patterns).

- **Content**: destructive operations on the tab's contents (today: a single "Remove all content" button, disabled when there's nothing to clear).
- **Cleanup**: tidiness operations on the tab's existing content. Today: a single "Auto align" button that snaps every boxed element's position (x / y) and dimensions (width / height) to the nearest 10 px (the canvas's grid unit), so almost-aligned shapes become exactly aligned and minor dimension drift collapses. Aspect-locked shapes (circle, diamond, actor) stay square / proportional by snapping the larger axis and matching the other to it. Free-endpoint arrows snap their endpoints to the same grid; pinned arrow endpoints stay attached to their anchored elements (which themselves get snapped). Width / height never go below `MIN_SIZE`. The operation is one undoable commit, so the user can undo it like any other edit. Disabled when the tab has no boxed elements.

### Selected Element section

> **livehuddle (owner, 2026-11-27):** the element menu drops Arrange, Rotation and Appearance (Presets, Colours,
> Border, Shadow, Finish, Text, Icon), on one element and a selection. It holds
> **Size** (where the element has a free size, [Element size](element-size.md#scope)) and the element's own section (no Clear Styles quick bar: [Format Painter and Clear Styles](../002-project-scope/not-in-livehuddle.md#format-painter-and-clear-styles)), then an image's or a link card's content section ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)). What follows
> describes livediagram's menu, which keeps them all.

> **Status (superseded):** removed along with the editor side panel; these per-element controls now live in the **right-click element context menu** (Arrange / Shape / Rotation / Progress / Animation / Colours / Border / arrow Line + Pointer / Text / Icon / Image / Table / Link categories, with Assign Action, Comment, Link, Note and Clear Styles on its [quick bar](element-menu-quick-bar.md)) and the floating selection toolbar. The control descriptions stay accurate; their panel home does not.

When an element is selected, these per-element controls are available from its **right-click context menu** (and the floating selection toolbar), grouped into **collapsible categories**. Each category is **closed by default**; clicking its header toggles it open. Category contents follow the house **tile pattern**: options render as icon-over-label `MenuTile` grids (`MenuTileGrid`, 2 to 4 columns), not vertical rows of buttons. Fixed-action dropdown menus app-wide use the same tile grids (the Explorer panel's + New header menu, the folder / team / document row menus, the /explorer page's row and card menus, the marquee toolbar's selection filter); one-per-row lists remain for dynamic list pickers (copy-to-document, move-to-folder), where a scrolling list of user content reads better than a grid, and for the Share dialog's Embed / Live image copy menus, a short list of "Copy …" verbs that reads down like a normal dropdown (plain `MenuActionRow`s, icon left).

**Category order is fixed and consistent** across the single-element and multi-selection menus, sorted into visually-separated bands (no band titles: tried and dropped as noise). **Markers and Alignment are grouped under a single "Text" category** (in the band between the style and content groups) that, instead of expanding inline, opens them in a **side flyout**: a panel floated to the right of the menu (or the left when there's no room), so the two categories don't lengthen the menu's vertical stack. Inside the flyout they are the same two collapsible categories (Markers, [Shape markers](../009-elements/shape-markers.md); and Alignment, the 3×3 grid) working exactly as before; both only show once the element actually has label text (a marker decorates the label, and there's nothing to align without text), and the whole "Text" row hides when neither applies. The side-flyout is a **reusable primitive** (`MenuFlyoutSection` in `components/primitives/`, honoured by both `ContextMenu` and `PortalMenu`'s outside-click) that any context menu can use to fold a cluster of categories behind one row; flyout sub-categories always start closed (auto-expanding the first one flipped the shared one-open-section state and collapsed whatever accordion was open in the host menu), and the flyout tracks its trigger row per-frame so a host menu that grows or shrinks never strands it. A flyout's own open/closed state is **lifted into the shared menu scaffold** (`flyoutProps(id)` beside `sectionProps(id)` in `useContextMenuScaffold`, at most one flyout open at each level) rather than held locally in the component: conditional sibling sections mean the flyout row can remount when the menu's target element changes, and local state made the open category collapse on every element switch. **A flyout can hold a flyout**: the scaffold keeps the open path, so opening a flyout inside an open one keeps its parent open (each `MenuFlyoutSection` tells `onToggle` how deep it sits), two flyouts at one level still replace each other, and closing a flyout closes every flyout inside it. On a phone the nested flyout covers its parent like any flyout, and its Close goes back to the parent. On a wide screen a nested flyout opens on the side its parent opened to (the parent passes its side down with the depth), so when Tools flips left for want of room, the panel inside it opens further left instead of over the host menu. It crosses to the other side, past every open menu in the chain, only when its own side has no room, and it overlaps a menu only when neither side fits. `MenuFlyoutSection` still falls back to internal state when no controlled props are passed. **A flyout row opens on hover as well as on click** on a wide screen: resting a mouse on the row for a moment (120ms, so a pointer crossing the row on its way elsewhere opens nothing) opens its flyout and closes any other flyout open beside it, as a click would. A flyout its hover opened closes again once the mouse has been off it (its row, its panel and any flyout opened from inside its panel) for 400ms, long enough to cross the gap to the panel. A press anywhere on it pins it: it is then in use and closes only as a clicked flyout does, so a picker or popover opened from its panel never loses the panel behind it. A click on a row its hover just opened therefore keeps it open rather than toggling it shut. Touch, pen and a phone-width screen keep click only. Its outside-click dismiss also ignores clicks on canvas elements (`[data-element-id]`): those retarget the host menu rather than dismiss it, so the open flyout rides along, and clicks inside a text-edit session (`[data-rich-text-session]`, see the rich-text section). **Presets, Colours, and Border are likewise grouped under a single "Style" flyout row** (the second use of the pattern, replacing their three stacked slots), and **the data-shape controls, Progress (bar / ring), Rating, and the chart Data + Chart sections, fold behind a single "Tools" flyout row **whenever more than one of them applies at once**, which today means charts (Data + Chart) and nothing else; see "A category with one thing in it is not a category" below** (sliders glyph) in the single-element menu, so a data element's menu doesn't grow a band of bespoke rows; the generic Animation row stays top-level. Rows within a band sit **flush** (no per-row hairline); the only rules in the menu are the band separators (a slightly inset, stronger divider), drawn only when the following band has a visible category so an absent band leaves no dangling rule. The bands:

1. **Placement**: Arrange, Shape, Rotation.
2. **Appearance**: Progress, Animation, Colours, Border, then Clear Styles under the Style row ([Element menu quick bar](element-menu-quick-bar.md)).
3. **Content**: Line, Pointer, Text, Icon, Image, Table, Link.
4. **Collaboration**: none in livehuddle; there is no quick bar above the categories ([Element menu quick bar](element-menu-quick-bar.md)).

Every category renders conditionally (hidden when its gate doesn't apply), but a shown category always lands in this order, so the menu never reshuffles between element kinds. The multi-selection menu has **parity with the single-element menu for every formatting category**: Arrange (front/back, opacity), Shape morph (with Reset Aspect Ratio), Rotation, Presets, Animation, Colours (with Reset to Theme), Border (strength / pattern / radius), Icon size, Typography (Font / Size / Padding), Alignment, Markers, Table structure, and the arrow Line / Pointer / Text categories all appear when any member of the selection matches, each applying selection-wide (display values read off the first matching member), so anything you can restyle on one element works on a marquee too. A switch (Lock Aspect Ratio, Header Row, Header Column, Zebra Striping) sets every matching member to the opposite of the first one's state, so a partly switched selection ends all on or all off rather than each member flipping on its own; nothing needs to be single-selected for it. The multi menu is **never empty**: the placement band applies to every element kind, so even an image-only marquee gets Arrange / opacity / Rotation. Animation is **type-aware on homogeneous selections** (all-charts get the slice set, all-icons the glyph set; mixed selections fall back to the shared boxed set). Both menus use the **Style** and **Text** side-flyout groupings identically (Style = Presets + Colours + Border; Text = Typography + Alignment + Markers), and the Text row sits inside the style band, no separator of its own. Only the truly per-element categories (Image pick/replace, the link-card Link, Note, Comments, Assign Action, and the data-shape editors: Progress / Timeline / Rating / Chart Data) stay single-element.

**A category with one thing in it is not a category.** `MenuFlyoutSection` counts the sections that actually rendered (`Children.toArray` drops the `false` / `null` a conditional branch leaves behind), and when there is exactly **one**, it renders that section **in the host menu in its own place** and draws no flyout row at all. So a record's menu shows **FIELDS**, not **TOOLS ›** hiding **FIELDS**; a picker shows **PICKER**; a session button shows **SESSION**. Charts, the one element with two Tools sections, keep the row.

The reasoning is the row's own: Tools exists to stop a band of bespoke rows lengthening the menu, and one row is not a band. Opening a side panel to choose between one option is an extra tap and a second surface for a menu with no choice in it, and the parent's name is strictly less informative than the child's.

Inline, the promoted section is an ordinary collapsible row in the menu's one-open-at-a-time state, because a permanently-expanded row in the main menu would be worse than a flyout. Only a **controlled accordion** is promoted; a lone child of any other shape has no row to become, so it stays behind the flyout.

**Every Collaborate element carries a `…`.** They are the elements you configure most and the ones whose settings are least guessable ("what does this Picker pick from", "which mode does this button hand out") and until this existed the only way in was a right-click that nothing on the face advertised. The button sits in the element's top-right corner, except on a collaboration panel (Q&A board, Idea box, Temperature check, Estimate card, Agenda, Roll call, Decision record, Done check), where it **leads the title** in the card's title row: a control that belongs to the thing named reads as part of it there, and stranded in the far corner it read as random (`CollabSettingsSlot` hands it to `CollabPanel`; a card's own richer `…` takes the same spot). It opens that element's **own context menu**, anchored from the ELEMENT's rect so it lands exactly where a right-click on the same element would: one menu, one position, whichever way you asked for it. Like a right-click it selects the element first (the `…` stops its own press, so the element may not be selected yet), since every row of the menu acts on the selection; on an element a peer holds it opens nothing. Five do without one: Bring Focus (a button whose whole behaviour is "press me"), the chair (furniture, not a card), the Reveal zone, whose cover already says what it does, and the Comment and Action panels, whose every act is already on the card and which have no settings of their own; each is reached by right-click like any element.

It opens the real menu rather than a second copy of each form. A per-kind popover would be a dozen settings surfaces to keep in step with the dozen that already exist, and they would drift. It also only reads well because of the lone-section promotion above: pressing `…` on a Picker lands you on a menu with **PICKER** in it, not on **TOOLS**.

> **Gone from livehuddle (part 4)**: `drawsOwnElementMenu` and the three kinds below are deleted; every kind takes the shared button.

Three kinds draw a **richer `…` of their own** instead (`drawsOwnElementMenu`): the Timer's length presets, the Session button's dots / question, the Done check's round controls. Those are the settings worth one press mid-session, and they are never a dead end: each ends with an **All Settings…** row into the full menu. The shared button is suppressed for exactly those kinds, because two ellipses in the same corner of the same card is a bug you can see from across the room.

**An open element menu follows the selection.** Clicking another element while the single-element menu is open retargets the menu to the newly-selected element in place (same screen position) instead of dismissing it, so the same tweak can be applied to several elements one after another with one click each. The retarget preserves the menu's expanded state: the open accordion (scaffold `sectionProps`) and the open flyout (`flyoutProps`) both stay open, showing the new element's values, so styling five shapes via the Appearance flyout never re-drills the category path.

Control groups (rendered as context-menu categories, hidden when their gate doesn't apply):

- **Shape** _(shape elements only)_
  - Shape grid (Square, Circle, Diamond, Cylinder, Parallelogram, Hexagon, Document, Stadium, User, Cloud, Triangle, Trapezoid, Star, Speech bubble): clicking morphs the selected element into that kind in place, preserving size + colour overrides. Circle and diamond force the bounding box square; the rest preserve free aspect.
  - **Reset Aspect Ratio** button: snaps the shape back to its kind's default width:height proportion (`SHAPE_DEFAULT_SIZE` in `packages/document/src/factories.ts`), e.g. a stretched cylinder returns to its canonical taller-than-wide look. It preserves the shape's current visual **area** (so it doesn't jump in size, just re-proportions) and re-centres about the old centre so it doesn't drift. Emits `track('Element', 'Changed', 'AspectRatioReset')`.
  - **Lock Aspect Ratio** toggle: when on, resize handles enforce the current width:height ratio.
  - **Padding** preset (None / Small / Medium / Large): distance between the label and the element box, snapped to a preset for round-trip simplicity.
- **Arrange**
  - Bring to Front: move the selection to the end of the tab's `elements` order, so it paints on top.
  - Send to Back: move the selection to the start of the order, so it paints behind everything else.
  - Opacity slider: 0–100% on the element's `opacity` field. Folded into Arrange (was a standalone "Appearance" accordion; single-control accordions weren't worth the extra header).
- **Text** _(boxed elements only)_
  - Text size: Scale, or a 6 to 48 px slider. See [Text size](#text-size).
  - Text alignment: 3 × 3 grid. See [Text alignment](#text-alignment).
  - Bold / Italic / Underline / Strikethrough toggles.
- **Colours**
  - **Text** swatch: colours the element's label. Shown for every boxed kind (shape, text, sticky).
  - **Background** swatch: fill colour. Shapes & sticky notes only.
  - **Border** swatch: outline colour. Shapes & sticky notes only.
  - **Line** swatch _(arrows)_: the arrow's `strokeColor`. An arrow's Colours section holds just this swatch + Reset to Theme (caption colours live in the content **Caption** category once the arrow has a label). In the multi-selection menu an arrow-only selection shows the same Line swatch; a mixed selection's Border swatch recolours the arrows too (one stroke setter selection-wide).
  - See [Colours](#colours). Text elements show only the Text swatch; shapes and sticky notes show all three.
  - **Reset to Theme** clears every colour the section sets, a stock colour stored by name included: a sticky note keeps its own paper and drops its overrides and its named text colour.
- **Pointer** _(arrows only)_
  - **Line thickness**: four snapped presets (Thin / Medium / Thick / Extra-thick → 1 / 2 / 4 / 7 px on the arrow's `strokeWidth`). Snapping is one-way for display so legacy free-number widths still highlight the nearest preset.
  - **Line style**: Straight / Curved / Angled. Drives the geometry (single line / quadratic bezier, elbow-corner control for pinned ends, ¼-chord bow for free ones / axis-aligned L-elbow). See [Arrows → Data model](#data-model).
  - **Line pattern**: Solid / Dashed / Dotted. Stored as `strokeStyle: BorderStyle` on the arrow (shares the union with the shape Border accordion's pattern row so future style additions, e.g. "long-dash", land on both surfaces with one schema change). The renderer maps to an SVG `strokeDasharray` via the same `BORDER_DASH_ARRAY` lookup the shape outlines use; the selection halo around a selected arrow stays solid for visibility.
  - **Arrowhead type**: Start only / End only / Both / No pointers. Stored as `arrowEnds`.
  - **Arrowhead size**: Small / Medium / Large / Extra-large (4 / 6 / 8.5 / 12 px marker size). Sits **below** Arrowhead type so the user picks whether they want a head before sizing it; hidden entirely when `arrowEnds === 'none'` (nothing to size).
  - **Arrowhead shape**: Filled triangle (default) / Hollow triangle / Open V / Dot / Hollow dot / Filled diamond / Hollow diamond, and the five ER ends: One (`one`, two bars), Zero or One (`zero-or-one`, a bar and a ring), Many (`many`, a crow's foot), Zero or Many (`zero-or-many`, a crow's foot and a ring) and One or Many (`one-or-many`, a crow's foot and a bar), drawn as strokes in the line's colour, the ring hollow on the paper. An arrow may give its start a different end (`arrowheadStartShape`; absent, the start takes `arrowheadShape`), as an ER relationship does: a one at one table, a many at the other. The menu picks one shape for both ends (choosing one clears the start's own), and the format painter carries the start's head with the rest. Stored as `arrowheadShape: ArrowheadShape` on the arrow, independent of size + ends so a UML diagram can pair, e.g., a hollow triangle (inheritance) or diamond (aggregation / composition) with any line weight. The renderer emits one SVG `<marker>` per (shape × size) pair; hollow variants fill with the canvas paper (the tab's background colour, so a hollow head reads hollow on a dark canvas too) and outline with the line colour, the open V has no fill. Sits below Arrowhead size and hides with it when `arrowEnds === 'none'`. Defaults to the filled triangle so arrows authored before the field render unchanged.

### Arrow labels

Double-clicking an arrow opens its label editor. Where the label sits, how it wraps, the knockout that breaks the line behind it, and the editor itself are specified in [Arrow labels](arrow-labels.md); dragging the label to override its placement (stored as `labelOffset: { t, offset }`) is unchanged. Empty label string strips the field on commit so persisted JSON stays clean. **Caption formatting:** an arrow carries the same label-text fields as boxed elements (`textSize`, `textBold`, `textItalic`, `textUnderline`, `textStrikethrough`, `textColor`, `font`) plus a `labelFill`, and once it has a label its right-click context menu gathers all of them into one **Caption** category: size, bold/italic/underline/strikethrough, font, the **Text** colour and the **Background** colour. It is called Caption rather than Text because that is what words beside a line are, and because "Text" on an arrow reads as the label field itself rather than how it is painted; alignment + padding are omitted since the label sits at the midpoint. `labelFill` is absent by default, which is how a label has always drawn (straight onto the canvas, no plate): a colour is for a caption that has to stay readable over its own line or a busy backdrop, and it stays opt-in because a plate on an otherwise clean diagram adds a box nobody asked for.

The **export** paints the caption as it is actually styled. `arrowLabelFontSize` and the label layout engine live in `@livehuddle/document` so both renderers work from one set of numbers ([Arrow labels](arrow-labels.md)). `textColor` falls back to the arrow's stroke colour when unset, so the label matches the line by default; `textSize` defaults to small (12px) to match arrows authored before the fields existed. The fields ride the same `useElementStyle` setters as boxed labels (extended to accept `el.type === 'arrow'`).

Each context-menu category header shows a chevron that rotates 180° when open; the body slides open/closed via a `grid-template-rows` 0fr↔1fr transition (~200 ms) so motion is smooth and free of layout jumps. The header's leading icon sits in a **fixed-width centred slot** so every category title starts at the same x regardless of the glyph's own width: the labels line up in a clean column down the menu.

### Undo / Redo

A separate row at the bottom of the palette (separated from the add-buttons by a thin divider) holds two history controls:

- **Undo** (left-curve arrow): reverts the last change.
- **Redo** (right-curve arrow): reapplies an undone change.

History is kept to a maximum of **500 steps** in each direction (`HISTORY_LIMIT`), on desktop and mobile alike. Older states are dropped. Snapshots share every unchanged tab and element, so a step costs about one pointer per element of the changed tab: 500 steps on a 2,000-element board hold roughly 8 MB, light enough for a phone.

Undo-able actions: adding/deleting any element, label commits, stacking order (bring/send), format-paint apply, duplicate-and-connect, drag-end (move or resize, including arrow-endpoint drags). A drag's snapshot is **armed** at the start but only **taken on the first actual movement** (the first `tick` past the engage threshold), so undo returns to the pre-drag state without intermediate frames, and a plain click that merely selects an element leaves the history untouched. The same holds for every commit: one that writes the values already there (a menu box committed without a change, a colour picked twice) is not a step, so Undo always undoes something and Redo survives it.

Not in history: selection, edit mode entry, panel positions, format-painter mode, and a tab's custom colours ([Colour picker](../004-interface-design/colour-picker.md#custom-colours)): undo and redo restore an earlier board with the custom colours kept as they are now.

**A step selects what it changed.** Selection is not in history, but after an undo or a redo the pieces the step brought back or changed on the active tab are selected (one piece alone, several as a multi-selection), so an undone delete or move leaves the piece in hand, ready to move or undo further (QA 2026-11-29: an undone delete came back unselected, and had to be found and clicked again). A step that only took pieces away selects nothing, nor does one that changed more than 50 (a template, an import), where everything selected would be noise (`stepSelection` in `apps/editor/lib/step-selection.ts`).

**Undoing an import brings its view back.** The view (pan and zoom) is not in history: undo and redo leave it where it is, so stepping back through ordinary edits never moves the canvas. An import is the one exception, because it replaced the tab's content and framed the new content: undone, the old content came back while the view stayed on where the import had been, and the canvas looked empty (Work Tracker 1247, first found in livediagram). So an import notes the view it started from and the elements it landed (`useImportUndoView`, every editor's one copy in `../packages/workbench/src/hooks/canvas/useImportUndoView.ts`). When the person's own undo takes the last import's elements off the active tab, the view goes back to the one before the import; when their redo brings them back, the tab is framed again as the import framed it (Fit to Screen). Only the latest import is noted, only on the tab it landed on while that tab is active, and only the person's own undo and redo look at it: a collaborator's change, a tab switch or any other edit's undo never moves the view.

**Collaboration + history.** A remote peer's `tab` / `document-meta` op merges into the present via `applyRemote`, which keeps the local undo/redo stacks intact (peers autosave ~every 600ms, so the old history-clearing `reset` wiped undo continuously during a shared session). The retained past states predate the peer's change, so undoing far enough can locally drop a collaborator's edit, an accepted limitation of last-write-wins collab without OT/CRDT. Genuine context switches (mount hydration, opening another document, loading a tab) still use `reset`, which clears history.

The strip leads with the canvas-tool picker, then the **category picker** ([Toolbar layout](../007-editor/toolbar-layout.md)). The categories are **Popular** (a fixed pick of the most-used tiles, listed first; see [Editor modes](../007-editor/editor-modes.md#the-palette)), **Shapes**, **Write**, **Draw**, **Build** ([The Build palette category](../010-palette/build-category.md)), **Components**, **Icons**, **Stickers** ([Stickers](../010-palette/stickers.md)), **Media**, **Data**, **Behaviour** and **Collaborate**, grouped in the picker into four named bands: **Common** (Shapes / Write / Draw) / **Structure** (Build / Components) / **Decorate** (Icons / Stickers / Media) / **Dynamic** (Data / Behaviour / Collaborate), with Popular full width above them and no band of its own (see [Palette top-level categories and bands](../010-palette/palette-top-level-categories.md)). There is no **Tools** category: every tool group is a top-level category of its own. Every fixed creation tile (every category but Icons / Stickers, which come from the icon catalogues) is defined once in the shared catalogue `palette-tile-defs.tsx` and rendered through `PaletteTileGrid` or `PaletteToolRows`, so a tile's glyph / behaviour can't drift between its home category and Popular. One category shows at a time: the strip carries its first tiles and More its full body. The editor palette **always opens on Popular** when a document loads: it deliberately does **not** persist the last-used category across documents (no `storageKey`).

**Most categories are rows, not tiles.** A palette is ~256px wide, so a 3-column grid leaves room for a caption and nothing else. That works for **Shapes**, **Icons** and **Stickers**, where the picture IS the explanation, and fails everywhere else: half the entries are behaviours whose glyph can't say what they do, and two picture frames at 18px don't distinguish an image from an avatar. So every other category renders **as rows**: glyph, name, and a one-line description of what the thing is (`blurb` on the tile def, kept to about 35 characters; a test fails if a tile in any row-rendered section lacks one or just repeats its caption). Density is affordable because [Palette top-level categories and bands](../010-palette/palette-top-level-categories.md) flattened the palette: you arrive at a category of three to ten tiles rather than all 28 tools. Every tool group is a top-level category, so there is no Tools tab to drill into. The drill-in (a grid of category tiles, then one group's items under a breadcrumb back) is used by **Icons and Stickers** ([Browsing the palette by category](../010-palette/palette-category-browse.md)), where the catalogue is 183 glyphs (or ~190 stickers) rather than a handful, and by the bar's **Session** category (`session-category.tsx`), which gathers five of Workshop's Collaborate groups (Tools, Record, React, Selection Mode, Navigate) behind one button. Both browse through `PaletteCategoryBrowser`; Session derives its groups from the tiles' own `tileGroup` field (`COLLABORATE_CATEGORY_GROUPS`), so a tile added with a group joins its category the day it lands and a group whose tiles are all hidden drops out rather than opening onto nothing. Category tiles carry **no tooltip** (a hover card restating the label is a delay for nothing), and Collaborate's comment panel sits in its **Record** category like any other tile (`tileGroup: 'record'`), still found from the tab's search box. Group membership still lives on the tile defs (`toolGroup` in `palette-tile-defs.tsx`, with the ordered `TOOL_GROUPS` catalogue) for the three groups that share the `tools` section: **Write** (Text, Note, Annotation; the Page is gone from livehuddle, [The Page element](../009-elements/page-element.md)), **Draw** (the gesture tools: [Freehand + Shape Pen](two-pens.md), the [Highlighter](highlighter.md), [Polygon](polygon-tool.md), Arrow, Line) and **Behaviour** ([Selection Mode button](../009-elements/mode-button.md), [Portal](../009-elements/portal-element.md), [Session button](../012-collaboration/session-button.md), [Reveal zone](../009-elements/reveal-zone.md), [Picker](../012-collaboration/picker.md)); the rest are their own catalogue section. Tile **ids are unchanged** by any of this, so palette layouts and the search panel, which address tiles by id, are untouched. Sub-categories remain available for a panel that needs them: a collapsible row (`PaletteTileGroup`) that opens in place, for a category holding a handful of tiles that belong together, and the drill-in (`PaletteCategoryBrowser`) where the sections multiply. There is no flat always-visible heading.

**Palette tiles preview the active tab theme.** Picking a theme tints the palette so the tiles look like what they'll drop. The **boxed-shape tiles** (every Shapes tile, and the Annotation tool) render as **filled mini-previews** in the theme's `elementFill` + `elementStroke`, mirroring how a new boxed element is coloured (`deriveNewBoxedColours`). The **line-art tools** (Text, Pencil, Arrow, Table, User, Polygon, Checklist) and the **Icons** grid **tint** their stroke to the theme's `elementStroke` (matching the on-canvas behaviour where an icon is tinted by the element's stroke colour). Tiles whose colours are fixed regardless of theme stay untinted: the **sticky note** (always amber), the **code block** (its dark card is its identity, [Code block](../009-elements/code-block.md)), the **image** placeholder and **link card** (neutral chrome) (the colour-emoji **Stickers** simply ignore the tint, [Stickers](../010-palette/stickers.md)). Under the **Default** scheme (`elementStroke` / `elementFill` are `null` in BOTH its halves, which is what lets it paint nothing onto an element and still read on either canvas; see [Editor app](../007-editor/editor-app.md)) nothing is tinted and the palette keeps its default slate look. The pressed (queued draw-to-size) tile keeps its brand highlight so it still reads as selected. Mechanically: `CanvasChrome` derives a `themeTint` (`{ stroke, fill }`, undefined for Default) from `getTheme(tabThemeId)` and passes it to `ToolbarPalette`, which exposes it via `PaletteTintProvider`; `IconButton` consumes the context and applies the stroke as the glyph's `color` (so every `stroke="currentColor"` SVG follows) plus, on `filled` tiles, a `--tile-fill` CSS variable that the `.palette-tile-filled` rule in `globals.css` paints into the otherwise-hollow `fill="none"` paths. Caption text stays on the neutral slate tone so labels keep their contrast on the app's light/dark surface (the strip does **not** adopt the canvas backdrop). Tiles opt out with `noTint` and into the filled preview with `filled`.

**Shapes tab** (general shapes):

- **Square**: adds a 120×120 square node to the active tab.
- **Circle**: adds a 120×120 circle node to the active tab.
- **Diamond**: adds a 120×120 diamond (decision-node, UML-style). Rendered as an SVG polygon overlay so the diamond outline matches the element's bounding box.
- **Cylinder**: adds a 100×140 cylinder (taller than wide to match the natural shape).
- **Parallelogram**: adds a 160×100 parallelogram (wider than tall).
- **Hexagon**: adds a 140×120 flat-top hexagon.
- **Document**: adds a 140×110 document shape (slightly wider than tall).
- **Stadium**: adds a 160×64 pill (flowchart Start / End terminator).
- **User**: adds a 90×130 UML actor (stickman + label band below). While the name fits the figure's own band the figure fills the box as it always has; when the name needs more room (a second line, a larger size, an imported caption), the figure shrinks and rises so its legs end where the name's lines begin, and never draws over them (`actorFigureRect`, `../packages/element-model/src/actor-figure.ts`, used by the canvas, the export, hit-testing and anchors).
- **Cloud**: adds a 180×140 cloud container (networking / architecture).
- **Triangle**: adds a 130×120 upward triangle (SVG polygon).
- **Trapezoid**: adds a 160×110 trapezoid (wider at the base; flowchart manual operation).
- **Star**: adds a 130×130 five-pointed star.
- **Speech Bubble**: adds a 180×130 callout: a rounded body with a tail dropping from the bottom-left.

The **Tools tab** carries no **Frame**: livehuddle retired it ([The Frame](../002-project-scope/not-in-livehuddle.md#the-frame)), and livediagram keeps the element and its spec. A stored frame is a [retired element](../002-project-scope/not-in-livehuddle.md#retired-elements): drawn as the placeholder in its own box, still painted behind everything else so it never covers what sits on it, and no longer a container, so dragging it moves only the placeholder. What sat in it keeps its position: membership was never stored. The containment rule a frame used (the smallest container holding an element's centre) is the one lanes and boundaries still read ([The boundary](../009-elements/boundary.md#a-container)).

**Icons tab** (curated single-colour glyphs). **Gone from livehuddle** ([Icons](../002-project-scope/not-in-livehuddle.md#icons)): the meeting palette has no Icons category, so nothing below adds a new icon; a stored `icon` element still draws, moves, edits and deletes. As livediagram had it: A search box filters a scrollable grid of line icons (tech / cloud / UI / people: server, database, cloud, user, lock, globe, ...). Clicking one arms the combined tap-or-drag gesture for an `icon` shape carrying the chosen `iconId`: a tap drops it at 88×88 (aspect-locked), a drag sizes it. Icons are line art tinted by the element's **stroke colour** (Colours category in the context menu), with a constant on-screen line weight (non-scaling stroke) so they stay crisp at any size; the weight is Thin, Regular (default) or Bold, picked in the icon menu's **Weight** section ([Iconography](../004-interface-design/iconography.md)); the label sits in a band beneath the glyph. The glyph catalogue (id + label + keywords + SVG primitives) is fronted by `apps/editor/lib/icons.ts`, with the data itself in `../packages/icons` (`icon-catalog-1.ts` to `icon-catalog-3.ts`, async-loaded; see "Catalogue loading" below); `iconId` is a plain string in the model (not a closed enum), so adding an icon is a one-file change and an unknown id renders a placeholder glyph. The **Shape** controls (morph grid / aspect / padding) and the **Border** category (strength / pattern / radius) are both hidden for a selected icon: an icon is a glyph you pick from the Icons picker, not a box you morph or border. Icons keep the Text + Colours categories, but the latter shows only the **stroke** (glyph tint) and **text** (label) swatches; the **fill / background** swatch is hidden (`supportsFillColor` in `packages/document/src/colors.ts`) because an icon is `fill="none"` line art with no fill to colour: the `icon` shape is self-painting, so its wrapper draws no background and neither renderer reads `fillColor`. It was shown anyway for a long while, where every pick wrote to the element, autosaved, logged a change and broadcast an op for a colour nobody could see. Icons draw to size like any other shape: the glyph keeps its aspect inside whatever box you draw, so the drag chooses the mark's scale. The tab **browses by category** ([Browsing the palette by category](../010-palette/palette-category-browse.md)): a grid of category tiles (Animated, Tech, People, Security, Files, Charts, Arrows, Furniture, UI; `ICON_CATEGORIES` in `lib/icons.ts`, each tile carrying its category's first glyph), click one to open it, breadcrumb back. Search runs across the **whole** line-art catalogue rather than within the open category, and a test asserts every line-art glyph sits in exactly one category so none is unreachable. The colour emoji share this catalogue but are **not** in this tab: they are the Stickers category ([Stickers](../010-palette/stickers.md)), and both the browse and the search here filter them out so neither tab shows the other's entries. This replaced a category filter dropdown (and, before that, a chip row), which hid the catalogue's structure inside a control you had to open to read. The **Furniture** category carries top-down floor-plan symbols (bed, sofa, armchair, chair, dining + coffee tables, TV, desk, wardrobe, bathtub, toilet, sink, stove, fridge, plant, door, stairs) for sketching room layouts, same single-weight outline style, drawn as if looking straight down on each piece, with the side that stands against a wall (headboard, sofa back, cistern, tap) at the top of the box. No two pieces share a silhouette: the bed has a headboard bar, two pillows and a duvet fold; the sofa is a U of back and arms around three seat cushions, the armchair one seat inside that U; the chair is a seat under a back rest; the dining table has six chairs drawn in around it; the coffee table is a low oval with an inset rim; the TV is a slim screen on its stand foot; the desk is a desk top with its chair pulled in; the bathtub is a rounded tub with an inner basin and a drain; the sink an oval basin in a counter with a tap; the plant a pot with a five-leaf rosette. Each piece fits the 2–22 box, is centred, and spans at least 14 units so it reads at an 18px tile. The door's closed leaf lies on y = 20, which the floor-plan template relies on to seat doors on their walls. The catalogue grows by appending to `../packages/icons/src/icon-catalog-3.ts` or its siblings (and the relevant category's id-list): single-stroke, 0–24 viewBox, centred. Where Lucide has a fitting glyph the entry references the vendored `lucide<Name>` data ([Iconography](../004-interface-design/iconography.md)) instead of copying paths; the rest is drawn in-house on the same grid. No two line-art ids draw identical prims, except aliases listed with their reason in `icon-catalog.test.ts` (Gear is the Settings gear, offered again under Animated).

**Stickers category** ([Stickers](../010-palette/stickers.md)). ~193 colour emoji plus 32 word badges (APPROVED / BLOCKED / WIP / NEEDS REVIEW / P0 / OUT OF SCOPE ...): the informal half of a canvas: reacting to somebody's work, showing how you feel, marking status, pointing at things, celebrating, decorating, meeting props, work objects, people, and a bit of fun. A sticker is its **own shape kind** (`sticker`, carrying a `stickerId`), NOT an icon: it paints a die-cut white plate with a soft shadow, lands square to the canvas (an automatic tilt was tried and dropped; see [Stickers](../010-palette/stickers.md)), is never tinted by the theme, carries no caption and refuses text by every route (toolbar button, double-click, type-to-edit, all via `isSelfDrawingShape`), never folds into another shape as an inline glyph (its own `STICKER_DND_MIME` keeps the two drags apart). The artwork is built ONCE by `stickerArt` in `@liveworkspace/icons` and shared by the canvas, the palette tile, the export, the share thumbnail and the MCP render, so a sticker can't look different in two places. It browses in eleven disjoint groups (Badges, Reactions, Feelings, Status, Direction, Celebrate, Decorate, Meeting, Work, People, Fun; `STICKER_CATEGORIES` in `../packages/workbench/src/lib/stickers.ts`) with search across all of them ([Browsing the palette by category](../010-palette/palette-category-browse.md)), a badge matching on its own word too. The ~60 emoji that shipped as ICONS under [Emoji section in the Icons tab](../010-palette/emoji-icons.md) are deliberately **not migrated**: those elements keep rendering as the bare tinted glyphs they have always been, from entries derived off the sticker catalogue, but the palette has no Emoji category, so Stickers is the one place to place one.

**Catalogue loading (async).** The icon catalogue is pure data (the line-art glyph geometry in `../packages/icons/src/icon-catalog-1.ts` to `icon-catalog-3.ts`, the `@liveworkspace/icons` package, shared with the Workers' headless renders) that most first paints never need, so they load as **one async chunk** via `../packages/workbench/src/lib/icon-registry.ts` instead of riding the editor's first-load JS. The editor page prefetches the chunk on mount (overlapping the document fetch), and every surface that renders catalogue data (`IconGlyph`/`IconPrims`, the Icons palette tab, the global search's "Add to canvas" items) subscribes through the `useIconCatalogs` hook (`useSyncExternalStore`) and re-renders once when the data lands. Until then the UI **degrades gracefully, never blanks**: a line-art icon renders the framed question-mark `PLACEHOLDER_ICON`, the pickers show a brief "Loading icons…" note instead of a false "no matches", and search results are palette tiles only. The synchronous API surfaces (`lib/icons.ts`: MIME constants, types, `ICON_CATEGORIES`) stay in the main bundle so drag/drop, render dispatch, and telemetry answer exactly from the first frame. A failed chunk fetch logs, keeps the placeholders, and retries on the next consumer mount.

**Icons inside shapes.** In livehuddle ([Icons](../002-project-scope/not-in-livehuddle.md#icons)), ways (1) and (2) left with the Icons category; (3), folding a stored icon element into a shape, stays, and so does the Icon section that moves and removes a stored inline icon. An `iconId` is also meaningful on a NON-`icon` shape (rectangle, circle, …): it renders an inline icon beside that shape's text label, tinted by the shape's stroke colour. Ways to attach one: (1) **drag** an icon tile from the Icons tab onto a shape: the icon tiles are HTML5 drag sources (`ICON_DND_MIME` carries the id), and the drop lands the icon on the side of the text nearest where you released (left / right / above / below), stored as `iconPosition`; (2) **add while a shape is selected**: clicking an icon in the palette while a regular shape is selected sets the icon on that shape (default `iconPosition: 'left'`) instead of creating a standalone icon element; (3) **drag a standalone icon element** already on the canvas onto a shape: on release it folds into the shape (same side-from-drop logic) and the standalone element is removed, in one undo. The icon + label are laid out as a flex group whose direction / order follow `iconPosition`; the group honours the element's **text alignment and padding** (the Text category): the alignment drives the flex justify/align so the icon + label sit top-left / centred / bottom-right etc. as set, and the padding preset is the inset. The editor opens on double-click and, crucially, **the icon stays visible beside the editor while typing** (the editor renders as a flex child via the `RichTextEditor` `inline` prop rather than a full-box `absolute inset-0` fill, which previously hid the icon mid-edit), so you can see the icon + text together as you type, laid out per the same alignment. The inline label honours both whole-element text styling **and** per-range rich-text runs (`richText`, [Canvas and palette](canvas-and-palette.md) rich text): it renders one styled `<span>` per run via `effectiveRunStyle`, so bold / italic / colour / per-run size applied in the edit-text toolbar survive once the shape also has an icon (the inline layout previously read only the whole-element `textBold` fields, so per-range formatting silently vanished when an icon was present). Both paths are history-aware (undoable) and blocked for read-only sessions. The dedicated `icon` shape is excluded from this (it already IS a glyph) and keeps its glyph-above-caption layout. **Frames are also excluded**: a frame is a section container, so an icon dropped on a frame (or added while a frame is selected) becomes a **standalone `icon` element** placed inside it, not an inline decoration on the frame. **Behaviour and Collaborate elements are excluded too** (every kind that draws its own face, `hasOwnFace`: the collaboration cards, the buttons, the picker, the reveal cover, the chair, and the rest): their face never renders an inline icon, so the drop target does not light up over them and an icon dropped there stands alone. All three fold paths share the `acceptsInlineIcon` predicate (`packages/document/src/colors.ts`). While dragging an icon over a shape, a brand ring + a translucent band on the target side preview where it'll land. To **move** an icon: right-click the shape, open the **Icon** section, and pick a side in the Icon position grid, or drag a fresh palette icon onto a different side (both overwrite `iconPosition`). The existing glyph is not dragged to reposition it: the context menu's Icon section, which sits directly above Markers in the element menu, is the single way to move an icon. To **remove** it, right-click the shape, open **Icon**, then "Remove Icon". **Every export draws it too** (SVG, PNG, PDF, the MCP and CLI previews and document snapshots): the shared renderer lays the glyph and label out as one group with the canvas's own sizes (`inlineIconMetrics`, `inlineIconGap`, shared with the canvas), in the label's colour, honouring `iconPosition` and the text alignment, so a shape's icon is never on the canvas and missing from its picture.

**Table** (Tools tab). **Gone from livehuddle** (Work Tracker #459, part 2, [The element engine](../002-project-scope/not-in-livehuddle.md#the-element-engine)): there is no Table tile and no `table` element. A stored table keeps everything it saved (its cells, cell styles and links, sizes, headers and look) and draws as the placeholder an Editor can delete. livediagram keeps tables, and [its spec there](../../../../livediagram/docs/specs/008-canvas/canvas-and-palette.md) is the one to read and change.

**Tools tab** (other element kinds):

- **Text**: adds a free-floating text element (see [Text element](#text-element)).
- **Arrow** ("Add Arrow"): drops / draws a straight connector **with a pointer at its end**, OR, with a shape selected, arms click-to-connect (see [Adding an arrow](#adding-an-arrow)).
- **Line**: the same tool without the heads (`arrowEnds: 'none'`): the same element, gesture and click-to-connect, so a plain line and an arrow are both one tile away. No key (`A` is the Arrow). Its pointers are added in the Pointer accordion like any arrow's. Telemetry: `Element·Added·Line`.
- **Sticky note**: adds a sticky-note element (see [Sticky note element](#sticky-note-element)).
- **Annotation**: drops a note marker (a fixed-size themed circle + note glyph) at the viewport centre: hover to read its note above everything, click to edit it. See [Annotations](../009-elements/annotations.md).
- **Link Card**: draws a rectangular bookmark (same tap-or-drag gesture as a shape); double-click to set its URL (the normal link picker), and the worker unfurls a preview (favicon / title / site / image). See [Link cards](../009-elements/link-cards.md).
- **Avatar**: a single **circular image** (`createAvatar`: a square, aspect-locked image with a `full` corner radius + `cover` fit). Sits beside Image because it's one element, not a composite, but arms the same tap-or-drag gesture as the components; double-click it to pick / upload a photo. Hidden when image upload is unavailable (same gate as Image).

### Components category

A dedicated palette category **after Tools**, holding ready-made **web components** that beautify a diagram: **Banner**, **Callout**, **Stat Row**, **Process Steps**, **Hero** and **Header**. Each is **one element** ([Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md)): the first five are their own shape kinds (`banner`, `callout`, `stat-row`, `process`, `site-header`) that lay themselves out from their size, and the Hero is an image carrying a caption card (`ImageElement.heroCaption`). None is a bundle of primitives held by a `groupId` ([Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md) has why). The catalogue is unified by `ComponentKind` + `createComponent` + a `COMPONENT_SIZE` map in the document package (`component-factories.ts`), so every component flows through one code path, and the layouts live in `web-components.ts`, shared by the canvas faces and the headless SVG renderer.

All follow the **active tab theme**. Two looks, both legible by construction: solid-accent bars with white text (**Banner / Header**, which paint in `fillColor` falling back to the stroke, and retheme only their stroke), and light cards using the theme's `elementFill` (surface) + `elementText` (ink) pair with the accent for emphasis (**Callout / Stat row / Process**). The Hero's caption card is the image's `fillColor`. The theme → `{accent, surface, ink}` mapping lives in `buildDrawnComponent` (the diagram factories stay theme-agnostic, taking colours).

**Tap to drop or drag to draw.** Components arm the **same combined gesture as shapes** (a `component` `PendingDraw` intent): a tap drops the component at its natural size on the tap point, a drag sizes it to the dragged box like any shape, and it re-flows into that box. An aspect-locked one (the Avatar) keeps its square, fitted into the box. The palette tiles press while armed, exactly like shape tiles.

**Editing.** The main text (banner title, callout body, header brand) is the element's `label`, edited by double-click like any label. Every other line (a banner's subtitle, a callout's heading, each stat's value and caption, each step, each link, a hero's title and line) is edited in place once the element is selected. Rows are added, removed and reordered from the context menu's **Stats / Steps / Links** section under Tools. See [Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md) for the resize behaviour of each.

The single-element **Avatar** (a circular image) lives in the **Tools** tab beside Image, though it rides the same `component` draw gesture for tap/drag parity.

**Swapping an icon.** In livehuddle only way (2) is left (no Icons or Technology tab to drag from; [Icons](../002-project-scope/not-in-livehuddle.md#icons)). In every mode, an icon dropped onto a standalone `icon` element **replaces its glyph**: the target keeps its id, box, position, rotation, style and label and takes the dropped icon's id. Two ways in: (1) **drag an icon tile** from the Icons or Technology tab onto it (the whole icon rings and fills faintly while it is the target, with no side band); (2) **drag an icon element** already on the canvas onto it: on release the dragged icon is used up (removed) and the target takes its glyph, in one undo with the move. Any icon swaps with any other, a Technology mark included. Telemetry: `Element · Changed · IconSwapped` (a palette drop; a canvas drag reports nothing new, as the inline fold does not).

**Images.** The Hero (and the Avatar) carry an image that starts as an **empty placeholder** the user fills by **double-clicking it**; we deliberately do **not** auto-open the picker on drop. The Hero's caption card is inset rather than covering the whole image precisely so the image stays double-clickable, and any image can gain or lose the card from its menu (**Caption Card** under Image). The image-bearing items (Hero, Avatar) are **hidden when image upload is unavailable** (no R2 / view-role; same gate as the Image tool). The Header's logo is its inline icon (drop an icon on it) or the brand's initial, so it needs no image. A `BorderRadius` value **`full`** backs the circular avatar, and `ImageElement.objectFit` (`'cover' | 'contain'`, default `contain`) lets the hero and avatar fill their box rather than letterbox.

### Placement on add

**Almost everything in the palette draws.** Picking a tile arms the combined tap-or-drag gesture; see [Adding elements](#adding-elements-tap-to-drop-or-drag-to-draw), where a tap drops the element at the tap point and a drag sizes it. That covers shapes, text, sticky, **table**, **image**, **link card**, **every embed** (YouTube / Vimeo / Loom / Figma / Google Docs / website), arrow, icons, stickers, **every Component**, and **Avatar**.

**Pressed again, a tile puts its tool down.** A tile whose tool is armed (pressed, highlighted) disarms it when
pressed again, as Escape does, back to the canvas's own tool.

**Annotation is the one exception**, and places at the **centre of the visible canvas viewport** (accounting for pan), auto-selected. A note marker is a fixed 44×44 glyph ([Annotations](../009-elements/annotations.md)): there is no box to size, so a draw gesture would only ask the user for a dimension it then ignores.

The rule is worth stating as a rule, because it kept being decided tile-by-tile and the palette drifted into two behaviours with no principle behind them: **if the element has a size the user can meaningfully choose, the tile draws.** A new tile that drops at the viewport centre needs a reason as specific as the annotation's.

If a boxed element is currently selected, the new element **inherits its width and height** so the user can chain together similarly-sized nodes quickly. Circles, diamonds and stars are an exception: they're inherently 1:1, so they snap back to a square using the larger inherited dimension to avoid being squashed. **Annotations** are a stronger exception: they're a fixed marker size and never inherit the selection's dimensions ([Annotations](../009-elements/annotations.md)). So is every kind drawn to its own proportions (a step number, the Timeline, a Diagram key, and the self-drawing kinds: the charts, the meters, a rating, a legend, a sticker) and a table, which drops as its 360×150 grid: it keeps its own size, and neither it nor a container hands its size on, so a square added while a progress bar is selected is not as thin as the bar, and a mind node added while a table is selected is not 360×150. This rule lives in `inheritedSizeFor` (`apps/editor/lib/canvas.ts`) and applies to both the centre-drop and the tap-to-drop paths (the combined gesture captures the selection at arm-time, since arming clears it).

Consecutive **annotation** adds land at the same viewport centre and stack on top of each other; the user sees the auto-selection move to the latest, so they can drag it off or undo without trial-and-error. An earlier draft promised a "staggered default position" to spread adds out, but that was never wired up and the simpler centre-then-let-the-user-move-it path shipped instead. Everything else lands where the pointer put it, so the stacking problem doesn't arise.

## Animated elements

livehuddle offers no animation menu ([Element animations](../028-animation/element-animations.md) "Not offered in livehuddle"); stored animations still play. Elements can carry an **animation** to convey flow, signal status, reveal content, or draw the room's eye during a presentation. Each kind of element takes the **animation set** that suits it (Shape, Text, Sticky, Drawing, Media, Table), and the element context menu shows one category per set present; those sets, their catalogues, the menu rules and the quality bar are owned by [Element animations](../028-animation/element-animations.md). This section keeps the arrow flow and icon glyph sets and the mechanics they share. Every animation is **pure CSS** (keyframes in `canvas-motion.css` and the `motion-*.css` sheets): **deterministic** (nothing broadcast; collaborators see the same loop), **reduced-motion-safe** (each sheet's `@media (prefers-reduced-motion: reduce)` block disables its animations, showing the rest frame), and they **freeze to a static frame on PNG / SVG export**. Animation fields are cosmetic, so the **format painter copies them**.

The **Arrow** section of the **Animation** row (the underlying field is still `flow`) shows a **live miniature tile per option** (a short curved arrow running the flow's real class, frozen until hovered, `ArrowFlowPreview`, see [Element animations](../028-animation/element-animations.md) "The menu"), beside the per-set sections (`AnimationSections`). Every section appears in the **single-element AND the multi-select** menus, applying to the members of its set. Once an animation is picked, a **Speed** row appears (Slowest / Slow / Normal / Fast; Slow is the default) plus a **Repeat** toggle row (the shared iOS-style switch, on by default): repeat off plays the animation a single cycle and holds (`animationRepeat` / `flowRepeat` / `iconAnimationRepeat`, stored only when false; `textAnimationRepeat`, whose default is off, stored only when true; the renderers feed an iteration-count CSS var (`--lvd-anim-iter` / `--lvd-text-iter` / `--lvd-flow-iter` / `--lvd-icon-anim-iter`) that every keyframe class reads in place of a literal `infinite`, the same mechanism the progress / rating / pie anims already used). A play-once arrow flow skips the phase-sync startTime pinning (pinned to timeline origin 0, a single iteration would land already-finished).

**Hover-to-preview (desktop).** Hovering an Animation / Flow / Icon-animation tile with a **desktop mouse** (`pointerenter` whose `pointerType === 'mouse'`) **plays that motion live on the currently selected element(s)** without committing it, so the canvas shows exactly what picking it would look like. **Clicking commits** the value; **moving the mouse off a tile reverts** to the saved value, and the preview also reverts if the menu closes / the section collapses while the pointer is still over a tile (`useRevertOnUnmount`). This reuses the **same `useStylePreview` machinery as the style presets** ([Style presets](../010-palette/style-presets.md)): the preview + revert go through `tickTabs` (present-only: no undo snapshot, nothing broadcast), and the click commit restores the original first so undo snapshots the true pre-hover value. So a preview a collaborator never commits is invisible to everyone else, and a hovered-then-committed animation undoes cleanly. Touch / pen taps skip the preview (the tap IS the commit), avoiding a preview-then-revert flicker. The shared `onMouseHover` + `useRevertOnUnmount` helpers live in `../packages/workbench/src/components/primitives/hover-preview.ts`.

- **Element animation sets** (`animation?: ElementAnimation` on every boxed type, `textAnimation?: TextAnimation` on every element that carries words): see [Element animations](../028-animation/element-animations.md) for the Shape, Text, Sticky, Drawing, Media and Table catalogues, how each renders, and the values kept from before the sets split.
- **Flowing arrows** (`flow?: ArrowFlow`: `'dashes' | 'dots' | 'beads' | 'pulse' | 'grow' | 'glow' | 'heartbeat' | 'breathe' | 'shimmer' | 'signal' | 'draw' | 'comet' | 'rainbow' | 'strobe' | 'wind'`). **Dashes** marches a fixed dash pattern along the path (animated `stroke-dashoffset`, overriding the static stroke style); **Dots** sends a dot travelling the path (CSS `offset-path` following the arrow's `d`); **Beads** marches a row of round dots (a dotted dasharray marched the same way); **Pulse** breathes the line's opacity; **Grow** breathes its thickness (relative to the user's stroke width via `--lvd-flow-w`); **Glow** pulses a soft halo (a `drop-shadow` tinted by `--lvd-flow-color`); **Draw** repeatedly draws the line on from start to end (a `pathLength="1"`-normalised `stroke-dashoffset` reveal); **Comet** sends a glowing dot with a fading trailing tail along the path (a small fleet of staggered `offset-path` dots, like Dots with a tail); **Rainbow** cycles the stroke colour through the spectrum (a `stroke` keyframe, so it reads on any base colour); **Strobe** blinks the whole line hard on/off (stepped `stroke-opacity`, vs Pulse's smooth breathe); **Wind** marches fast, sparse long dashes like motion / speed lines; **Heartbeat** double-pumps the thickness in a lub-dub rhythm (via `--lvd-flow-w`, vs Grow's smooth breathe); **Breathe** is a slow gentle width + opacity swell; **Shimmer** an occasional quick glint of brightness + a tinted halo (`--lvd-flow-color`); **Signal** sends one discrete packet (a single long dash, pattern `14 66` on an 80-unit period) travelling the path. All show / emphasise flow direction in data / process diagrams.
- **Speed** (`animationSpeed?` / `flowSpeed?: AnimationSpeed`: `'slowest' | 'slow' | 'normal' | 'fast'`, default **slow**: animations should whisper, not shout, so a fresh animation starts gentle and the user opts _up_ into normal / fast; the shared fallback lives in `DEFAULT_ANIMATION_SPEED` so renderers can't drift). A **duration multiplier** (`ANIMATION_SPEED_FACTOR`: slowest 4×, slow 2×, normal 1×, fast 0.5×) fed to CSS via `--lvd-anim-speed` / `--lvd-flow-speed`, which each keyframe class multiplies into its own tuned base duration with `calc()`, so every animation keeps its character and speed just scales it.
- **Animated icons**: **any** `icon` shape can loop a glyph animation chosen from the icon context menu, stored on the element as `iconAnimation` (`IconAnimation` in `packages/document`: `'spin' | 'beat' | 'pulse' | 'glow' | 'ping' | 'breathe' | 'shimmer' | 'bounce' | 'wiggle' | 'flash' | 'tada' | 'flip' | 'jump' | 'swing' | 'float'`, None = unset). The icon context menu swaps the boxed-element **Animation** tiles for `IconAnimationTiles` (this glyph-motion set), since a spinning gear / beating heart wants glyph-level motion rather than the wrapper ring / glow a shape uses. **Spin** rotates, **Beat** is the heart double-pump (scale), **Pulse** breathes opacity, **Bounce** bobs, **Wiggle** tilts, **Flash** blinks, **Tada** is a celebratory scale + rotate, **Flip** is a coin flip (`rotateY`), **Jump** a squash-and-stretch hop, **Swing** a pendulum from the top, **Float** a slow circular drift; the emphasis set: **Glow** breathes a soft halo hugging the glyph's silhouette (`drop-shadow` in `currentColor`), **Ping** emits an expanding fading ring, **Breathe** is a slow gentle swell (calmer than Beat), **Shimmer** an occasional quick brightness glint. `iconAnimationClass` (`apps/editor/lib/icons.ts`) maps the value to a `lvd-icon-*` class which `IconGlyph` / `IconPrims` (and `TechIconGlyph` for brand marks) wrap the glyph in. Catalogue glyphs are **static by default**, with one exception: the four in the picker's **Animated** category arrive carrying the motion they were drawn for (`DEFAULT_ICON_ANIMATION` in `packages/document/src/animation.ts`: spinner and gear spin, heartbeat beats, signal pings). The earlier behaviour was always-on and id-keyed with no way to change or stop it; the one before this was neither, which left a category called Animated whose icons sat still unless you went and found the menu. The default is a starting value on the element like any other, so the menu changes or clears it. A test holds that every icon in the Animated category has one and no other icon does. The glyph prims double as the still frame, so they read fine frozen on export / reduced-motion. Once a motion is picked, `IconAnimationTiles` shows the same **Speed** row (Slowest / Slow / Normal / Fast) the boxed-element Animation + arrow Flow controls use; the choice stores as `iconAnimationSpeed` and feeds the `lvd-icon-*` keyframes a `--lvd-icon-anim-speed` duration multiplier (the shared `ANIMATION_SPEED_FACTOR`).

## Arrows

> **Gone from livehuddle** (Work Tracker #423; its code deleted by Work Tracker #459, part 4): arrows and lines are
> diagram tools ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-element-engine)). A stored arrow is a
> [retired element](../002-project-scope/not-in-livehuddle.md#retired-elements): a faint dashed line between its ends
> with its placeholder on the middle, which an Editor can delete. livediagram's
> [Canvas and palette](../../../../livediagram/docs/specs/008-canvas/canvas-and-palette.md) is the spec to change; the
> rest of this section describes arrows as livediagram has them.

Arrows are a second element kind. They link two points on the canvas.

### Endpoints

Each arrow has a **from** and a **to** endpoint. An endpoint is either:

- **Free**: an `(x, y)` position on the canvas.
- **Pinned**: attached to an **anchor** of a shape. A pinned endpoint follows its shape as the shape moves/resizes.

A pinned endpoint sits on one of the anchors its shape offers (sixteen on a box: corners, edge midpoints and the quarter points between them; fewer on some shapes). The anchor vocabulary, anchor geometry, the converging-fan rendering and the auto-rebind that changes anchors as elements move are specified in [Arrow anchors and auto-rebind](arrow-anchors.md).

### Adding an arrow

There are three ways to create an arrow:

1. **The Arrow option of a quick-connect ring** is not in livehuddle: Quick Connect left with its arrow starter ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#quick-connect)). The four edge midpoints (N, E, S, W) of a selected element carry **edge resize handles**, not arrow anchors (see [Resize](#resize)).
2. **The palette "Add Arrow" button** with nothing selected: drops / draws (draw-to-size) a connector with free endpoints and **a pointer at its end** (`arrowEnds: 'to'`; the **Line** tile draws the same with none); drag the endpoints onto shapes afterwards to pin them.
3. **Click-to-connect**: with a shape **selected**, pick the palette **Add Arrow** tool (or press `A`) to arm a connect gesture (a hint banner appears) then **click another shape** and a pinned connector is drawn between the two, anchored on the facing sides (`bestAnchorTowards`) and inheriting the source's stroke. Clicking empty canvas (or the banner) cancels.

Snapping during the drag considers every anchor each shape offers (sixteen on a box), so an arrow drag from a midpoint can still snap to and pin at a corner or a quarter point ([Arrow anchors and auto-rebind](arrow-anchors.md)).

**Snap-target markers (dragging an endpoint).** While an arrow endpoint is being dragged, the connection points of every nearby shape (the cursor is over its bounding box, expanded ~44 px) are revealed as small brand-coloured dots, so the user can see exactly where the endpoint can land. The anchor the endpoint is currently snapped to is drawn larger and filled. The markers sit on the shape's **actual drawn outline** ([Arrow anchors and auto-rebind](arrow-anchors.md) "Anchor geometry"), so on an outlined shape (circle, diamond, star, actor, ...) they hug the slanted or curved edge rather than the empty bounding-box corner. Cleared on release. Produced by `useEditorDrag` (coalesced through the same rAF as the alignment guides) and rendered by `CanvasChrome`.

### Manipulating arrows

- **Click an arrow** to select it. Selection treatment: thicker brand-tinted stroke, and visible endpoint handles (small circles at each end).
- **Drag an endpoint handle** to move that endpoint. While dragging:
  - If the cursor is within **~24 px** of any shape's anchor, the endpoint **snaps** to that anchor (becomes pinned). The anchor pin wins over the snaps below.
  - **Dropped on a shape.** Otherwise, unless it is on another arrow's line ([Arrow-to-arrow](arrow-to-arrow.md)), a cursor inside a shape's outline pins the endpoint to that shape's anchor facing the arrow's other end (`bestAnchorTowards`, the side click-to-connect picks; `bodyDropAnchor`). It pins live, the chosen anchor drawn as the active snap marker, so what the drag shows is what the release keeps. The topmost shape under the cursor is taken, passing over what an end is drawn across rather than onto: a container (lane, boundary, stack, or a stored frame), a badge or step chip, a picture or drawing (image, freehand, path: an arrow released inside one points at something in it), the shape the other end is already on (so a new arrow does not loop back while it leaves its source), and anything on another page. Holding **Cmd / Ctrl** leaves the end free over the shape ([Snap override](snap-override.md)). Before, the end stayed free inside the shape, its head hidden under it, and nothing connected.
  - Otherwise the endpoint stays free, with two layers of snapping to make straight / aligned arrows easy (same machinery the move/draw flows use, gated by the same "alignment guides" preference):
    - **45° angle lock**: within ~5° of a 45° increment from the _other_ endpoint, the line locks to that angle (horizontal / vertical / diagonal).
    - **Alignment guides**: when not angle-locked, the free endpoint nudges to line up with nearby boxed elements' edges / centres (via `snapToAlignment`) **and** with the arrow's other endpoint (so a near-straight arrow latches truly horizontal / vertical), drawing the same faint guide lines a boxed-element move shows. The same applies while drawing a new arrow (the draw is just an endpoint drag). Guides clear on release.
- **Drag the middle control handle** to bend the arrow:
  - **Curved arrows** show a small white square (the `CurveHandle`) on the Bezier control point. Drag it to change the bow direction and magnitude; the stored `curveOffset` is a delta from the chord midpoint so the curve survives endpoint moves (the midpoint shifts with the endpoints, the user's chosen offset stays).
  - **Angled arrows** show the same handle on the elbow vertex. Drag it to move the right-angle bend somewhere other than the default auto-corner. The stored `elbowOffset` is a delta from the auto-elbow (`(to.x, from.y)` or `(from.x, to.y)` depending on the direction heuristic) so the bend survives endpoint moves the same way the curve does.
  - Straight arrows have no middle handle; drag the line itself to bow one ([Bending arrows and the double-press rule](arrow-bending.md)).
- **Drag the line** to bend the arrow where you grabbed it, and use the move frame to move a free arrow: see [Bending arrows and the double-press rule](arrow-bending.md).
- **Add / remove bend points.** Curved and angled arrows can carry multiple bend points (`curvePoints`, deltas from the chord midpoint like `curveOffset`). Dragging the line inserts a point where it was grabbed, a single-bow curve's bow becoming the first point ([Bending arrows and the double-press rule](arrow-bending.md)); there is no "+" handle. Each point shows its own draggable `CurveHandle`; **right-clicking a point deletes it**. Deleting the **last** bend point leaves nothing to curve through, so the arrow reverts to a **plain straight line** (the `curvePoints`, `curveOffset`, `elbowOffset` and the curved/angled `arrowStyle` are all dropped) rather than snapping back to a single-handle bow the user didn't ask for.
- **Touch targets.** The endpoint handles and the bend-point / elbow `CurveHandle`s are small fixed-size SVG marks: fine for a mouse, fiddly for a fingertip. On coarse-pointer (touch) devices each one carries an invisible larger hit circle (~44px diameter, the iOS HIG target) so it's reliably tappable, without enlarging the visible grip on desktop. The box resize handles do the same via a `pointer-coarse` hit pad (corner + N/S/E/W edge handles, `element-parts.tsx`), which leans outward: toward the element it reaches only 4px past the grip, so a finger on a small element's body moves it rather than catching a grip.
- **Click the empty canvas** deselects.
- The selection popover applies to arrows the same way it does to shapes (delete). It floats clear of the arrow's label as well as its line ([Arrow labels](arrow-labels.md) "Selection").

### Cascading delete

When a boxed element is deleted, **any arrow whose endpoint is pinned to it is also deleted** in the same operation (counts as one undo step). Stale arrows pointing to a removed element would have nothing to anchor to; cascading delete keeps the canvas clean and the data model consistent.

Arrows with one pinned endpoint and one free endpoint are deleted in the same way: if the pinned side's element goes, the whole arrow goes. Arrows with both endpoints free are unaffected by other deletions.

### Data model

Lives in `packages/document`:

```ts
// The sixteen anchors: see arrow-anchors.md.
type Anchor =
  | 'n'
  | 'nne'
  | 'ne'
  | 'ene'
  | 'e'
  | 'ese'
  | 'se'
  | 'sse'
  | 's'
  | 'ssw'
  | 'sw'
  | 'wsw'
  | 'w'
  | 'wnw'
  | 'nw'
  | 'nnw';

type Endpoint =
  { kind: 'free'; x: number; y: number } | { kind: 'pinned'; elementId: ElementId; anchor: Anchor };

type ArrowElement = {
  id: ElementId;
  type: 'arrow';
  from: Endpoint;
  to: Endpoint;
  // Visual overrides. `strokeWidth` controls the line thickness, snapped
  // to one of the four ArrowThickness presets (1 / 2 / 4 / 7 px) for
  // the UI but stored as a raw number so legacy values survive.
  // `arrowheadSize` is independent so users can pair a thin line with
  // a chunky head (or vice versa).
  strokeWidth?: number;
  arrowheadSize?: 'small' | 'medium' | 'large' | 'extra-large';
  // Head SHAPE preset, independent of size + ends. Defaults to the
  // filled triangle; hollow / open / dot / diamond variants exist for
  // UML + architecture notation (inheritance, dependency, aggregation,
  // composition).
  arrowheadShape?:
    | 'triangle'
    | 'triangle-hollow'
    | 'line'
    | 'circle'
    | 'circle-hollow'
    | 'diamond'
    | 'diamond-hollow'
    | 'one'
    | 'zero-or-one'
    | 'many'
    | 'zero-or-many'
    | 'one-or-many';
  // The start's head when it differs from the end's (an ER relationship's two cardinalities). Absent = the same.
  arrowheadStartShape?: ArrowheadShape;
  // Path geometry. 'straight' is a single line; 'curved' renders a
  // quadratic bezier whose DEFAULT control point depends on the ends:
  // a PINNED end gets the elbow-corner control: the endpoints'
  // bounding-box corner that strikes the pinned face straight-on (the
  // head's face wins), so a fan from a hub's bottom hugs the hub's
  // edge, drops vertically into each child's top, keeps an aligned
  // pair straight, and can never balloon past its endpoints; free
  // ends keep the ¼-chord perpendicular bow on a screen-consistent
  // side (up; right for vertical chords) so mirrored chords match.
  // 'angled' draws an axis-aligned L-connector with a single
  // right-angle bend. Pinned-endpoint anchors decide which leg of
  // the elbow runs first so the line leaves the element along its
  // anchor direction.
  arrowStyle?: 'straight' | 'curved' | 'angled';
  // Optional user-dragged overrides for the middle control point.
  // `curveOffset` is consulted only when arrowStyle === 'curved',
  // `elbowOffset` only when arrowStyle === 'angled'. Both are
  // stored as deltas from the auto-position (chord midpoint for
  // the curve control point, auto-elbow corner for the angled
  // bend) so the user's chosen shape survives endpoint moves: the
  // auto-position shifts with the endpoints, the delta stays the
  // same. Setting either back to undefined "resets" the arrow to
  // its default shape. See `arrowPathD` + `angledElbow` in
  // packages/document for the geometry.
  curveOffset?: { dx: number; dy: number };
  elbowOffset?: { dx: number; dy: number };
  // Optional label rendered next to the arrow's geometric midpoint.
  // Double-click on the arrow body opens an inline editor for this
  // field. The renderer picks one of four cardinal slots (right →
  // below → left → above of midpoint) so the label dodges nearby
  // boxed elements; falls back to "right" if every slot collides.
  label?: string;
};

type Element = ShapeElement | ArrowElement;
```

### Out of scope (next iterations)

- Multi-point / waypoint paths (just two endpoints for now).
- Multi-point / waypoint paths on angled arrows (one bend only for now).
- Anchors at element centres or at free positions along an edge.

## Shape primitives

> **Gone from livehuddle** (Work Tracker #423; its code deleted by Work Tracker #459, part 5): the Shapes category
> and the diagram shapes (`square`, `circle`, `diamond`, `cylinder`, `parallelogram`, `hexagon`, `document`,
> `stadium`, `actor`, `final-state`, `cloud`, `triangle`, `trapezoid`, `star`, `speech-bubble`) are not part of
> livehuddle's meeting product ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-element-engine)). A stored one is a [retired element](../002-project-scope/not-in-livehuddle.md#retired-elements), kept exactly
> as stored and drawn as its placeholder named after its kind (**Square**, **Circle**, …), which an Editor can delete.
> `ShapeKind` holds the Space pieces and the meeting palette's kinds only. livediagram keeps the shapes, and its
> [Canvas and palette](../../../../livediagram/docs/specs/008-canvas/canvas-and-palette.md) is the spec to change; the rest of this section describes them as livediagram has them.

Fourteen general-purpose shape kinds are covered here, all rendered as absolutely positioned elements on the canvas. `ShapeKind` itself is larger (126 members) because every later family of element reused the shape type rather than inventing its own: the structural element `lane`, the web component `callout` (read-only, migrated to `card`), the Behaviour and Collaborate controls (`mode-button`, `portal`, `reaction-pad`, `chair`, `desk`, `sofa`, `fence`, [`avatar-pad`](../009-elements/avatar-pad.md), the [office](../009-elements/office.md) (`room`, [`corridor`](../009-elements/corridor.md), [`window`](../009-elements/room-builder.md#window), `meeting-table`, `plant`, `bookshelf`, `water-cooler`, `coffee-machine`, `rug`, `stage`), the [social pieces](../009-elements/social-pieces.md) (`notice-board`, `world-clock`, `jukebox`, `ping-pong-table`, `arcade-machine`, `fireplace`, `campfire`, `bench`, `picnic-table`, `hammock`, `garden-umbrella`, `fountain`, `pond`), the [office amenities](../009-elements/office-amenities.md) (`printer`, `copier`, `lockers`, `coat-rack`, `umbrella-stand`, `kitchen-counter`, `kitchen-sink`, `fridge`, `microwave`, `kettle`, `toilet-cubicle`, `washbasin`, `hand-dryer`, `floor-lamp`, `table-lamp`, `desk-lamp`, `street-lamp`), the [venue pieces](../009-elements/venue-pieces.md) (`pillar`, `column`, `car-park`, `bike-rack`, `swimming-pool`, `stage-curtains`, `podium`), the [Road](../009-elements/road.md) (`road`), the [water and transport pieces](../009-elements/water-and-transport.md) (`river`, `bridge`, `train-line`, `bus-stop`, `food-truck`), the [Fish Tank](../009-elements/fish-tank.md) (`fish-tank`), the [gathering pieces](../009-elements/gathering-pieces.md) (`chess-table`, `balloons`, `karaoke-mic`, `garden-bed`), the [Whiteboards](../009-elements/whiteboard.md) (`whiteboard`, `whiteboard-easel`), the [workday pieces](../009-elements/workday-pieces.md) (`nap-pod`, `treadmill`, `weight-bench`, `phone-booth`, `standing-desk`, `hot-desk`, `pet-bed`, `reception-desk`), the [Bed](../009-elements/bed.md) (`bed`), the [Cubicle Divider](../009-elements/cubicle-divider.md) (`cubicle-divider`), the [team pieces](../009-elements/team-pieces.md) (`calendar-wall`, `suggestion-box`, `signpost`, `photo-wall`, `focus-light`, `plan-board`), the [Poster](../009-elements/poster.md) (`poster`), the [Timer and Stopwatch](../009-elements/timer-and-stopwatch.md) (`timer`, `stopwatch`)), the Timeline (`timeline-rail`), the [Card](../009-elements/card.md) (`card`), the [Badge](../009-elements/badge.md) and [Step number](../009-elements/step-number.md) (`badge`, `step`), the [Pointer note](../009-elements/pointer-note.md) (`pointer-note`), the [Diagram key](../009-elements/diagram-key.md) (`diagram-key`), the [Stack](../009-elements/stack.md) (`stack`), the [Boundary](../009-elements/boundary.md) (`boundary`), `icon` / `sticker`. The diagram tools' kinds Work Tracker #459 deleted (the Page, the Banner, Stat Row, Process and Header, the progress bar and ring, the Rating, the three charts, the Legend, the code block and the checklist) are no longer members: a stored one is a [retired element](../002-project-scope/not-in-livehuddle.md#retired-elements). Each of those has its own spec; this section is the general-purpose set. The table below covers the seven general-purpose primitives the spec originally shipped with; the rest (general shapes (`stadium`, `actor`, the UML final state `final-state` (a ring round a solid dot, one element, made by graph input and Mermaid for a state machine's end, no palette tile), `cloud`, `triangle`, `trapezoid`, `star`, `speech-bubble`)) landed later and are documented in the Palette section above. livediagram's UI device frames (`browser`, `monitor`, `laptop`, `phone`, `tablet`, `foldable`, `smartwatch`) are not part of livehuddle. The canonical list is `ShapeKind` in `@livehuddle/document` (declared in `src/shape-kind.ts`); the test in `apps/editor/lib/templates.test.ts` pins shape coverage indirectly via the template catalogue.

| Kind            | Rendering                                                                                                                                                                                                                          | Aspect lock |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `square`        | Rectangle with slight rounded corners (CSS border + background on the wrapper).                                                                                                                                                    | Free        |
| `circle`        | Square frame with `border-radius: 50%`.                                                                                                                                                                                            | Forced 1:1  |
| `diamond`       | Wrapper carries no visible style; inner `<svg viewBox="0 0 100 100" preserveAspectRatio="none">` draws a four-point polygon, inset by half the stroke so its tips stay inside the box like a square's CSS border (`strokeInside`). | Forced 1:1  |
| `cylinder`      | SVG overlay drawing a rectangle body with a curved bottom (`A 50,12` arc) and a top ellipse (`rx=50 ry=12`). Database / storage.                                                                                                   | Free        |
| `parallelogram` | SVG overlay drawing `polygon points="20,0 100,0 80,100 0,100"`. Input / output in flowcharts.                                                                                                                                      | Free        |
| `hexagon`       | SVG overlay drawing `polygon points="25,0 75,0 100,50 75,100 25,100 0,50"` (flat-top). Preparation / labelled milestone.                                                                                                           | Free        |
| `document`      | SVG overlay drawing a rectangle with a wavy bottom edge (two cubic curves). Output document in flowcharts.                                                                                                                         | Free        |

A cylinder's label sits on the front of its body, from under the lid (27% down the box) to over the base (97%), so more lines grow down the body, never up over the lid: on the canvas, while editing and in every export (`labelBodyInset`).

Styling: a `brand-500` outline over a faint `brand-50` fill, with a subtle drop shadow. Same colours for every kind; only the geometry differs. Fill / stroke colours can be overridden per element via the element's right-click context menu (Colours category).

Square and circle render purely via CSS (`border-radius` + `background-color` on the wrapper `div`). Every other kind renders its geometry through an **inner SVG overlay** with `viewBox="0 0 100 100"` and `preserveAspectRatio="none"`, so it stretches with the element's box. A silhouette whose outline touches the box edge (diamond, parallelogram, hexagon, document, cylinder, cloud) is marked `strokeInside` in the shared geometry table: its svg is inset by half the stroke, so the outline stays inside the box like a square's CSS border. The wrapper carries no border or background for those; only the selection ring. Resize handles attach to the wrapper's bounding box, not to the geometry. Arrow anchors on an outlined kind are projected onto its drawn outline ([Arrow anchors and auto-rebind](arrow-anchors.md)).

## Data model

> **In livehuddle** the `ShapeKind` below is livediagram's: livehuddle's holds no diagram shape since Work Tracker #459,
> part 5 ([The element engine](../002-project-scope/not-in-livehuddle.md#the-element-engine)). The canonical list is `packages/document/src/shape-kind.ts`.

Shapes are **elements** on a tab, per [Document structure](../006-document/document-structure.md). The element type lives in `packages/document` and is consumed by the canvas and (later) the store and API code:

```ts
type ShapeKind =
  | 'square'
  | 'circle'
  | 'diamond'
  | 'cylinder'
  | 'parallelogram'
  | 'hexagon'
  | 'document'
  | 'stadium'
  | 'actor'
  | 'cloud'
  // Curated single-colour glyph; the chosen glyph is carried by
  // `iconId`. See docs/specs/008-canvas/canvas-and-palette.md "Icons" accordion.
  | 'icon';

type Element = {
  id: ElementId;
  type: 'shape'; // discriminator: future 'edge', 'group', etc.
  shape: ShapeKind;
  // Catalogue key when shape === 'icon' (e.g. 'server'); ignored
  // otherwise. A plain string, not a closed enum, so the icon set
  // grows without a model migration (apps/editor/lib/icons.ts).
  iconId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
```

## Behavior (first version)

- The palette is always rendered on top of the canvas, regardless of which tab is active.
- Each tab owns its own array of elements. Adding a shape adds it to the **active tab** only.
- Switching tabs swaps the canvas content; each tab's shapes persist while the page is loaded.
- Reloads restore the document from the api worker (the document's Durable Object), keyed by the document id in the URL. The active tab id is encoded in the URL fragment (`#t=<tabId>`) so refreshing keeps you on the same tab.
- When the active tab has zero elements (and the template picker isn't open), an **empty-state card** is centred on the canvas. It contains, top to bottom: a brand-coloured icon (square + circle, evoking diagram primitives), the tab name in bold, an `EMPTY CANVAS` subtitle, a one-paragraph hint explaining the three ways to start ("Open the palette on the left to add shapes, double-click anywhere to drop text, or connect elements by dragging from their anchor dots"), and a **Browse templates** button that opens the template picker. The card sits on top of any background pattern so it stays legible on coloured / patterned canvases.
- The empty-state card disappears once the active tab has at least one element.

## The canvas never scrolls

The canvas box (`<main>` in `Canvas.tsx`) is `overflow: clip`, not `overflow: hidden`. It clips
the same, but cannot scroll: a hidden box still scrolled when the browser revealed something
focused past its edge (a label editor on a box at the bottom of the view) or a `scrollIntoView`
reached it, and everything positioned in it (the bottom-right cluster, the strip, the
popovers) rode up the screen by that much and stayed there, edit after edit. Panning and zooming
move the canvas's own transform, never a scroll. Pinned by `e2e/chrome-drift.spec.ts`.

## Templates

A template is picked where the work begins: on an empty tab's **start** ([Template starts](../007-editor/start-diagramming.md)), holding every template, rail of groups beside a grid, with a search. The New Space wizard asks nothing ([New document route](../007-editor/new-document-route.md)). There is no template picker over the editor: every template is on a start. There is no theme step: a document starts on the Default theme and the Theme and canvas controls change it later.

### The catalogue

The catalogue (`packages/templates/src/templates.ts`, pinned by `apps/editor/lib/templates.test.ts` and
`packages/templates/src/template-catalogue.test.ts`) is five templates, every one opening on a meeting board
(Work Tracker #423, [Templates by mode](../007-editor/templates-by-mode.md#the-catalogue)):

- **Blank Space** (kind `blank-session`): a tab holding only an [Avatar Pad](../009-elements/avatar-pad.md#every-space-and-blank-tab-has-one), the document named "Untitled Space".
- Eighteen Spaces, furnished from what stays (the office pieces, the bar and garden pieces, furniture, an Avatar Pad,
  sticky notes, text and a sticker), each on the dot grid ([Virtual Office
  template](../012-collaboration/virtual-office-template.md)): **Virtual Office**, **Coworking Space**, **Team Pod**,
  **Focus Library**, **All-Hands Hall**, **Training Room**, **Rooftop Bar**, **Cafe**, **Garden Retreat**,
  **City Park**, **Company Campus**, **Conference Venue**, **Startup HQ**, **School Quad**, **Hotel and Suites**,
  **Co-working Tower**, **Expo Hall** and **Beach Offsite** (kinds `virtual-office`, `coworking-space`, `team-pod`,
  `focus-library`, `all-hands-hall`, `training-room`, `rooftop-bar`, `cafe`, `garden-retreat`, `city-park`,
  `company-campus`, `conference-venue`, `startup-hq`, `school-quad`, `hotel-and-suites`, `coworking-tower`,
  `expo-hall`, `beach-offsite`).

The thirty-four retrospective, workshop, planning, strategy, quiz and game templates the fork carried left with part 3
of #423 ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md)), their builders and previews with them; a
link, an agent or a seed naming one is answered with Blank Space, as any unknown kind is
(`retired-templates.test.ts`). A document named "Untitled" after one of them still reads as unnamed
(`RETIRED_TEMPLATE_TITLES`). livediagram keeps every one of them.

#### Template categories

The catalogue is browsed by **what a person is using it for**: the kind of place a Space is. livehuddle has eight
categories, declared in `packages/templates/src/template-categories.ts` and read by every template start, the
marketing gallery and the agents' template catalogue, each holding two to nine Spaces:

| Category    | Id           | Description                                        | Templates                                                                                                                                 |
| ----------- | ------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Campus      | `campus`     | Whole sites: offices, halls and bars in a garden.  | Company Campus, Startup HQ, School Quad, Co-working Tower, Riverside Town (and Beach Offsite)                                             |
| Events      | `events`     | Halls and rooms for talks, demos and training.     | All-Hands Hall, Training Room, Expo Hall, Classroom, Hackathon Hall, Art Gallery, Networking Mixer, Career Fair (and Celebration Hall)    |
| Games Rooms | `games`      | Arcades, dens and bars for playing games together. | Arcade Lounge, Games Night Den, Sports Bar                                                                                                |
| Homes       | `homes`      | Houses to meet in, with Stairs between the floors. | Family House, City Townhouse, Country Cottage                                                                                             |
| Office      | `office`     | Desks, pods and meeting rooms for the workday.     | Virtual Office, Coworking Space, Team Pod, Focus Library, Interview Suite, Client Lounge, Document Room, Sprint Studio, Onboarding Centre |
| Outdoor     | `outdoor`    | Gardens and parks to meet in under an open sky.    | Garden Retreat, City Park, Beach Offsite, Mountain Lodge (and Festival Field, Riverside Town)                                             |
| Recreation  | `recreation` | Bars and cafes to unwind in together after work.   | Rooftop Bar, Cafe, Wellness Studio, Celebration Hall (and Sports Bar)                                                                     |
| Venues      | `venues`     | Halls, hotels and stages to host a big day at.     | Conference Venue, Hotel and Suites, Music Hall, Festival Field, Hospital (and Expo Hall, Mountain Lodge, Career Fair)                     |

- Blank Space is in no category: it is the start's own first card.
- Eight cross-listings (`TEMPLATE_ALSO_IN`): the Beach Offsite, an Outdoor Space, is also shown in Campus, as a whole
  site for a team's day away; the Sports Bar, a Games Room, in Recreation, as a bar to unwind in; the Expo Hall, an
  Event, in Venues, as a hall a show is held at; the Festival Field, a Venue, in Outdoor, as a field under an open
  sky; and the four added by the immersive pass ([New Space templates](../012-collaboration/new-space-templates.md)):
  the Celebration Hall in Events, the Riverside Town in Outdoor, and the Mountain Lodge and the Career Fair in Venues. The Brainstorming, Decisions, Goals & Metrics, Meetings &
  Workshops, People & Teams, Planning, Product & UX, Quizzes & Games, Retrospectives, Strategy and Teaching &
  Learning categories left with their templates. The one **Virtual Spaces** category (`spaces`) the four first Spaces
  shared split into four when the catalogue grew, **Campus** came with the three whole sites
  ([Campus Spaces](../012-collaboration/virtual-office-template.md#campus-spaces)), and **Games Rooms**, **Homes** and
  **Venues** with Work Tracker #641, Venues taking the Conference Venue and the Hotel and Suites from Campus.
- Each category's search words find its templates ("campus" or "site" a Campus Space, "desk" an Office, "stage" an Event,
  "garden" an Outdoor Space, "drinks" a Recreation one, "game" or "play" a Games Room, "house" or "home" a Home, "venue"
  or "gig" a Venue), and every category's carry "avatar" and "walk".
- On Start a Space each category has its rail glyph: Campus a map, Events a presentation, Games Rooms a gamepad, Homes
  a house, Office a building, Outdoor a tree, Recreation a glass and Venues a ticket.

**Popular** (`packages/templates/src/popular.ts`) is the blank then four Spaces: Blank Space, Virtual Office, Team
Pod, Coworking Space, All-Hands Hall.

**Search** (a start's search box; also the marketing gallery's) matches a template when **every word typed** is found,
case ignored, in its title, description, kind id, its category's label or search words, or its own **search words**
(`templateKeywords(kind)` in `packages/templates/src/template-keywords.ts`: "standup" finds the Team Pod, "town hall"
the All-Hands Hall), punctuation and hyphens no part of a word on either side. One function, `templateMatchesQuery`,
decides a match for the editor and the marketing gallery alike.

### Text sized to its words

A template's titles, subtitles, captions, hints and labels are **as wide as their words**, never laid at the
content's width with empty space beside the words (Work Tracker 1373): Zoom to Fit and the selection
outline then frame the content, not a box far wider than it. Each keeps its alignment where it was: a left-aligned
text keeps its left edge, a centred one its centre (and so the point it turns about), a right-aligned one its right
edge. Text that wraps keeps its width, which is no wider than the content it heads.

- `buildTemplate` runs its output through `fitTextWidths` (`@liveworkspace/element-model/text-fit`, one copy for
  every product), the last step, so every path that makes a template (the editor, the api, the MCP worker) lands the
  same boxes.
- The width is an estimate, with no DOM to measure: the wider of Inter's advances (`textAdvanceEm`, bold widened)
  and the flat share a headless render wraps by, plus a tenth, 8 px and the box's padding both sides, so the words
  sit on one line on the canvas, in an export and in an agent's preview.
- A text it cannot estimate keeps its box: rich text, arched text, a box with a fill or a border, a face other than
  the default, Inter or Caveat, a box that already hugs its text (`sizing`), and a turned text that is not centred.
- **Typed words, too.** When a person commits longer words into a fixed text whose words sat on one line, the box
  re-hugs them on one line, up to 1,200 px, kept where its words sit (its left edge, centre or right edge), in
  every editor's `useSelectionEditing` through the shared `growTextToLabel`, as an agent's edit does (EO22a). Text
  that already wrapped keeps its width.
- A test holds every template to it (`template-text-widths.test.ts`): every text box is already fitted, and a
  wrapping one is no wider than the rest of the template.

### Theme section

Retired. A new document starts on the **Default** theme (the `brand` id, whose light and dark halves the viewer's appearance chooses between, [Editor app](../007-editor/editor-app.md)), and a new tab on its source tab's theme. Themes are changed afterwards from the Theme and canvas controls ([Canvas and theme dialog](../011-theme/canvas-and-theme-dialog.md)).

## Modifier hint banner

Shift is the editor's "power modifier": it forks a branch off an arrowhead, locks proportions while resizing or drawing-to-size, and grows multi-selections (elements and table cells). Those behaviours are invisible until tried, so while **Shift is held** a floating **hint pill** appears at the top of the canvas (the same `TopCenterBanner` chrome as the format-painter banner, but passive: no Cancel button) naming what Shift is doing right now. One concise message, picked by context, most specific first:

1. Drawing a **new arrow's endpoint** (follow mode) → "Click places it and starts another arrow". Only Quick Connect started one, and it is not in livehuddle ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#quick-connect)), so this line never shows; it goes with the arrow engine (#459).
2. **Resizing** an element, or a **draw-to-size** gesture in flight → "Proportions locked".
3. No drag, an **arrow selected** → "Drag an arrowhead to split it into a branch".
4. No drag, a **table selected** → "Click cells to select several".
5. Otherwise (editable session with elements) → "Click elements to select several".

The pill leads with a `⇧ Shift` key chip so the message reads as "while this key is down". It never shows while typing (a Shift press inside an input / contentEditable is just capitalisation), while another mode banner owns the top slot (format painter / draw), in read-only sessions, or on an empty canvas with nothing to act on. It renders from a shared `useShiftHeld` key-state subscription so holding Shift re-renders only the pill. That and `useModKeyHeld` are now the same store: `../packages/workbench/src/hooks/ui/held-key-store.ts` owns the one window listener, the subscriber set and the SSR-safe snapshot; each hook supplies only its key policy.

## Keyboard shortcuts

The editor's global shortcuts are bound centrally in `useEditorKeyboardShortcuts` (wired from `useEditorState`) and catalogued for the user in **Settings › Keyboard** (`settings-catalogue.ts`): the **Keyboard Shortcuts** switch, a per-device on/off (`useShortcutsEnabled`, localStorage) so a screen-reader user or a dictation user can hand every key back to the system, then **All Shortcuts**, the list. No key opens it. The bindings track the conventions shared by Excalidraw, tldraw, Figma / FigJam, and Miro so muscle memory carries over; where we diverge it is called out below. `⌘` = Cmd on macOS, Ctrl on Windows / Linux.

**Tools** (plain key, no modifier; non-mutating tools work for view-role visitors too):

| Key       | Tool                                                                               |
| --------- | ---------------------------------------------------------------------------------- |
| `E` / `V` | Edit (`S` is a legacy alias of `V`; with the Toolbar strip's Search, `S` opens it) |
| `W`       | Walk ([Avatar mode](avatar-mode.md#the-edit--walk-toggle)), from Edit              |

**Add elements** (plain key: drops the element, mirroring the palette tile):

| Key | Element       |
| --- | ------------- |
| `T` | Text          |
| `N` | Note (sticky) |

The diagram tools' keys (`R` Rectangle, `O` Oval, `D` Diamond, `C` Cylinder, `G` Parallelogram, `A` Arrow, `P` and
`6` the pens) left with those tools ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#the-element-engine)): a press of one does nothing. (`H` belonged to Hand,
which is no longer a mode, so it does nothing, and `F` to the Frame.)

**Number keys**: `1` Select and `8` Text. The rest (`2` Rectangle, `3` Diamond, `4` Oval, `5` Arrow, `7` Pencil, `9`
Image, `0` the Eraser) left with their tools. (As with the letter shortcuts, a number typed while a single label-bearing element is selected feeds the label editor instead; see Type-to-edit below.)

**Edit** (with `⌘`):

| Combo            | Action                                                                             |
| ---------------- | ---------------------------------------------------------------------------------- |
| `⌘Z`             | Undo                                                                               |
| `⌘⇧Z` / `Ctrl Y` | Redo                                                                               |
| `⌘X`             | Cut                                                                                |
| `⌘C`             | Copy                                                                               |
| `⌘V`             | Paste (offset copy, from the OS clipboard; a pasted file is refused in livehuddle) |
| `⌘D`             | Duplicate                                                                          |
| `⌘A`             | Select all (on the active tab)                                                     |

**Undo and redo pass a control.** With focus on a control that types no text (a checkbox, a radio, a slider, a colour well or a select, as a click in a panel leaves it), `⌘Z`, `⌘⇧Z` and `Ctrl Y` are still the editor's: those controls have no undo of their own, and the chord used to do nothing there (`handsHistoryChordsOn` in `../packages/workbench/src/lib/typing-target.ts`). A text field, a text area or a contentEditable keeps its own text undo, and every other key (Delete, the arrows, Space, letters) stays with the focused control.

**View / zoom** (allowed for view-role: none of these mutate):

| Combo       | Action                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------- |
| `⌘=` / `⌘+` | Zoom in                                                                                      |
| `⌘-`        | Zoom out                                                                                     |
| `⌘0`        | Reset zoom to 100%                                                                           |
| `⇧1`        | Zoom to fit (detected via `code === 'Digit1'` so it survives the `⇧`-shifts-the-key problem) |
| `⌘.`        | Open the global search panel (`.`, not `T`, because browsers reserve `⌘T` for a new tab)     |

**Navigate & select** (plain keys):

- **Delete** / **Backspace** removes the current selection (the cascading-delete rules in the Marquee section apply).
- **Arrow keys** nudge the selection 1 px (10 px with `⇧`).
- **`Escape`** aborts an **in-flight drag first**: pressing it mid move / resize / rotate / arrow-handle gesture snaps the element back to its pre-drag state and leaves **no undo step** behind (the gesture's checkpoint is restored and discarded; mid-draw of a quick-connect arrow it removes the half-drawn arrow). With no drag active it cancels whichever transient mode is active (format painter, a pending draw-to-size, the Format tool) and, when none of those apply, **clears the current selection**. One press does exactly one of these.
- **Space-tap** on a single selected element edits its label; **Space-drag** pans the canvas (the tap-vs-drag split lives in the hook).
- **Type-to-edit**: a printable key on a single selected, label-bearing element (a character composed with AltGr, such as a German layout's `€`, included: its Ctrl is not a shortcut's, `../packages/workbench/src/lib/composed-key.ts`) opens its label editor seeded with that character, instead of firing the tool / add / number shortcuts (so selecting a shape and typing never accidentally drops new elements). The seed replaces the label at once (everyone in the room sees it), so **Escape takes it back**: the label and its formatting are as they were before the first key, for everyone, with no redo step left behind. Leaving the editor any other way keeps what was typed, as **one step**: the commit takes the seed's place in the undo history, so one Cmd/Ctrl+Z puts back the label from before the first key rather than the lone seed character. A key that matches a one-character, unformatted label writes what is already there, which is no step, so neither Escape nor the commit takes anything else back with it (an earlier edit's step is never discarded in the seed's name).
- **Alt is never a plain key's.** With Alt (Option) held, the plain-key shortcuts (the tools, the adds, type-to-edit)
  stand down, so Alt+R adds nothing and never overwrites a selected label; a character Alt composes (a Mac's
  Option+3 `£`, AltGr's `€`) still types into the label.
- **`⇧`-Click** toggles an element in the multi-selection.
- Holding **`⌘`** reveals the shortcut-letter badges on the palette tiles (`useModKeyHeld`).

Mutating shortcuts (delete, cut, duplicate, the element adds, z-order) are suppressed for view-only (`view` share-role) sessions so a visitor can't desync state and the browser's defaults stay intact; the non-mutating tools, zoom and search stay available to them.

## Search panel

A global search modal (`apps/editor/components/panels/SearchPanel.tsx`; matching logic in `apps/editor/lib/search.ts`, unit-tested in `search.test.ts`: this app's binding, with its own nouns, of the search every editor shares, `../packages/workbench/src/lib/editor-search/build-search-results.ts`). The sections that carry search words (Actions, Add to Canvas, Settings, Help) match when **every word typed** is found, case ignored, across the name and its search words, as a template search does: "export png" finds Export…, named Export with png among its words. The name groups (the app's own files, Shared with You, My Work, Teams and Tabs) match every word too, in any order, as the index's Every App group does: "road map" finds "Map of the road" (a team's file or folder by its name and its team's together). Without that, a file of this app found by its words apart was in neither its own group nor Every App, which leaves out this app's files. Opened from the Search button in the bottom bar's shared control cluster (`ChromeControls`): the TabBar footer in the editor and the bottom bar on `/explorer`, or with Cmd/Ctrl+K or Cmd/Ctrl+. on both ([Command palette](../007-editor/command-palette.md)). Case-insensitive substring matching; the empty query lists everything (browse-first, narrow by typing). Esc and outside-click close (the close button shows the Esc key cap, a plain × on a touch screen); arrows + Enter drive keyboard selection. It is a modal dialog named Search that keeps Tab inside it and hands focus back to the Search button on close; its field is a combobox over a listbox of results grouped by section, the highlighted result its active option, so a screen reader follows the arrows, and a polite live region says how many results there are.

Result sections, in order, each capped (8 per section, 12 for elements, 10 for Add to canvas and Actions, 6 for Settings and Help):

1. **Documents**: the owner's document names. Picking one opens it.
2. **Shared with you**: documents shared with the current owner, matched by name. Rows carry their still-live share code; picking one opens the visitor URL (`/document/<id>?s=<code>`), the only path a non-owner can open the document on.
3. **My Work**: personal folder names only. Picking one opens that folder on the Explorer page (`/explorer/folder?id=<id>`): in place on `/explorer`, and by navigating there from the editor.
4. **Teams**: everything team-scoped in one group, each kind capped separately so none crowds the others: teams the signed-in user belongs to ([Teams](../013-workspace/teams.md)), matched by name; then **team-library folders** and **team-library documents** ([Team shared documents](../013-workspace/team-shared-documents.md)), shown with an "in `<team>`" suffix and matched by path or name, or by team name. Picking a team lands on `/explorer/team?id=<id>`; picking a team folder deep-links to `/explorer/team?id=<team>&folder=<id>` (the team page reads the param at mount). `SearchPanel` matches team folders when its host passes `teamFolders`; the editor's search passes none, so team folders are found from the Explorer. Guests have no teams; the editor fetches the team list lazily the first time search opens so non-searching sessions never pay the request.
5. **Tabs**: the open document's tab names (editor only; `/explorer` has no active document).
6. **Elements**: the open document's element text (editor only). Matches element labels; **tables match by cell text** (tables have no single label), surfacing the matching cell as the row label. Blank-labelled elements are unmatchable. Opening the panel triggers a **load-all-tabs prefetch**: per-tab lazy loading ([Per-tab storage](../006-document/per-tab-storage.md)) means unvisited tabs are empty placeholders locally, so search pulls every remaining tab's content in one parallel best-effort sweep; without it, element search silently misses tabs the user hasn't opened this session.
7. **Actions**: synthetic, do-something results rather than navigation: a contextual **command palette** for keyboard-first use (editor only, non-empty query). The matcher (name + keywords, capped) lives in `lib/search.ts` as a generic `command` result kind; the editor supplies the applicable command list and a dispatcher via `useEditorCommands` (catalogue + applicability logic in `lib/editor-commands.ts`, unit-tested in `editor-commands.test.ts`). The group ranks **below** the navigation + element groups so picking an existing tab / element by name keeps the default Enter; commands are reached by typing their verb (e.g. "delete", "rotate", "share", "theme", "rename"). Each command reuses the exact same handler (and telemetry) as its menu/toolbar entry point, so behaviour can't drift. Commands never surface on an empty query (no catalogue dump); view-only (`view`-role) sessions keep only the view-safe subset (fit / export / Collaborators, plus the tools that only change how you look at the canvas), mirroring the palette's read-only gate.

   **Edit and Walk.** The catalogue also carries the two sides of the [Edit | Walk toggle](avatar-mode.md#the-edit--walk-toggle), **Edit** (`tool:select`) and **Walk** (`tool:avatar`), the one already in force dropped. Neither writes to the document, so both stay for a read-only session; a session held walking never sees Edit work (the hold refuses it).

   The catalogue is **contextual**:
   - **With a selection** (`selectedId` or a multi-selection): **Delete**, **Duplicate**, **Rotate Left** / **Rotate Right** (a selection holding a piece of furniture that turns, [Turning furniture](../009-elements/furniture-facing.md)), **Add / Edit Note**, **Add Comment**, plus **Clear Animation** (when the element has one) and, for a shape, **Clear Marker** (when set) / **Add … Marker** (the `SHAPE_MARKERS` set). Selection commands rank first so they stay in context with what's selected. Bring to Front, Send to Back, Rotate 90° / 180° / 270° and Reset Rotation are gone ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)).
   - **Always (in-document)**: **Create New Tab** (the old hard-coded create-tab action, now just one command; keywords "tab / new / page / ..."), **Rename Space**, **Delete Space**, **Rename Tab**, and **Share** (owner only). Rename commands drive the inline renames through a request nonce on `useEditorDialogs`: `TabBar` watches Rename Tab's, and Rename Space's opens the Explorer panel from its menu button with the Current card's name field focused ([one-explorer.md "Rename from the search"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-explorer-on-each-apps-address)). livehuddle has no Zen mode or workspace frame, so it is always offered; on a phone held sideways, which withholds the panel, it opens nothing.

8. **Add to canvas**: palette tiles / icons / stickers matching the query (editor only, non-empty query); picking one arms the same tap-to-drop placement the palette uses. The shape entries are **derived from `PALETTE_TILES`** (the shared tile catalogue, `palette-tile-defs.tsx`), not restated: `lib/palette-search.ts` maps every shape-placing tile and adds only a synonym line per kind ("database" finds the cylinder, "swimlane" the lane). A test fails if a shape tile has no search entry. **Every other tile is searchable too** (Text, Arrow, Sticky note, Table, Image, the pens, embeds, web components): each is keyed `tile:<tileId>`, matched on its label, blurb and description, and picking it runs the tile's own handler (`tileHandler`, the same one the palette grid calls), so a search add can never behave differently from clicking the tile. The image-upload tiles (Image, Avatar, Hero) are left out when the editor has no image support, as the palette's grids leave them out. Only the dynamic icon / sticker tiles are excluded, because their catalogues are enumerated entry by entry instead; a test fails if any other tile has no search entry.
9. **Settings**: rows from the settings catalogue (`lib/settings-search-items.ts`), matched on title and keywords (non-empty query only). Picking one opens the Settings dialog on that row. Both the editor and `/explorer` offer it.
10. **Help**: help-centre articles (`lib/help-search.ts`), matched on title and keywords (non-empty query only), listed last so navigation and edit results keep the default Enter. Both the editor and `/explorer` offer it.

**Every App** (Work Tracker #63). Typing also asks liveworkspace's index (`GET /api/index/items?view=search&q=…`,
every app, up to 24, once the typing pauses for 200 ms, the request before cancelled) for everything the person can
open: their own work, their teams' and what a live share link reaches, exactly as the index decides, never more. The
results this panel already lists from its own lists (canvases of this app's, shared and team ones) are left out, and up
to 8 of the rest form an **Every App** group after Teams, in the index's order. Each row wears its app's logo in the
app's colour (`AppMark`) and ends in the app's name in that colour (its deep shade on light, its accent on dark), so a
plan, a canvas, a document and a design read apart at a glance. Picking one of this app's opens it here (with its
share code when a link is how the person reaches it); picking another app's opens it in that app, at its own address.
A failed or offline index read shows no group and no error: the panel's own groups still work. The hook and the
helpers are shared (`@liveworkspace/explorer/item-search`: `useItemSearch`, `everyAppResults`, `AppMark`,
`appLabel`), so the four editors' panels behave alike.

Out of scope (deliberate): element text in **other** documents (issue #13; needs a server-side index), comments, notes, element links, and participant names.

## Comments

Every boxed element can carry a **comment thread**. Stored as `commentThread?: { comments: Comment[]; resolved: boolean }` on the element. Each `Comment` carries the text, `createdAt` ms timestamp, and a denormalised copy of the author's `name` + `color` taken from the current participant. Author is recorded at write-time so renaming yourself later doesn't rewrite historical comments.

### Opening the thread

Two entry points open the same `CommentThreadPopover`:

- **Selection popover → comments button** (speech-bubble icon), for **read-only sessions only** (a Participant or a Viewer), who have no element menu. A Participant's reads **Add Comment** and posts; a Viewer's reads **Show Comments**, opens the thread read-only, and is there only on an element that already has comments ([Share roles](../013-workspace/share-roles.md): a Viewer writes no comment). Editors open the thread from the element menu's quick bar **Add Comment** instead (the toolbar button would duplicate it). Absent where the reader has no comments to open (an embed's viewer, a Community visitor).
- **Comment indicator** on the element itself. Shown only when the thread has unresolved comments (resolved threads hide it): a comment glyph with the count beside it, among the element's other indicators (link, note, action), drawn in the style the person picked: along the inside of the element's top by default, in a footer row, or not at all. Where they sit on every shape, the fallback pip for elements too small to hold them, and the zoom rules are in [Element indicators](element-indicators.md).

The popover is portal-rendered (it escapes the canvas transform), anchored to the right edge of the element, and flips to the left edge if it would overflow the viewport. Its top lines up with the element's, moved up as far as it takes to keep the whole popover (the reply box at its foot included) on screen when the element sits low in the view. It closes on outside click and on Escape.

### Inside the popover

- Header: "Comments (n)" + a **Resolve / Resolved** toggle + close button.
- Scrolling list of comments (oldest first). Each row shows the author's circular initial badge (in their colour), their name, a relative timestamp ("3m ago"), and the text. Hovering a row reveals a delete button (disabled when the thread is resolved).
- Under each comment's text, its **reactions** (👍 👎 😄 🎉 ❤️ 👀): a chip per emoji with its count, yours highlighted, toggled by a press, with an **Add Reaction** button in the row's actions that opens the six in place ([Comment Reactions](../012-collaboration/comment-reactions.md)).
- Reply box at the bottom with a textarea + Comment button. **Cmd/Ctrl + Enter** submits.

### Resolve semantics

`resolved: true` is sticky: the comments are kept, the badge is hidden, and the reply box is hidden. The user can **Resolve** anytime there's at least one comment, and **Unresolve** to bring it back. Posting a new comment on a resolved thread auto-unresolves it.

### Persistence and undo

Comment mutations bypass the [undo/redo history](#undo--redo) (so typing a comment then Ctrl+Z doesn't unexpectedly wipe it). They update the present tab list directly via the history hook's `tick` setter. Deleting the last comment removes the `commentThread` field entirely so the element type stays slim.

## Motion and animations

The editor uses subtle, purposeful motion to feel fluid and modern. Chrome motion (menus, panels, dialogs, the entrances below) follows [Motion](../004-interface-design/motion.md): it settles within 250ms, and hovers within 150ms. Canvas motion is content and lives in `apps/editor/app/canvas-motion.css`. The keyframes are exposed as Tailwind utility classes via `@theme`:

- **`element-pop-in`**: `scale(0) → scale(1.06) → scale(1)` over 360 ms with a spring-easing curve. It's canvas motion, applied to `BoxedElementView` so shapes, text and stickies **added while the tab is showing** pop into existence (yours, a collaborator's, an undo bringing one back). It carries the element's own rotation through every frame.
- **`pop-in`**: the same keyframe at the chrome `micro` token (150 ms), for small chrome surfaces entering (cluster bars, the zoom menu, toolbar-strip tiles). It's transform-based, so it must only be used on elements that don't carry their own inline `transform` style.
- **`fade-in`**: pure `opacity` 0 → 1 at `micro` (150 ms). It's used wherever the element already has an inline `transform` (the selection popover, plus buttons, mode banner, portal menus, tab-link picker, tooltips and hover cards), so the animation doesn't fight positioning.
- **`fly-up-in`**: combined `translateY(16px) scale(0.96) → 0 / 1` at `long` (250 ms). It's applied to modal-style surfaces (dialogs, template picker, empty-state card).

Animations only fire on mount, so they trigger once per element. **The board a tab opens with appears at once**: the elements that are there when a document opens or a tab is switched to arrive with the board and do not pop in; only an element added after that does.

Popping every element in on open would start a thousand animations at once on the 1,000-element reference board and keep it over its 3 s time-to-interactive budget ([Canvas performance](canvas-performance.md)); with no pop-in and no board fade ([Motion](../004-interface-design/motion.md) "Editor arrival"), the median open on the reference board is 2.2 s (whiteboard) and 1.7 s (diagram).

## Selection

- **Click a shape** to select it. Selection is visible as a thicker brand-tinted outline plus four corner handles.
  In dark mode a single selection is a `blue-500/80` ring with a soft glow (`0 0 20px rgba(37,99,235,0.15)`), and
  the corner handles are `#60a5fa` squares with a `#1e3a8a` border and a 1px radius, so they read as handles on dark
  paper rather than holes in it. A selected text element's ring stands off its glyphs; in dark mode that gap shows the
  paper rather than a white frame. Light mode keeps the brand ring and the round white handles.
- **Click the empty canvas background** (anywhere not on a shape, palette, or popover) to deselect.
- **Right-clicking the empty canvas deselects too**, then opens the canvas menu (long-press on touch does the same). A right-click on an element keeps the selection rules of the element menu.
- **Click the selected element again** (a press and release without a drag, when it is the only element selected) to deselect it. A press that drags still moves it. A double-click still edits: its first click deselects, its second selects again, and the double-click opens the editor as before. On a touch screen a tap is a click; a touch held into a long-press opens the context menu instead. A click inside a selected table picks a cell, so it keeps the table selected.
- Single-element selection coexists with **multi-select** (the [Marquee box-select](#marquee-box-select) section below) and **group select** (the Group action in the selection toolbar / context menu). The single-element popover is suppressed for multi-selections, where the `MultiSelectionToolbar` takes over. Its buttons are **Filter Selection**, **Rotate Left** and **Rotate Right** (while the selection holds a piece that turns), Duplicate, **Export**, Delete and **More** (see [Selection popover](#selection-popover)). **Filter Selection** (funnel icon, no label) opens a dropdown listing the kinds of element present in the current selection: Arrows, Squares, Circles, Text, … each with a count, plus an **All shapes** entry when the selection spans 2+ distinct shape kinds. Picking one **narrows the selection** to just those members (everything else is dropped), so a mixed marquee can be reduced to a single kind in one click; narrowing to a single element transitions back to single-selection. Shapes split by their kind (so a user can grab just the Squares); every other element type is its own bucket. The button is **hidden when the selection is already a single kind** (nothing to narrow) and in view-role. The narrowing is pure selection state (no element mutation), so it is not undoable. The selection's right-click (or toolbar-ellipsis) context menu holds **only** the type-aware formatting categories (full parity with the single-element menu's formatting bands; see "Category order" above); it does not repeat those toolbar action buttons. **Export** opens the same Export dialog as the tab-level export, but scoped to just the selected elements (a derived tab whose `elements` are the multi-selection); the heading reads "Export Selection" and every format (Markdown / PDF / PNG / SVG / File) renders only those elements. Pinned arrow endpoints that reference an element outside the selection keep their reference but render from the origin in the visual exports.
- Clicking the palette never affects selection.

### Selection popover

When a shape is selected, a small **popover menu** appears next to it with action buttons (icon-only).

- **Position:** above the shape if there is room between the shape and the canvas top edge, and it would not sit on the floating chrome over the canvas (the palette toolbar, a panel: any `data-floating-panel`); otherwise below it, as at the header. Horizontally centred on the shape. The toolbar's title pill (_Selected Elements (2)_) counts as part of it, and a page's own title bar (`data-page-title-bar`) counts as chrome too, so neither is ever covered (on a phone the title bar sits just above its page, where an element's toolbar lands).
- **It never covers what you just duplicated** (Work Tracker 849). Straight after a Duplicate the copy is selected; when the popover above it would sit on the original (the copy landed below it), it goes below the copy instead, and when the popover below would sit on the original (the copy landed above it) it goes above, as long as that side has room in the canvas. A copy beside the original keeps the popover above, which clears it. This holds while the copy stays selected, through a second Duplicate (the new copy keeps clear of the one it came from), and for the multi-selection toolbar over a duplicated group. Every other selection places exactly as before.
- **It holds still under the pointer** (owner, 2026-11-30: "when I rotate using the toolbar, the toolbar moves so
  when I click it again the button has moved"). While the pointer is on the toolbar it keeps its place, whatever its
  piece does (a Rotate that reshapes it, a resize), so a second press lands on the same button. It catches up when the
  pointer leaves; after a touch, when the next press lands anywhere else.
- **Layout:** small rounded panel with the same styling language as the palette (border, shadow).
- **Overflow:** the buttons sit in a strip at most **95vw** wide. When they outgrow it (a busy element's full set
  on a phone) the strip scrolls sideways under a finger or trackpad, with no visible scrollbar, and the card and its
  caption stay put. A dropdown in the strip hangs its menu from the card, so
  the strip's clip never cuts it off; it opens under its trigger however far the strip is scrolled, and closes if the
  strip scrolls while it is open.
- The popover follows the shape during drag/resize: its position is derived from the shape's current bounds.
- Clicking inside the popover never deselects.

The popover surface itself is kept compact. The fuller action set below is reached via the element's **right-click context menu** (`EditorContextMenu`): "Link Element" in particular lives in the right-click menu, not as a primary popover button.

- **One settings dialog, no element menu.** An Editor's every way into an element's options opens the same settings dialog: the toolbar's **<Kind> Settings** button, a right-click, a long press on a phone or tablet, and the `…` on a Portal's, Timer's or Stopwatch's face. It holds every section the element has (its own settings, laid open; its Size, where its width and height are the person's to set, [Element size](element-size.md#scope); its picture or link), centred on a desktop and a bottom sheet on a phone (`phoneSheet`). **It never opens
  empty**: an element with no section to show (no settings of its own, no free Size, no picture or link) has no
  Settings button, and a right-click or a long press on it opens nothing (the owner, 2026-11-30: "Fish Tank has a modal with no options in it, this should never happen"). One
  rule decides it for every door (`hasElementSettings`, `components/palette/element-settings.ts`), from the same
  conditions the dialog draws its sections under. The toolbar has no `⋯` More button for a single element any more. A Participant's or a Viewer's right-click keeps the small menu of what they may do there (comments, a link). The owner, 2026-11-30: "I like how on some elements like screen we have the settings button on the left of the toolbar to open a modal. Make sure this modal is drawer modal on mobile, then ensure this style is replicated across all element types. Then right clicking an element opens its settings screen instead of a context menu (long press on mobile)".
- **Caption.** A small caption names what is selected ("Selected Square", "Selected Elements (3)"); the toolbar carries the same words as its accessible name (`role="toolbar"`).
- **Delete and Backspace** both delete the selection (single or multi), for everyone who can edit, whenever no text is being edited.

Action set (grouped by a thin divider):

Settings and turning (an Editor's, first on the toolbar):

- **<Kind> Settings** (sliders icon, "Room Settings", "Screen Settings"): opens the element's settings dialog, every section laid open (its type, a Room's name, walls and floor, a Screen's source, a Portal's target), in one press: the same dialog the menu's row named for the element opens. The Space stays in view behind it on a desktop (a faint tint, no blur), so each change is seen on the piece as it is made, as its subtitle says (QA 2026-11-29: the blurred backdrop hid the piece being changed). Shown on every element an Editor selects that has a setting to show (see "One settings dialog, no element menu": a
  piece that turns has its facing dial, so it always has one); a piece that turns shows the Rotate buttons beside it
  too.
- **Rotate Left** and **Rotate Right** (anticlockwise and clockwise arrows): a quarter turn of a piece that turns ([Turning furniture](../009-elements/furniture-facing.md) "A turn"), on one piece and on a multi-selection holding one (the pieces that turn turn as one, about their middle, the rest stay; [Turning furniture](../009-elements/furniture-facing.md) "Several pieces at once"). **R** turns the selection clockwise and **Shift+R** anticlockwise, on the canvas while editing; a selection with no piece that turns leaves R to type-to-edit. They are named Rotate, as Search names them, so they are not confused with the view dial's **Turn Left** and **Turn Right**, which turn the camera. A piece that does not turn shows neither.

There is no free rotation and no Bring to Front / Send to Back, on one element or a selection ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)).

Duplication:

- No **Edit Text / Add Text** (owner, 2026-11-27: [Edit Text on the selection toolbar](../002-project-scope/not-in-livehuddle.md#edit-text-on-the-selection-toolbar)): a piece that takes a label is renamed in place by a double-click, Enter or typing, and a Room by its **Room name** field ([Office](../009-elements/office.md) "Room").
- **Duplicate**: clones the selected element(s) and puts the copy **in the nearest free spot beside the original**, selected, so it is plainly there (Work Tracker 636). A copy a fixed step down and right sat almost wholly on a large piece such as an Arcade Machine, so it looked as if nothing happened. The spot is tried right of the original first (a gap of `PASTE_OFFSET`, 24 px, as livediagram's library inserts line up), then below, left and above, then the same four a step further out; it is free when the copy covers no other element, leaving out what the original stands inside (its Room, a zone, the floor). A piece inside a Room keeps to that Room's floor when a free spot there exists. A Room's copy shares a wall with the original (the [Rooms line up](../009-elements/office.md) rule) instead of standing a gap away. A Door's or a Window's copy slides along the wall the original stands on to the nearest clear stretch, snapped there by the [Door](../009-elements/room-builder.md#door) rule; one standing free lands beside it and snaps onto a wall only if one is within reach. **What a copy carries**: everything the original has (its kind, box, turn, colours, label, layer, type and settings) under a fresh id, except what belongs to the original alone (its comment thread, people's responses, an assigned action, an Arcade Machine's High Scores, and a stored link or note: `freshCopyFields` in `packages/document/src/duplicate.ts`). **A Room or a Corridor brings its Doors and Windows, and what is in it** (Work Tracker 1452; the owner, 2026-11-28, "consistent with moving a room"): duplicating one Room (a box or a Room Builder room), one Corridor or one Office Pod copies everything a move of it carries ([Office](../009-elements/office.md) "A Room carries what is in it": the furniture on its floor, the pieces hung on its walls, its signs, never a locked piece), each at the same place in the copy, and every Door and Window standing on its walls with it, each moved with the copy so it stands on the same wall of the copy at the same place along it, under a fresh id, so the copy has its ways in. A Door on a wall the original shares with a neighbour stands on the original's wall, so it comes too. A copied Door or Window that would land on one already there (the copy shares a wall with the original, so the original's Door on that wall already stands where the copy's would) is left out rather than stacked. The copy and its Doors are one change: one Undo removes them together. Only the Room is selected. A multi-selection moves as one group to the nearest free spot for the whole group, bringing what each Room, Corridor or Office Pod in it carries (the copies of the selection stay selected, not their contents), and a Door or Window in it whose Room was not copied snaps onto the nearest wall. Copy and Paste copies the same: a copied room's contents go onto the clipboard with it. With no free spot within the four steps, the copy lands right of the original anyway (`placeDuplicate` in `apps/editor/lib/duplicate-placement.ts`, [blueprint](blueprints/duplicate-placement.md)). Arrows in the selection copy too (`duplicateElements` in `packages/document/src/duplicate.ts`): a free endpoint translates with the offset, a pinned endpoint follows its duplicate when the target was copied or else keeps its original pin (still a real element, so never orphaned); an arrow whose pinned target no longer exists (e.g. a cross-tab paste) is dropped rather than dangled. The same helper backs Cmd-C / Cmd-V (`useClipboard`), so copy-pasting a selection that includes arrows (including free-floating ones) now carries them with their styling + label intact.

- No **Format Painter** (owner, 2026-11-27: [Format Painter and Clear Styles](../002-project-scope/not-in-livehuddle.md#format-painter-and-clear-styles)).

Relationships:

- **Link Element** (or **Edit link**): opens the shared `LinkPickerDialog` (Tab / Document / External URL modes, plus Remove). Picking writes `link: { kind: 'tab', tabId }`, `{ kind: 'document', documentId, name }`, or `{ kind: 'url', url }` onto the element; the target opens on a follow-link click. See [Element links](#element-links).
- **Add Comment** for a Participant, **Show Comments** for a Viewer on an element with comments (read-only sessions only; editors use the element menu's Collaborate section): opens the `CommentThreadPopover` for the element's comment thread, read-only for a Viewer. See [Comments](#comments).

State + destructive:

- **Delete**: removes the selected element from the active tab and clears selection. Trash icon.

**Lock Aspect Ratio** lives in the element menu's **Size** category. livehuddle has no Bring to Front, Send to Back, opacity or colour swatches anywhere ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)).

## Panning the canvas

The canvas can be **panned** to bring off-screen content into view.

- **Hold Space and drag the empty canvas background** (anywhere that isn't an element, palette, or popover) to pan. Same vocabulary as Figma / Excalidraw; leaves the bare drag gesture free for [marquee box-select](#marquee-box-select). A pan the system takes back (`pointercancel`) stops where it got to, as a release would, and is no tap.
- Drag offsets the entire canvas content (shapes, arrows, selection popover, dot-grid background) as a unit. The palette and mode banners stay fixed.
- The cursor switches to `grabbing` while a pan is in progress.
- A press-and-release of Space+drag without movement counts as a **click** and deselects, as before.

**Fit-to-screen** centres the viewport on the active tab's content and picks the largest zoom level that fits every element with a small margin. Empty tabs reset to (0, 0) at zoom 1. Same gesture as Figma / Excalidraw's "Zoom to fit". Also fires automatically **once per tab entry, when the tab's content has loaded** (on document open and again on each tab switch into a non-empty tab) so a saved tab loads framed rather than at the previous session's pan / zoom. An entry onto an empty tab is spent without fitting, and one onto a tab holding nothing but its [Avatar Pad](../009-elements/avatar-pad.md#every-space-and-blank-tab-has-one) (a blank tab) centres the view above the pad instead of fitting it, so the pad sits below the middle; either way what the user then adds, the **first element included, stays exactly where it was placed**: the view never jumps to recentre it. Replacing a tab's content wholesale, by picking a template or importing, frames the new content (`requestFit` in `useTabEntryEffects`); the Blank template leaves the view alone.

The bottom-right `ZoomControls` dock is deliberately minimal. Three controls: **−10% / current % / +10%**. **Clicking the percentage readout fires Fit-to-screen** (there is no separate Fit button on desktop), and **hovering it opens a popover above** (`ZoomMenu`) with the preset levels **25% / 50% / 75% / 100% / 125% / 150%** plus a **Fit** entry; the active preset is highlighted. The popover is hover-and-focus driven (mouse enter or keyboard focus opens it, with a short close grace so the pointer can travel into it); on touch there is no hover and below `sm` the percentage readout is hidden anyway, so a plain **Fit** button stands in on mobile. Resetting to exactly 100% goes through the popover's 100% entry (or `⌘0`).

On **mobile**, adding a new element smoothly brings the **whole** element into view (`scrollIntoView` in `useEditorViewport.ts`, gated to the freshly added + selected element so moves / remote changes don't trigger it). If it already fits the visible band (the canvas minus margins for the selection toolbar above and the tab bar / dock below) it just pans the minimum to pull any off-screen edge in; if it's too big to fit at the current zoom (e.g. a wide table or large image at the 60% mobile zoom), it zooms **out** just enough that the entire element shows (floored at `MIN_FIT_ZOOM`) and centres it. Desktop never auto-scrolls on add.

On desktop the viewport also zooms on **Ctrl- or Cmd-scroll** (mouse wheel) and on a **trackpad pinch**, focused on the cursor (`useCanvasPinchZoom`). The handler runs in the capture phase and only acts while the pointer is over the canvas, so it pre-empts the browser's own page zoom there while leaving Ctrl/Cmd-scroll elsewhere (address bar, DevTools) untouched.

A **plain wheel with no modifier pans** the canvas (same `useCanvasPinchZoom` handler): a laptop **two-finger trackpad drag** arrives as modifier-free wheel events, so it scrolls the canvas in both axes (content follows the fingers), matching Figma / Excalidraw. Offset commits are coalesced to one per animation frame and accumulate across the events within a frame (mirroring the pointer-pan flush in `useCanvasPanAndMarquee`), so a fast drag stays smooth and loses no delta. It only acts while the pointer is over the canvas, so a wheel elsewhere keeps normal browser scrolling.

### Touch (iOS / iPad)

On a touch device, the canvas surface declares `touch-action: none` and `user-select: none` (plus the iOS-specific `-webkit-touch-callout: none` and `-webkit-tap-highlight-color: transparent`). Without those, mobile Safari intercepts a one-finger drag for native scrolling, treats a long-press as the system text-selection callout, and shows a tap highlight ring on every element press. Pointer events are then dispatched normally so the same handlers (pan in Hand mode, marquee in Select mode, move / resize on elements) work from a finger or a stylus the same way they work from a mouse. `touch-action` does not carry through a scroll container, so an element face with a scrolling body (the collab panels such as the Q&A board, the Comment Panel, the Action Panel) sets `touch-none` on that body too; otherwise the browser claims a finger on it as a scroll and the element can't be dragged on a phone. Finger scrolling is put back by hand (`useTouchScrollBody`): a finger that lands on the **content** (the cards inside, a Q&A note, a comment) scrolls the body, with a short fling on release; a finger on the body's own padding or the gaps between cards, or on the header or footer, drags the element; and when the content fits (nothing to scroll) every finger drags. A tap on a card inside therefore doesn't select the element, the header does. Mouse and pen are unaffected: a wheel or trackpad scrolls the body as before. The browser's own pinch-to-zoom is off because the canvas owns its zoom: a **two-finger pinch zooms the canvas** about the fingers (`useCanvasPinchZoom`), keeping the canvas point that was between them there and following them as they move together, so one pinch zooms and pans at once, as a phone's maps and photos do. It changes the view at most once a frame, however fast the touch events come.

**A finger moves only an element that fits on the screen.** A finger pressed on an element that runs off the canvas surface on any side (its on-screen box, so zoom and rotation count, with 1px of slack) pans the canvas instead of dragging the element, whatever the tool: on a phone a drag across a big room, table or image is far more often "show me the rest" than "move this", and the way to move it is to zoom out until it fits, then drag. The press still behaves as a press on that element otherwise: a **tap** selects it (or settles the click on it as a mouse click would, [Selection](#selection)), an armed action (an arrow waiting to connect) still takes the tap, the **long-press** still opens its menu (and its release is not also a tap), and a double-tap still edits. The [format painter](#format-painter) keeps every press, and a mouse or pen always drags. (`../packages/workbench/src/lib/fits-on-screen.ts` measures the element against the `data-canvas-root` surface; `useBoxedElementGestures` marks the press as panning through, `../packages/workbench/src/hooks/canvas/pan-through.ts`, with the tap it runs.)

## Marquee box-select

**Press-and-drag the empty canvas background** (without holding Space) to draw a translucent selection rectangle. On release, every boxed element whose bounding box is **fully enclosed** by the rectangle is multi-selected (containment, not intersection: you must drag a box right around an element to catch it). A rotated element is judged by the box it is **drawn** in: its four corners turned by its rotation (`drawnBounds`, `packages/document`), so a turned element is caught when the rectangle holds what the person sees, never by its unrotated footprint. Releasing inside a sub-4-pixel area is treated as a click and deselects. A marquee the system takes back (`pointercancel`: a touch interrupted, a system gesture) ends there, the selection as it was, rather than following a pointer with no button held and landing on the next release. The rectangle is outlined in the tab theme's accent over a faint wash of it. On light paper that is the accent at full strength (a 12% wash; the app's own `brand-500` when the theme sets no stroke). On dark paper the same saturated accent glares, so the border drops to 80% and the wash to 10%, and a theme with no stroke falls back to `blue-500` (`#3b82f6`), the blue of the dark selection ring, rather than the brand's own. The paper decides, not the viewer's Appearance: a Midnight-schemed tab in light chrome gets the dark treatment. The Map's current-view window uses the same colours ([Map](minimap.md)).

A multi-selection is mutually exclusive with the single-element selection:

- 0 hits → both cleared.
- 1 hit → single-select that element (the selection popover + right-click context menu still apply).
- 2 + hits → enter **multi-select** mode. The single-element popover is suppressed (a per-element toolbar doesn't make sense for many at once). Each multi-selected element still shows its selection ring via `BoxedElementView`'s `isSelected` prop.

While multi-selected:

- **Press-and-drag any member** moves the whole selection in lockstep. The drag handler reads `multiSelectedIds` and pre-populates `startBounds` with every member.
- **Delete / Backspace** removes every multi-selected element and any arrows that reference one of them. Single-element delete falls back to the same logic when there's no multi-selection. The keyboard handler is suppressed while a label is being edited or focus is inside any text input.
- **Only Shift adds to or takes from a selection.** There is no sticky add mode: a **plain click on a non-member** selects that element alone, replacing the multi-selection. This applies to arrows as well as boxed elements.
- **A plain click on a member** (a press and release without a drag) selects that member alone; a press that drags moves the whole selection.
- **Shift-click any element** toggles its membership: adds if absent, removes if present. Folds the current single selection in first so "I had A selected, now also B and C" works without losing A.
- **Click empty canvas** or **switch tabs** clears the multi-selection.

Marquee hits include both boxed elements (shape, text, sticky) and arrows whose segment AABB is fully enclosed by the rectangle. Duplicating a marquee that contains both carries the connectors across with their endpoints remapped to the duplicated targets.

The floating `MultiSelectionToolbar` appears for **any** 2 + selection, **including an arrow-only one**: it floats over the union bounds of every selected element (arrows contribute their selection extent, the endpoint AABB together with their label, see [Arrow labels](arrow-labels.md) "Selection"), anchored independently of the union **resize** box. The resize box and its handles stay **boxed-only** (there's no box to drag-resize an arrow by), so an arrow-only selection shows the toolbar but no resize handles. The resize box spans the members a resize moves (the boxed ones, each as drawn, so a rotated member's turned corners sit inside it), and it shows whenever there is one, whichever member comes first in z-order: an arrow at the front of the selection does not hide it. This is what makes "select five arrows → toolbar → **More** → **Flow** → animate them all in one action" reachable; the selection-wide setters (`setArrowFlowSelected` et al.) then apply to every matching member.

## Quick add + connect

Not in livehuddle: a selected element shows no **+** buttons and no quick-add menu ([Not in livehuddle](../002-project-scope/not-in-livehuddle.md#quick-connect)). livediagram keeps Quick Connect, and [its spec there](../../../../livediagram/docs/specs/008-canvas/canvas-and-palette.md#quick-add--connect) is the one to read.

## Stacking order

Boxed elements paint in **array order**: earlier in the tab's `elements` array means rendered earlier (further back); later means rendered on top. Arrows always render in a single SVG layer on top of all boxed elements (this is a current rendering limitation, not a long-term design).

New elements always land at the **front** of the z-order:

- **Palette adds** (shape / text / sticky / image / arrow / freehand, including the draw-to-size + pencil paths) **append** to `elements`, so the new element lands on **top** of existing content. Surfacing a freshly added element where the user can see and immediately work with it is the expected default; livehuddle has no way to send it behind ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)). (An earlier iteration prepended palette adds to drop them at the back, but landing new content on top matches how every other editor behaves and is what users reach for.)
- **Paste and duplicate** likewise **append**, so the freshly minted copies land at the **front**: the user just copied them, surfacing them on top of the source is the expected behaviour.

livehuddle offers no Bring to Front or Send to Back, on the toolbar, in the menu, on the keyboard or in Search ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)). An element keeps the order it was given, and a pasted or duplicated copy lands at the front.

## Rotation

> **livehuddle (owner, 2026-11-27):** nothing rotates an element any more: the Rotation category and the Rotate 90° /
> 180° / 270° and Reset Rotation commands are gone ([Element looks, layers, opacity and rotation](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)). A rotation an element already has still draws, saves and
> copies. Furniture turns a quarter at a time as before ([Turning furniture](../009-elements/furniture-facing.md)).
> The rest of this section is livediagram's.

Any boxed element (shape / text / sticky / image / freehand) except an **annotation marker** and a **piece of furniture** (a seat or a grid-drawn office piece, which turns a quarter at a time to a drawing of its own instead, [Turning furniture](../009-elements/furniture-facing.md)) can be rotated about its centre (`supportsRotation` in `packages/document`, which gates the Rotation category, the Rotate commands and the write itself, so a multi-selection's Rotation leaves a marker upright). The angle is stored as `rotation?: number`: clockwise **degrees**, normalised into `[0, 360)`; absent or `0` means unrotated. It rides in the element JSON, so copy / paste / duplicate / persistence round-trip it for free.

- **Setting the angle**: there is **no free-drag rotate handle**; the angle is picked from fixed **45° presets**, the eight steps `0 / 45 / 90 / 135 / 180 / 225 / 270 / 315`. They're offered as a tile grid in the **Rotation category** of the element right-click menu (`EditorContextMenu`), and as **Rotate 90° / 180° / 270°** + **Reset rotation** actions in the search command palette (see [Search panel](#search-panel)). Both route through `setRotationSelected(deg)` (boxed selections only), which writes `rotation` (storing `undefined` when `deg === 0`) and emits `track('Element', 'Changed', 'Rotation')`. `0°` doubles as reset-to-upright. Fixed steps keep a row of tilted elements consistent and make any angle trivially reproducible / undoable, at the cost of arbitrary free angles.
- **Pivot**: rotation is about the element's centre (`transform: rotate()` with `transform-origin: center`). Selection handles + arrow anchors are children of the wrapper, so they rotate with the box.
- **Resize while rotated**: the corner and edge resize handles stay on a rotated element and turn with it (their cursors follow the angle). The drag is projected into the element's own unrotated frame, so the box grows along its own axes, and the corner or edge opposite the handle stays visually fixed. Alignment snapping does not apply to a rotated box. Shift and the aspect lock keep the ratio exactly as they do unrotated.
- **Arrow anchoring is rotation-aware and outline-aware**: anchors rotate with the element and sit on its drawn outline; see [Arrow anchors and auto-rebind](arrow-anchors.md) "Anchor geometry", which also owns the anchor chosen at creation and the auto-rebind.

- **Known limitations (current iteration)**: the marquee bounding box is still computed from the element's **unrotated** axis-aligned box. Free-angle rotation (a drag handle) is deferred.
- **Telemetry**: choosing a Rotation preset (right-click menu or search palette) emits `track('Element', 'Changed', 'Rotation')`.

## Text element

A free-floating text element. The text **is** the element: there is no border or fill.

- Added from the **Text** palette button.
- Default content: `"Text"`. Default size: 220 × 64.
- **Drag** to move; **resize** via the same four corner handles as shapes. Text auto-scales to fit the box (same SVG-based fit-to-bounds technique as shape labels).
- **Double-click** to edit content; **Enter** and **Escape** commit (see [Labels](#labels) "Escape keeps what you typed").
- A faint dashed outline appears when selected so the bounds are visible.
- **Colour.** The text takes the theme's label colour, and can be recoloured like any other element:
  the context menu's **Colours** category (a single **Text** row and Reset to Theme; no Background or
  Border, since a text element has neither) and the [Quick style panel](quick-style-panel.md)'s
  **Text colour** row. A multi-selection's Colours category recolours the text elements in it too.
  `supportsColours` in `packages/document/src/colors.ts` is the one gate for both menus.
- All other behaviour (selection, popover, format painter, stacking order) matches shapes.

Data:

```ts
type TextElement = {
  id: ElementId;
  type: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  textColor?: string;
  // The Quick style swatch slot (1-6) the colour came from; it follows a theme change.
  textSwatch?: QuickSwatchSlot;
  // ...plus the text formatting fields (size, alignment, bold / italic / underline, font).
};
```

## Sticky note element

A yellow sticky-note element for short notes / annotations on the canvas.

- Added from the **Sticky** palette button.
- Default content: empty (placeholder "Note"). Default size: 200 × 200.
- Visual: amber-100 background, amber-200 border, soft drop shadow, slightly rounded corners.
- **Multi-line** text (unlike shapes / text elements). Wraps naturally; long text is clipped (resize to see more).
- **Double-click** to edit. While editing, **Enter** inserts a newline; **Escape** and blur commit.
- All other behaviour (drag, resize, format painter, stacking order) matches shapes.

Data:

```ts
type StickyElement = {
  id: ElementId;
  type: 'sticky';
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
};
```

## Groups (removed)

There are no groups ([Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md)): no `groupId`, no Group / Ungroup, no group mode, no drill-in, no `pinned-group` arrow ends. A multi-selection moves, styles and deletes many elements at once. Documents saved with groups load with the grouping dropped and any group-pinned arrow end frozen where it was (`migrateLegacyGroups`).

## Format painter

> **Gone from livehuddle** (owner, 2026-11-27: [Format Painter and Clear Styles](../002-project-scope/not-in-livehuddle.md#format-painter-and-clear-styles)). What follows is livediagram's.

A way to copy an element's **formatting** (size, eventually colour and style) onto another element, same mental model as Word/Figma's format painter.

The painter starts from the selection toolbar's **Format Painter** button: the selected element becomes the **source** at once, the selection is cleared so the toolbar steps out of the way, and the `format` canvas tool is held until you finish. It is the single way in: the palette's tool dropdown, which once held a **Format** tool, is gone ([Canvas tools](#canvas-tools)), and Search has no Format Painter entry.

### Using the Format tool

- The tool is a **two-phase** mode driven by the top-centre banner. It starts in **phase 2**, the pressed element armed. **Phase 1** (no source armed, after **Paint once** emptied the brush) reads "Select a base element to copy its style"; the next element clicked becomes the **source**.
- **Phase 2** (source armed) reads "Tap elements to paint this style onto them"; each subsequent click on an element of the same kind (boxed → boxed, arrow → arrow) applies the source's formatting. With the [Format Panel](format-panel.md)'s **Keep the brush** (the default) the source **stays armed**, so the user can format target after target; with **Paint once** the brush empties after one apply and the banner returns to phase 1.
- **Done** on the banner, **clicking the empty canvas**, pressing **Escape**, or switching to any other tool exits; leaving the tool **disarms** the source and **restores the tool that was active before Format** (falling back to Select). Clicking the source itself is a no-op but keeps the mode going.
- The cursor is the copy cursor in both phases, on boxed elements and arrows alike.
- Mechanically the click handler routes through `useEditorDrag` (`formatToolActive`) for boxed elements and through `selectElement` (`useSelectionEditing`) for arrows (arrows have no drag starter in format mode, their clicks land as selections), and both call the same `applyFormatFromSource`, which reads the Format Panel's mode to decide whether the source survives the apply.
- **Arrows work in both phases**: an arrow can be the **source** (copying its line + label look) and the **target** of another arrow's style. A cross-kind tap (arrow base → boxed target or vice versa) is a no-op that keeps the base armed: the two kinds share almost no formattable fields.

### Properties copied

The painted field lists live in `livediagram/apps/editor/lib/format-painter.ts` (`paintableBoxedFields` / `paintableArrowFields`, unit-tested in `format-painter.test.ts`): one explicit, tested source of truth so a new `BoxedElement` / `ArrowElement` field is an opt-in decision, not a silent drag-along.

Between two **boxed** elements (shape, text, sticky, table, image, freehand, annotation, link-card):

- `width`, `height`, `aspectLocked`, `opacity`.
- `fillColor`, `strokeColor`, `textColor`.
- All **label text styling**: `textSize`, `textAlignX`, `textAlignY`, `textBold`, `textItalic`, `textUnderline`, `textStrikethrough`, `font`, `padding`.
- `headerFill` (a table's header row / a lane's title gutter), and a table's `headerTextColor`.
- Border presets (shape / table / freehand): `strokeWidth`, `strokeStyle`, and (shape / freehand) `borderRadius`.
- Drop shadow (shape / sticky / image / link-card / video): `shadow`.
- The theme-preset binding and fill lock (shape): `colorPreset`, `themeLockFill` (see below).
- Animation fields (`animation`, `animationSpeed`, `animationRepeat`) and the icon fields: glyph animation + speed + repeat (`iconAnimation`, `iconAnimationSpeed`, `iconAnimationRepeat`). Arrows carry `flow` + `flowSpeed` + `flowRepeat` the same way. The glyph identity (`iconId`) is never painted.

**Whole-label rich-text collapse.** Selecting all of a label and bolding it stores the formatting as a single attributed `richText` run, not the element-level `textBold` flag (see [rich text](#text-size) / `hasRichFormatting`). The painter therefore reads the **effective** whole-label value: an attribute every run agrees on (uniform bold / colour / size) is painted onto the target's element-level field; a partially-styled label (runs disagree) has no single value, so that attribute falls back to the element field. `richText` itself is never painted: its runs are bound to the **source's** characters, not the target's.

Between two **arrows** (arrow → arrow): stroke colour / width / pattern, arrowhead colour (`arrowheadColor`), opacity, arrow ends, arrowhead size + shape, line style, route-behind, flow animation, **and** the same label text styling (`textSize` / `textColor` / bold / italic / underline / strikethrough / `font`) plus the label's backing plate (`labelFill`). Boxed → arrow and arrow → boxed paints are no-ops (the kinds share almost no formattable fields).

**A default on the source is painted too.** Most style fields are optional, and absent means "the default" (the theme's arrow colour, no shadow, a solid line). The target ends up looking like the source, so a field the source leaves on its default **clears** that field on the target rather than leaving the target's own override in place: painting a theme-coloured arrow onto a red one makes it theme-coloured. This only applies to fields the source's kind actually carries: a text element has no border presets, so painting it onto a shape leaves the shape's border alone rather than resetting it.

**The target's per-range formatting yields to painted text.** Painted text styling lands on the element-level fields, but a label's `richText` runs override those per character. So when a text attribute is painted, the target's runs lose that attribute (bold, italic, underline, strikethrough, colour, size), and `richText` is dropped once nothing rich is left. Links and headings in the runs stay, because they are content rather than a look.

**The colour-preset binding follows the colours.** `colorPreset` ([Style presets](../010-palette/style-presets.md)) re-derives a shape's fill, stroke and text colour on a theme change. The painter copies the source's binding only when all three colours travel; if only some do, the target's binding is cleared (as any hand-edited colour clears it), otherwise the next theme change would re-derive the target and overwrite the colours just painted.

Explicitly **not** copied: these are per-element identity / content, not formatting:

- `x`, `y` (position).
- `label` / `richText` (content + character-bound runs).
- `id`, `type`.
- For shapes, `shape` itself (you don't turn a circle into a square via format painter).

## Text size

Each boxed element carries a `textSize` setting controlling how its label renders:

| Value                | Behaviour                                                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `'scale'`            | Label auto-scales to fit the box (current SVG fit-to-bounds for shapes / text; multi-line wrap at a small default font for sticky). |
| a number, 6 to 48    | An exact px from the Text Size slider, the same px on every surface.                                                                |
| `'sm'` `'md'` `'lg'` | The named presets earlier documents and templates carry: fixed small / medium / large, each on its surface's own scale.             |

Set from the element context menu's Text flyout on the one Text Size control ([Fonts](../004-interface-design/fonts.md#text-size)). When set to a fixed size (a px or a preset), content is centered and wraps on its newlines (and, for stickies, soft-wraps). Resizing the element does not change the font; only `scale` reacts to box size.

```ts
type TextSizePreset = 'scale' | 'sm' | 'md' | 'lg';
type TextSize = TextSizePreset | number; // a number is a whole px, TEXT_PX_MIN to TEXT_PX_MAX
type BoxedElement = ... & { textSize?: TextSize };  // defaults to 'scale'
```

## Rich text labels (per-range formatting)

The Text accordion + Colours swatch above format the **whole** label. On top of that, a label can carry **per-range** formatting: bold / italic / underline / strikethrough / colour applied to a **selection** of the text rather than the whole element (`size` also exists per-run in the model and still renders, but there is no UI for setting it, see below). Scope: **shape / text / sticky** labels (the in-place editor). Arrow captions + table cells keep whole-element formatting only.

**Editor + toolbar.** Editing a label (double-click, Space, type-to-edit) opens a `contentEditable` editor (`RichTextEditor`, replacing the old `<textarea>`s) with a **floating toolbar** above the element. The toolbar is a single row of plain icon buttons: **Bold / Italic / Underline / Strikethrough** toggles, then **Bullet list / Numbered list / Remove list**, then an **alignment dropdown** (a 3×3 grid; its trigger is the familiar word-processor stacked-lines glyph whose ends follow the horizontal alignment; the same grid also appears as a **Text Alignment** category in the element/multi context menus, for discovery in both places), and a colour swatch. There is deliberately **no ⋯ overflow menu**: the element context menu's **Text** flyout carries Typography + Alignment, so Font / Size / Padding there would be duplication, and the Format band is inline toolbar icons. Whole-element Font / Size / Padding are set from the element context menu instead; the toolbar holds only the live-selection verbs. The B/I/U/Strikethrough/colour controls apply per-range (the current selection, or, on a collapsed caret, the whole text); lists apply to the selected lines, and alignment is whole-element (the shared `onSetTextAlign` setter, operating on the editing element). The alignment dropdown is kept inline (not portalled) so the editor's focus + canvas-propagation guards apply to its menu too. The toolbar counter-scales `1/zoom` so it stays a constant on-screen size, and flips below the element near the top edge. Centred on a label near any edge of the screen (the left or right edge of a phone), it slides back in until it and its caption sit 8 px inside ([Label editor](../../../../liveworkspace/docs/specs/011-workbench/label-editor.md#the-toolbar)). Controls `preventDefault` on mousedown so clicking one never drops the editor's text selection; the native colour input is the one control that takes focus, and the editor re-focuses + restores the selection after the colour applies.

**The menu beside an edit clears the toolbar.** Entering text edit opens the element menu beside the element (`useEditModeContextMenu`); it anchors beside the element and its floating text toolbar together (`editMenuAnchor`), since the toolbar is wider than a small element (an icon, a short pill) and the menu would otherwise cover its alignment and colour controls.

**Popover vs menu: one gesture, one answer.** A left click asks “what is this?” (the selection popover) and a right click asks “what can I do with it?” (the element context menu). They never show together: while an element menu is open the popover and its quick-connect pluses stand down (`elementMenuOpen` in `deriveCanvasSelection`), and they return when it closes. Two toolbars ringing one element repeated half their verbs and left the user picking between identical buttons. Right-click opens the menu on RELEASE, not on press (`useRightClickRelease`, shared by elements, arrows AND the empty canvas / tab menu): X11 and macOS fire `contextmenu` on mouse-down where Windows fires it on up, so opening from that event dropped the menu under a still-held button; a right-press that travels more than 8px is a drag and opens nothing. **Every platform's event order must open the menu on the first click** (a two-finger trackpad tap included): the `contextmenu` handler reads `buttons`: a button still held means the release is still to come, so it arms and the matching button's pointerup opens; nothing held means the release already happened (Windows) or there was no pointer (the keyboard Menu key / Shift+F10), so it opens at once. An earlier arm-then-wait design never opened on Windows' first click and left the arm set, so the NEXT click opened a stale menu: alternate clicks worked. An arm never outlives its press (a window pointerup clears one the target never saw). A macOS Ctrl+click is a context click on the PRIMARY button: it opens on that button's release, and the marquee / pan its pointerdown armed is dropped, because that gesture's release deselects and deselecting closes the menu. The same rule covers **touch long-press on the empty canvas** (iPhone / iPad): the hold claims the press, so the marquee / pan the finger's pointerdown started is dropped when the menu opens; otherwise lifting the finger read as a sub-4px click, deselected, and closed the menu it had just opened (it flashed open and vanished on release). A render fault inside the tab / canvas menu closes the menu, not the editor (`MenuErrorBoundary`): the editor has no app-level error boundary, so without it a throwing menu would unmount the whole page. The secondary button does NOTHING else: it never selects, never starts a drag, and never dismisses an open menu (nothing listens for the `contextmenu` EVENT any more: it fires on press on X11, and an element’s `stopPropagation` cannot stop a document-level listener because Next’s App Router hydrates on `document`, making React’s own listeners siblings of it). Right-clicking a DIFFERENT element re-opens the menu properly: it is keyed on its target, so it remounts and animates in at the new anchor instead of sliding across fully-formed (and because the target only changes on the RELEASE, that entrance never plays under a held button). Right-clicking the element that already owns the menu, at the same anchor, is a no-op: the same state object is returned so nothing re-renders and the menu simply stays. The anchor must be part of that comparison: `selectElement` retargets an open menu’s `elementId` in place (keeping the old x / y) and runs first, so an id-only check strands the menu at the previous element’s position; selection (and so the popover) is a LEFT click’s job, and a right press whose release will re-open the same menu must not tear it down in between. The release deliberately keeps propagating: gestures end on a window pointerup, and React dispatches from the root container, so stopping it there strands the drag and the element follows a cursor with no button down. A left click also CLOSES an open menu (the click that selects is the click that dismisses), so the popover comes straight back: the menu’s long-press grace window is measured from mount, not from each effect run, or a re-render would keep renewing its immunity to the very click meant to dismiss it. That window guards ONE gesture: a touch long-press, which opens the menu under a finger that is still down, so dismissal listens on `pointerdown` (which carries `pointerType`) in the CAPTURE phase: a mouse dismisses instantly even mid-animation, touch keeps its grace, and an element’s own `stopPropagation` can’t swallow the event first.

**Canvas menu: Paste.** Right-clicking empty canvas puts **Paste** at the top of the menu, above the accordions: that right-click is overwhelmingly “put the thing I copied HERE”, so it should not be folded inside a category. With an empty buffer the row stays PUT and greys out (`aria-disabled`): a menu that changes shape with state the user can’t see is a menu they have to relearn each time. It reports the in-app buffer; a copy from another window still pastes with Cmd+V. The tab's ⋯ menu, which is otherwise the same menu, carries Paste as an icon in its quick-action toolbar instead: there it is one tab verb among several, while on the canvas it is the reason for the click. (#88 moved it into the toolbar for both; as an unlabelled icon on the canvas it read as missing, so the canvas got its row back on 2026-09-26.)

**Context menu while editing.** Entering text-edit mode on a boxed element (shape / text) also **auto-opens the element's context menu beside the element** (the standard `elementMenuAnchor` top-right position, desktop viewports only; on mobile the keyboard + menu would fight for space), so whole-element styling (Style presets, Colours, Font / Size / Padding, Animation) stays one click away **without leaving the editor**. The pieces that make this survivable: the editing session `preventDefault`s mousedown on menu controls (a document-level capture listener scoped to `[data-context-menu]` / `[data-menu-flyout]`, excluding form inputs) so clicking them never blurs the editor or drops the text selection; the editor's blur guard also ignores focus landing inside the menu (the colour input and opacity slider legitimately take focus); and the menu's outside-click dismiss ignores clicks inside the editing session (`[data-rich-text-session]`: the editor + its floating toolbar), so clicking back into the text to move the caret doesn't close the menu. The menu closes automatically when editing ends (commit or Escape; Escape also closes it via its own listener). While the target is in edit mode its label is still uncommitted (text commits on blur), so the label-gated **Text** categories (Typography / Alignment / Markers) treat "being edited" as having text: a fresh shape's menu must offer the text options for the words being typed, not hide them because the committed label is still empty. Arrow labels and table cells keep their plain editors and don't auto-open a menu. **Sticky notes opt out too**: a sticky's double-click means "type a note", and a menu popping open beside every note reads as noise; right-click / long-press still open the element menu deliberately.

**Saved trimmed.** A label is saved without whitespace at either end: leading and trailing newlines, blank lines and spaces are dropped on commit (`trimLabel`), its formatting runs sliced to match, so neither the label nor its editor shows a dangling line. Blank lines and spaces inside stay. An arrow label left blank has no label.

**Runs-as-delta model.** Per-range formatting is stored as `richText?: TextRun[]` on the element: each run is a slice of text plus only the attributes that **differ** from the whole-element `text*` fields:

```ts
type TextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg'; // per-run size; no 'scale'. Renders but has no setter UI today.
  color?: string; // hex
};
```

**Right-click while editing:** with the label editor open, right-clicking the element surfaces the browser's **native text context menu** (cut / copy / paste / select all) so it acts on the text being edited. The handler stops propagation so the canvas's own right-click doesn't hijack it into the tab / element menu, but deliberately does not `preventDefault`, so the native menu still opens.

**Extra-small runs.** A run's `size` has one step below the element presets: `xs`, drawn at 10 px on every
label scale (`RUN_XS_PX` in `../packages/model-core/src/label-font.ts`), where `sm` is 14 px on a
single-line label, 12 px on a multi-line one and 11 px in a note. It exists for imported text that
reads smaller than any preset (a draw.io subtitle at 8 px, [draw.io import](../020-import-export/drawio-import.md));
no control sets it today, and the element-level text size (Quick Style Panel, the Text category) stays
`sm` / `md` / `lg` / `scale`. An `xs` run keeps the label's own text colour, so it meets the same
contrast as the rest of the label (4.5:1 against its fill, the normal-text bar, which applies at every
size below large text). The canvas, the SVG export and the PNG and PDF exports drawn from it render it
at the same 10 px.

An unset run attribute **inherits** the element field (`run.bold ?? el.textBold`, `run.color ?? el.textColor`, `run.size ?? el.textSize`), so the existing whole-element controls keep working as the base layer untouched, and an explicit per-range override wins over a later whole-element toggle. `element.label` is always kept equal to the runs' concatenated plain text, so search, auto-rename, markdown export, and every legacy reader work unchanged. When `richText` is absent (or a single override-free run) the label renders via the legacy whole-element path; applying any per-run override opts the label out of `scale` SVG auto-fit into fixed-px rendering (mixing per-run sizes with whole-element auto-fit is contradictory). The pure runs algebra (`runsPlainText` / `normalizeRuns` / `applyFormatToRange` / `toggleFormatInRange`) lives in `../packages/model-core/src/rich-text.ts`; the DOM ↔ offset mapping in `../packages/workbench/src/components/label-editor/rich-text-dom.ts`. The field is additive + optional, so it syncs to peers + persists with no backend change, and visual exports (PNG / SVG) render the runs span-by-span on one baseline.

## Quick text drop

**Gone from livehuddle** (2026-11-27, [The Write category](../002-project-scope/not-in-livehuddle.md#the-write-category)): a Space holds no text element, so **double-clicking the empty canvas** with a mouse, a trackpad or a pen makes nothing. It used to drop a text element at the click point, already editing. A finger's double-tap still zooms ([Double-tap to zoom](#double-tap-to-zoom)).

## Double-tap to zoom

**A finger's double-tap on the empty canvas zooms in on the tapped spot**, and the next one fits the whole tab back into view: on a phone or an iPad the canvas is usually shown small, a stray text box was rarely what a double-tap meant, and a finger has no wheel to zoom with.

- **What decides it is the pointer that pressed**, not the device: a finger (`pointerType` `touch`) zooms; a mouse's, a trackpad's or a pen's double-click on the empty canvas does nothing, and a touch-screen laptop's finger zooms.
- **Anywhere on the empty canvas**: the content layer is scaled with the zoom, so on a zoomed-out phone most of the empty canvas is the surface around it (`<main>`), and a double-tap there zooms too. Off a page, where a double-click makes nothing, a double-tap still zooms. In Avatar mode, which gives every press on the surface its own meaning, the surface does not zoom.
- **The view glides** (`glideViewport`, eased over `VIEW_GLIDE_MS`; at once under reduced motion) so the tapped point lands in the **middle of the canvas** at the new zoom.
- **The new zoom** is twice the current one, and never less than **100%**, so one double-tap on a phone's zoomed-out view lands at a readable size; capped at `ZOOM_MAX` (500%). At the cap, the double-tap only centres the spot.
- **In, then out to the whole tab**: a double-tap never zooms in twice running. After a double-tap has zoomed in (on the canvas or on a small element, below), the next double-tap on the empty canvas **fits the whole tab** into view instead, the same view as Fit to Screen, gliding there; the one after zooms in again on its spot. So a person can double-tap out to the overview, then double-tap where they want to go. If they have pinched back out to the whole-tab view or wider since, there is nothing to fit, and the double-tap zooms in. A new tab starts afresh.
- **A small element is shown first, then edited**: a double-tap on an element that is too small on the screen to work on **frames it** instead of opening its editor (or its picker or dialog), gliding so the element sits in the middle of the canvas at a zoom that shows it whole. A second double-tap on it then edits it as usual. An element is too small when the canvas is below **100%** and the element's on-screen box is under **44 px** (a fingertip, [Touch targets](../004-interface-design/touch-targets.md)) on its shorter side. The framing zoom fits the element with the Fit to Screen padding, no less than **100%** (so the next double-tap always edits) and no more than **200%** (a tiny sticker does not fill the screen); never below the zoom already on screen. It counts as a double-tap zoom-in for the rule above. A mouse, a trackpad and a pen edit at once, as before. The canvas catches the double-tap's second press ahead of the element's own handling, so it holds for every element and every part of one (its selection handles, an arrow's line), and a double-tap inside an editor that is already open stays the editor's, to select a word (`../packages/workbench/src/lib/double-tap-zoom.ts`, `../packages/workbench/src/hooks/canvas/useSmallElementDoubleTap.ts`).
- **Everything else that already owns a double-tap keeps it**: a double-tap on an element big enough to work on edits it, and a polygon being drawn finishes. Only a double-tap that would have dropped text zooms.
- **Every share role zooms**: it only moves this person's view, so a Viewer and a Participant (who could never drop text) zoom as an Editor does.
- Counted as `Canvas` `Zoomed` in telemetry, beside the zoom buttons' `In` and `Out`: `DoubleTap` for a zoom in on the canvas, `DoubleTapElement` for framing a small element, `DoubleTapFit` for the whole-tab fit.

## Auto-select on add

Every palette `Add ...` button auto-selects the newly created element. The selection popover appears immediately, and the element's right-click context menu is one click away, ready for the next action.

## Editor header

The editor header carries three things:

- The `livehuddle` brand mark (left), accent-coloured from the active tab's theme stroke.
- The **document title** (centre). Defaults to `Untitled document`. Click to rename in place: the title becomes a text input with the current name pre-selected. **Enter** commits, **Escape** cancels, **blur** commits. Empty value reverts to the previous name. A small **Private** or **Shared** badge sits immediately to the right of the title and surfaces the current sharing state.
- The **Share button** (right). Visible only to the document owner; visitors arriving via a share link can't toggle sharing on their host's document. Opens the share dialog (manage links, roles).

The document title persists via the api worker (`apiSaveDocumentMeta`). Per-tab names live on each `Tab` and are edited from the tab bar (see [Tabs](#tabs)).

Rename and Delete for the **current** document live in the Explorer panel's "Current Canvas" row, not in the header; the header stays a thin chrome strip. Other participants render as cursors + selection rings on the canvas itself (see [11-api.md → Durable Object room](../015-api/api.md)), not in the header.

## Tabs

The tab bar sits at the bottom of the editor. Each tab represents one canvas with its own elements and background pattern.

### Selecting & adding

- Click a tab to switch to it. Switching clears element selection, edit mode, and any active picker, AND **fit-to-screens** the new tab's content on load (so the user lands centred on whatever's there, not wherever the previous tab left the viewport). A fit pads the content by at least the Palette strip's reach into the canvas on every side (`topChromeInset`, a whole even number of px), so nothing lands under the strip or the bottom chrome and the content stays centred on whole pixels. Subsequent edits on the same tab don't re-fit, the first element on an empty tab included; the gate is per tab id.
- The **+** button at the right of the bar adds a fresh empty tab and switches to it. The new tab is **seeded from the active tab's visual context**: theme id, canvas backdrop (`backgroundColor`, `backgroundPattern`, `backgroundOpacity`, `patternColor`), font, and default text size all carry over, so a user mid-diagram doesn't land on a brand-default canvas. It opens in Workshop on Start a Space ([Editor modes](../007-editor/editor-modes.md#where-the-mode-lives)). Each tab stays independently styleable after creation (restyling the new tab never affects the source). The seed survives the new tab's template picker too: picking a template under the unchanged theme keeps the inherited backdrop (see [Templates](#templates)), and Skip leaves it untouched.

### Tab styling

A tab takes its colour from its tab's theme ([How a tab looks](../007-editor/editor-app.md#how-a-tab-looks)):

- The open tab's name uses `getTheme(tab.theme).elementStroke` (the brand sky for themes that set no stroke), made legible (AA) on the open tab's white (slate-800 in dark) card. The other tabs keep neutral ink, whatever their theme.
- Per-tab **participant avatars** stack to the right of the name: one circle per remote participant whose `tab-focus` op points at this tab. Lets the user see at a glance who's working where.

### Renaming

A tab can be renamed in two ways:

- **Double-click the active tab's name** → inline input (Enter commits, Escape cancels, blur commits).
- **Tab menu → Rename** (see below).

### Tab menu (ellipsis)

The active tab carries a **`⋯` ellipsis button** to the right of its name. Clicking opens a small floating menu (right-clicking any tab opens the same menu, suppressing the browser's default context menu and switching to that tab first if it isn't active so the menu's actions operate on the tab the user pointed at). A **quick-action toolbar** (Rename / Duplicate / Paste / Delete) sits at the top, with a `MenuGroupSeparator` directly beneath it (Paste is greyed, not hidden, when the buffer is empty; opened from an empty-canvas right-click, the toolbar drops its Paste icon and the menu leads with a labelled Paste row instead, see "Canvas menu: Paste"); below it **no categories**: the rest are full-width rows (`MenuActionRow`), with a `MenuGroupSeparator` between related groups: **Organise in Tab Folder** / **Add to Another Space** (where the tab lives), then **Import** / **Export** / **Clear** (what is on it), then the **mode rows** (Diagram, Draw and Workshop with their descriptions, the current one marked; where a mode choice is offered, [Editor modes](../007-editor/editor-modes.md)). The menu is short enough to show everything: it once grouped these into Organise, Content, Mode and Cleanup categories, and later carried the session tools; the Cleanup tidiers moved to the command palette ([Layout cleanup](layout-cleanup.md)) and the session tools to the bottom bar's [Session strip](../012-collaboration/session-tools.md#the-session-strip). There is no Look & Feel or Font category: the theme, canvas background and font live in the Tab Style dialog ([Canvas + Theme dialog](../011-theme/canvas-and-theme-dialog.md)), reached from the Theme & canvas dock button. The same menu, scoped to the active tab, is what the **empty-canvas right-click** opens, so the tab and canvas menus are identical. A right-click manages the tab as well as the canvas. Actions:

- **Rename**: enters inline rename mode.
- **Duplicate**: creates a copy of the tab (same elements, same pattern, name suffixed with " copy") inserted directly after the source, and switches to it.
- **Clear content**: wipes every element from the tab at once, in one undoable commit, and a toast ("Reset the canvas.") offers Undo, which puts every element back on that tab while keeping what anyone added since ([Undo, not confirm](../../../../liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md)). Disabled when the tab is already empty.
- **Add to another document**: submenu listing every other document the participant owns. Picking one copies the tab into that document under fresh ids (the source tab stays put; each document holds its own content, so later edits on either side stay on that side, see [Tab ↔ document many-to-many](../006-document/tab-document-many-to-many.md)).
- **Delete**: removes the tab and falls back to a neighbouring tab. Disabled when only one tab remains.

The menu renders through a **portal** to `document.body` so it isn't clipped by the tab bar's horizontal scroll. It positions itself from the ellipsis button's bounding rect (tab surface) or at the cursor / footer-button point (canvas surface), clamping back on-screen at every viewport edge.

**Closing.** The menu closes like every other menu: on Escape, on a primary press anywhere outside it (the canvas included, though the canvas stops its own pointer events), on a wheel scroll outside it, and when the window loses focus. All of it is one shared hook, `useMenuDismiss` (`packages/workbench/src/hooks/ui/useMenuDismiss.ts`): the press is heard on `pointerdown` in the capture phase, before the canvas can stop it, so a click on the canvas both dismisses the menu and does what it would have done. A press inside the menu, on the tab that opened it, or on a flyout, confirm popover or tour popover it opened never closes it; nor does a right press (its release re-opens the menu where it lands), nor a finger lifting within the first 400ms of the long press that opened it. Scrolling means the wheel, not the `scroll` event: the tab strip scrolls itself smoothly to reveal a tab just right-clicked, which would close the menu the moment it opened.

### Reordering

Tabs are **draggable** via the native HTML5 drag API. Dragging a tab over another shows a ring around the drop target; releasing reorders the source to the target's position.

## Element links

Any element can carry a **link**: to another **tab**, another **document**, or an **external URL** (`ElementLink` kinds `tab` / `document` / `element` / `url`). Clicking the link jumps to the tab, opens the document, or opens the URL in a new tab (`noopener`).

### Setting a link

- Right-click an element → **Link Element** (or **Edit link** when one exists) opens the shared **LinkPickerDialog**: a centred modal styled like the import / export dialogs.
- The dialog has three modes: **Tab** (lists every tab), **Document** (lists the user's other documents), and **External URL** (a text field; a bare host gets `https://` prepended). A **Remove link** action shows when a link is already set.

The Link button is brand-tinted when the selected element has a link.

### Visual indicator

A linked boxed element shows a chain glyph among its [element indicators](element-indicators.md) (inside its top-right corner by default). The glyph:

- Scales with the canvas zoom and hides below 40% zoom, like every indicator.
- **On click**, follows the link: a tab/element link switches tab (`setActiveId`, clearing selection + edit/mode state), a document link opens that document, a url link opens the address in a new tab.
- Stops propagation so it doesn't trigger element select / drag.

A **linked table cell** shows the same chain glyph in the cell's top-right corner; clicking it follows the link (in view and edit sessions) without selecting / editing the cell.

Arrows can also carry a link but don't show a visible badge yet (no obvious place to put one); future iteration may put a badge at the arrow's midpoint.

### Data model

```ts
type ElementLink =
  { kind: 'tab'; tabId: TabId } | { kind: 'element'; tabId: TabId; elementId: ElementId };
```

The UI exposes the `'tab'`, `'document'`, and `'url'` kinds (via the LinkPickerDialog's Tab / Document / External URL modes). The `'element'` kind is in the model so future iterations can "jump and focus a specific element" without a schema change.

### Multi-selection behaviour

Setting or clearing a link applies to **all members of the current selection** (consistent with other per-element ops). Each linked member shows its own badge.

## Tooltips and hover cards

Every palette tile and selection-popover button carries a hint, as defined in
[Tooltips, hover cards and popovers](../004-interface-design/tooltips-hover-cards-popovers.md):

- A tile with a **caption** carries a **Tooltip** with its full name, after a 500 ms hover or at once on
  keyboard focus. The caption may be shortened; the tooltip never is.
- A caption-less tile or icon button that needs explaining carries a **hover card**: the bold name
  over one sentence saying what the action does.
- The icon picker's glyph gallery carries a **Tooltip** only: a hover card on each of
  ~60 glyphs is noise, and the name is all a glyph needs.

```tsx
<HoverCard title="Add Square" description="Drop a new square shape on the canvas.">
  <button aria-label="Add Square">…</button>
</HoverCard>

<Tooltip label="Rectangle">
  <button aria-label="Rectangle">…</button>
</Tooltip>
```

`aria-label` continues to serve screen readers, and a tooltip says the same words.

## Labels

A shape can carry an inline **text label**.

- **Double-click a shape** to enter label-edit mode. The shape's centre becomes an editable input.
- With a single element selected, **press Space** for the same effect (keyboard equivalent of the double-click). Multi-selection Space falls through to the canvas pan modifier (see Move) since there's no obvious single label to edit; held Space + drag stays the pan modifier in every selection state.
- **Type-to-edit:** with a single label-bearing element selected (not yet editing), pressing any **printable character** (a letter, digit, or punctuation; Space is excluded so it stays the pan/edit modifier) opens the label editor seeded with that character, **replacing** the existing label. This intentionally wins over the single-key tool / add shortcuts (`R`/`O`/`D`/`T`/`N`/`A`/`I`/`F`, `S`/`P`/`L`) when an element is selected: a user who selects a shape and starts typing expects to edit its text, not to drop a new element. The shortcuts still fire when nothing (or a multi-selection) is selected. Read-only (view-role) sessions never type-to-edit, so viewers keep the tool shortcuts. Non-labelable selections (image, freehand) fall through to the shortcuts unchanged.
- Type to set or change the label.
- **Enter** inserts a newline (labels are multi-line). **Commit** by clicking outside / blurring, or with **Escape**.
- **Escape keeps what you typed.** Escape is how people finish typing on a canvas, so it commits and leaves, as a
  click away does, on every canvas text editor: shape, text and sticky labels, connector labels, and table
  cells.
  Undo takes the text back. An empty text box that hugs its text still goes, as on a click away. Inputs outside the
  canvas (the document title, tab renames, dialogs) keep Escape as cancel.
- The label's size is its **Text Size** ([Fonts](../004-interface-design/fonts.md#text-size)): an exact px, seeded from the tab's default size (Small on a new document), or **Scale**. At a px the label wraps at the shape's width and keeps its size, so a label longer than the shape has room for runs past its edges and is clipped there (a word too long for one line breaks between letters). **Scale** fits it instead: the text is rendered inside an SVG whose `viewBox` is set to the text's measured bounds, with `preserveAspectRatio="xMidYMid meet"`, so it scales uniformly to fill the shape: bigger shapes get bigger text, longer labels shrink to fit.
- During edit, selection handles and the popover are hidden so they don't get in the way.
- Empty labels are valid (nothing is rendered).
- Labels are **multi-line** for shapes, text, and sticky notes: Enter inserts a newline and the renderers (auto-fit SVG `tspan`s / wrapping div) lay the lines out.
- Label data lives on the element: `label?: string`.
- **Right-to-left text reads right to left.** Each line of a label takes its direction from its own first letter
  (`unicode-bidi: plaintext` on the label's text, `dir="auto"` on its editors), so Arabic or Hebrew keeps its
  closing punctuation at the end it belongs: "مرحبا بالعالم!" ends with "!" at its left, not stranded on the right as
  under the page's left-to-right default. A line in English beside it stays left to right. Alignment is unchanged
  (a label's Left, Centre and Right are where the user put them). This holds in shapes, text, sticky notes, tables,
  arrow labels and the inline line editors, and while editing. A label's editor lays each line out as its own
  isolated run in that line's direction when its lines could read differently (right-to-left letters and more than
  one line), and the whole text as one isolated run in the direction of its first letter otherwise: both draw the
  same as line by line and keep a keystroke in a long text light (the shared label editor,
  liveworkspace/docs/specs/011-workbench/label-editor.md). Exports do the same: an SVG `<text>` has one
  direction, so an exported line holding right-to-left letters is wrapped in a First Strong Isolate (U+2068 … U+2069,
  `svg-bidi.ts` in `@livehuddle/document`), and any other line is written exactly as before.

### Edit vs modes

- **The Format tool blocks double-click edit**: while it is in hand, clicks arm and paint. Leaving the tool restores double-click edit.

## Locking

livehuddle has no element or tab lock ([Element and Tab Locking](../002-project-scope/not-in-livehuddle.md#element-and-tab-locking)): every element moves, resizes, rotates, labels and deletes as its share role allows, and so does every tab. A stored `locked: true` on an element or a tab is dropped on read (`dropRetiredLocks`), so it loads and saves unlocked.

## Move

- **Press-and-drag a shape** to move it.
- The press both selects the shape and starts the move in one gesture; on release, the shape stays at its new position.
- The shape follows the cursor delta from where the drag began. During the drag, **edge-alignment snap** nudges the candidate position so its left / centre-x / right edges line up with any other element's left / centre-x / right edges within `ALIGN_SNAP_THRESHOLD` (6 canvas px); same for top / centre-y / bottom on the Y axis. The smallest available delta on each axis wins; the elements being dragged are excluded as snap targets so a group drag doesn't snap to itself. See `snapToAlignment` in `packages/document` for the helper.
- **Equal-spacing (distribution) snap** runs alongside edge-alignment: when the dragged element would sit at an equal distance _between_ two neighbours, or one gap _beyond_ a pair that already share a gap (so three elements end up evenly spread), it snaps so the gaps are exactly equal, fixing the "close but never exact" spacing problem. Each axis only considers neighbours that overlap the dragged element on the perpendicular axis (a horizontal row for X-spacing, a vertical column for Y), and edge-alignment wins an axis when both fall in range. Spacing is also **consistent across axes**: when the dragged element sits directly below / above a neighbour (or beside it), the gap to that neighbour also snaps to the gap the neighbour already keeps with its nearest neighbour on the _other_ axis. So with two boxes side by side 100px apart, a third dragged under either one snaps 100px below it. Only the neighbour the dragged element faces lends its gaps (not every gap on the canvas), which keeps the snap predictable on a busy board. See `distributionSnap` in `packages/document`.
- Shapes can be placed anywhere on the canvas, including overlapping each other. No bounds.
- **Keyboard nudging**: with a selection (single or multi), the **arrow keys** move it by **1 px** per press, or **10 px** with **Shift** held. Boxed elements shift their `x`/`y`; free arrow endpoints shift their `from`/`to`; pinned arrow ends follow their anchored element and (when the `autoRebindArrows` preference is on, see [User preferences](../007-editor/user-preferences.md)) run the auto-rebind (`rebindArrowAnchorsAfterMove`, [Arrow anchors and auto-rebind](arrow-anchors.md)), exactly as a drag-move does. A run of nudges coalesces into a **single undo step**: the first press takes a history checkpoint, subsequent presses `tick` the present without pushing history, and the burst closes after a short idle. Suppressed while editing a label or with focus in a text input; view-role sessions don't nudge. Telemetry: `track('Element', 'Changed', 'Nudge')` once per burst.

## Resize

When a shape is selected, **four corner handles** (NW, NE, SW, SE) appear as small white squares with a brand-600 border, and **four edge handles** (N, E, S, W) as short bars on the edge midpoints. A multi-selection shows the four corner handles on its union box, no edge handles. Fixed-size elements show none, and a table shows no edge handles.

- **The handles are always on top.** Corner and edge handles (single and union), and the rest of a
  selection's grips, draw above every element on the board, whatever the selected element's place in
  the stacking order, rotation, opacity or animation, so no handle is ever hidden or
  unreachable behind another element. The element's own content stays where it is in the stacking
  order: only the handles rise.
- **Press-and-drag a handle** to resize the shape.
- The corner opposite a corner handle stays anchored; the dragged corner follows the cursor. An edge handle moves its own edge and, unconstrained, resizes that axis only.
- **Minimum size is 20×20** to keep shapes pickable. A constrained resize stops where the shorter side reaches 20, so the ratio survives; a side that began thinner than 20 (a straight pen stroke) never shrinks further under the constraint.
- Free-form by default; the element's **Lock Aspect Ratio** toggle ([Aspect ratio lock](#aspect-ratio-lock)) constrains the W:H ratio from every handle while a resize is in progress. Circles and diamonds are not locked by default: dragging one freely makes an ellipse or a rhombus, and Shift keeps it round. **Holding Shift during the drag** is the standard one-off constrain modifier (Figma / Photoshop convention): the active drag honours the shape's start ratio without flipping the persistent toggle. Locked shapes stay locked regardless of Shift; the modifier is additive, not a toggle.
- **Shift keeps the aspect ratio everywhere.** It is one rule, with no exceptions by element or tab: every resize of a boxed element (shapes, notes, text boxes, images, tables, freehand and marker strokes, paths, web components, every other boxed kind) and of a multi-selection (the union box scales uniformly, every member with it), on every tab, rotated or not, from every resize handle, keeps the width-to-height ratio the element or selection had when the drag began. Pressing or releasing Shift mid-drag takes effect on the next pointer move, without letting go. The anchored corner stays where it is, and snapping still applies, on the axis that leads the constrained size. The same Shift constrains the other way a box is sized by a drag, **draw-to-size** (a square box: a perfect circle, square or diamond).
- Constrained, a corner is led by the axis the pointer has moved further along (in canvas pixels) and an edge handle by its own axis; the other side follows from the ratio. An edge handle keeps the opposite edge where it is and grows the other axis evenly about its centre line.
- **Snap during resize** nudges the active edge to align with neighbour elements' edges / centres AND to match their width or height. Dimension-match means dragging a shape that's 215 px wide near another at 220 px snaps the width to exactly 220, so the user can size siblings to a shared width without pixel-fiddling. Edge-align and dimension-match compete on each axis; the smaller absolute delta wins (so a near-edge alignment beats a near-match dimension when both fall inside the threshold). Degenerate (zero-width / zero-height) elements are excluded as dimension targets. A constrained resize snaps its leading axis only and re-derives the other side from the ratio; a multi-selection resize and a rotated element's resize do not snap. See `snapResizeBounds`.

## Alignment guides

When a move, resize, or **draw-to-size** snap lands an element's edge or centre onto a neighbour's, the canvas draws a **faint guide line** along the shared edge / centre line so the user can see _why_ the element snapped where it did. This makes lining shapes up on a busy canvas much easier: the guide visibly connects the (dragged or being-drawn) element to the neighbour(s) it aligned with. The move / resize guides are derived in `useEditorDrag`; the draw-to-size guides are derived in `CanvasChrome` from the in-progress draw box (whose corners are already snapped) and rendered through the same overlay.

- **Derivation is post-snap and decoupled from the snap math.** After the snapped bounds are computed (move or single-element resize), `alignmentGuides` in `packages/document` re-scans the other elements and reports every candidate line (left / centre-x / right on the X axis, top / centre-y / bottom on the Y axis) that now coincides with a neighbour's line within a tight epsilon (0.5 px). Because it keys off the _already-snapped_ position, a guide only appears when there is a genuine alignment, i.e. exactly when a snap is in effect; free dragging away from everything shows nothing. The dragged elements are excluded as targets so a group drag never guides against itself.
- **One line per coincident axis-line.** A guide is vertical (constant x) when an X-axis line matches, horizontal (constant y) when a Y-axis line matches; more than one of each can show at once (e.g. left edges aligned with one neighbour and centres with another). Guides at the same axis + position are merged.
- **Each guide spans the elements it relates.** The line runs from the minimum to the maximum extent (on the perpendicular axis) across the dragged element plus every neighbour sharing that line, so it bridges the aligned shapes rather than crossing the whole canvas.
- **Theme-suitable + faint.** The guide colour contrasts with the tab's background (dark slate on light themes, light slate on dark themes, via `deriveTextColorForBg`) and renders as a thin, semi-transparent line, so it reads as helper chrome rather than content. It paints on the same fixed overlay layer as the marquee / draw-to-size previews, converting canvas coords to screen coords via the wrapper rect + zoom.
- Guides are transient: they live only for the duration of the drag and clear on release. Multi-element resize doesn't snap (see above), so it shows no guides.
- **Equal-spacing guides** accompany the distribution snap: the matched gap segments render as **pink, tick-capped lines** (distinct from the faint slate alignment lines) so the equal distances read at a glance. A cross-axis match draws both gaps: the new one on the axis being snapped and the neighbour's existing gap on the other axis, so the user sees which spacing it copied. They are reported by `distributionSnap` for the axis it drove (only when edge-alignment didn't already claim it), flow through the same per-drag rAF + value-equality bail-out as the alignment guides (`distGuides` / `sameDistGuides`), respect the same `alignmentGuides` opt-out, and clear on release.
- **A palette drag gets the same help before the drop**: dragging a tile in from the palette snaps to its neighbours and draws the same lines (see [Palette drag ghost + drop preview](../010-palette/palette-drag-ghost.md)), so a dropped element lands aligned instead of landing and then needing a nudge.
- **Opt-out.** The guides are gated on the `alignmentGuides` user preference (defaults to on; see [User preferences](../007-editor/user-preferences.md)), toggled from the Settings dialog's Canvas group. Turning it off suppresses the guide lines only; the snap itself is unchanged. The flag is read through a ref during the drag so flipping it takes effect on the next pointer move.
- **Performance.** Guides are recomputed every pointer move, but the state update is coalesced into a single `requestAnimationFrame` (off the synchronous move/`tick` path) and only lands when the guide set actually changes (`sameGuides` / `sameDistGuides` bail-out), so the dominant no-snap frames cost nothing beyond the move itself.

## Adding elements: tap-to-drop or drag-to-draw

Picking a draw-capable element (shape / text / sticky / image / table / link card / embed / arrow) from the palette arms **one combined add gesture: there is no setting**. The palette entry stashes an intent (shape kind, text, sticky, image, table, link-card, video, or arrow); the next pointer gesture on the canvas resolves it:

- **Tap** (pointer travel under 16 canvas-px in both axes) drops the element centred on the tap point, sized to the element that was selected when you picked the palette entry, so consecutive adds keep a consistent size; else the factory default. Circles + diamonds stay square. That size inheritance is shared with the click-to-drop path via `inheritedSizeFor` (`apps/editor/lib/canvas.ts`); the selection is captured at arm-time because arming clears it.
- **Drag** sizes the box (shape / text / sticky / image / table / link card / embed) to the drag's bounding box with a 16 px floor on each axis. **Both corners snap** to nearby objects: the start corner snaps to neighbour edge / centre lines (a 0×0 point snap via `snapToAlignment`) and the moving corner snaps through `snapResizeBounds` (edges + dimensions) as you drag, so a drawn shape can latch onto a neighbour at both ends rather than landing a pixel off. The start snap is **previewed before you press**: while the gesture is armed, the hovered pointer snaps to a nearby edge / centre and a brand dot + the guide lines mark where the first corner will land, so it can be placed on an alignment intentionally (rather than only snapping if the raw click happened to fall within the halo). The faint **alignment guides** appear while you size it (see [Alignment guides](#alignment-guides)) so you can see which neighbour edges / centres it latched onto. **Hold Shift** to constrain to 1:1 (perfect square / circle); the moving corner then snaps on its leading axis only and the other side follows, so the box stays square.
- The **text** intent drops straight into typing mode on commit (both the tap and the drag paths): the new text box is selected _and_ editing, so the user can type immediately without a second click. This matches the double-click-to-add-text path. Every other intent lands selected-but-not-editing, with its format popover as the next interaction.
- The **arrow** intent treats the drag's start / end as `from` / `to` directly (a line, not a box); a tap drops the default-sized horizontal arrow centred on the click. **Both endpoints snap** to nearby element edge / centre lines (a point snap) as you draw, so the arrow can begin / end on a shape's edge or corner; per-end anchor _pinning_ still happens via the arrow drag-handle flow after creation. While the drag is in flight the canvas draws **the arrow the release would land**, on every tab kind: the same element, dressed in the remembered style, through the same arrow renderer, at its real stroke width, colour, dash and arrowhead, drawn as it lands (selected), so release changes no pixel of it. Under 16 px of travel the gesture is still a tap, so what shows is the default-sized arrow a release would drop.
- A top-of-canvas `ModeBanner` reads "Click to drop or drag to draw …" ("Tap to drop …" on a phone, as the flyout's hint words each pointer), naming a shape as the tile that armed it named it (the palette's Square and Circle), with a Cancel button (Escape cancels too; it sits just under the strip as its tray, [Toolbar layout](../007-editor/toolbar-layout.md#layout-details)); the matching palette button renders pressed (brand-tinted) until release; the cursor is a custom inline-SVG crosshair with a small shape / tool glyph in the lower-right.
- **Image commits open the image picker after placing**: by then the user has already chosen where the image goes and how big it is, which was the whole objection to opening a modal on the older centre-drop path.
- An **embed** (`video` intent) is the one box that doesn't take the dragged rectangle verbatim: it is aspect-locked to 16:9 ([YouTube video element](../009-elements/youtube-video.md)), so the drag **fits 16:9 inside the box you drew** rather than stretching the frame to it. You still choose the position and the scale; the element keeps the ratio it is guaranteed to have.
- **Enter is the keyboard's tap.** While a tile that drops on a tap is armed (every box, line and component; not the pens, the polygon, or the Path and Fill tools), **Enter** drops it at the centre of the visible canvas, exactly as a tap there would: the same size inheritance, selected as it lands. A tile armed from the keyboard (Enter on its tile, or its shortcut letter) otherwise waited for a pointer press the keyboard cannot make, so a keyboard-only user could place nothing. A focused control or a text field keeps its own Enter, and a modified or repeated Enter does nothing.
- While an intent is armed, a pointer-down **starts the draw even when it lands on top of an existing element**: it does not select / drag that element. The canvas intercepts the press in the capture phase (ahead of each element's own pointer-down), so a new element can be drawn over another. Arming already cleared the selection, so there is no selected element to disturb.

**Annotations** are the only palette element with no draw-to-size: a fixed 44×44 marker has no box to size, so they drop straight at the viewport centre via `addBoxed`, which applies the same `inheritedSizeFor` size inheritance. Everything else in the palette draws; see [Placement on add](#placement-on-add) for the rule.

## Freehand and the Shape Pen

Two always-on palette tools in the **Draw** category ([Two pens instead of a pen and a mode](two-pens.md)): the pens are gestural by definition, so neither has a tap-to-drop branch. The third pen, the **Highlighter**, rides the same gesture with the marker recipe ([Highlighter](highlighter.md)). **Freehand** (`P`) keeps the stroke exactly as drawn; the **Shape Pen** (`6`) runs it through recognition on release. Clicking either, or pressing its key, enters a one-shot draw mode for the next canvas drag. Drawing produces a new `FreehandElement` (see [Document structure](../006-document/document-structure.md)) rendered as an inline SVG path inside its bounding box.

- A `ModeBanner` reads "Drag to draw" with a Cancel action; Escape cancels too. The pencil button on the palette renders pressed while a draw is queued.
- The canvas cursor swaps to a diagonal-pencil glyph that mirrors the palette icon.
- During the drag the canvas samples pointer positions and renders a live preview polyline. Throttled with `requestAnimationFrame` so high-DPI / 120 Hz pointers don't push thousands of samples per second.
- On release, the raw point sequence is run through Ramer-Douglas-Peucker simplification (tolerance scales with viewport zoom so the visible jitter is what gets smoothed, not absolute canvas pixels), then converted to a smooth Catmull-Rom cubic-bezier `d` attribute on commit. The result reads as a hand-drawn curve, not a jagged polyline.
- **Auto-close on near-start release**: if the release point is within ~16 canvas px of the start, the path closes (last segment back to the first point) AND the commit sets `closed: true` so the SVG renderer adds `Z` + a fill. This is the "sketch a custom shape" path. Releasing anywhere else commits an open stroke (no fill).
- A stray click (zero drag distance) does NOT commit an element. The pencil is gestural, not a click-to-drop tool.
- Stroke colour follows the tab's theme (`elementStroke`) so a freehand sketch reads as part of the diagram, not as an annotation layer. Closed paths fill with the theme's `elementFill`. Both colours are overridable per element via the Colours accordion, same as any other boxed element.
- The element is a regular boxed element after commit: drag to move, resize handles, format-paint / themes / comments all apply. Points are stored normalised within the bounding box so resize scales the path proportionally.
- Telemetry: `track('Element', 'Added', 'Freehand')` on commit (closed vs open is not split out for now; [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)'s closed vocabulary is by kind only).

### Shape recognition (the Shape Pen)

The **Shape Pen** commit handler runs the simplified polyline through `recogniseShape` (`../packages/model-core/src/recognise-shape.ts`) and, if the score clears the confidence threshold, mints a real shape primitive instead of a `FreehandElement`. Recognised kinds: rectangle (square), circle, diamond, triangle, 5-pointed star, and line (→ arrow). Trapezoid / speech bubble aren't recognised: they're ambiguous or not freehand-drawable, so they stay palette-only.

There is no recognition toggle or stored setting ([Two pens instead of a pen and a mode](two-pens.md)): a mode you could have set on another device would leave whether the next stroke converts with no answer on screen. Recognition is which pen you picked, and the gesture reads the armed intent's `variant` rather than any stored setting.

- Detected kinds: **rectangle / square** (axis-aligned 4-corner outline) → `ShapeElement` with kind `square`; **circle / oval** (closed curve hugging the inscribed ellipse) → `ShapeElement` with kind `circle`; **diamond** (4 corners at bbox edge midpoints) → `ShapeElement` with kind `diamond`; **line** (straight open polyline) → `ArrowElement` with `arrowEnds: 'none'`.
- Heuristics, not template matching: each scorer measures the mean perpendicular distance from every sample to the idealised shape's edges (or to the inscribed-ellipse boundary), so the detector is rotation- and scale-tolerant without per-shape templates.
- Confidence is in [0, 1]; the editor's 0.40 threshold leans hard toward "convert it". Picking the Shape Pen over Freehand is an explicit statement that you want the stroke classified, so false positives are one Cmd-Z away and the other pen is one click away, while false negatives (a wobbly square that stayed a sketch when the user wanted a rectangle) are the more frustrating outcome. Previous values: 0.72 (too strict), 0.55 (still too strict per user feedback).
- Telemetry: a recognised commit emits `Element/Added/<Square|Circle|Diamond|Arrow>` (the dashboard reads as if the user had clicked the palette button); the unrecognised fallback emits `Element/Added/Freehand` as before. No new types in [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md)'s closed vocabulary.

## Out of scope (next iterations)

Items still genuinely out of scope today (most of the original list has shipped; see the Editor section above):

- **Free-angle rotation**: the 45-degree presets ship (see the rotation section above); an arbitrary angle does not.

## Slide Deck

Gone from livehuddle (Work Tracker #423, part 2, [Presentation mode](../012-collaboration/presentation-mode.md)): there is no Present band in the tool dropdown, and no `slide-deck` canvas tool, panel or `tool:slide-deck` command.

## Clipboard

`⌘C` puts the selection on the **OS clipboard**, serialised
(`apps/editor/lib/clipboard-payload.ts`); `⌘V` reads it back, re-mints it through
`duplicateElements` so ids are remapped and pinned arrows re-wired, and
drops the copies 24px offset on the active tab. **A paste lands where the person is looking**: when the copies' usual spot would put their centre outside the view (copied on one tab and pasted on another, or copied on the first slide of a deck and pasted while on the twelfth), they land centred in the middle of the view instead, on whole pixels (`pasteTranslation` in `apps/editor/lib/paste-placement.ts`). A paste at the pointer is unaffected. `⌘X` is the same copy followed
by a delete. So a selection crosses a browser tab, a second window, and a
reload: copy from one document, paste into another.

It was in-app only before: the snapshot lived in React state and the system
clipboard got a sentinel string, written purely to displace a lingering image
that would otherwise shadow every later element paste. That works inside one
editor instance and nowhere else, which is not where "copy this and put it in
that document" happens.

**The payload** is a JSON envelope mirroring the tab export's: a
`livehuddle.elements` `kind` discriminator so we never try to paste another
app's JSON, and a numeric `schemaVersion` so a future break is refused rather
than pasted as nonsense. Text, not a custom MIME type: `writeText` is the one
clipboard write that works from a keydown handler in every browser we support.

**Reading is defensive**, because this is the only place the editor parses a
string it did not write, on every `⌘V`. `parseElementsPayload` never throws and
returns null for anything that isn't ours; it caps bytes before parsing and
element count after (a payload past either cap is refused whole, never pasted
in part), runs every element through `isValidElement` (dropping failures
individually rather than refusing the whole paste), and de-duplicates ids.

**A copy too large for the system clipboard stays in its window.** A selection
past either cap (`MAX_CLIPBOARD_ELEMENTS`, `MAX_CLIPBOARD_BYTES`) would paste cut
short, dropping elements and leaving arrows without ends, so it is never
written. The clipboard gets a small marker naming the copy instead
(`clipboardWriteFor`), and the copy says so: "Copied N elements: too many for
the clipboard, so paste in this window." In that
window a paste of the marker lands the whole in-app buffer, every element and
arrow (a cut of it too, since the buffer is filled before the delete). In
another window the marker pastes nothing and says: "That copy was too big to
leave its window. Paste it there, or copy less." The
marker still displaces a stale image, and anything copied after it replaces it
as usual.

**Identity does not travel.** `commentThread`, `responses` ([Per-participant responses](../012-collaboration/participant-responses.md)) and an
assigned `action` ([Assigned actions](../012-collaboration/assigned-actions.md)) are stripped on the way out, on the OS clipboard and
the in-app buffer alike: a thread is a conversation about the original element,
a vote is cast in a session, and an action is work handed to a person, so
re-attaching any of them to a copy misrepresents it, and a copy can cross
accounts.

**Three sources compete on paste, in order:** a file on the system
clipboard (a picture goes to the image-upload pipeline and lands as an image element,
[Paste and drop](../009-elements/images.md#paste-and-drop); any other file is refused with "The canvas takes pictures,
not other files."), our own
serialised elements, then the in-app buffer. The buffer is kept as a fallback
rather than deleted because clipboard writes are best-effort: `writeText`
rejects when the document isn't focused or permission is denied, and a copy
that silently did nothing is worse than one that still pastes in this window.
Whether that write **landed** is remembered, and it settles the ambiguous case:
foreign text on the clipboard after a successful write means the user copied
something else afterwards, so the stale buffer must NOT paste; after a refused
write, the buffer is the only record of the copy and still does.

**Copied elements pasted into a label being typed in land on the canvas.** Every
label editor pastes plain text, and our payload IS plain text, so without a rule
the JSON envelope would be typed into the element. While a label on the canvas
is open for typing, a capture-phase listener in `useClipboard` recognises the
envelope before the editor sees the paste: typing ends and the elements paste
exactly as if no label were open. Ordinary text still pastes into the label, and
a text field outside the canvas is left alone.

**A middle-click never pastes on the canvas.** Linux browsers paste the primary
selection when the middle button is released, as a `paste` event that looks
exactly like `⌘V`. On the canvas that button pans, so the paste would drop the
in-app buffer (or selected element JSON) at the end of a pan. `useClipboard`
ignores any paste fired in the same task as a middle-button `pointerup`
(`../packages/workbench/src/lib/primary-selection-paste.ts`), for the canvas and label handlers
alike; a text field still takes its primary-selection paste from the browser.

Pasting foreign text as a text element is the obvious next step and is
deliberately not built: it needs the viewport centre in canvas coordinates,
which lives in `Canvas` rather than in the clipboard hook.

## Icon and Text live in Appearance (owner, 2026-11-16)

The element menu's Appearance flyout holds everything about how the element looks: Presets, Colours, Border, Shadow,
Finish, then Icon (a tech icon's size, a line icon's weight, a shape's inline icon) and Text. Neither is a row of its
own in the menu any more. A flyout with one section inside, Tools holding only Mind Map for example, is never a row of
its own: the section stands in the menu in its place, counting through any group of sections a host builds inline.
