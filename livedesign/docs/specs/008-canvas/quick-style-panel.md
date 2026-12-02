# Quick Style bar

Status: **implemented**.

While one or more shapes, arrows, paths and / or text elements are selected, a sidebar docked on the
canvas's left offers the handful of style choices people reach for most: stroke colour, fill, text
colour (for text elements), stroke width, stroke style, text alignment and icon alignment, and a
marker's or the highlighter's colour and width. Every row's choices are in view at once, one press
each. What you choose there (or in the context menu) is remembered for the next shape of the same
kind you draw. On a phone the rows join the page's Appearance sheet instead.

(It was a floating panel on the canvas's left edge, the Quick style panel, then a toolbar beside the
page's title bar with a popover per row, the Quick Style bar, until 2 December 2026. The file keeps its
name so links to it still work, and the code and the setting keep "bar".)

## Why

Styling a shape through the context menu is complete but slow: right-click, open a category, find
the row, pick, close. For the five or six choices made on almost every diagram, that round trip is
most of the work. A surface that is already open when something is selected turns each of them into
one click.

The second half is memory. A diagram usually has a notation: decisions are amber diamonds, services
are blue boxes, async calls are dashed arrows. Today every new shape arrives in the theme default and
has to be restyled by hand, the same way, every time. Remembering the last style per kind lets the
notation carry itself.

## What it is not

There is no right-hand **Editor panel** of per-element settings: it would duplicate the context menu, grow
with every feature, and cover the canvas it is meant to serve. Per-element
formatting lives in the right-click context menus ([Live app](../007-editor/live-app.md),
[Canvas and palette](canvas-and-palette.md)).

The Quick Style bar is deliberately not that panel coming back:

