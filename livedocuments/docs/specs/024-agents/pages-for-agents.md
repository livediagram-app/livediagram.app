# Pages for agents

How an agent (the MCP tools and the CLI's verbs, [Agents](README.md)) reads and makes the pages of a tab:
infographic and slide pages ([Pages](../007-editor/pages-mode.md)) and articles ([Article pages](../007-editor/article-pages.md)). People
with the document open see an agent's pages and writing arrive at once, as anyone's.

The bar: an agent asked to "write a document", "make a deck" or "lay out an infographic" makes it on the right kind of page
on the first try, writes an article in Markdown, and is never told a change worked when it shows on no page.

## Domain language

| Term             | Means                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| **page**         | One `Page` of a tab, as [Pages](../007-editor/pages-mode.md) defines it                                     |
| **page place**   | A page's 1-based position in the tab's row (`2` is the second page): what agents and people count by        |
| **page change**  | One entry of a `change_pages` call: `add`, `set`, `layout`, `move`, `duplicate` or `delete`                 |
| **article**      | One flow of article pages and its writing (`Tab.articles[flow]`), named by its flow id or its title         |
| **title**        | The text of an article's first `title` block; what `write_article` and the views name an article by         |
| **front matter** | An optional `---` fenced block of `title:` and `subtitle:` lines at the top of the Markdown an agent writes |
| **text slot**    | A named place for words in a layout (`title`, `subtitle`, `bullets`, `body`), read from the layout as built |

The interface's words are kept: an agent writes an **article**, never a "document" (the document is the file).

## The front doors

- **MCP**: two tools, `change_pages` and `write_article` ([MCP server](../015-api/mcp-server.md#49d-the-pages-tools)),
  and the `pages` view of `read_document`.
- **CLI**: `page ls` (the `pages` view), `page set` (`change_pages`), `article get` (one article as Markdown) and
  `article set` (`write_article`) ([CLI](../015-api/cli.md)). `page set`'s flags make one change (an add takes its
  name, size, orientation, layout and place with it); flags asking for two, or a flag beside `--changes`, are refused
  (`invalid_value`) rather than one of them dropped.
- Both go through one api route, `POST /api/documents/:id/tabs/:tabId/pages`, over one pure engine shared with
  the editor, so an agent's page edit is exactly the edit the page panel makes.
- `create_document` and `add_tab` with a Pages template (`article`, `slide-deck`, the poster
  family, `blank-illustration`, ...) still make a tab on its pages; the new tools then change it.

## Which tab

- Both tools take an optional `tabId`. Absent, they act on the document's first tab.
- A locked tab is refused (`tab_locked`).

## Naming a page

- A page is named by its **id** (`page-3f2a91c0`), its **place** (`2`, or `"2"`), or its **name** (case and spacing
  aside). An id wins over a place, a place over a name.
- An unknown page is refused (`page_unknown`) with the pages there are ("Pages: 1 Cover (slide), 2 (slide),
  3 Numbers (infographic)").
- Places are read against the pages as the changes before it left them, so `[delete 2, set 2]` sets the page that
  was third.

## `change_pages`

Up to **50** page changes, applied in order, each to the tab as the ones before it left it, written as **one**
edit. A refused change stops the batch and nothing is written; the answer names the change and why, and what the
changes before it would have done.

| Change                    | Fields                                                                                                                        | Does                                                                                                                                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add`                     | `kind` (infographic, slide, flashcard), `size?`, `orientation?`, `name?`, `background?`, `design?`, `layout?`, `text?`, `at?` | A new page of the kind, sized as the editor's **+** sizes it unless told, at place `at` (default the end)                                                                                                                           |
| `set`                     | `page`, `name?`, `size?`, `orientation?`, `background?`, `design?`, `locked?`                                                 | The page panel's edits; on an article page size, orientation and background change every page of the article                                                                                                                        |
| `layout`                  | `page`, `layout`, `text?`                                                                                                     | Puts a layout onto the page in place of everything on it, as the panel's Layouts do                                                                                                                                                 |
| `move`                    | `page`, `to`                                                                                                                  | Moves the page (an article page: its whole article) to place `to`, its content with it                                                                                                                                              |
| `duplicate`               | `page`                                                                                                                        | A copy after it, content and all (an article: the whole article and its writing)                                                                                                                                                    |
| `delete`                  | `page`                                                                                                                        | Removes the page and everything on it (an article page: the whole article, writing and all); never the last page. A later delete in the same change naming, by id, a page an earlier one took is done already, never a missing page |
| `apply_background_to_all` | `page`                                                                                                                        | Every other page of the page's kind takes its background, as the Background tab's **Apply to All** does                                                                                                                             |
| `tab_design`              | `design`                                                                                                                      | The tab's page design ([Page Designs](../011-theme/page-designs.md)): a design, `null` to clear it, or `"auto"` for one fitting the tab's words                                                                                     |

- **Article pages are made by `write_article`**, never by `add`: an `add` of kind `article` is refused
  (`article_by_write`) with that hint.
- **Flashcards** ([Flashcards](../007-editor/flashcards.md)): an `add` of kind `flashcard` adds a card after the last,
  in the `card` size, its own writing empty; a stack whose only card is empty (unnamed, no words) has that card filled
  instead, as a blank slide is. A `layout` on a card is refused (`layout_unknown`, "A flashcard takes no layout:
  write it with write_article"). A card's text is written with `write_article`.
- **One kind a tab** ([Pages](../007-editor/pages-mode.md#one-kind-a-tab)): an `add` of a kind other than the tab's
  (its first page's) is refused (`kind_not_offered`), naming the tab's kind and pointing to a tab of its own
  (`add_tab`). The first page's choice, below, is how an unchosen tab takes its kind.
- **The first page's choice**: while the tab's only page is unchosen and empty, an `add` of a kind makes that page
  the kind (`withPageKindChosen`) instead of adding a second page, so a fresh Pages tab does not keep an empty
  first page. Likewise a blank of the kind asked for (the tab's only page already of that kind, unnamed and holding
  nothing, as the Blank Slide Deck makes it) becomes the page added, so a deck made from it does not open on an empty
  slide.
- **A delete of the page an add took**: once an `add` has taken the first page that way, the empty page is gone, so a
  later `delete` in the same call naming that page (by place or id) means the empty page and is done already: it
  deletes nothing and says so (`Page 1 was the empty first page, which change 1 made the page it added; nothing
deleted.`). An agent replacing a starter page writes `[add, delete 1]`, and without this the delete would remove the
  page it just added, or be refused as the tab's only page.
- **Sizes**: a page takes only the sizes its kind offers (`pageSizesFor`); any other is refused (`size_not_offered`)
  naming the ones it takes. Fit to Content is never chosen (`size_not_offered`). A slide page has no
  orientation; turning one is refused (`no_orientation`).
- **Backgrounds**: `{ color }` (a hex) is a solid fill, `{ gradient: [from, to], angle? }` a two-stop gradient
  (angle in degrees, default 160, the panel's), `pattern` one of `dots`, `grid`, `lines` or `none`, `{ paper: true }` back to the
  plain paper. A new fill re-inks what is on the page as the panel does
  (`pageInkFor`, [Re-inking](../007-editor/pages-mode.md#re-inking)), from the colours as they are (the
  editor's session memory is the editor's).
- **Apply to all**: `apply_background_to_all` gives every other page of the page's kind (every slide, say) its
  background, fill and pattern, re-inking each ([Copying a background](../007-editor/pages-mode.md#copying-a-background)).
  A locked page keeps its own and the line says how many did ("Gave 34 other slide pages the background of page 1;
  2 locked kept their own"). With no other page of the kind it is refused (`no_other_pages`). It is how an agent
  gives a whole deck one background: `set` the first slide's, then this, in the same call.
- **Page designs** ([Page Designs](../011-theme/page-designs.md)): `design` on `add` and `set` is the page's
  override: `{ id, ...tuning }` (the tuning fields as stored: `colors` three hex, `intensity`, `scale`, `calm`,
  `blur`, `grain` 0 to 1 (intensity 0.1 to 1, scale 0.5 to 2), `angle` in degrees, `focus` `[x, y]` 0 to 1, `seed`
  1 to 9999, `variant` one of the design's styles, `animate`, `speed` 0.25 to 3, `guard` `scrim` or `warn`), `"none"`
  (no design on this page) or `"tab"` (back to the tab design). A design id may also be given alone as a string. The
  `tab_design` change sets the tab design with the same object (plus `rhythm` and `flow`), `null` clears it and
  `"auto"` picks a design fitting the tab's words (`pickPageDesign`: its titles and texts matched against each
  design's keywords, Soft Mesh when nothing matches). An unknown id is refused (`design_unknown`) naming the closest
  ids and the families; a tuning value out of range is refused (`invalid_value`). A locked page's override is
  refused (`page_locked`) as any page edit is. A page with its own design names it in the answer (`design`: its id
  or `none`; absent, it wears the tab's), and the pages view prints the tab design. `create_document` takes a
  `design` (an id or `"auto"`) every new tab wears; `change_pages` tunes it after. A design saved to the caller's
  Library is named `"saved:<id>"` (from `list_templates` or `livedocuments page designs`) wherever a design is taken:
  the tool or command reads the caller's saved designs (`GET /page-designs`) only when a change names one, and sends
  the design it holds (a page's without `rhythm` and `flow`); an id the caller can't see is refused
  (`design_unknown`) listing the saved designs they can.
- **Layouts**: a layout id the page's kind offers (`layoutCatalogueFor`). **A layout by its plain name**: ids carry
  their page kind as a prefix (`slide-`), which a caller does not know before a first refusal, so a name is also read
  without it, in any case and with spaces for hyphens, when exactly one of the kind's layouts has it (a slide asked for `title` is `slide-title`, `Three Points` is `slide-three-points`;
  `layoutNamed`, `../packages/edit-operations/src/layout-named.ts`). Any other is refused (`layout_unknown`)
  naming what was asked, the closest ids when some are near, and the kind's layouts. Laid out in the page's content
  box, in the tab's theme.
- **Empty pictures**: a layout's picture frames start empty. An assistant left to itself filled the text and
  shipped the grey frames, so a deck about a product or a game showed none of it. Three things now say so: the
  server's instructions tell it to use the subject's own pictures (what the person gave, the gallery, or ones found
  on the web that they may use, added with `upload_image`) or to ask for some; `change_pages` ends its answer with
  how many frames the call added empty; and the views mark a frame with no picture `no-picture`
  (`attributesOf`). A frame holding a picture, by `imageId` or `src`, is not marked.
- **Locks**: a locked page refuses every change but `set { locked: false }`, `move` and `duplicate` (`page_locked`), as the page panel lets a locked page move and be copied ([Pages](../007-editor/pages-mode.md)); on an article any
  locked page refuses the changes that reach all its pages, as in the editor.
- **Limit**: a tab holds at most 100 pages (`MAX_PAGES`); an `add` or `duplicate` past it is refused
  (`page_limit`).
- **Text slots** ([Layout text slots](layout-slots.md) lists every layout's): an `add` with a `layout`, and a
  `layout` change, take `text`, the words for the layout's sample text by slot, so a deck is laid out and written in
  one call: `{"op": "add", "kind": "slide", "layout": "slide-bullets", "text": {"title": "Why now", "bullets": ["...",
"..."]}}`. A six-slide deck was four calls and about 40 texts replaced by ref (create, lay out, read the refs, write
  them); it is now two. The slots are **read from the layout as built**, never marked by hand, so every layout has
  them and a new one needs nothing (`layoutSlots`, `@liveworkspace/edit-operations/layout-slots`, shared with
  livedesign):
  - `title`: the largest words on the page (the headline; on a big-number slide whose figure has a word in it, the
    figure);
  - `subtitle`: the text straight after the title, when it is smaller, not bold, not a bullet and has words;
  - `bullets`: each line set beside a bullet dot (an empty circle just left of it, level with it), in order;
  - `body`: every other text with words, in the order the layout builds them (top to bottom, then the next column);
  - `figures`: each figure, in the same order.
  - a **compound element's own words** are slots too, each in its place in that order: a stat row's value (a
    figure) then its caption (body), a process's steps, a checklist's rows, a concept graphic's or timeline's rows
    and notes (a year a figure). The answer's texts name each by its element's ref and `part` (`stats[0].value`).
    The Key Stats, Process and Timeline layouts used to keep their sample numbers whatever the call gave;
  - `table`: the layout's first table, every row at once (header row first, any size), its cell styles and first
    column's width kept where they still fit;
  - a slot the change never named that still holds sample words is said in one line (`Still the layout's sample:
body[0] "Presenter name · October 2026"`), so a page is not shared still reading its sample. A text given longer
    words than its box holds shrinks its type to fit (to 60% at the least, `shrinkTextToBox`) rather than running
    onto the line under it.

  A **figure**, a text with no letter or a number with a unit or two (`09:00`, `73%`, `3.2M`, `“`, `01`), is one of
  `figures`, so a stat slide's big numbers are written in the same change as its words (an eval run of the coffee
  pitch deck left `86k` and `4.8` as samples when figures had no slot). Slots are read from the layout's sample
  before any words go in, so words written into a figure's slot keep that slot. A slot left out keeps its sample. `bullets` given fewer items
  than the layout has drops the rest, each with its dot ("Removed the layout's 2 unused bullets."); `body` given fewer
  keeps the rest's sample and says so ("2 body texts keep the layout's sample: change them by ref"); a list given
  more, or a slot the layout lacks, places what fits and says what was not placed. Nothing given is dropped in
  silence. A headline given longer words is refitted as the layout fits its own (`headlineTextScale`: the type shrinks
  until one line fills the box's width, never grows). `text` without a `layout` is refused (`invalid_value`), and so
  is a key other than the four, a slot that is not text, or a list past `LAYOUT_SLOT_ITEMS_MAX` (60) items or a text
  past `LAYOUT_TEXT_MAX` (2,000) characters.

  Slot names are a contract assistants learn: a layout's slots change only when its texts do, and the
  [table](layout-slots.md) is checked against the layouts by a test, so a change to one shows in review.

- **The answer**: one line per change ("Added page 3 (slide, 16:9) from layout Title", "Deleted page 2 and 4
  elements on it"), then the tab's pages as they now are: place, id, name, kind, size and orientation, the page's
  rectangle on the canvas (`x, y, width, height`) and how many elements are on it. Elements are put onto a page with
  `update_document`, at coordinates inside its rectangle.
- **A laid-out page's texts**: each page this call laid out (an `add` with a `layout`, or a `layout` change) also
  lists its `texts`, `{ ref, slot, text, sample? }` for every text on it (`sample: true` on one still holding the layout's sample, given no words; an eval run of the pitch deck asked for it, to tell leftovers from its own words) in the layout's order: the ref `update_document` and
  the views take, its slot (`title`, `subtitle`, `bullets[0]`, `body[2]`, `figures[0]`, a list's by its index), and its words, cut to `PAGE_TEXT_SAMPLE_MAX` (80) characters with
  an ellipsis. So the sample text left to replace, and its ref, come back in the answer rather than from a
  `read_document` call. Bounded for the 150,000-character tool result: the texts of the laid-out pages are listed in
  order while they fit `PAGE_TEXTS_BUDGET` (60,000 characters); a page past it has none, and one line says which
  pages those are and that the `pages` view lists them. Fifty pages of the fullest layout (40 texts each) answer in
  well under the cap (`page-texts-budget.test.ts`). Charts, tables and the other content kinds keep their sample data
  and are not listed: the `pages` view prints them by ref.

### Restyling a tab

`tab_style {style, theme, font, finish}` changes the whole tab's look in one change, as the
[style guide](../011-theme/style-guide.md) "Agents" says: a recipe id or `"auto"`, or a theme, typeface or finish alone.
Unknown ids are refused naming the valid ones. `style_document {documentId, tabId?, style, theme, font, finish}` runs it on one tab, or on every tab the caller
reaches when none is named, so a document's look changes at any time in one call; `update_document` points to it. The
one liveworkspace MCP's `style_item` calls it for a doc. The answer says what it set (`Restyled the tab as editorial: theme
cream, font lora, finish professional, page design Paper Grain`); a page with its own background or design keeps it.

## `write_article`

Writes an article's text from **Markdown**.

- **Which article**: `article` names one by flow id or title (case and spacing aside), alike for `write_article` and `article get`. Absent: the tab's only article; with none,
  a new article; with two or more, refused (`article_ambiguous`) naming them. A named article that is not there is
  refused (`article_unknown`). `new: true` always starts a new article.
- **A new article** is made as the editor's **+** makes one (A4 portrait, or the last page's paper size and
  orientation when it is A4, US Letter or A3), after the last page, or, while the tab's only page is unchosen and
  empty, on that page. On a tab of another kind (a deck, an infographic) a new article is refused
  (`kind_not_offered`): it goes in a tab of its own. `size` and `orientation` may set its paper (an article's sizes, `pageSizesFor('article')`).
- **`mode`**: `replace` (default) writes the article's text anew; `append` adds the blocks after its last block.
- **The Markdown** (the editor's paste reading, `parseMarkdownBlocks`, shared): `#`, `##`, `###` headings (h1 to
  h3), paragraphs, `-` / `*` / `1.` lists by indent (five levels), `- [ ]` / `- [x]` to-dos, `>` quotes, fenced
  code, `---` dividers; bold, italic, strikethrough, inline code and links (http, https, mailto), an underscore
  marking nothing inside a word as CommonMark has it (`snake_case_name` stays as written), and emphasis nesting as
  CommonMark has it (`**bold *italic* bold**`, `*italic **bold** italic*`). A link's edge spaces are written inside
  its brackets (`[see ](…)`), so they stay in the link; emphasis keeps them outside its markers, where CommonMark
  reads them. A heading's closing
  `#`s are dropped (`# Title #` is "Title"), and a heading ending in a space and `#`s is written with the first
  escaped (`## Learn C \#`), so it reads back whole. A paragraph's, a
  quote's or a list item's line ending in two or more spaces or in a backslash (CommonMark's hard breaks) breaks the
  line there, so an address block keeps its lines: a quote goes on into the `>` line after it (a `>` line with no
  break is a quote of its own), a list item into the line after it unless that line opens a block of its own (a
  heading, a list item, a quote, a fence, a divider, a table, a blank line). A line break is written back as a
  backslash at the line's end, a quote's next line opening `> `, a list item's indented under its text; a heading
  stays one line (its break written as a space), as CommonMark has it. Inline code reads and
  is written as CommonMark has it: a fence of any number of backticks, escapes literal inside it, one edge space
  stripped, so code holding a backtick survives the round trip; it keeps its link, bold, italic and strikethrough
  around it. A code block's fence is three or more backticks and only a line of backticks alone, at least as many,
  closes it; code is written with one backtick more than its own longest fence-like line, so code holding a
  ` ``` ` line stays one block. A link's parentheses and backslashes are escaped in its address, so an address
  such as `…/Mercury_(planet)` reads back whole, and a space or other white space in it is percent-encoded
  (`%20`), since a link's address in Markdown ends at white space. Read, an address may hold unescaped parentheses
  balanced one deep, as CommonMark has it, so a hand-written `[Mercury](…/Mercury_(planet))` keeps its whole address. A title or subtitle wrapped in quotes is written
  inside the other quote, so its quotes read back, and its own `[^` is written `\[^` (a backslash before a `[`, a
  backslash or its end doubled), so only a footnote's reference reads back as one; without front matter an opening
  divider is written `***`, never read as front matter. A paragraph's, a heading's, a quote's or a list item's line
  keeps its leading and trailing spaces, written `&#32;` (CommonMark's reference for a space, read as one outside
  code; a literal `&#32;` is written `\&#32;`), where reading a line would trim them. A line holding only
  `\pagebreak` is a page break. A pipe table (a header line, a `|---|` line, then rows) is a table block, its header
  line the header row unless every header cell is empty (then no header row and no such row); cells keep their
  inline marks and links, `\|` is a literal bar, and a `<br>` in a cell is a line break. A table is written back the
  same way, its cells' bars escaped. A line holding only `[TOC]` is a contents block (its depth written as `[TOC 2]`
  when it lists fewer than three levels).
- **Front matter** sets the title and subtitle: a first line `---`, then `title: ...` and `subtitle: ...` lines, then
  `---`. They become the article's `title` and `subtitle` blocks, first. Without front matter the text is written as
  given (a replace keeps no old title). An append's front matter sets the article's own title and subtitle where
  they are (a missing one goes first, a subtitle after the title), never a title block after the last block.
- **Zones** (objects and drawings in the text) are written as a line `[zone <id>]`, as the `pages` view prints them.
  A replace keeps a zone exactly where its line is (an append leaves a zone it names where it already is); a zone of the article whose line is missing is removed with the
  elements in it, and the answer says so ("Removed zone z-12 and 3 elements"). An unknown zone id is refused
  (`zone_unknown`). New zones are made in the editor, not by agents.
- **Margin notes** live on runs; a replace keeps none and removes their markers, saying how many; append keeps them.
- **Style**: `look` (`clean`, `classic`, `report`, `notebook`, `bold`), `accent` (a hex) and `pageNumbers` set the
  article's style, the rest left as it is.
- **Limits**: the Markdown at most **400,000** characters (`ARTICLE_MARKDOWN_MAX`), the article at most
  `MAX_ARTICLE_BLOCKS` (5,000) blocks, a block at most `MAX_ARTICLE_BLOCK_TEXT` (20,000) characters; past any of
  them the call is refused (`article_too_large`) saying which. The tab's own byte cap has the last word
  (`tab_too_large`).
- **Locked** article pages refuse it (`page_locked`).
- **On a stack of flashcards** each card is an article of its own: `article` names a card by flow id or title (an
  unknown or ambiguous name is refused saying "cards"), `new: true` adds a card after the last, a size other than
  `card` or a portrait orientation is refused (`size_not_offered`), and the blocks go through `flashcardBlocks`: page
  breaks, zones and contents blocks are left out and a table is written as a list, the answer saying so. A card never flows: writing
  past its foot is kept, and the editor marks it Too long.
- **How easily it reads**: every article summary (`write_article`'s answer, `change_pages`', the `pages` view)
  carries the editor's Word Count figures ([Article pages](../007-editor/article-pages.md) "Word Count", one
  function, `articleReadability`): `readability` with `readingMinutes`, `sentences`, `wordsPerSentence`,
  `longSentences` (over 30 words), `ease` (the Flesch Reading Ease, or null when the writing is not English) and
  `level` in the line's words ("Easy to read" to "Hard to read", or null). The pages view's article line adds "4 min
  read · Easy to read · 2 long sentences". So an assistant asked to make an article plainer can check its result.
- **The answer**: the article's flow id, title, pages, block count and words, and the page count it reaches is
  settled in the editor (below), said plainly: "Written: 42 blocks, 1,830 words. The article flows onto more pages
  as it is laid out in the editor."

## Held paragraphs

A person typing in an article holds the paragraph (or table cell) they type in
([Article pages](../007-editor/article-pages.md#holding-a-paragraph)). An agent's article write that would change a
held block, put it elsewhere, remove it or change a held cell (a whole-table write counts as changing every cell of
its table) is refused, nothing written: `409 paragraphs_held`, its message naming each holder and the paragraph's
opening words ("Sam Lee is writing in \"The plan for spring…\". Try again once they pause, or leave that paragraph
as it is."), and `held` listing each `{ flow, blockId, row?, col?, by: { name, color } }`. A write that leaves every
held block as it is goes ahead. The CLI and the MCP give the refusal the hint `wait for them to pause with: --wait-held
<seconds>`. Page changes never touch the writing and are never held.

- Every hold counts, whoever holds it, the agent owner's own included: people outrank agents, and a person mid-word
  would lose it.
- A write without a token (a person's own script session) is never held, as a person's revert is not
  ([Agent changesets](agent-changesets.md#held-elements)).
- The room's answer is the source; when it cannot be reached within the selections timeout, nothing counts as held
  and the api logs `[pages-agent] holds-unreachable`.
- The CLI's `article set --wait-held <seconds>` retries every 2 s while the write is held, up to the seconds given;
  the MCP answers the refusal, which the model retries.

## Pages for the writing

Where a line breaks is measured by the editor, so the server never sets an article's pages (an answer's
`estimatedPages` and a preview's writing are estimates, `article-layout-estimate.ts`, and change nothing)
([Article pages](../007-editor/article-pages.md) "Flowing onto pages").

- An article whose writing reaches past its last page is grown by an editor that is not its writer at two moments
  only: the first lay-out after **an agent's write** reaches it (the relayed `article` op says `agent: true`), and
  the first lay-out after **the tab loads** (a writer who left before settling). Pages are added, never removed, as
  the writer's would be; shrinking stays the writer's. The one exception is the pages that grow itself just added:
  the writing is measured across the pages that exist, so a footnote or a repeated table header on a page not there
  yet takes no room, and a grow from one page can land a page short or a page over. Once it has grown, the editor
  measures again on the real pages and settles the pages it added (more, or fewer, never under the count it found),
  for up to four lay-outs, then stops. The grow waits until the page's web fonts are in, so a
  lay-out measured in a fallback font never adds a page the real type does not need. Any other time the writer settles, as today, so two devices
  measuring type a line apart never take turns adding and removing a page.
- Two editors growing it at once each send their pages; the `tab-meta` patch is the last one's, whole, so the row
  never holds both sets, and the next lay-out settles what is left.
- A locked page holds the article as it is: nothing is grown.

## Reading: the `pages` view

`read_document` with `view: "pages"` (the CLI's `page ls`, and `read --view pages`) answers, for a Pages tab:

- each page in row order: place, id, name, kind, size and orientation, the rectangle, background, locked, and the
  refs of the elements on it (the outline's refs, [Document views](document-views.md));
- each article: flow id, title, its pages' places, block count, words, how easily it reads, style look, and its
  writing as Markdown in the form `write_article` takes (front matter, `[zone <id>]` lines), so read, edit, write
  back round-trips;
- the layouts each kind on the tab offers, by id and label.

The view keeps to the
read budget: past it an article's Markdown stops at a block boundary with "(truncated: N more blocks; read with
`article get`)". The outline's header names a Pages tab's page count and points at the view.

## The route

`POST /api/documents/:id/tabs/:tabId/pages` with `{ pages?: PageChange[], article?: ArticleWrite, base?: rev }`
(exactly one of the two).

- Open to anyone who may edit the tab (a person's session or an API token); a read-only token is refused as every
  write is.
- Reads the tab at its revision, applies the engine, and writes the tab at that revision: elements through the
  changeset write (so their ops are recorded, merged into later saves, relayed and revertible), the pages and
  articles with them in the same batch. A revision that moved meanwhile is read again and applied
  once more; a second move answers `409 tab_busy`.
- Relays to the document's room what an editor's own edit sends: the changeset's element ops, a `tab-meta`
  patch of the tab fields that changed (`pages`, a `tab_design`'s `pageDesign`, and a `tab_style`'s `theme`, backdrop,
  `newPageBackground`, `finish` and `font`), and the `article` ops (block diffs) of each article written. The room relays without
  reading them, as it does an editor's.
- **Known gap** (the tab rename's, [Agent changesets](agent-changesets.md#whole-tab-saves-and-tab-renames)): a
  whole-tab save an editor already had in flight when the write landed carries the pages and writing it had. The
  relay reaches that editor first in every other case, and its next save carries the agent's.
- Refusals answer `400` (or `409`, `413`) with `{ error: <code>, message }`, the codes above, the same text on the
  CLI and the MCP.

## Observability

Every decision logs with the `[pages-agent]` fingerprint: `applied` (document, tab, changes, rev), `refused`
(code, change index), `held` (document, tab, held count), `holds-unreachable`, `stale-retry`, `relay-missed`, and in the editor `[article] grown for an absent writer`
(flow, pages).

## Telemetry

- An agent's page change or article write sends the server-side `Agent · Applied` with its front door (`Mcp`,
  `Cli`, `Api`), as a changeset does; a refusal sends nothing.
- Reading the `pages` view sends `Agent · Viewed · Pages`, as every view does.
- Each tool call and CLI verb counts as every one does: `Mcp · Used · ChangePages|WriteArticle` and
  `Cli · Used · PageLs|PageSet|ArticleGet|ArticleSet`, charted on the telemetry dashboard (`liveworkspace/apps/site/app/telemetry/livedocuments`).
- The editor's grow for an absent writer is not a person's action and sends nothing.

## Non-goals

- Agents making zones (objects and drawings in the text) or margin notes.
- Exact page counts for an article without an editor.
- A picture of the pages in the tool answer (the PNG the diagram tools return draws elements, not pages).
- Recording page and article writes in the changeset history for revert (only their elements are).
