# Article pages

An **article page** is the second kind of page ([Pages](pages-mode.md)
"Page kinds"): a page to **write** on, like a page of a Google Doc or a Word document. Most of it
is text, typed straight onto the page with no text boxes to place or size; tables and a table of
contents are part of the text; pictures, charts and drawings go into the writing from the palette or
the toolbar and sit in it inline or with the text wrapping round them. Writing that runs past the foot
of a page flows onto the next page of the same article, which is added for it, and every page can
carry a header and a footer.

The text here is the page's own, one continuous piece of writing, never elements.

## Domain language

| Term                   | Means                                                                                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **article page**       | A page of kind `article` (`Page.kind`).                                                                                                                     |
| **article**            | One or more article pages in a row, linked by one **flow** id (`Page.flow`), and the writing that flows through them (`ArticleFlow`).                       |
| **lead page**          | An article's first page in the row. Positions inside the article are measured from its top-left corner.                                                     |
| **writing**            | The article's text: its **blocks** in order (`ArticleFlow.blocks`).                                                                                         |
| **block**              | One unit of the writing, with an id (`ArticleBlock`): a paragraph, a list item, a code block, a divider, a page break, a table, a contents block or a zone. |
| **table**              | A block of rows and columns of **cells**, each cell a stretch of runs; its first row may be a **header row**, repeated on every page the table reaches.     |
| **contents**           | A table of contents: a block listing the article's headings with the page each is on (`toc`).                                                               |
| **header**, **footer** | A line of text in the top or bottom margin of every page of an article, with fields for the page number, page count, document name and date.                |
| **run**                | A stretch of a block's text with the same formatting (`ArticleRun`).                                                                                        |
| **zone**               | A block that holds canvas elements instead of text: an **object zone** hugs one object; a **drawing zone** is an area to draw and connect in.               |
| **wrap**               | How a zone sits in the writing: **In Line** (on its own line), **Wrap Left** or **Wrap Right** (the text runs down beside it).                              |
| **article style**      | The article's look (`ArticleFlow.style`): fonts, accent, text size, spacing, heading rules, margins, page numbers.                                          |
| **look**               | A named article style to start from (Clean, Classic, Report, Notebook, Bold).                                                                               |
| **page toolbar**       | The formatting bar at the top of the page being written on.                                                                                                 |
| **footnote**           | A note on a spot in the writing: a raised number in the text (its **reference**, a run's `fn`) and the note at the foot of the page it lands on.            |
| **margin note**        | A comment thread or an action on a stretch of the writing: a marker in the page's right margin beside that text, which carries a `note` mark.               |
| **writer**             | The person whose edit changed the writing's layout; only they write the layout's consequences (zone moves, pages added or removed).                         |

An **article** is named so to keep **document** for what it already means across the app: the
livedocuments file that holds tabs ([Document](../006-document/document.md)). The interface says
**Article** for the kind of page and for the run of pages it writes on ("Duplicate article",
"Article style"); it never calls the writing a document.

## An article

- Pressing **+** and choosing **Article** adds a new article of one page after the last page:
  A4 portrait (or the last page's paper size and orientation when it is A4, US Letter or A3), on
  plain paper, with an empty **Title** and an empty paragraph, the caret in the title, the view
  framing the page.
- **A new article's caret** comes once its writing is on screen, which can be a moment after the
  article is made, so it never takes focus the person has already moved: if, since the article was
  asked for, focus has gone to a control of their choosing (a menu, the Toolbar strip, a panel), the
  title is left alone and focus stays where they put it. Only focus on nothing, on the canvas surface
  (not the panels floating over it), in the writing, or on the control that made the article (or, for
  a menu's item, the button that opened the menu) gives way to the title. A keyboard user who tabs or opens a menu
  while the article comes up keeps their place.
- `Page.flow` names the article a page belongs to; every page of one article carries
  the same flow, and the pages of a flow always sit together in the row, in order. The writing is
  stored once, on the tab: `Tab.articles[flow]` (`ArticleFlow = { blocks, style? }`).
- **Shared by its pages**: size, orientation, background and pattern, and the style. Changing any
  of them from any of its pages' panels changes every page of the article, as one edit.
- **Names**: each page keeps its own name as any page does; the panel's name field names the page.
- A page of an article is never turned into an infographic page, nor the other way round (the
  kind is fixed when a page is made).

## Flowing onto pages

- The writing is laid out down the first page's text area (the page less its margins), then the
  next page's, and so on, **at line granularity**: a paragraph that does not fit at the foot of a
  page breaks between two lines and continues at the top of the next. A zone never splits: one
  that does not fit moves to the next page whole. A heading is never left alone at the foot of a
  page: it moves to the next page with the line after it.
- **More pages as needed**: when the writing reaches past the last page of its article, a page
  is added after it (same size, orientation, background, kind and flow). It is part of the edit
  that made it necessary (one undo step), written by the writer.
- **Fewer pages as it shrinks**: a page at the end of an article that the writing no longer
  reaches, and that has no elements on it, is removed, the same way. An article always keeps at
  least one page.
- **Page break**: a block that ends its page; what follows starts at the top of the next page,
  which is added if needed.
- **Limit**: a tab holds at most **100** pages (`MAX_PAGES`). At the limit no page is
  added: the writing past the last page's foot is cut off at it, and a notice sits at the foot of
  that page, "This tab has reached 100 pages: the writing below this line is hidden", until
  pages are freed. Nothing is lost: the blocks are kept.
- **A table splits between its rows**: a row that does not fit at the foot of a page moves to the next
  page whole, and a table with a header row repeats that row at the top of every page it continues
  on. A header row is never left alone at a page's foot: when the first row under it does not fit
  there, the whole table starts the next page, with or without notes. A row taller than a whole page breaks inside, between its lines. Above a page's footnotes the
  notes' top is the foot (see "Footnotes"). A contents block splits
  between its entries.
- **Page numbers** sit centred in the bottom margin of each page of an article ("2"), in small
  muted type, whenever the style has them (off by default), one page or many, unless the footer
  says something in its centre (see "Headers and footers").
  They are a view, never elements; exports draw them.
- **Footnotes** sit at the foot of the page their reference lands on, the writing ending above them
  (see "Footnotes").

## Blocks

| Block       | Attributes                                                          | Shows as                                                          |
| ----------- | ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `paragraph` | `style`: body, title, subtitle, h1, h2, h3, quote; `align`          | Text in the style's type; quote with an accent bar, italic        |
| `list`      | `list`: bullet, numbered, todo; `level` 0 to 4; `checked` (todo)    | A marker in a gutter, the text after it; level indents 28 px each |
| `code`      | `lang` (optional, a fence's language word; plain text, no runs)     | Monospaced on a tinted panel, lines kept as typed                 |
| `divider`   | none                                                                | A hairline across the text width                                  |
| `pageBreak` | none                                                                | On screen, a dashed line with "Page break"; ends the page         |
| `table`     | `header`; `cols` (each a share of the text width); `rows` of cells  | A grid of cells across the text width, ruled in hairlines         |
| `toc`       | `depth`: 1, 2 or 3 (default 3, Heading 1 to Heading 3)              | "Contents", then one line per heading with its page number        |
| `zone`      | `zone`: object or drawing; `wrap`; `align`; `width`; `height`; `at` | A box the size of the zone, its elements drawn over it            |

- `align`: left (default), centre, right, justify; on paragraphs and list items.
- A run of list items sits a quarter line apart, and its last item keeps a paragraph's space after it, so the
  writing after a list stands as clear of it as the writing before it (on the canvas and in Word).
- `lang`: the language a Markdown fence names (` ```js `), its first word: 1 to 32 letters, digits or `_ + # . -`.
  Kept so the block's Markdown names it again (an import, an agent's write, a paste, then an export or an agent's
  read); anything else is dropped and the block stays code. The article shows no language of its own.
- **Numbered lists** count each level 1, 2, 3 through a run of list items; a bullet or to-do at a
  level restarts that level's count; any other block ends the run. Level 0 counts 1, 2, 3;
  level 1 a, b, c; level 2 i, ii, iii; then repeat. Bullets by level: •, ◦, ▪.
- A **done to-do** is struck through and muted. Pressing its box toggles it, for anyone who may
  edit (one edit); so does ⌘Enter with the caret in it (every selected to-do: ticked, or unticked
  when all already are).
- **Empty blocks** show a faint placeholder to someone writing: the title "Title", a heading
  "Heading 1", a list "List", an empty article's first paragraph after the title "Start
  writing, or press / for blocks". An empty list item keeps its bullet, number or to-do box from
  the moment it exists: its placeholder ("List", or "To-do" for a to-do) sits after the marker,
  where the text will go, whole and never in the marker's place. A ticked empty to-do shows its
  tick and no placeholder. Markers are always the ones a fresh editor would draw, however the writing
  last changed (a collaborator, an undo, the document moved into an account on sign-in), so no
  reload is ever needed to bring them back.
- **Empty headings and header cells are named for a screen reader.** The title is drawn as the page's
  h1 and Heading 1, 2 and 3 as h2, h3 and h4. An empty one carries its placeholder as its accessible
  name ("Title", "Heading 1") to someone writing, and is hidden from a screen reader for anyone who
  only reads, so a blank title never leaves an empty heading. An empty table header cell is named
  "Column header" the same way. The names come from a decoration, so they go as soon as the block holds text. A
  template's headings step down one level at a time, never from the title straight to Heading 2.
- **How much an article holds**: at most **5,000** blocks, a block at most **20,000** characters (a link's
  address and a footnote's text count towards it) and a table cell at most **2,000**. Writing never goes past
  them and is never cut afterwards: a paste that would is refused whole, and typing, Enter or a join that would
  adds nothing; either way a notice says which limit it met ("An article holds at most 5,000 blocks", "A
  paragraph holds at most 20,000 characters", "A table cell holds at most 2,000 characters"), at most once
  every few seconds. A block already past a limit (written before it) can still be shortened.

### Text formatting (runs)

Bold, italic, underline, strikethrough, inline code, superscript, subscript, a **link** (an
http, https or mailto address), a **text colour** and a **highlight** (each a hex colour from the
[colour picker](../004-interface-design/colour-picker.md)), a line break inside a block (Shift+Enter), and a
footnote's reference (see "Footnotes"). Code blocks keep plain text.

## Writing

- **A press on the writing puts the caret there**, at once, in any tool that is not a drawing
  tool; a drag selects text across blocks and pages; double-click selects a word, triple-click a
  block. Text selection spans blocks, lists and pages freely. Typing straight after a press lands at the caret and
  leaves every letter already in the block as it was (`e2e/article-click-type.spec.ts`).
- **The caret stays in sight.** After the writer types or moves the caret (the arrow keys, Page Down, a paste), the
  view pans the least it must to show the caret, as the canvas brings any element into view (`scrollIntoView`), so
  writing that runs onto the next page, below the window or behind a phone's on-screen keyboard (what shows ends 24 px
  above the keyboard), is never written blind; the view is left there, not snapped back onto a page
  ([Pages](pages-mode.md) "The view rests on a page"). A collaborator's writing never
  moves the view, nor does a press, which lands where the caret already shows.
- **Typing**, the arrow keys, Home / End, word jumps (Alt / Ctrl+Arrow), Page Up / Down, Shift to
  extend, the browser's spell check, IME composition, dictation and the system emoji picker all
  work as in any editor. The canvas's own shortcuts (tool keys, Delete for elements, arrow nudges)
  are off while the caret is in the writing.
- **Enter** splits the block: after a heading, the new block is a paragraph; in a list item, a
  new item of the same kind and level (unticked); in a quote, a quote; on an empty list item,
  the level steps out, then at level 0 it becomes a paragraph; on an empty quote, a paragraph.
  **Shift+Enter** is a line break in the block.
- **Backspace** at the start of a block: a list item steps out a level, then becomes a paragraph;
  a quote or heading becomes a paragraph; otherwise it joins the block before (a divider or page
  break before it is removed instead; a zone or a contents block before it is selected, then a second Backspace
  removes it; a table before it takes the caret to the end of its last cell, an empty block going). **Delete** at the end joins the next block in the same way.
- **Tab** / **Shift+Tab** in a list item move it a level in or out; Tab at the start of a
  paragraph makes it a bullet.
- **Markdown as you type**, at the start of a block followed by Space: `#`, `##`, `###` headings;
  `-`, `*` or `+` bullet; `1.` or `1)` numbered; `[]`, `[ ]` or `[x]` to-do; `>` quote. Typed as
  a block's whole text: three backticks a code block; `---`, `***` or `___` a divider, as the third
  character lands. Inline: `**bold**`, `*italic*` or `_italic_`, `~~struck~~`, `` `code` `` as the
  closing mark is typed. Backspace right after a conversion puts the characters back.
- **Keyboard**: ⌘B, ⌘I, ⌘U, ⌘⇧X (strikethrough), ⌘E (inline code), ⌘K (link), ⌘⌥0 (body),
  ⌘⌥1 to ⌘⌥3 (headings), ⌘⌥F (footnote), ⌘⇧7 (numbered), ⌘⇧8 (bullets), ⌘⇧9 (to-do), ⌘⇧L / E / R / J (align left,
  centre, right, justify), ⌘\ (clear formatting), ⌘Enter (tick or untick the to-do at the
  caret), ⌘Z / ⌘⇧Z (undo, redo), ⌘A (all the article's writing), Escape (leave the writing; the caret goes, nothing is selected).
- **Paste**: from a web page or another editor, its headings, lists, quotes, code, links and
  bold / italic / underline / strike are kept, everything else dropped (a list item or quote
  holding paragraphs, as Google Docs writes them, is still that item or quote; Word's list
  paragraphs are list items at their level, its typed markers dropped; Google Docs' checklist
  items are to-dos; a table is a table block, see "Tables"); into an empty block, pasted
  writing that opens with a heading, quote, list item or code takes the block's place, so it keeps
  its kind; Markdown text is read as
  Markdown (headings, lists, to-dos, quotes, code fences, dividers, inline marks, links, and a
  paragraph's, a quote's or a list item's line ending in two spaces or a backslash as a line break); other
  plain text pastes as paragraphs, one per line. A pasted table (from a spreadsheet, a web page,
  Word or Google Docs, or a Markdown pipe table) becomes a table block (see "Tables"). Pasted images go into object zones;
  a picture the clipboard carries beside writing (Excel and Word add one of what was copied) is left, and the writing is
  pasted. A paste of
  canvas elements (copied from a canvas) lands as a drawing zone holding them. A whole Word
  document (from Word or Google Docs) comes in through the tab's Import as an article of its own
  ([Word and PowerPoint import](../020-import-export/office-import.md)).
- **Copying lists**: copied list items keep their list. The rich copy wraps each run of bulleted or numbered items in
  its list, a deeper level in a list inside the item before it, as any web page's list copies, so Google Docs, Word
  or an email pastes bullets and numbers rather than bare lines. Pasted back into an article, each item keeps its own
  kind and level.
- **Links**: ⌘K or the toolbar opens a small field under the selection (address, then Enter).
  Hovering a link with a mouse or pen shows its address with **Open**, **Edit** and **Remove**; ⌘-press opens it in
  a new tab. A finger never opens the card by hovering (a tap's echo is no hover): in a reader's view a tap follows
  the link, and while writing a tap puts the caret in it and opens the card, so a touch screen can still open, edit or
  remove it. However it opened, the card closes on a press outside it and the link, a scroll, Escape, or a change of
  page.
- **The slash menu**: `/` at the start of a block or after a space opens a menu of blocks, filtered
  as you type (names, then keywords), Up / Down to move, Enter or Tab to choose, Escape to close;
  it closes when the caret leaves the `/`. With nothing matching it says so ("No blocks match"
  and what was typed). Entries: **Text**, **Title**, **Subtitle**, **Heading
  1 to 3**, **Bulleted List**, **Numbered List**, **To-Do List**, **Quote**, **Code**,
  **Divider**, **Page Break**, **Table**, **Table of Contents**, **Footnote**, **Image**, **Bar Chart**, **Pie
  Chart**, **Line Chart**, **Drawing**, **Callout**, **Sticky Note**. **Table** puts a table block
  in the text; the palette's table element still places a table freely, as an object zone or loose on
  a page. (An icon comes in from the palette, where one is chosen: dropped or placed on the writing
  it lands as an object zone.) Inside a table cell the slash menu does not open: a cell holds text.
- **Commits**: typing is written to the tab when the writing pauses for **600** ms
  (`ARTICLE_IDLE_COMMIT_MS`), when the caret leaves the writing, before any edit that is not typing
  (a toolbar change, an insert, a zone move) and before an undo. Each commit is one undo step and
  one sync, so a collaborator sees words as they settle. Reloading or closing the page commits what
  is still held first, in the writing and in a footnote's note being typed, so a closed tab loses
  nothing typed.
- **Undo and redo** in the writing are the editor's own (the same history as every edit): ⌘Z
  undoes the last commit, with the caret put back where that edit was.

## The page toolbar

- **Docked**: while the palette's kind is **Article** ([Pages mode](pages-mode.md) "The palette's
  kind", on an article page), the toolbar's controls sit in the Toolbar strip, after the selection
  mode and in place of the category bar, at the strip's sizes, and its menus hang from
  them. Docked it always shows, for someone who may edit: for the article being worked on or
  hovered, else the one last shown, else the tab's first, so the controls stay as the pointer
  leaves a page for the strip. On a phone its controls scroll in the strip's rail. The **Insert**
  menu is the palette's rows (a glyph chip, the name and the slash menu's line for it), headed
  **Objects** (Image, Bar Chart) and **Blocks** (Table, Table of Contents, Footnote, Divider, Page Break, Quote, Code). Under
  any other kind the card below is used.
- **Where**: a card fixed at the top of the page, inside it, centred in the top margin. An article
  page's top margin is never less than 72 px (`ARTICLE_TOP_MIN_PX`), whatever its margins, so at
  100% the first line always starts below the card; zoomed out until the margin is thinner than
  the card, the card shrinks to fit it (to 55%) rather than cover the writing; it never leaves the page: a page
  narrower on screen than the card narrows it (its controls scroll), and it goes from view with
  the page's top. Held at one screen size at any zoom. It never takes focus from the writing.
- **When**: for someone who may edit, never for an article with a locked page, on the page of the article being worked on, from the moment
  its writing takes the caret until a press lands off that article's pages (a press on its paper,
  on its toolbar, menus or zone bar, its label row and cog, its page panel, or an element on it
  keeps it); else on the article page
  under the pointer (a moment's grace after the pointer leaves, so it can cross to the card). A
  control used while hovering acts on the article's own selection and puts the caret back in it.
- **Look**: the Toolbar strip's card exactly (`toolbar-surface.ts`): the same surface, 36 px
  controls, hairline dividers, and the Style menu's trigger in the brand tint of the palette's
  pickers, so it reads as the same product as the panels around it.
- **Controls**, left to right, each with a tooltip naming it and its shortcut, pressed state shown
  (`aria-pressed`); the formats used all the time are buttons, the rest menus:
  - **Style** (a menu, each entry drawn in its own type: Text, Title, Subtitle, Heading 1, Heading
    2, Heading 3, Quote, Code); its button is only as wide as the name it shows, on every screen
    (no fixed width: "Text" leaves no gap after it), and on a phone it names the style short (H1,
    H2, H3, and Bullets, Numbers, To-do for a list), the menu keeping the full names;
  - **Bold**, **Italic**, **Underline**;
  - **Colour** (a menu holding two colour pickers, each under its name on screen (**Text Colour**, then
    **Highlight** below a rule), so their two Theme Palettes read apart,
    [Colour picker](../004-interface-design/colour-picker.md): **Text colour**, led by **Default colour**
    and the article's **Accent**, then the strong standard colours for paper; **Highlight**, led by
    **No highlight**, then the soft standard colours; each with Custom colours and **Add a custom colour** (four coloured dots));
  - **Link**;
  - **Lists** (a menu: bulleted, numbered, to-do; indent and outdent);
  - **Alignment** (a menu: left, centre, right, justify);
  - **More Formatting** (a menu: **Strikethrough**, **Inline Code**, **Superscript**, **Subscript**,
    **Clear Formatting**, **Article Style**, which opens the page panel on Style, and at its foot the article's
    **Word Count**);
  - **Insert** (a menu: Image, Bar Chart, Pie Chart, Line Chart, then Table, Table of Contents, Footnote, Divider,
    Page break, Quote, Code; a drawing starts from a shape dropped on the page or the slash menu's **Drawing**, a
    callout from the slash menu). An object always goes in: at the caret, or, when the writing has no caret it can
    measure, under its first line (Work Tracker 1090).
  - **Table** (a menu, shown only while the caret or a cell selection is in a table: Insert Row
    Above, Insert Row Below, Insert Column Left, Insert Column Right, Delete Row, Delete Column,
    Header Row (on or off), Delete Table);
  - **Comment** (⌘⌥M) and **Assign Action**, usable while text is selected outside a table (see
    "Comments and actions"; a margin note never sits in a cell, the buttons' tooltips saying so).
- No undo or redo (the canvas controls have them).
- **Word Count**: the foot of More Formatting reads the length of the article the caret is in, how
  long it takes to read and how easily it reads, as "840 words · 4 min read · Easy to read", and
  while text is selected, the selection's figures, its count beside the total, as "12 of 840 words ·
  1 min read · Plain English". No new button or panel: the line says more.
  - **Words**: it counts as agents' page summaries do (one count, `articleWordCount`): the writing,
    code, table cells and footnote text count, a footnote's marker does not.
  - **Reading time**: the words at **238 a minute** (`READING_WORDS_PER_MINUTE`, an adult's silent
    reading pace for non-fiction), to the nearest minute and at least one ("1 min read"); none with
    no words.
  - **How easily it reads**: the Flesch Reading Ease of the writing (its average sentence length and
    syllables a word), said in words, never as a score: **Easy to read** (80 and over), **Fairly easy
    to read** (70 to 80), **Plain English** (60 to 70), **Fairly hard to read** (50 to 60), **Hard to
    read** (under 50). It reads as guidance on the writing, never a grade on the writer. Only the
    prose counts: paragraphs, headings, lists and quotes; code, tables and footnote notes are not
    sentences. A sentence ends at a full stop, "!", "?" or "…" (closing quotes and brackets after it
    included) before a space or the block's end, and every block ends one; a full stop after a known
    abbreviation ("Dr.", "e.g.", "Mr."), after an initial ("J.") or before a word that starts in
    lower case ends none, and one inside a number ("3.5") is no full stop.
  - **English first**: the formula is English's, so the level shows only when the writing reads as
    English (at least 15% of its words among the commonest English words, which other languages do
    not share). Otherwise the line says the words and the reading time, and its hover the sentence
    figures, without a level.
  - **The numbers** show on hovering the line: "14 words a sentence on average · 3 sentences over 30
    words · Flesch Reading Ease 72" (no long sentences: "none over 30 words"; no level: no ease).
  - **Long sentences**: a sentence of more than **30 words** (`LONG_SENTENCE_WORDS`) is long. When
    the article has one, the line is a choice, **Select the Next Long Sentence**: picking it selects
    the next long sentence after the caret (after the last, the first again), closes the menu and
    puts the caret back in the writing, so the writer can split it; opening the menu again and
    picking it again steps on to the next. With none, it stays a line to read: picking it does
    nothing and the menu stays open. It steps through the whole article whatever is selected.
  - It is read only while the menu is open (as it opens, and again as the selection moves), so
    typing with the menu shut never counts and a long article types as fast with it as without. A
    flashcard's menu has it too (a card's length is its speaking time's).
- **Narrow**: when the toolbar is wider than the canvas, it scrolls sideways.
- **On a phone** the toolbar is a bar fixed along the top of the canvas, across it (its controls
  scroll sideways), in the Toolbar strip's place: the strip (its menu and palette) stands aside
  while the bar shows, so the writing has the room, and comes back when the caret leaves the
  article's writing, even though the article is still the one worked on (a phone has nowhere off the
  page to press), unless one of the bar's own menus is open (a menu's field takes the caret). The bar stays there whatever the page, the zoom or the keyboard does, and its menus
  open down from it.
- **A finger on a page** (a phone or any touch screen): a finger that travels more than a few px
  (`TOUCH_PAN_SLOP`) on an article page's writing or paper pans the view, as a thumb scrolls a
  document, whatever the tool; one that lifts where it landed is a tap, which puts the caret there, in the
  paragraph tapped, and what is typed next lands there, even just after Add Article put the caret in the new
  article's Title;
  one held still for a long press (`LONG_PRESS_MS`) is the browser's, selecting text, so a slide
  after it stretches the selection rather than panning. Selected writing keeps the phone's Copy
  and Paste callout.
  A second finger hands the view to the pinch.
  The writing taking the caret frames its page for writing: its text column across the screen,
  the margins off it, so the text reads at a usable size; the view glides there as a page framed
  from its label does (at once under reduced motion). The panel opens as a bottom sheet as on
  any page.
- **Framing an article page** (a press on its label, the page navigator, a new article): the
  page seen whole, as an infographic page is.

## Zones

A **zone** is how anything other than text sits in the writing: it is a block of the writing,
laid out with it, holding ordinary canvas elements that move with it.

- **Object zone** (`zone: 'object'`): one element (an image, a chart, a table, a code element, a
  video, an icon, a sticker, a sticky note, a component), the zone hugging it exactly, with no
  boundary of its own. Resizing the element
  resizes the zone. The element is never wider than the text nor taller than a page's text area
  (and never past the tallest zone, `ARTICLE_ZONE_MAX`, 2,000 px): one past either is scaled down to fit,
  keeping its shape, so a tall picture (a phone screenshot) always sits whole on a page and never runs over
  the writing after it.
- **Drawing zone** (`zone: 'drawing'`): an area of the page for shapes, text labels
  and the arrows between them, worked on with the canvas's own tools. It is a size of its own (by
  default the text width x 240 px) with grips on its bottom edge (taller or shorter), its right
  edge (wider or narrower, up to the text width, a wrapped zone two thirds of it) and its
  bottom-right corner (both); it grows to keep its elements inside it with 24 px to spare, and never
  shrinks past them. It is never taller than a page's text area, by its grips or by growing. Each grip is a focus stop: the arrow keys grow or shrink the zone a step
  (Shift: ten steps), one edit each; Escape during a grip drag puts the zone back as it was.
- **An object in the writing connects to nothing**: no quick-connect pluses show on an element of
  an article page that is not a drawing element.
- **Wrap**: **In Line** (default; on its own line between blocks, aligned left, centre (default)
  or right), **Wrap Left** (at the left of the text, the text running down its right) or **Wrap
  Right**. A wrapped zone is at most two thirds of the text width; it keeps 14 px clear of the
  text beside it.
- **Elements belong to a zone** while their centre (an arrow: the midpoint of its ends) is inside
  it, and **move with it** whenever the writing moves it (typing above it, a page break, a new
  style, a page turned). **An object dragged** (an image, a chart, any object zone's element)
  shows the drop caret once its centre leaves its zone over its own article's pages, and on release
  its zone moves to that block boundary, the object with it; dropped by its own place, it settles
  back. Any other element dragged so its centre leaves its zone is no longer in it: it stays where
  it is dropped, fixed to the page in front of the text (a **loose element**), as is an object
  dropped off its article's pages.
- **A drawing zone is a window**: whatever of a drawing element pokes past its edge (a member near
  its edge, or a shape overlapping it from outside) is cut off there, on the canvas; objects are
  never cut. While a selection is moved it shows whole, so a shape dragged out stays in view. An
  element dragged into a drawing zone joins it; one whose centre stays inside but pokes out grows
  the zone.
- **The zone bar**: a small bar under a zone's bottom edge while the zone or one of its elements
  is selected: a **grip** (named **Drag to Move**, no tooltip), then **In Line**, **Wrap Left**, **Wrap
  Right**, **Float**, then (In Line) **Align Left**, **Align Centre**, **Align Right**, then
  **Delete** (**Delete Drawing** for a drawing zone: the zone and its elements). The grip is a
  focus stop: with it focused, the arrow keys step the zone a block up (Up / Left) or down
  (Down / Right) in the writing, its elements with it, one edit each. **Float** lets the zone go: its block leaves the writing and its elements stay
  where they are, in front of the text, as loose elements. A floating object (loose boxes on an
  article page, in no zone) shows the same bar with **Float** pressed and no grip or Delete;
  choosing **In Line**, **Wrap Left** or **Wrap Right** puts it back into the writing at the block
  boundary nearest it.
- **Moving a zone**: dragging the grip carries a dashed ghost of the zone with the pointer, the
  zone itself dimmed in place, and a **drop caret** (a brand line across the column, a ring at each
  end) at the block boundary nearest the pointer. Release moves the zone there, its elements with
  it, as one edit; a paragraph running on onto the next column or page is one block, so the caret
  beside either part shows where the zone really goes, above the paragraph's start or below its end; Escape, or a release where it already sits, leaves it be. Hovering a zone shows its outline faintly
  for someone who may edit.
- **Selecting a zone**: a press on a drawing zone's empty area selects the zone (outlined); the
  arrow keys then move the caret off it, Backspace / Delete remove it (its elements with it), ⌘X
  cuts it the same way. Copying a zone's elements is done on the canvas: select them and ⌘C, then
  paste them into the writing (they come in as a zone of their own). A press on an element in a
  zone selects the element as on any canvas.
- **Into the writing** (palette, slash menu, Insert, paste):
  - A palette tile **pressed** puts its element at the caret (or, with no caret in the article,
    after the last block); a tile **dragged** onto a page puts it where it is dropped. On a drawing
    zone it joins that zone at that point. Elsewhere on the writing it starts a new zone at the
    block boundary nearest the drop: a **drawing zone** for drawing elements (shapes,
    arrows, text), an **object zone** for
    everything else, a sticky note included (a sticky dropped into a drawing joins it there). The **Text** tile dropped on the writing puts the caret there
    instead.
  - The new zone, and its element, are selected; the zone bar shows.
- **Loose elements** (on an article page but in no zone) stay fixed to their page in front of the
  text, as on an infographic page; they never move with the writing.

## Tables

A **table** is a block of the writing (`table`): rows and columns of **cells** across the text
width, laid out, split across pages and synced as part of the text. A cell holds rich text, a stretch
of runs (every text format, links and line breaks), never another block.

- **Putting one in**: **Table** in the slash menu or the page toolbar's Insert: three columns and
  three rows, the header row on, the caret in the first cell. One edit.
- **Moving through it**: **Tab** moves to the next cell (along the row, then down the rows),
  **Shift+Tab** to the one before; Tab in the last cell adds a row and moves into it, for someone who
  may reshape (otherwise it stays). **Enter** is a line break in the cell. The arrow keys move through
  the text and across cell edges; **Up** and **Down** on a cell's first or last line move to the cell
  above or below, and past the first or last row out of the table. **Backspace** at the start of a cell and **Delete** at its end do
  nothing, so cells never run together. A drag across cells selects whole cells (shown tinted);
  Backspace or Delete then empties them, and a copy of them pastes into another table from the
  cell the caret is in.
- **Rows and columns**: the page toolbar's **Table** menu (see "The page toolbar"), each one edit:
  rows go in above or below the caret's row, columns left or right of its column, each new cell
  empty. Deleting a table's only row or only column deletes the table. A table holds at most
  **500** rows (`MAX_ARTICLE_TABLE_ROWS`) and **20** columns (`MAX_ARTICLE_TABLE_COLS`); at a
  limit the menu's entry for it is unavailable, its tooltip saying so ("A table holds at most 500
  rows").
- **Header row**: on, the table's first row is drawn bold on a soft tint of the accent, and repeats at
  the top of every page the table continues onto; off, it is an ordinary row. A new table starts
  with it on.
- **Column widths**: each column is a share of the text width, so a table always fits its page,
  whatever the margins or paper. A column added takes an equal share, the others giving it room in
  proportion. For someone who may reshape, hovering the line between two columns shows a resize grip
  (a brand line, the column-resize pointer); dragging it moves width between those two columns, each
  keeping at least 5% of the table (`ARTICLE_TABLE_MIN_SHARE`). One edit on release; Escape during
  the drag puts the widths back.
- **Look**: hairline rules between every cell and round the table, in the page's ink at low
  opacity; cells padded 6 px by 10 px, their text the article's body text, top aligned.
- **Paste**: a table copied from a spreadsheet (Google Sheets, Excel, Numbers), a web page, Word or
  Google Docs becomes a table block, as does tab-separated text of at least two lines and two columns
  (with no header row: plain text never says which row is one) and a Markdown pipe table. Column
  widths are not brought over: the columns share the width equally. Its rows and cells come in order, each cell's text with its bold, italic,
  underline, strikethrough and links (the formatting the writing keeps from any paste), several
  paragraphs in one cell joined by line breaks. A first row of header cells (`th`, a `thead`, a
  Markdown header line) turns the header row on. A merged cell is read as one cell, the rows padded
  so every row has as many cells as the widest. Rows past 500 and columns past 20 are left out.
  Pasted into a table's cells, cells (copied from a table) fill the cells from the caret's; anything
  else goes into the caret's cell as its text, several blocks joined by line breaks.
- **Big tables stay bounded**: a table's stored size is at most 150,000 characters
  (`MAX_ARTICLE_TABLE_CHARS`, so one table always fits in one sync frame), a cell's text at most
  2,000 characters (`MAX_ARTICLE_CELL_TEXT`); rows past the size are not kept.
- **The table element is unchanged**: the palette's table (a table element, its cells plain text) still
  places a table freely, loose on any page or as an object zone in the writing, and a table already in
  a document stays as it is. Only the slash menu's and Insert's **Table** make a table block.

## Table of contents

A **contents** block (`toc`) lists the article's headings with the page each one is on. It is drawn
from the writing and its layout, never stored, so it is always up to date.

- **Putting one in**: **Table of Contents** in the slash menu or the page toolbar's Insert, at the
  caret. One edit. An article may hold more than one; each lists the whole article.
- **What it shows**: the word "Contents" in the Heading 2 style, then a line for every Heading 1,
  Heading 2 and Heading 3 of the article, in order (as many levels as chosen), each indented 20 px a
  level, its text plain (its formatting left out), a dotted leader, and the page it falls on: its
  page's number in the article (1 the first page, as the page numbers count). Headings with no text
  are left out. The title and subtitle are never listed.
- **Kept up to date**: a heading typed, renamed, restyled, moved or removed, or a reflow that carries
  one onto another page, changes the contents at once, for everyone, on screen and in every export.
- **Levels**: for someone who may reshape, hovering the block or selecting it shows three chips in
  its top-right corner, **H1**, **H1 to H2** and **H1 to H3** (the one in force pressed); a press
  sets it, one edit.
- **With no headings** it says "Headings you add are listed here" to someone writing, and nothing
  below "Contents" to a reader or in an export.
- **Jumping**: a press on an entry puts the caret at the start of its heading and brings it into view;
  for a reader it brings the heading into view. An entry is a link in a PDF export (to its heading's
  page); in a Word document the contents is Word's own table of contents, its entries linked to
  the headings and refreshed by Word's Update Field.
- **Selecting and deleting**: it is one unit of the writing, as a zone is: a press on it selects it
  (outlined), Backspace or Delete removes it, and Backspace from the block after it selects it first.
- **Splitting across pages**: a long contents breaks between its entries.

## Footnotes

A **footnote** is a note on a spot in the writing: a small raised number in the text (its
**reference**), and the note itself at the foot of the page the reference lands on, after the same
number. The note is part of the writing, stored on its reference (a run's `fn`), so it moves, syncs,
undoes and copies with the text it sits in.

- **Putting one in**: **Footnote** in the slash menu or the page toolbar's Insert, or ⌘⌥F, at the
  caret (after the selection, when text is selected). The reference goes in and the caret goes to
  its note at the foot of the page, empty, to type it. One edit. Not in a code block, and not on a
  flashcard (a card holds text only and never reflows). A Participant does not put one in (an insert),
  as with every insert.
- **Numbering**: through the whole article, 1, 2, 3, in the writing's order (a table's cells in
  reading order), never restarting on a page. A reference put in, moved or deleted renumbers every
  one after it, at once, for everyone, on screen and in every export.
- **Where the note sits**: at the foot of the page its reference lands on, under a short rule (a
  third of the text width) in the page's rule colour, in the body font at 13/16 of the body size,
  muted ink, each note its number then its text, notes in their numbers' order. The writing on that
  page ends above the notes, line by line: the line that would run under them goes on to the next
  page, and with it any reference in it, its note following. A page's notes take at most two thirds of
  its text height; a note past that is cut short on screen with the rest kept (a Word export carries
  it whole).
- **A table row above the notes**: the notes' top is the page's foot for a table, as the page's own foot is
  without them. A row that would run under the notes moves to the next page whole, its table's header row
  repeating above it there (a table's first row under its header row takes the table with it, so a header row
  is never left alone above the notes). A row that already starts its page (nothing above it but the repeated
  header row) splits there instead: each of its cells ends above the notes at its own line, and the rest of every
  cell goes on together at the top of the next page. The row's part on that page ends under its cells' last lines
  there, closed by a rule, its side rules stopping with it, on screen and in every export. No row runs under a page's
  notes, however long. A page with
  no notes lays out as it always has.
- **Moving with reflow**: typing, a style, a zone or a page break that carries a reference onto
  another page carries its note with it; the pages are laid out again as the writing settles, as the
  writing's own layout is.
- **The note's text** is plain text, at most 1,000 characters (`MAX_ARTICLE_FOOTNOTE_TEXT`), no
  line breaks, edited in place at the foot of the page by anyone who may write: a press on it puts the
  caret there; Enter or Escape, or a press elsewhere, leaves it (the change is one edit), Enter
  and Escape putting the caret back after its reference. An empty note says "Footnote" to someone writing.
  A press on a reference puts the caret in its note.
- **Removing one**: a footnote goes, reference and note together, in every way a person reaches for, by anyone who
  may write (a Participant included, as removing text is writing). Each is one edit, and Undo brings the footnote
  back whole, its note's text and its number in place.
  - **In the writing**: Backspace with the caret just after its reference, Delete just before it, or a selection
    holding it. The editor does this itself, never leaving it to the browser, so it works the same in every browser.
  - **On its note**, at the page's foot: Backspace or Delete in an empty note; Backspace at the start of a note
    with text, which first selects the whole note (so a long note is never lost to one stray key) and a second
    Backspace or Delete removes it; and Backspace or Delete with the whole note's text selected (a triple-click,
    ⌘A in the note). Typing over a selected note replaces its text and keeps it. Emptying a note by deleting its
    characters one at a time keeps an empty note, which says "Footnote"; one more Backspace removes it.
  - **Its Remove button**: resting the pointer on a note, or the caret in it, shows a small Remove Footnote button
    (an ×, with its tooltip) at the line's end; a press removes it.
  - Removed from its note, the caret goes back into the writing where the reference stood. The footnotes after it
    renumber at once.
- **For a screen reader** a reference reads "Footnote 3", and each note's region "Footnotes" with
  the notes as a list.
- **Paste and Markdown**: a copy of writing holding references pastes them with their notes, within
  livedocuments. Markdown writes a reference as `[^3]` and the notes, numbered, after the article's
  last block (`[^3]: The note.`); reading, a `[^label]` with a `[^label]: text` line anywhere in the
  text is a footnote with that text (any label: the article numbers them itself), the definition
  lines leaving the writing; a `[^label]` with no definition stays text. A footnote on the title or
  subtitle stays in its front matter line (`title: A study[^1]`), numbered first as the title comes
  first, its note with the others.
- **Exports**: PDF, PNG and SVG draw each note at the foot of its page as on screen, the references
  as raised numbers. **Word** writes each as a Word footnote (Word numbers them and places them at
  the foot of their page, as it lays the document out). A Word document's footnotes come in through
  Import as footnotes.

## Comments and actions

A comment or an action can be put on any stretch of the writing, as on an element, and everything
a comment or an action does on an element it does here (threads, mentions, resolving, assignees,
due dates, Activity, email), because it lives on an element: a **margin note**.

- **Putting one on**: with text selected, the page toolbar's **Comment** (⌘⌥M) or **Assign
  Action** button. The text is tinted and underlined in its note's colour (translucent, so it
  reads on a dark page): a comment with a solid underline, an action with a dashed one, so the two
  differ in the writing without colour too. A marker (`articleNote`, 32 px) appears in the page's
  right margin, centred in the margin and level with the text's first line; the comment thread
  opens on it, or the Assign Action dialog. One edit.
- **Two looks, told apart by more than colour.** A comment and an action differ in colour, in the
  marker's outline and in its glyph, so either still reads at a small zoom, in greyscale and to a
  colour-blind eye:

  | Note    | Colour                                                 | Marker                       | Glyph                                                                                                                                                                                             |
  | ------- | ------------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Comment | Indigo (`#4f46e5` ink, `#eef2ff` chip, `#6366f1` rim)  | A round chip                 | A filled speech bubble holding the open comment count (a dot before the first comment); once resolved an outlined bubble holding a tick                                                           |
  | Action  | Emerald (`#047857` ink, `#ecfdf5` chip, `#059669` rim) | A rounded square, a checkbox | A tick in a ring while open, with the assignee's initials on its corner; once done a solid emerald disc with a white tick; Won't Do a solid slate disc with a white tick, as Collaborate shows it |

  **Why these colours.** The app's chrome is amber (the brand, selection, focus and primary
  buttons), so neither note is amber: an amber note would read as the app's own accent, and with
  both notes off it a marker can never be mistaken for chrome. Sky, livediagram's brand, is left
  out for the same reason across the workspace. Indigo is a
  cool, quiet colour for talk; emerald is the colour Collaborate already gives a done action, so
  an action's marker and its row agree. The two sit far apart in hue and in lightness pattern
  (filled bubble against an outlined ring), so they stay apart under the common colour
  deficiencies too.

  **Contrast.** The count and the done tick are white on `#4f46e5` (6.3:1) and on `#047857`
  (5.5:1), past AA for text; each outlined glyph against its chip is 5.6:1 (indigo) and 5.2:1
  (emerald), past 3:1; each rim is 4.0:1 or more on both a white and a slate-900 page, so the
  marker's edge holds on any page background or theme. The marker keeps these colours whatever
  the page, its theme or the app's appearance, as a sticky keeps its own: it is the reader's
  signal, not the page's palette.

- **The marker** carries its own count, so no badge strip rides on it. A click on it, or a plain
  click on its tinted text, opens its thread, or its action (for an Editor, the Assign Action dialog
  while none is assigned; a Viewer or a Participant, who assigns nothing, gets nothing from an
  unassigned one). Hovering lifts it with a shadow; selected, it wears the selection ring as any element
  does. On a touch screen its press area grows past the chip to 44 px wide and 38 px tall at full
  size (half the 6 px gap above and below), so stacked markers never take each other's presses.
- **Its name** says which it is and where it stands, for a screen reader: "Comment, 2 open",
  "Comment, no comments yet", "Comment, resolved"; "Action for Sam Lee", "Action, not assigned yet",
  "Action for Sam Lee, done", "Action for Sam Lee, won't do".
- **It stays beside its text**: as the writing moves (typing above it, a new style, a page added),
  the marker moves with the text's first line, onto another page too, settled by the writer as a
  zone is.
- **Several close together** (notes on one line, or lines apart) stack down the margin in the
  writing's order, 6 px apart, rather than covering each other.
- **Deleting the marker** takes the tint off its text. **Deleting the text** (all of it the note
  was on) deletes the marker, and with it the comment thread or action, in the same edit (undo
  brings both back).
- **Never printed or presented**: exports (PDF, PNG, SVG) leave the markers out and the text
  untinted, and while a deck is presented the markers hide and the tint goes.
- A tint is never taken from a paste.

## Article style

Set from **Style** and **Text** in the page's title bar, beside its cog, each opening a popover
anchored to its button (a bottom sheet on a phone), as an infographic or slide page's Layouts and
Background do; **Background** sits beside them (`PageArticleButtons`, `PageBackgroundButton`). The
cog's panel keeps only **Page** (size and orientation) and the page's actions, so the title bar
carries what is changed often and the cog what is set once. The page toolbar's **Style** command
opens the Style popover of the page it is on. A locked page shows none of the three. **Style** holds Looks, Accent, Headings in the
Accent, Margins, Page Numbers and Header and Footer; **Text** holds Fonts, then Text Size, Line Spacing, Paragraph
Spacing and Lines Under Text (under **Size and Spacing**). Every change is one edit, previewed on the page while
a choice is hovered.

- **Looks** (a row of cards, each drawn as a miniature page in that look):
  - **Clean**: Inter throughout; ink headings; no rules; normal spacing.
  - **Classic**: Lora throughout; ink headings; a rule under the title; 1.5 spacing.
  - **Report**: Poppins headings, Inter body; accent headings; a rule under every heading.
  - **Notebook**: Nunito throughout; accent headings; no paragraph spacing; the page ruled in lines
    aligned to the text.
  - **Bold**: Oswald headings, Inter body; accent title and headings; large text.
    Choosing a look sets every field below; a field changed afterwards keeps the rest.
- **Fonts**: **Headings** and **Body**, each a font from the font catalogue
  ([Fonts](../004-interface-design/fonts.md)).
- **Accent**: the colour of headings (when accented), links, quote bars, bullets, rules and to-do
  boxes: **Theme** (the tab theme's accent, the default) or any colour from the colour picker (the strong
  standard colours, Custom colours, **Add a custom colour** (four coloured dots)), previewed on hover or focus.
- **Headings in the Accent**: on or off (off: headings in ink).
- **Text Size**: Small (14 px), Normal (16 px, default), Large (18 px); headings scale with it.
- **Line Spacing**: Single (1.3), 1.5 (default 1.5), Double (2.0).
- **Paragraph Spacing**: None, Normal (default, 0.75 of a line), Wide (1.5 lines).
- **Lines Under Text**: **None** (default), **Title** (under the title), **Headings** (under the
  title and every heading), a hairline in the accent under the block's last line.
- **Margins**: Narrow (48 px), Normal (96 px, default), Wide (144 px); the top margin is never
  less than 72 px, room for the page toolbar.
- **Page Numbers**: on or off (default).
- **Header and Footer**: see "Headers and footers".
- **Ruled lines**: the page's **Lines** pattern on an article page is drawn on the text's own
  baselines, at the body line height, inside the margins: lined paper the writing sits on.

### Headers and footers

A **header** and a **footer** are a line of text at the top and the bottom of every page of an
article, the same on each page but for the fields in them. They are part of the style, set from
**Style** under **Header and Footer**:

- **Header** and **Footer** each have three fields, **Left**, **Centre** and **Right**, plain text of
  at most 200 characters each (`ARTICLE_BAND_MAX`), the left one aligned to the left margin, the
  centre one centred, the right one aligned to the right margin. Typing in a field previews it on the
  page; it is written as one edit when the field is left or Enter is pressed.
- **Fields**: four buttons under them put a field at the caret of the field last used: **Page
  Number** (`{page}`, the page's number in the article), **Page Count** (`{pages}`, the article's
  pages), **Document Name** (`{name}`) and **Date** (`{date}`, today's date in the reader's own long
  form, "1 November 2026"; an export draws the day it was made).
- **Different First Page**: on, the article's first page shows no header, no footer and no page number
  (a title page); the pages after it count on from 2.
- **Where**: the footer sits on the page number's line, half the bottom margin up, in the page number's
  12 px muted type, inked for the paper it sits on as the writing is: a page's own fill by its tone, else the
  plain paper, white in light and slate-900 in dark, each at 4.5:1 (an export and a print draw it as in light). The header sits in the top margin under the page toolbar's room: an article with
  a header has a top margin of at least `ARTICLE_TOP_MIN_PX` + 32 px (104 px, `ARTICLE_HEADER_BAND_PX`),
  and the header's line is centred in the 32 px band just above the text, so the toolbar's card (in the
  72 px above the band) never covers it at 100% and the writing starts below it.
- **Page Numbers with a footer**: with Page Numbers on, the number is drawn in the footer's centre
  while the footer's Centre field is empty; a Centre field of its own takes the number's place (with
  `{page}` in it to keep the number).
- They are a view, never elements, and never edited on the page. Exports (PDF, PNG, SVG) and
  presenting draw them; a Word document has them as its own header and footer, the page number and
  page count as Word fields, Different First Page as Word's own.
- A look keeps them, as it keeps the margins and page numbers. A flashcard has none.

## Type

At Normal text size, before line spacing:

| Style    | Size (px) | Weight | Space before / after (lines) |
| -------- | --------- | ------ | ---------------------------- |
| body     | 16        | 400    | 0 / paragraph spacing        |
| title    | 36        | 700    | 0 / 0.5                      |
| subtitle | 20        | 400    | 0 / 1, muted                 |
| h1       | 28        | 700    | 1.2 / 0.4                    |
| h2       | 22        | 650    | 1 / 0.3                      |
| h3       | 18        | 650    | 0.8 / 0.2                    |
| quote    | 18        | 400    | 0.5 / 0.75, italic           |
| code     | 14        | 400    | 0.5 / 0.75, monospace        |

Small and Large scale every size by 14/16 and 18/16. Text is drawn in the page's ink: dark on a
light page, light on a dark one ([Pages](pages-mode.md) "A dark page has light
ink").

## Everywhere a page goes

- **Reordering, duplicating, deleting** an article page act on its whole article
  ([Pages](pages-mode.md) "Page actions").
- **Slides**: any page of an article can be added as a page slide; it shows that page as it is
  now, the writing on it included.
- **Present**: an article page presents like any page, its writing drawn, no toolbar, no caret,
  from any mode (a page slide presenting outside Pages shows its writing too).
- **Export**: PDF, PNG and SVG draw an article page's writing exactly as on screen (text as real
  text in SVG output; rasterised in PNG; in PDF, vector letters over real text that selects,
  searches and reads aloud in reading order, its headings, paragraphs, quotes, lists and tables tagged,
  [Vector PDF](../../../../liveworkspace/docs/specs/013-export/vector-pdf.md)), with its zones'
  elements, its tables (split across pages, header rows repeated), its contents with their page
  numbers, its header, footer and page number, and its ruled lines; nothing of the editing chrome.
  A PDF's pages carry link areas over the writing: each contents entry links to its heading's page,
  each link in the text to its address. **Word** writes the article as an editable `.docx`, its
  headings as Word styles, its tables as Word tables, its contents as a Word table of contents,
  its header and footer as Word's, its footnotes as Word footnotes, and its zones as images
  ([PowerPoint and Word export](../020-import-export/office-export.md)).
  **Markdown** (an agent's
  read) writes a table as a pipe table and a contents block as `[TOC]`
  ([Pages for agents](../024-agents/pages-for-agents.md)).
- **The Map** shows each page's text as soft grey lines.
- **Viewers** (a view role, a locked tab) read the writing and cannot change it; no caret, no
  toolbar, no zone bar. **A locked page** makes its whole article read the same way for everyone
  ([Pages](pages-mode.md) "Locking a page"), from any of its pages: no caret, no
  page toolbar (hovered or worked on), no zone bar, nothing taken into its writing (an element
  dropped on one of its unlocked pages stays a loose element), and its page count and zones held as
  they are.

## Share roles

([Share roles](../013-workspace/share-roles.md))

| Role            | With an article                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Editor**      | Everything on this page: writes, formats, inserts (tables, contents and footnotes included), shapes tables (rows, columns, header row, widths), moves zones, sets the style (header and footer included), puts margin notes on, turns articles into pages.                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Participant** | Writes the text: paragraphs, lists and code, put, changed and removed, the text of a table's cells, and the text of the footnotes already there (removing one with its reference). Never formats the article's style (its header and footer included), inserts (a table, contents or a footnote included), adds or removes a table's rows or columns, sets its header row or widths, moves zones, adds margin notes or turns articles into pages, and never writes on a locked tab or page. Its writing reaches others block by block like anyone's; the pages it needs are grown by an Editor. A margin note's marker opens its thread, where it comments and replies. |
| **Viewer**      | Reads the writing, its footnotes and its margin notes; changes nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Collaboration

- Everyone on the tab sees the writing change as each person's commits land. The writing syncs
  **block by block**: two people writing in different paragraphs never overwrite each other, and
  **one person writes a paragraph at a time** ([Holding a paragraph](#holding-a-paragraph)), so two
  people never type into the same one at once. A **table syncs cell by cell**: a commit that only
  changed cells' text sends each changed cell on its own, so two people in different cells of one
  table never overwrite each other, and a cell is held like a paragraph. A change to the table's
  shape (a row or column added or removed, the header row, a width) is sent as the whole table, so
  it waits while anyone else holds one of its cells; cell edits by others that reach the room before
  it are replaced by it, and those after it land in their cells while those cells still exist. Where
  a hold could not be arbitrated (the room unreachable), two commits to one paragraph are still last
  commit wins for that paragraph, the room's last on every screen
  (see [Same-element edits converge](../012-collaboration/realtime-conflict-resolution.md#same-element-edits-converge)).
- **The store keeps everyone's writing.** A save sends which blocks (and cells) it changed, and the
  api applies only those over the stored writing, so after a reload two people's words in different
  paragraphs or cells are both there, as they were on screen
  ([A save is merged with the stored tab](../012-collaboration/collab-race-hardening.md#a-save-is-merged-with-the-stored-tab)).
- **Where others are writing**: a collaborator's caret shows in their colour, with their name for
  a moment after it moves and on hover, and a thin bar in the margin beside the block they are
  in. A caret travels as presence (`article-caret`: the block's id and how many characters into
  its text, or null when their writing loses the caret), at the cursor's rate, never stored or
  replayed, and it is placed again in your own copy of the writing, so it stays in its block
  whatever either of you typed. Only carets on the tab you are on show; a caret leaves with its
  writer. Collaborators' carets never appear in
  an export or thumbnail.
- Only the writer of a change writes its consequences (zone moves, pages added or removed), so
  two people's views never fight over them. The writer is whoever changed the article within the
  last 3 s (`WRITER_WINDOW_MS`): typing in it, or a zone, style or page edit of it, or an import that wrote it
  (for 3 s from its first layout). Having the
  caret in it is not writing: two people in one article never both add a page for one overflow.
  The exceptions, an agent's write, a Participant's writing (a Participant never adds pages) and
  a writer who left before settling, are grown by the first editor to lay the article out
  ([Pages for agents](../024-agents/pages-for-agents.md#pages-for-the-writing)). Once its pages are right, that
  editor also settles its zones where the writing lays them out (each zone's elements moving with it), as a quiet
  change with no undo step and only for zones that moved, so a written template's charts stand in their zones from
  the first open by anyone who may edit (Work Tracker 1177). An article that arrives after the tab did (a template
  applied to the open tab) counts as loading then. A locked page holds its zones as they are.
- **Agents** read an article as Markdown and write it from Markdown
  ([Pages for agents](../024-agents/pages-for-agents.md)); their writing arrives as anyone's, and
  never over a paragraph someone holds.

### Holding a paragraph

The canvas's selection lock ([Editor app](editor-app.md), `lockedByOther`) carried into the
writing: the paragraph (or table cell) someone is typing in is **held** by them, and nobody else
types in it until they let go. Nothing about what is stored changes, and no letters are merged.

- **Taking a hold.** Typing in a block (a paragraph, a heading, a list item, a quote, a code block)
  holds it; typing in a table cell holds that cell. Putting the caret in a block, reading it or
  selecting its text holds nothing. A hold is the room's to give: the first claim to reach the room
  wins, and the room tells the claimant it has it. Until it answers (one socket round trip), what
  was typed in the block stays on the writer's screen and is not committed; once it answers it is
  committed as usual. When the room cannot answer (the socket down, or no answer within the
  room's confirm timeout, 2 s), the writing goes ahead as it does today.
- **Losing a race.** Two people who start in one paragraph before either sees the other's hold:
  the room gives it to the first claim it receives, and the second person's few letters in that
  paragraph are taken back from their screen (never committed, so the first writer's words are
  never replaced) with a notice: "<Name> is writing in this paragraph." From then on they see the
  hold as anyone does.
- **What others see.** A held paragraph or cell is outlined in its writer's colour, with a chip
  naming them ("Sam Lee") in the page's left margin beside its first line, joined to the outline by a short tick and
  cut short with an ellipsis where the margin is narrower than the name (a cell's chip sits on its top right corner,
  over the cell's padding), so it never covers the writing around it; hovering the paragraph says "Sam Lee is writing
  here". The chip is drawn over the page like their caret, never stored, exported or in a thumbnail. Others can still read it, select and copy its
  text, open its margin notes and comment in their threads, and type in every other paragraph.
  Typing, pasting, formatting, deleting into it or joining another block into it is refused, with
  the same notice at most once every 2.5 s; a new margin note on its text waits for the hold to
  free (the note is part of the paragraph's text). A table with a held cell takes text in its
  other cells but no change of shape until the hold frees.
- **Letting go.** A hold frees when its writer's caret leaves the block, after 8 s without typing
  in it (`ARTICLE_HOLD_IDLE_MS`), when their writing loses the caret (another app, another tab, the
  editor closed) and when their socket goes. While they keep typing, the hold is said again at most
  every 2 s (`ARTICLE_HOLD_REFRESH_MS`), so a person who joins mid-sentence sees it within 2 s.
  Every hold not said again within 12 s (`ARTICLE_HOLD_EXPIRE_MS`) is gone, in the room and on every
  screen, so a lost release, a laptop closed mid-word or a frozen tab never holds a paragraph for
  longer.
- **Undo and redo.** An undo or redo of this person's own steps never writes over a paragraph or cell someone else
  holds: a held block keeps the words its writer has (as last committed), and the rest of the step undoes as usual,
  so undoing a change made before they started writing, or a paragraph added before they took it, leaves their
  words. The block (a held cell's whole table) comes back to their words even where the step would take it away, in
  its place after the block before it. Their typing not yet committed is theirs already and stays on their screen.
  An undo that takes the whole article away (undoing its adding) is not held back. There is no restore of an
  earlier version in the editor; a copy from Version History makes a new document and changes no held writing.
- **Who holds.** Editors and Participants hold the blocks they write (a Participant writes text,
  so holds what it writes); a Viewer writes nothing and holds nothing. Holding takes nothing a role
  lacks: the role's rights over the writing are unchanged.
- **Agents.** An agent's write (MCP `write_article`, CLI `article set`) that would change a held
  block or cell is refused whole, nothing written, with `409 paragraphs_held` naming each holder
  and the paragraph's opening words; the CLI's `--wait-held <seconds>` retries every 2 s until the
  hold frees. People outrank agents: a person's own hold refuses their agent too
  ([Pages for agents](../024-agents/pages-for-agents.md#held-paragraphs)).
- **On the wire** (`article-hold`, presence): the tab, the article, the block and, for a cell, its
  row's and column's ids; or the article alone with no block for a release. Never logged or
  replayed. The room keeps each session's hold on its socket, answers a claim to the claimant
  alone and relays only the holds it gave.

## Telemetry

- `Tab · Changed · ArticleAdded` (the add popover's Article); `ArticleLook<Name>` (Clean,
  Classic, Report, Notebook, Bold); `ArticleStyle` (any other style field).
- `Element · Added · Article<Insert>` for an insert from the toolbar's Insert, the slash menu or
  a palette drop: `ArticleImage`, `ArticleTable`, `ArticleChart`, `ArticleCallout`,
  `ArticleSticky`, `ArticleDrawing`, `ArticleObject`, `ArticleDivider`, `ArticlePageBreak`,
  `ArticleQuote`, `ArticleCode`, `ArticleContents` (a contents block), `ArticleFootnote`; `ArticleTable` counts the
  table block; and `ArticleComment`, `ArticleAction` for a margin note. Each is
  counted once the insert went in, never for one refused (no caret, a lock).
- `Element · Changed · ArticleFormat` (a mark from the toolbar), `ArticleBlockStyle` (style menu,
  lists), `ArticleLink`, `ArticlePaste` (Markdown pasted as blocks), `ArticleZoneWrap`,
  `ArticleZoneFloat`, `ArticleZoneResized`, `ArticleZoneMoved`, `ArticleZoneRemoved`,
  `ArticleTableShape` (a table's rows, columns, header row or widths changed from its menu, Tab or a
  resize grip), `ArticleTablePaste` (a table pasted as a table block).
- `UI · Used · LongSentenceSelected` each time the Word Count line selected a long sentence.
- Never text.

## Non-goals

- Endnotes, footnote numbering by page or in other styles (i, ii; \*, †), formatting inside a note, and a
  note running on onto the next page on screen.
- Merged cells, cell colours, per-cell alignment and nested tables; a header column.
- A first-page header or footer with text of its own, and different odd and even pages.
- Columns. (Find and replace across a tab's pages, the writing included, is its own feature:
  [Find and replace](find-and-replace.md).)
- Suggestions and tracked changes: retired ([Suggestions](suggestions.md)).
- Character-level merging of two people typing in the same paragraph at the same moment.