- **The context menu stays the complete home of every setting.** Everything the bar offers is also
  in the menu. The bar never gets a setting the menu does not have (a marker's and the
  highlighter's width excepted, [Highlighter](highlighter.md) "Settings").
- **The bar holds only the most-used choices, in their most-used values.** A row offers three
  options (seven for colours), not the full set; the rest stay one right-click away.
- **A new row must earn its place** by being among the most-used style choices across kinds, and
  must fit the row rhythm below. A setting that is used on one kind, or rarely, belongs in the menu.

The boundary keeps the sidebar to a handful of short rows, small enough to sit beside the canvas
whenever something is selected.

## Where it sits

On a desktop the bar is **a sidebar docked on the canvas's left**, as Contents docks: named Quick Style, opaque,
flush against Contents when Contents is docked down the left (else against the canvas's left edge), from just below
the Toolbar strip down to the canvas's foot, its top-right corner rounded and its right edge bordered as Contents'.
It is as wide as a colour row (its targets, inside 12 px of padding a side); its rows scroll inside it. A panel docked
in the bottom-left corner sits to its right while its lane is kept (below), never under it.

On a model page the **Part panel is this sidebar** ([Model pages](../032-model/model-pages.md) "The Part panel"): the
selected parts' settings take the sidebar's place, look and width, and nothing floats on the right.

- **Every row in view, inline.** One section per row that applies, in the order below, each headed by
  its full name ("Stroke", "Fill", "Text colour", "Stroke width", ...) over its choices: the colour
  rows' swatches, Ink or Transparent, and More colours; the glyph options. A pick applies at once.
  There are no buttons and no popovers on a desktop: the row is the control.
- **Shown while something can be styled.** It appears with a styleable selection (or a marker or the
  Highlighter in hand, for the tool's next stroke) and goes when nothing styleable is selected. A
  selection moving from one styleable thing to another keeps it where it is, its rows changing in
  place.
- **It never moves the canvas, and never covers a page at rest.** The sidebar lies over the canvas's
  left edge, the way Contents and the corner panels do; the canvas itself never shrinks for it. Its lane
  (where it shows, down the canvas's whole height) is kept clear by everything that frames the view,
  whether or not it shows now: Zoom to Fit, a page framed on screen (a press in Contents, a page's label,
  landing) and the view's settle after a pan, zoom or press. Each frames the page centred as ever, then
  moves it right only as far as it would otherwise reach into the lane, to 12 px clear of it: on a wide
  window a few pixels, on a narrow one (1024 px) just the overlap. So a selection appearing or going
  never moves the page, and the page, its title bar and the selection's toolbar sit beside the sidebar,
  not under it. The lane is kept while this person's Quick Style can show at all: not while it is off in
  Settings, in zen, split view or an embed, or for a Viewer, a locked tab or Inspect, where the page
  frames as before. Zoomed in past a page's fit, content can pass under it as it passes under Contents.
  Landing on a tab frames the page again as that chrome loads in around it (the Toolbar strip, Contents,
  the lane), until the first press, wheel or key, so a page never lands under the strip or the lane.
- **The selection's toolbar keeps right of it** down its whole column, 8 px clear, however short the
  sidebar is drawn.
- **Clear of the other chrome.** Below the Toolbar strip and the menu box, its top level with the title
  bar of a page framed below the strip, beside (never over) a
  docked Contents, above the bottom controls and a bottom-left panel. A panel opened from the menu (the
  Explorer) or a tray from the strip lies over it while open.
- **A tool in hand says so.** While the marker and highlighter rows style the tool in hand rather than
  the selection, a line under their heading names it ("In hand: Marker 2", "In hand: Highlighter"),
  so its next stroke is never mistaken for the selection.
- **Motion.** It slides in 8 px from the left as it fades in, within the `micro` budget
  ([Motion](../004-interface-design/motion.md)), and leaves at once; under reduce motion it simply
  appears. A row appearing or going with the selection takes its place at once.
- **Light and dark.** It wears the panels' card in both appearances and follows the panel opacity
  preference (faded at rest, opaque while hovered or focused).
- **No Clear Styles button.** Clear Styles stays in the element's right-click menu (its quick bar
  and Colours category).
- **On a phone, in Appearance.** A phone's title bar has no room for a row of small controls, so there is no bar:
  the rows join the page's **Appearance** sheet instead ([Pages mode](../007-editor/pages-mode.md) "On a phone,
  fewer buttons"), under a hairline and a **Selected Element** heading after the page's own rows (a page with no
  looks of its own, a logo or photo page, gains Appearance for them alone). Each row is its button: its short name,
  a line saying what it changes, and its value as its icon. A press closes Appearance and opens the row's choices in
  a bottom sheet named by the row's full name ("Stroke width"), the same row the desktop sidebar holds, untitled (the
  sheet names it) but keeping a tool's In hand line; a pick applies and the sheet stays for another, a swipe down or
  an outside press closes it. Opening one counts (`UI·Opened·QuickStyle<Button>`). The long-press
  menu still has every choice too.
- **It stands down** while an element or multi-selection context menu is open (two style surfaces at
  once repeat each other), in split view, in zen mode, in embeds, and when edits are blocked (a
  view-only visitor, a locked tab, Inspect). A Participant sees it as an Editor does for what they may
  restyle (`can.recolour`), and not for a selection they may not. A phone's sheet open on it closes as it goes.

### Turning it off

**Settings › Panels › Quick Style › Enable Quick Style Sidebar** (`quickStylePanelEnabled`, its stored
name kept, [User preferences](../007-editor/user-preferences.md)) stops the sidebar appearing, and gives up its lane. Style
memory keeps working from the context menu.

## Sections

Top to bottom in the sidebar, each a row of options under its full name (the spec calls each a
section; the short name in brackets names its row in a phone's Appearance):

| Section (button)                 | Applies to                                         | Options                                      |
| -------------------------------- | -------------------------------------------------- | -------------------------------------------- |
| Marker colour (Marker)           | Marker strokes, or the marker in hand              | Ink and 8 stock colours                      |
| Marker width (Size)              | Marker strokes, or the marker in hand              | Fine / Medium / Bold / Thick / Heavy / Broad |
| Highlighter colour (Highlighter) | Highlights, or the armed Highlighter               | 5 marker colours                             |
| Highlighter width (Thickness)    | Highlights, or the armed Highlighter               | Thin / Medium / Bold                         |
| Stroke (Stroke)                  | Shapes + arrows + paths                            | 7 colours, then Ink                          |
| Background (Fill)                | Shapes + closed paths                              | 7 colours, then Transparent                  |
| Text colour (Text)               | Text elements                                      | 7 colours, then Ink                          |
| Stroke width (Width)             | Shapes + arrows + paths                            | Thin / Medium / Thick                        |
| Stroke style (Line)              | Shapes + paths                                     | Solid / Dashed / Dotted                      |
|                                  | Arrows                                             | Solid / Dashed / Flowing                     |
| Text alignment (Align)           | Shapes with a label it moves (`supportsTextAlign`) | Left / Centre / Right (horizontal)           |
| Icon alignment (Icon)            | Shapes with icon                                   | Before / Above / After the label             |

The Background row is **Fill**: the page's own **Background** is a page setting, and two controls of
one name would read as one. The marker and highlighter rows
are [Drawing tools](../023-draw-mode/drawing-tools.md) "The Quick Style bar" and
[Highlighter](highlighter.md) "Settings"; each width row has its own word (Width, Size,
Thickness), so a selection mixing marker strokes, highlights and shapes never shows two rows of
one name.

**Transparent** ends the Fill row, after its seven colours: the shared no-colour chip (white
crossed by a diagonal), named "Transparent". A press clears the shape's fill to `transparent`
(and its theme binding and colour preset), so what is behind it shows through; it is marked when
every selected shape's fill is transparent. It has no colour to edit, so a right-click on it
opens nothing.

- **Flowing** is a dashed line with the marching-dashes flow animation (`strokeStyle: 'dashed'`,
  `flow: 'dashes'`). So the plain arrow and the animated dashed arrow are each one click, the two
  arrow looks people build most. Solid and Dashed clear any flow.
- **Icon alignment** shows only when a selected shape carries an inline icon. Before / Above / After
  map to `iconPosition` left / above / right. "Below" stays in the context menu: it is the rarest
  arrangement, and a fourth option would break the row rhythm.
- **Text alignment** is the horizontal axis only. Vertical alignment is the less-used half and stays
  in the menu's 3×3 grid. It shows only where it moves something: not on self-drawing kinds (no
  label) and not on kinds with their own face, whose label is a fixed
  title, and not on icons or stickers (a glyph, at most a short caption). One predicate, `supportsTextAlign` in `@livedesign/design`, gates both this bar and the
  context menu's Text Alignment section, so the two can't disagree. The bar also waits for words:
  a shape whose label is empty (or only whitespace) shows no Text alignment row, since there is
  nothing to align yet, and the row appears as soon as the shape is given text.
- **Text colour** is the colour row a text element gets. A text element is its words, with no
  border or fill, so its colour is the one choice it has in common with the other rows, and without
  it a text element was the one kind the bar could not dress. The row is for text elements only:
  a shape's label colour travels with its background (see Style memory) and stays in the context
  menu, and offering both would put two rows of colour on every shape.
- A section shows when at least one selected element supports it (a background for a shape that has
  one, a border for a shape that draws one, a label slot for alignment, text colour for a text
  element). Sticky notes, tables, images and the other non-shape elements are not styled by the
  bar; a selection holding only those shows no bar, and a selection mixing them with styled
  elements styles the rest (see Multi-selection).

### Option counts and rhythm

Colours offer seven; every other theme row offers three. So every theme row is one of two
sizes (a colour row, a row of three) rather than an irregular 3-4-5-3-4 set the eye has to
re-measure each time. (Marker width keeps its six named widths in one row, a colour row's width.)
Three is the natural size of each row:

- **Width** drops "none" (removing the border is a different decision from how heavy it is) and
  "extra thick" (rare).
- **Style** drops the niche dash variants (dash-dot, long dash, dash-dot-dot).
- **Horizontal text alignment** is naturally three.
- **Icon alignment** drops "below", the rarest arrangement; a lone row of four would break the rhythm.

A future row may use four or five options only in pairs of equal length.

## Colours

The seven colours are **theme-relative**:

- **First, the theme default**: the colour the theme gives a new shape (or the unpainted ink, on the
  Default scheme, which paints nothing). Picking it writes the theme's own value, exactly like the
  context menu's reset to theme.
- **Then six from the theme's own palette.** A multi-colour theme has six branch colours, and they are
  used as they are: branch strokes for the Stroke row, the matching branch fills for Background. A
  single-accent theme has one hue, so it is spun into six: red, orange, yellow, green, blue and violet,
  each in the accent's own saturation and lightness (clamped so a grey accent still yields colour and
  a near-black one still yields visible strokes). That keeps every row genuinely on-theme (a Sand
  diagram's green is a muted green) while still offering six distinct colours, and it puts the six in
  the same order a multi-colour palette runs, so slot 4 means green everywhere.
- **Then Ink**, on the Stroke and Text colour rows only, the eighth swatch: the same drawing colour on every theme,
  stored by name (`ink`) and drawn in its version for the canvas, named "Ink" (its accessible name
  and tooltip). It is not a theme colour, so it takes no custom colour in its place, and a fill
  has none. Ink is marked when every styled element stores it.
- **Text colours are readable on the canvas.** The Text colour row's first swatch is the theme's
  label colour. Its six are the same hues as the Stroke row (the palette's branch strokes, or the
  six toned hues), each stepped darker (or lighter, on dark paper) until it reads at 4.5:1 against
  the canvas: text is read, not just seen, so it gets the text contrast rather than the 3:1 a
  stroke needs.
- **Backgrounds keep labels readable.** A derived background is a wash of its hue (over white on
  light paper, over the theme's fill on dark paper), thinned until the theme's label colour reads at
  4.5:1 on it. A derived stroke is stepped darker (or lighter, on dark paper) until it reads at 3:1
  against the canvas.
- **Colours follow the theme**, the way [Style presets](../010-palette/style-presets.md) do. Picking
  one of the six stores its **slot** beside the colour (`strokeSwatch` / `fillSwatch` /
  `textSwatch`, 1 to 6). A
  theme change re-derives a bound colour from the new theme's same slot, so a shape on "green" stays
  green in the new theme's tone. Arrows, which otherwise always snap back to the theme stroke on a
  theme change, keep a bound colour the same way. The binding is dropped the moment the colour is set
  any other way (the context menu's pickers, a preset, reset to theme), because the slot no longer
  describes it.
- **Then More colours**, every colour row's last target: a swatch button opening the full colour
  picker ([Colour picker](../004-interface-design/colour-picker.md#quick-style)) with the row's own
  colours as its Theme Palette, the standard colours (strong on Stroke and Text colour, by name; soft
  on Background), the design's Custom colours and **Add a custom colour** (four coloured dots). A pick there styles the selection like any
  hand-picked colour: it binds no slot.
- Every swatch is named by a colour word ("Theme default", "Green", "Deep orange"), never a hex, for
  its tooltip and its accessible name.

## Custom swatches

A theme's six colours are a good start and never the whole story: a brand colour, a status colour
a team already uses, the exact blue of last quarter's deck. Any of the six can be replaced with a
colour of your own.

- **Right-click a swatch** (slots 1 to 6, in any colour row) to open a small popover: the custom
  colour editor ([Colour picker](../004-interface-design/colour-picker.md#picking-a-colour-of-your-own))
  and **Clear override**. **Use** (or Enter in its hex field) saves the colour **into that swatch** and
  closes the popover,
  replacing that slot's theme colour; the swatch is then used like any other. The popover styles
  nothing by itself: choosing the swatch (a left click) is what applies it, so editing the palette
  and styling the selection stay two separate acts.
- **Clear override** puts the slot's theme colour back. Elements already painted with the custom
  colour keep it; the override only ever changed what the swatch offers.
- **Keyboard**: on a focused swatch, **Shift+F10** or the **context-menu key** opens the same
  popover, focus moves into it, and Escape closes it and returns focus to the swatch.
- **Slot 0, the theme default, cannot be overridden.** It is the one-click way back to the theme;
  replacing it would remove that.
- **An overridden swatch is marked**: a small dot in its corner, drawn to contrast with the colour
  underneath. It is **named accurately** for assistive technology and in its tooltip:
  "Custom orange, in place of Green", the custom colour's hue word first, then the theme colour
  it replaces.
- **A custom colour does not follow the theme.** It is yours, so picking it writes the colour
  itself and binds no slot; a theme change leaves it where it is, like any hand-picked colour.
  The slot's theme colour comes back only through Clear override.
- **Style memory** remembers a custom colour like any other colour.

### Where overrides live

An override is **yours, synced, and keyed by theme**: it means "in this theme, this slot is this
colour". It is kept in the synced user preferences ([User preferences](../007-editor/user-preferences.md))
and travels the same way as every synced preference: to your account when signed in, to your guest
identity otherwise, and into this browser's cache either way.

- **Keyed by theme, because the slots are.** Each theme derives its own six colours, so "slot 4" is
  a different colour in Forest than in Ocean. An override is recorded against the theme it was made
  in, and switching theme shows that theme's own slots with whatever overrides you set for it,
  and none from other themes.
- **Per user, not per design.** A palette you build is a working habit that follows you between
  designs and devices. Colours a design should share with everyone who
  opens it come from its [theme](../011-theme/README.md). Keeping overrides per design and per user
  would fragment them further, so the same person would rebuild the same palette in every design.
- **Multi-colour themes** work the same way: their six slots are the branch colours, and an
  override replaces one of them in the bar only. The theme's branch colouring of the diagram is
  untouched.
- **Clear override** removes the entry for that slot in that theme; the swatch shows the colour
  the theme derives for the slot again, and a theme left with no overrides is removed from the
  store. Elements already painted with the custom colour keep it.
- **Limits**, because the whole preferences blob shares the api's 4 KB cap: at most 18 overrides
  per theme (six slots in each of the three colour rows, by construction), at most 8 themes, and at most
  800 bytes in all. Past either limit, the theme edited least recently is dropped first. Colours
  are validated as hex (`#rgb` or `#rrggbb`, stored as lower-case `#rrggbb`); anything else, a slot
  outside 1 to 6, or a theme id over 64 characters is dropped when read, never failing the rest.
- **The Default scheme** is one theme with a light and a dark half; an override set on it applies
  in both appearances.

## Multi-selection

The bar styles every selected shape, arrow, polygon and text element at once, including mixed
kinds: select three arrows, two rectangles and a circle, press green, and all six turn green. Add a
text element to that selection and a Text colour row appears beside the others, styling only it.

**Any mix works.** A selection may hold every kind at once (a whole pasted page:
shapes, lines, arrows, polygons, text boxes, stickies, images, frames). Each row
styles the selected elements it is meaningful for and leaves the rest exactly as they are; the
elements no row fits (stickies, images, frames, tables and the other non-shape kinds) are passed
over, never refused, so they never hide the bar from the rest.

- A section shows when **at least one** selected element supports it, and a choice applies only to
  the elements that do.
- An option is **highlighted** when every supporting element has that value. When they disagree,
  nothing is highlighted: a mixed row claiming one value would be a lie.
- **A colour stored by name** matches no theme swatch, so it marks none; choosing a swatch replaces
  the name with the swatch's colour. It is drawn in its version for the canvas.
- **Stroke style on a mixed selection** of shapes and arrows offers the shape row (Solid / Dashed /
  Dotted): each of those means something for both kinds (arrows draw dotted lines too), whereas
  Flowing means nothing for a shape. Flowing is offered when every style-supporting element is an
  arrow.
- **One undo step** per choice, however many elements it touched.
- Locked elements are left alone; a selection of only locked elements shows no bar.

## Style memory

Changing a quick-style field, through the bar **or** the context menu, remembers it for the next
element of the same kind you draw.

- **Per kind.** Colours, width, style, text alignment and icon alignment are remembered per element
  kind: a circle's carry to the next circle, not to a square. A diagram's notation is per kind (a
  diamond is a decision, a cylinder a store), so remembering across kinds would restyle shapes that
  mean something else. One rule for every field is also the one people can predict.
- **Arrows separately.** Arrows have their own memory, one bucket for all arrows: an arrow has no
  kinds.
- **Text elements separately.** Text elements have one bucket too, holding their text colour.
- **Field by field.** Each field is remembered on its own, as the last value chosen for it on that
  kind. Choosing a background never carries a width you did not choose.
- **The label colour travels with the background.** A context-menu preset can pair a dark background
  with a white label; carrying the background without its label would land unreadable text on the
  next shape. So the label colour is remembered too, and a preset's binding with it, so a remembered
  preset look follows the theme like the preset does.
- **Theme defaults are not memories.** Setting a field back to the theme default forgets it, so a
  remembered "default" never pins one theme's colour onto a tab with another.
- **User-drawn elements only**: a shape or text element placed from the palette (tap, drag-to-size, drag and drop), an
  arrow drawn with the arrow tool, by click-to-connect, from a
  quick-connect plus, or chained with Shift. Paste, duplicate (including quick-connect Duplicate and
  Shift-drag), a forked arrow branch (it takes its trunk's look), templates, import, the MCP server
  and AI never read memory: they carry styles of their own, and applying memory to them would
  silently restyle content the user did not draw.
- **Per design, on this device.** Memory is kept in the browser (`localStorage`), keyed by design. It
  is not synced, not in the design, and not part of [User preferences](../007-editor/user-preferences.md):
  it is a working habit for one design's notation, like the panel placements are a habit for one screen.

## Clear Styles

Not on the bar: it lives in the element's right-click menu (its quick bar,
[Element menu quick bar](element-menu-quick-bar.md)). It resets the selected elements' quick-style
fields to the tab theme's default (stroke, background and label colour, width, style, text
alignment, icon alignment; on an arrow its stroke colour, width, style and flow; on a text element
its text colour; any stock colour stored by name, too) **and** forgets the memory of every kind it
touched, so the next shape of those kinds is the default again. A one-off style stays a one-off:
without the second half, clearing a shape would leave its style waiting in memory for the next one.
One undo step.

## Accessibility

WCAG 2.2 AA.

- The sidebar is a complementary landmark (`aside`) named "Quick Style"; its rows follow in order,
  each one Tab stop, so Tab and Shift+Tab walk from row to row. On a phone each Appearance row is a
  button named by its short name, opening a sheet named by the row's full name, focus moving into the
  row as it opens.
- A row of glyph options (width, style, alignment) is a **radio group** named by its
  section title; each option is a radio with its own accessible name. The arrow keys move between
  options and choose, per the radio-group pattern; Tab moves between rows.
- A **colour row** follows the colour picker's keyboard
  ([Colour picker](../004-interface-design/colour-picker.md#keyboard)): a group named by its section
  title, each swatch a toggle button (`aria-pressed`), one Tab stop, the arrow keys move focus
  (wrapping, More colours included) without choosing, and Enter or Space picks.
- Every icon-only option has an accessible name and a **Tooltip** that repeats it (the name after a
  500 ms hover, at once on keyboard focus, see
  [Tooltips, hover cards and popovers](../004-interface-design/tooltips-hover-cards-popovers.md)).
- Focus is always visible. Every option is a target of at least 24 × 24 px, including the
  compact swatches whose colour draws smaller inside it.
- An overridden swatch says so in its name and tooltip ("Custom orange, in place of Green"), not
  only through its marker. Its popover is a labelled dialog ("Custom colour for Green, Stroke"),
  reached by right-click, Shift+F10 or the context-menu key, and Escape returns focus to the swatch.
- **Section titles are separate from the names**: a row's accessible name does not depend on its
  visible title.
- **Each row shows its title** above it, naming what it changes (a phone's sheet names it instead).
- **No layout shift.** Showing or hiding the sidebar moves nothing on the canvas or the page chrome.
- **Reduced motion**: the sidebar slides and fades in within the `micro` budget
  ([Motion](../004-interface-design/motion.md)), and simply appears under reduce motion.
- **Dark and light** both render correctly. The light look of every existing surface is unchanged.

## Telemetry

Per [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md), each bar choice emits
`Element·Changed` with its own token, distinct from the context menu's, so bar use can be read
against menu use: `QuickStroke`,
`QuickBackground`, `QuickTextColour`, `QuickStrokeWidth`, `QuickStrokeStyle`, `QuickTextAlign`, `QuickIconAlign`, `QuickCorners`, and
`QuickClearStyles` (Clear Styles, from the element menu). On a phone, opening a row's sheet emits
`UI·Opened·QuickStyle<Button>` (`QuickStyleFill`, `QuickStyleMarker`, ...), so the rows people
reach for there can be read too; the desktop sidebar has nothing to open, so its choices alone count. Editing the palette is a setting, not a style change: `UI·Changed·QuickSwatchCustom`
when a swatch is overridden, `UI·Changed·QuickSwatchReset` when an override is cleared, both
counted as Custom Swatches in the dashboard's Look & Feel stack.

## Out of scope

- **Icon pinned to an edge.** A mode where the icon hugs the shape's left, top or right edge while the
  text aligns independently is attractive for cards. It needs an inscribed box per curved and slanted
  outline (circle, diamond, hexagon, cloud) so the icon stays inside the silhouette, which is real
  geometry work per kind. Today the icon and label form one group that text alignment moves together
  (`shape-inline-icon-layout.tsx`); pinning waits until that geometry exists.
- **A selection off every page with no pages on the tab.** Every tab has a page, so there is always
  one to sit on.
- **Styling other non-shape elements** (stickies, tables). They have their own looks and their own menus.
- **A shape's label colour.** It stays in the context menu's Colours category (see Text colour above).

## Help

[Quick Style Bar](/help/canvas/quick-style-panel/) (Canvas).

The Quick Style bar follows the panel opacity preference as the other panels do (data-panel-translucent): faded at
rest, opaque while hovered or focused, always opaque on a touch screen.
