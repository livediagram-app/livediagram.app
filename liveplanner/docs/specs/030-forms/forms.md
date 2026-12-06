# Forms

A **Form tab** is a Plan tab that holds one form: questions someone builds in place, shared as a **form link**
that anyone can open and fill in without an account. Each **response** becomes a card on a Board tab of the same
project, in the status the form names, so collecting answers leads straight into working them on a board. It is
liveplanner's answer to Google Forms: building a form, sharing it and reading the answers happen in the project
where the work then happens.

## Why

Boards and Sheets are where a team keeps its data, but data often starts with someone outside the team: a bug
report, a job application, an event RSVP, a feature request. Today that means a separate forms product, then
copying answers across by hand or through an integration. A Form tab removes the hop: the form is built beside the
board it feeds, every answer arrives as a card already in the right column, and the people answering never see the
project.

## Domain language

| Term                | Meaning                                                                                       | Not                           |
| ------------------- | --------------------------------------------------------------------------------------------- | ----------------------------- |
| **Form tab**        | A tab of kind `form`: one form, filling the tab                                               | form page, survey tab         |
| **form**            | The definition a Form tab holds: its heading, sections, questions, look and where answers go  | survey, questionnaire         |
| **section**         | One page of a form, shown alone with Next and Back; a form has at least one                   | page, step                    |
| **question**        | One thing a form asks: a prompt, a question type, whether it is required, and its answer slot | field (that is a card's)      |
| **question type**   | What a question takes (Short Answer, Multiple Choice...)                                      | field kind (that is a card's) |
| **mapping**         | Where a question's answer is kept on the card: Title, Description or one custom field         | binding, link                 |
| **destination**     | What every response makes: a card type and a status, shown on every board that takes them     | target, inbox, a board        |
| **form link**       | The public address of a published form (`/form/<code>`); it grants nothing on the project     | share link (that is a doc's)  |
| **respondent**      | Anyone filling in a form through its form link; always anonymous                              | user, visitor, submitter      |
| **response**        | One submitted set of answers; it is made into one card                                        | submission, entry, reply      |
| **response number** | The form's own running count, 1, 2, 3, never reused (`Bug Report #14`)                        | key (that is the card's)      |

A Form tab is a tab **Kind** ([Domain language](../003-system-architecture/domain-language.md)), as a Board tab is:
it is what the tab is and it brings its own behaviour. It is always in Plan mode.

## The Form tab

- A Form tab follows the Plan tab kinds' rules ([Plan tabs](../026-plan/plan-tabs.md#the-kinds)): always in Plan,
  no palette, its tab menu lists no modes. Its glyph, where tabs are listed with one, is a clipboard list.
- The tab and its form share one name ([Names](../026-plan/plan-tabs.md#names)): the form's **heading** is the tab's
  name. Renaming either renames both in one undo step. A Form tab still on its default name takes its starter's name
  ("Bug Report"); a tab with a name of its own gives it to the form.
- The form is stored on the tab (`tab.form`), as a Dashboard's layout is, and syncs and undoes as tab content.
- A Form tab whose form is removed (none can be from the UI; an agent or a stale copy could) shows Start Planning.

### Starting a form

Start Planning ([Plan mode](../026-plan/plan-mode.md#starting-a-board)) gains a **Forms** category after
Spreadsheets ("A form anyone can fill in from a link. Each response becomes a card on a board or a row in a
sheet."), its cards each a picture of the form over its name and line. Each starter's responses go to a board (cards
to work through) or a sheet (rows to count and read across), and its picture carries a badge in its top right corner
saying which, a board's icon or a sheet's; Blank Form, which goes nowhere yet, has none:

| Starter             | Responses to |
| ------------------- | ------------ |
| **Blank Form**      | Nowhere yet  |
| **Bug Report**      | A board      |
| **Feedback**        | A sheet      |
| **Feature Request** | A board      |
| **Event RSVP**      | A sheet      |
| **Job Application** | A board      |
| **Contact**         | A board      |

| Starter             | Line                                     | Questions (type → mapping)                                                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Blank Form**      | Start from nothing                       | None: the add bar offers the first                                                                                                                                                                                                                                               |
| **Bug Report**      | Reports land on your triage board        | Summary (Short Answer → Title, required); What happened? (Paragraph → Description, required); Severity (Single Choice → Severity); Email (Email → Email)                                                                                                                         |
| **Feedback**        | Ratings and comments, ready to sort      | How would you rate us? (Rating, stars → Rating, required); What did you like? (Paragraph); What could be better? (Paragraph); Email (Email → Email)                                                                                                                              |
| **Feature Request** | Ideas from anyone, voted on by your team | Idea (Short Answer → Title, required); Why do you need it? (Paragraph → Description); How important is it? (Rating, numbers "Nice to have" to "Essential" → Importance)                                                                                                          |
| **Event RSVP**      | Who is coming, and what they need        | Name (Short Answer → Title, required); Email (Email → Email, required); Attending? (Single Choice → Attending, required); Dietary needs (Multiple Choice → Dietary Needs)                                                                                                        |
| **Job Application** | Candidates straight into your pipeline   | Section "About You": Full name (→ Title, required), Email (→ Email, required), Portfolio or LinkedIn (Link → Profile); Section "Experience": Years of experience (Number, whole, 0 to 60 → Years of Experience), Why do you want to join us? (Paragraph → Description, required) |
| **Contact**         | Messages you can assign and close        | Name (Short Answer → Requested By, required); Email (Email → Email, required); Subject (Short Answer → Title, required); Message (Paragraph → Description, required)                                                                                                             |

Choosing a starter makes the tab and any new Board tab in one change and one undo step; the card type and fields
it brings are a card-type change of their own and stay after an undo, as a template's types do:

1. makes the tab a Form tab holding the starter's form;
2. picks the **destination**: for a board starter, the project's first Board tab whose board takes a card type the
   starter suits (a Bug for Bug Report, an Idea for Feature Request), else a new Board tab after the Form tab named
   "<Form> Responses" with three columns (**New**, **In Progress**, **Done**), its status **New**; for a sheet
   starter, a new Sheet tab "<Form> Responses" after the Form tab (in its theme) holding one blank sheet, made at
   once (without opening its tab) so responses have a sheet before anyone opens it, and steps 3 and 4 are skipped.
   The sheet's create waits for the new tab's own save (`whenTabSaved`, `../packages/workbench/src/lib/tab-saved.ts`, noted by
   autosave, at most `TAB_SAVE_WAIT_MS` 8 s), so it never reaches the server ahead of its tab and comes back 404 to
   be retried: a new form leaves the console clean;
3. picks the **card type**: the starter's ready-made type, the project's own copy first (Bug for Bug Report, Idea
   for Feature Request, Candidate for Job Application, Request for Contact), else a new type named after the form
   ("Feedback", "Event RSVP") in the starter's colour with the checklist glyph;
4. adds the custom fields the starter's mappings name to that type (a field of that name and kind already on it is
   reused, never doubled, and a choice field gains any option it lacks); a new choice or rating field (Severity,
   Rating, Importance, Attending) is drawn on the card face, so it reads at a glance on the board.

Blank Form makes no board, sheet or card type: its responses go nowhere until one is chosen, from the
[connect box](#responses-go-to-and-settings) above its title or Responses Go To, as a sheet may be wanted rather
than a board.

**Describe a Form**, a card after Blank Form (and a choice on an empty Form tab), drafts the form from
someone's words with AI and shows it to check before anything is made ([Describe a Form](describe-a-form.md)).

**As templates**: each starter is also a template (`<starter>-form`: Blank Form, Bug Report Form, Feedback Form,
Feature Request Form, Event RSVP Form, Job Application Form, Contact Form; `packages/templates/src/form-templates.ts`),
so a form is made from the template step, the landing page's gallery (its **Forms** category, Blank Form on Blank
Slate) and a `/new?template=` link as it is from Start Planning. A form template makes an empty Plan tab and the
editor starts the starter's form on it: from the template step at once, from `/new` once the new project's tab is
open (the starter waits in `sessionStorage` under the tab's id, `lib/pending-form-start.ts`). The tab's name, when it
has one of its own, names the form and its Responses tab. Only the editor can start a form (its card type, its sheet),
so form templates are `editorOnly`: left out of the agents' catalogue (`list_templates`), and refused where an agent
names one (`create_project`, `add_tab`, a changeset's `replace`, the CLI's `--template`) with how its form is made
instead: "`contact-form` starts a form, which only the editor makes from a template: make it with add_form (starter
`contact`)". Built there, it was an empty Plan tab and no form.

**In a plan template**: a [Plan template](../026-plan/plan-templates.md#how-a-template-with-tabs-is-made) may hold
a Form tab. Its catalogue entry names a **starter** and the template tab its responses go **to**, by that tab's name:
a Board tab, whose board's first card type the responses are made as, in its first column; or a Sheet tab, a row each
on its sheet. Help Desk's **Contact Form** sends Contact to its **Tickets** board as Tickets, in New; Event Planner's
**RSVP** sends Event RSVP to its **RSVP Responses** sheet; Kanban Board's and Feedback Board's **Request Form**, Bug
Tracker's **Bug Report** and Hiring Pipeline's **Application** send theirs to their boards
([Forms a template holds](../026-plan/plan-templates.md#forms-a-template-holds)).

- The form is the starter's, built as Start Planning builds it (`buildStarter`), its heading the tab's name. Every
  question maps to a field the target's card type already has, so the template brings no card type or field of its
  own beyond its boards' ready-made ones: a starter field whose name the type lacks is named, in the entry, after the
  type's field that takes it instead (Contact's Requested By is a Ticket's **Customer**), and a question whose field
  the type lacks and the work does not need can be left out (`leaveOut`, by the field's name). None is: each
  template's own type holds every field its form maps (a Bug's Severity, a Candidate's Years of Experience;
  [Plan templates](../026-plan/plan-templates.md#forms-a-template-holds)).
- It is made on every path that makes the template's tabs (the New Project wizard, a start screen, the MCP's
  `create_project` and the api's seeded create), as a pure part of the tab, so it exists the moment its project does,
  with nothing for the editor to finish. A replace (`add_tab`) makes only a template's first tab, never a Form tab.
- A Sheet a template's form feeds is titled after its tab ("RSVP Responses"), as a Responses sheet Start Planning
  makes is; every other template sheet keeps its own title. It is made **with the form's headers** (#, Submitted and
  every question, bold, the first row frozen) and the form remembers each header's column, so a new Event Planner's
  RSVP Responses is not blank before its form is opened, and opening the form writes nothing twice.
- The template's Overview shows the form's **Responses** figure ([Form Metrics](../026-plan/plan-tabs.md#form-metrics)),
  placed after its metric tiles: Help Desk's Contact Form, Event Planner's RSVP.
- It starts **unpublished**, as every new form does: no form link until an Editor publishes it from Share Form.
- Once made it is an ordinary Form tab: renamed, rebuilt, pointed elsewhere or deleted like any other.

**From a board**: a Board tab's board (not an All Cards or Archive one) offers **New Form** as its own row at the end of
its cog's menu, for an Editor. It makes a Blank form named "<Board> Form" on a new Form tab right after the board's
tab (in the board tab's theme), its responses going to that board's first column as the board's first card type, and
opens it, in one undo step.

## Building a form

An **Editor** builds the form **in place**, and everything about it is edited there, on a phone as on a desktop: no
side panel. Until the form's responses have somewhere to go (no board and no sheet chosen), its questions are shown
dimmed and cannot be selected, changed, moved or added to (no add bar; an empty form reads "Choose where responses go
above, then add questions."): the connect box under the title is the one thing to do first. Its heading, description
and Settings stay editable. The Form tab shows the form as respondents will see it, centred in a column 640 px wide (880 px when its
[Width](#responses-go-to-and-settings) is Wide; full width less 16 px gutters on a phone), on the tab theme's background. The column holds still as the form grows past the screen: room for the scrollbar is kept on both sides from the start, so selecting a question (which opens its settings) never nudges the form sideways. The form's **status bar** (see
[Hearing about responses](#hearing-about-responses)) is its palette: on a desktop it sits where every other tab's
palette does, centred in the top row at the menu box's height (12 px down, at the toolbar's UI scale), drawn as the
shared toolbar card (hairline border, soft shadow, 36 px controls, hairlines between its groups, as livehuddle's
palette is); on a phone it heads the form's column. It ends with the form's **Settings** (the cog, named). It has no help link.
On a desktop the bottom-right cluster (Style, Layers, zoom) sits 20 px further in and 12 px further up over a Form tab,
clear of the page's own scrollbar down its right edge; a phone's scrollbars float over the page and take no room.

- The answer controls the builder draws (unselected questions, and a selected one's control) are a picture of the
  form: they show a not-allowed cursor and take no input; a press on one selects its question. For a screen reader an
  unselected question is one button, "Edit question: <prompt>", stretched across the card (the picture of it hidden
  behind that name), with its grip a control of its own beside it rather than inside it.
- **Share Form** is the header's Share button: on a Form tab, for someone who may edit it, the header's **Share** is
  **Share Form** (filled once the form is published), so the page never shows two share buttons. Everyone else keeps
  the project's Share. **Preview** sits to its left in the same corner (**Edit Form** while previewing, filled then),
  so trying the form and sending it out are side by side.

### The form card, top to bottom

- **Cover**: a band 160 px tall (96 on a phone) across the top of the column, painted with a colour background
  (`@liveworkspace/page-background`): a **Background** section with **Solid**, **Gradient** (the tab theme's gradients
  first) and **Animated** (the background motions, moving on screen; still under reduced motion), then **Pattern**.
  Above them, **Picture**: **Add Picture** opens the [picture picker](#pictures); once set, its thumbnail with
  **Change** and **Remove**, and **Position** (a slider, top to bottom, previewed on the band as it moves) for where it
  sits in the band. The picture fills the band (cropped to cover it), a pattern drawn over it, a colour under it
  while it loads; a Search pick's credit sits in the band's corner. Stored as `form.cover`
  (`{ fill?, pattern?, imageId?, focus?, credit? }`: the `@liveworkspace/page-background` shape and the picture's id,
  its focus 0 to 100, 50 when absent, and its credit up to 300 characters). A hover previews on the band; a press
  sets it.
  Without a cover, a 10 px band of the form colour. **Add Cover** / **Change Cover** on hover (always shown on a
  touch screen, which has no hover) opens the cover popover, with **Remove Cover**.
- **Heading**: the form's name (1 to 80 characters), edited in place (renaming it renames the board or sheet its
  responses go to while that is still on its automatic name, "<Form> Responses" or a default tab name, and a Sheet
  tab's sheet with it); **Description** under it (up to 1,000
  characters, plain text with line breaks and links made clickable), placeholder "Add a description".
- **Questions**, each a card. The selected one (click, or Tab onto it and Enter) shows its editing chrome: a
  **left accent bar** in the form colour, the prompt as an editable field beside its **type button**, the help text
  under it ("Description (optional)"), a choice question's options, a text answer's box (Short Answer, Paragraph,
  Number, Email, Link, Phone) as respondents see it with its **placeholder** typed straight into it, grey as it will show
  ("Placeholder: shown in the box until someone types." under it; emptied, the type's own hint), or any other type's
  answer control as respondents see it, disabled; its own **settings** in a tinted block (bounds and Whole Numbers Only, fewest and most
  picks, Show as Dropdown, scale, style and end labels, a Date Range's Include Time, a Checkbox's **Words Beside the
  Box**, and a [Default Answer](#a-default-answer): whichever its type has), and a **footer**: **Answer goes to**
  (a badge naming the mapping, opening [Answer Goes To](#mapping-where-an-answer-goes) under itself, a sheet on a
  phone, which closes once a choice is made), **Move Up**, **Move Down**, **Duplicate**, **Delete** and
  **Required**. Selecting a question grows its card open to the editing chrome, and letting go shrinks it back
  (220 ms; none under reduced motion). Escape lets go of it. Unselected questions show exactly
  what respondents see. Text is saved as typing pauses (half a second) and when a field is left, so typing is one
  undo step a pause, not one a key.
- **Pasting a list of questions**: several lines pasted into a question's empty wording make a question a line: the
  first words this question, each line after it a new question of the same type under it, in order, the last one
  selected. Blank lines and a list's own marks ("1.", "2)", "-", "•") are dropped, a wording is cut at 200
  characters, and the paste stops at the most questions a form holds (100). One undo step. A single line, or a paste
  into wording already typed, pastes as text.
- **Sections**: a form with more than one section draws each, the first too, as a block headed by a band: a grip
  (drag the section, its questions with it, to another place: a line marks where it lands, Escape cancels), **Move
  Section Up** and **Move Section Down**, and on every section but the first **Delete Section**; then its own title
  and description. The first section's title, when set, shows under the form's heading on the form link's page. A
  later section's block ends with its rule's badge ([Showing a section only
  sometimes](#showing-a-section-only-sometimes)). A section moved first loses its rule (the first section always
  shows).
- **Add bar**: at the foot of **every section**, so a question is always added where it is wanted: a pill with **Add
  <Type>** (the selected question's type, as people tend to ask runs of the same kind; Short Answer with none), an
  arrow (tooltip **More Question Types**) opening the **Add a Question** gallery, and **Add Section**, which adds an
  empty section after this one. A question is added after the selected question when that is in this section, else
  at the section's end. The new question is selected with its prompt focused.
- **Add a Question gallery**: the dialog Add an Action uses (the dialog hero header with its own art, a form card
  with a plus; a search; a rail of the groups from `sm`, chips on a phone, where it is a bottom sheet), every type as
  a tile in six groups: **Text** (Short Answer, Paragraph), **Choices** (Single Choice, Multiple Choice, Checkbox,
  Colour), **Ratings and Numbers** (Rating, Number, Duration), **Dates** (Date, Date and Time, Date Range), **Contact
  Details** (Email, Phone, Link) and **Content** (Text, Callout, Link Button, Picture: [content
  blocks](#content-blocks)). A tile is a small picture of the question being answered (playing on hover or focus; still
  on touch and under reduced motion), the type's icon, its name and a line on what it collects. Picking one adds it
  as **Add <Type>** would (after the selected question, selected and focused) and closes the gallery; Escape or the
  close leaves it with nothing added. The arrow keys walk the tiles, Down from the search reaches the first and
  Enter in the search adds the first match. A later section's header has **Delete Section**: its questions
  join the section before it.
- **Drag** a question by its handle (six dots at its top, on hover, always on a touch screen, and on the selected
  card; mouse, pen or touch) to
  reorder it, between sections too: a line in the form colour marks where it will land, the page scrolls near its
  edges and Escape cancels. Alt+Up and Alt+Down move the selected question from the keyboard.

### Content blocks

Not every part of a form asks something: a form often needs to explain a concept, point to a policy or show a
picture. A **content block** sits between questions, in any section, and asks nothing. It is stored among the
section's questions (type `content`, so it orders, drags, moves and duplicates as a question does) with `block`:

- **Text**: a heading (optional, the block's `prompt`) and text (up to 2,000 characters, line breaks kept, links made
  clickable).
- **Callout**: the same, on a tinted panel with an icon, in a tone: **Info**, **Tip** or **Warning** (`tone`). Read
  out as a note.
- **Link Button**: a heading and text, then a button opening `url` (`https://` only, up to 2,048 characters) in a
  new tab, its words `linkLabel` (up to 60 characters, "Open Link" when empty).
- **Picture**: a picture from the [picture picker](#pictures) (`imageId`), drawn at the column's width, its text as
  its caption and its alt text.

Selected, a block's card shows the block kind as chips (changing kind keeps its words), the tone chips for a
Callout, its heading and text, a Link Button's address and button words, a Picture's Choose / Change / Remove, and
**As People See It** under them. Its footer reads "Asks nothing: shown as it is": no Answer Goes To, no Required, no
Default Answer. A block is never a question: it has no answer, no mapping, no sheet column, and no problems; its type
cannot be changed to a question's or back. A section rule or card type rule never names it.

### Pictures

A form's cover and its Picture blocks show pictures stored for the plan, as a card's Image field's are
([Who sees the bytes](../026-plan/items.md)). The **picture picker** (a dialog, a tall sheet on a phone) has three
tabs:

- **Upload**: a drop zone, or a file chosen (PNG, JPEG, WebP or GIF), uploaded for the plan.
- **Your Images**: the person's own gallery (every app's pictures, newest first: `GET /api/images`, theirs alone, never
  a workbench session's or a token's); one picked is **claimed** for the plan (`POST /api/images/:id/claim?p=`, its
  owner only, a Participant at least on the plan), so the plan holds a grant for it as for an upload.
- **Search**: openly licensed pictures from Openverse, the editor's image search (`@liveworkspace/workbench`'s
  search pane, shared with livedocuments); a pick is uploaded for the plan and keeps its credit line.

**Who sees them**: in the builder and Preview, everyone who may read the plan, as a card's pictures (the plan room
serves a picture a Form tab's data names, within a tab-scoped link's own tab). On the form link's page, anyone with
the link: `GET /api/forms/:code/images/:imageId` serves only a picture the form shows now and the plan holds a grant
for, else the same 404 as a missing form (limited per network on its own key, cached in the respondent's browser for
an hour). A plan's form pictures are among the pictures it reports to the media sweep (`outbox` triggers on the tabs'
data), so a picture a form still shows is never swept. A plan kept only in this browser says pictures come once it is
synced.

### A default answer

A question that is not Required may have a **Default Answer** (`fallback`): its answer when the respondent leaves it
empty. It is set on the selected card's answer itself: a small **Default Answer** toggle at the top right of the
answer box (or the options) turns that area into the question's own control, as respondents answer it, with **Clear**
beside its hint; pressed again, the area goes back to the placeholder (or the options). It starts off, every time a
card is selected, and shows a dot while a default is set. A default is kept only when it is an answer the question
accepts ("That isn't an answer this question accepts." otherwise). A Checkbox (unticked is its answer), a Date Range and a content block have none;
making a question Required drops its default. The api and the page check a response with the default in place of an
empty answer, so the card, the sheet's row and the automations see it as if it had been given. Respondents see the
question empty, as ever.

### Showing a section only sometimes

A section after the first can show **only when an earlier answer is** one of some answers (a form branching on "Are
you coming?"):

- **The rule** (`showIf`): one earlier **Single Choice**, **Multiple Choice** or **Checkbox** question, and the answers
  that show the section (any of: a choice's options; a Checkbox's **Ticked** or **Not Ticked**). A Multiple Choice
  matches when any pick is one of them; a Checkbox left alone reads as Not Ticked; an unanswered choice matches none.
- **In the builder**: under a later section's description, a badge reads the rule back ("Always shown", or "Shown
  when Coming? is Yes or Maybe") and opens its editor (a popover; a sheet on a phone): **Always**, or **Only when an
  earlier answer is…** with the question (a select of the earlier questions that fit) and the answers (toggle chips,
  at least one). With no fitting earlier question it says to add one first. Unpicking every answer clears the rule.
- **A broken rule** (its question deleted, moved after the section, changed to a type that does not fit, or none of
  its answers still offered) shows the section always, and the badge says "Always shown: its question was removed or
  changed" (amber) until a rule is chosen again.
- **Filling in**: which sections show is worked out from the answers so far, section by section, and a rule reads
  only answers from sections that show, so a hidden section's answers never decide another's. **Next** and **Back**
  step over a hidden section, the progress counts only the sections that show ("Section 2 of 3"), and the last
  section that shows ends with **Submit** (changing an answer can change which that is).
- **On the api**: a response is checked against, and keeps, only the questions of the sections its answers show; a
  hidden section's required questions are not asked and its answers are dropped.

### Responses Go To and Settings

The status bar's **cog** (an Editor's) opens one panel, 480 px wide under it (a sheet on a phone), headed **Form
Settings** with **Show Me Around**, and switching (two tabs with icons) between **Responses Go To** (first) and
**Settings**; a paused form's fix opens it on Responses Go To, and Tab Style's **Form Settings** row
([Tab Style](../011-theme/canvas-and-theme-dialog.md)) on Settings. Responses Go To leads with two tiles, **Cards on a
Board** and **Rows in a Sheet**, each saying what it makes; then Board and Card Type side by side, the Column chips,
and where a response goes read as a path ("Each response → Bug card → New → Bugs"); the rest (Card Type by Answer,
What a Response Makes, Set Automatically) stays closed until opened.

- **The connect box**: while a form sends its responses nowhere (no board and no sheet), an Editor's builder shows a
  card under the form's title card, drawn as the form's cards are (the accent bar at its left): "Where Should
  Responses Go?", "Choose before you publish: the form can’t take responses until it has somewhere to put them.",
  then two choices side by side (stacked on a phone), each an icon, a name and a line: **Cards on a Board** ("A card
  for each response, to work through. Makes a new board.", Add a Board) and **Rows in a Sheet** ("A
  row for each response, to count and compare. Makes a new sheet.", its New Sheet); and, when the project already
  has a Board or Sheet tab, **Use Existing**, which opens the cog on Responses Go To. It
  goes as soon as the form has a destination that holds, and comes back when it no longer does
  (no board shows its cards, its column or card type gone, its sheet removed), its line then the reason ("Its sheet was removed. Choose where
  responses go."). A Participant or Viewer never sees it.
- **Responses Go To** (the destination): what every response **makes**, a card of a type in a column, and never a
  board ([Card targets](../026-plan/items.md#card-targets); owner, 2026-11-20: "it's not really a board we want it to
  go to, we want it to create a card, which happens to show up on one or more boards"). So there is no Board to
  choose: **Card Type** (every card type of the plan,
  its last choice **+ New Card Type**: a type named after the form, which the board its cards show on also takes when it confines its types,
  made with [a field for each question](#fields-from-the-forms-questions)),
  **Column** (the columns that type can be seen in, as chips). The card type itself is edited from its board, not here. A sentence under it reads the result back: "Each response becomes a
  **Bug** card in **New**.", and under that the boards the card shows on, worked out from every board of the plan
  and never chosen: "Shows on **Bugs** and **Triage**" (each Board tab holding a live board with that column that
  takes that type; the one the form was last seen on first). A destination that no longer holds says why instead.
  - **A card no board shows is never made.** A card type and column that no board shows (the type is on no board,
    or no board taking it has the column) would make cards nobody ever sees, so it does not hold: the box says "No
    board shows {Type} cards, so nobody would see them." with **Add a Board for {Type}**, which makes a Board tab
    after the Form tab, "<Form> Responses", taking that type alone, and sends the responses to its first column, one
    undo step. Picking a type no board has a column for at all adds that board at once, as there is no column to
    choose. The form takes no responses meanwhile (Publish Form is held back, a live form pauses), and a starter or
    an agent making a form for such a type makes the board in the same change (owner, 2026-11-20).
  - **Deleting a board breaks nothing while another shows the card**: the destination holds, the sentence names
    the boards left, and the form keeps taking responses.
  - The form remembers the Board tab it was last seen on (`destination.tabId`): only where its buttons open, the
    board whose look What a Response Makes draws, and what a build from before card targets reads. Nothing is judged
    by it, it may name a tab that is gone, and a destination without one holds the same.
- **What a Response Makes**: under that sentence (and under a Sheet's), a disclosure, closed by default, previews what
  one response makes, live as the form is built: the card drawn exactly as its board draws it (the board's card face,
  colours, card fields and size, the card type's display), filled with a sample answer to each question (a Rating 4 of
  5, a Single Choice its first option, a Date a week away, an Email ana@example.com, a Short Answer one its wording
  suggests or "Sample answer"); under the card, where each answer lands: Title, each mapped field with its value, the
  fields set automatically, and **Description** with each unmapped answer as the real card writes it (its prompt in
  bold, then the answer). A Sheet shows the row it adds instead: each column's header and its sample value. It is made
  by the same code the api runs on a real response, so it never differs from what really happens. Hovering a line
  marks the question that fills it, and hovering a question marks its line. Nothing shows while responses go nowhere
  or the destination does not hold. An Editor's, as the panel is.
- **Columns follow the card type** ([the statuses a type uses](../026-plan/item-types.md#the-statuses-a-type-uses)):
  **Column** offers the columns a card of the chosen type can be seen in: every column of every board that takes
  the type, each status once, less those the type does not use, so a response never lands in a
  status its type leaves out and misses the type's own boards. A legacy type (one stored before its list) uses every
  status but those it left out, so it keeps offering every column. Choosing a card type keeps the
  column while the type uses it and otherwise takes the first column the type uses. When none of those
  columns is one the type uses, Column offers no chips and the box under it says so, once ("None of {Board}'s columns
  is a {Type} state. Add one to the board, or choose another card type."; no second line beside the empty chips), and
  **Problems with this Form** lists it.
  - **Add a Board for {Type}** (and the connect box's Cards on a Board) for a type with its own statuses makes the responses board from them: one column per status, in
    the type's order, each named (and coloured) as the project's boards name it (a status no board names keeps its preset column's name, "Won't Fix", never "Wont Fix"), the board taking that type alone. A
    type without its own list (a legacy one) gets New, In Progress and Done, as before, and takes that type alone too.
    A form starter's new board (its own columns) takes the form's type alone as well. A responses board never names the
    Kanban board's Task and Action:
    it once did, which hid the form's type (and its cards) and paused the form as soon as the project gained Task or
    Action.
  - **A saved column outside the type's statuses** (a form from before, or a type changed since) is a warning, never
    a pause: responses keep arriving where they did, and Problems with this Form lists "Its column isn't one of
    {Type}'s states, so its cards miss {Type}'s boards. Choose another column." with Choose Destination,
    until the column is changed. It does not hold back Publish Form or Accepting Responses, and the api never
    checks it.
- **Questions from the card type's fields**: picking a card type under **Card Type** while the form has no questions
  adds one question per field a respondent can fill, in the type's field order, each already mapped to its field, as
  one undo step of its own (Undo takes the questions away and leaves the type chosen). A form with questions never
  gains any from a type pick. The fields and the questions they
  become:

  | Field               | Question                                             |
  | ------------------- | ---------------------------------------------------- |
  | Title               | Short Answer, to Title                               |
  | Description         | Paragraph, to Description                            |
  | Text                | Short Answer                                         |
  | Long Text           | Paragraph                                            |
  | Number, Currency    | Number                                               |
  | Email, Phone, Link  | Email, Phone, Link                                   |
  | Date, Date and Time | Date, Date and Time                                  |
  | Date Range          | Date Range (with Include Time when the field has it) |
  | Choice              | Single Choice, the field's options                   |
  | Multiple Choice     | Multiple Choice, the field's options                 |
  | Rating              | Rating, the field's scale                            |
  | Checkbox            | Checkbox                                             |

  Each question is worded as the type names the field, and a [required field](../026-plan/item-types.md#required-fields)
  makes a required question. Fields a respondent cannot sensibly fill are left out: the built-ins other than Title and
  Description (Status, Assignee, Priority, Labels, dates and the rest), and the custom kinds Person, Labels, Colour,
  Checklist, Image, Comments, Votes, Percent, Duration, Link to Card (Pull Request and Blocked By among them) and
  Calculated. The added questions are ordinary questions: worded, reordered, changed and removed as any other.
  - On a form that already has questions, Responses Go To offers **Add Questions for {Type}'s Fields** under Card
    Type (only while some fillable field has no question going to it, and none has a fixed value): it adds a question
    for each of those fields only, at the end of the last section, as one undo step. Title counts as asked when a
    question goes to Title, and Description when any question's answer goes there.
  - Changing the card type later never deletes or rewrites a question: an answer whose field the new type lacks goes
    to Description, its question saying so, as a [broken mapping](#mapping-where-an-answer-goes) does, until
    [Add Fields for Questions](#fields-from-the-forms-questions) gives it one. Fields set
    automatically keep only those the new type still has with the same value (one undo step brings the rest back).
    Choosing another board keeps them while the card type stays.

- **Fields from the form's questions** (the other way): the questions a field could take are those whose answer goes
  to Description without being sent there: unmapped, or a [broken mapping](#mapping-where-an-answer-goes) (its field
  gone, or the card type changed). A question mapped to Title or to a field that holds keeps it, and the form's
  first Paragraph going to Description stays there while the type has a Description field, so the card keeps its
  body (as a type's Description becomes a Paragraph question going there).
  - **+ New Card Type** makes its type with a custom field for each such question, in form order, each made as
    [New Field "<Prompt>"](#mapping-where-an-answer-goes) makes one (the kind its question type makes, named after
    the prompt and made unique, options and a Rating's scale and a Date Range's Include Time carried over), and maps
    each question to its field, so every answer has a place on the card. Fields stop at the type's 12 custom fields;
    the questions past that keep going to Description. The type and the mappings come as one step: Undo takes the
    form back to its old type and mappings (the new type stays in the catalogue, as New Field's field does). A field
    made this way is never Required: a required question in a section some responses skip would stop the form
    publishing.
  - **Choosing a card type that exists** never changes that type (other boards and forms share it). While some such
    question goes to Description, Responses Go To offers **Add Fields for Questions** under Card Type, drawn and placed
    as Add Questions for {Type}'s Fields is (a dashed button, the count beside it, a tooltip naming the questions),
    while the type has room for a field. It adds a field to the chosen type for each such question, as + New
    Card Type does, and maps each to its field, as one undo step. It is an Editor's, offered only while the form is
    not locked, and never on a destination that does not hold.

- **Filled in automatically** (fixed and automatic values; `destination.fixed`): under the column, **Set
  Automatically** (closed until opened) lists card fields every response's card gets without a question, and **+ Set
  a Field** adds one, offering each field of the type that no question goes to and that is not set already (one
  source per field: a field set here is not offered under Answer Goes To, and one a question goes to is not offered
  here). A field set here takes:
  - a **Choice** field: one of its options; **Multiple Choice**: some of its options; **Labels** (the built-in or a
    Labels field): labels, typed and split by commas; **Text** and **Long Text**: text (up to 500 characters);
    **Number** and **Currency**: a number; **Priority**: Urgent, High, Medium or Low;
  - a **Date** field (Start, Due or a custom Date): **Submitted Date**, or the submitted date plus a number of days
    (0 to 365, "Submitted Date + 7 days" for a due date). The day is read in the time zone of the browser that set it
    (stored with it, so "submitted" means that Editor's day), else UTC.
    The api fills them when it makes the card (after the answers, so a set value always wins), never the respondent's
    browser: a response carries answers to questions only, and these fields have none. A value whose field was removed
    from the type, no longer fits (its kind changed), or names an option the field no longer has is left off the card,
    and Problems with this Form lists "{Field} is set automatically to a value its field no longer has: change or
    remove it." (`broken_fixed`, a publish problem). A required field set here needs no required question.
- **Settings**, in three groups: **Taking Responses**: **Accepting Responses** (the link's switch; dimmed until
  published), **Close On** (a date and time, with Clear; a time already past says the form is closed) beside
  **Response Limit** (1 to 5,000, a plan's cards); **Layout**: **Width**, **Narrow** (640 px, the default) or **Wide**
  (880 px; `form.width: 'wide'`), two tiles each drawing a little page at its width, the builder, Preview and the
  form link's page all following it; **Messages**: **Confirmation Message** (up to 500 characters, default "Thanks,
  your response has been recorded."), **Closed Message** (up to 500 characters, default "This form is no longer
  accepting responses."). A form has no colour setting of its own: it
  wears its tab's [look](#look), changed from **Style** as ever.

### Choosing the card type by an answer

A board destination makes every response one card type by default. A request form often wants a type by answer
("What type of request is this?": Bug makes a Bug card, Feature a Feature card), so a board destination may also hold
**card type rules** (`destination.typeRules`):

- **When it is offered** (progressive disclosure): under the sentence reading the destination back, **Card Type by
  Answer** (closed until opened, as Set Automatically is; open at first while a rule is broken; its count the rules)
  shows only while the destination holds, the plan's boards show more than one card type, and the form has a Single Choice
  (a dropdown included), Multiple Choice or Checkbox question with answers (or it already has rules, so a broken one
  stays in view). Otherwise the destination reads exactly as before, one type, one column. A form with no rules is
  stored as it always was. **+ Add Rule** makes one on the first such question, its first answer, and the first type
  the board takes that has no rule yet.
- **A rule** reads "When **<question>** is **<one or more answers>**, make a **<card type>** card in **<column>**".
  It has the [section rule's](#showing-a-section-only-sometimes) shape (a question and the answers, any of, a
  Multiple Choice matching when any pick is one of them, a Checkbox's Ticked or Not Ticked) and the same picker: a
  select of the questions that fit (any section) and the answers as toggle chips (at least one). The card type is
  one of the types some board of the plan shows, other than the default and other than another rule's (one rule
  per type: a rule takes several answers, so a type never needs two). Its column offers only the columns of the
  boards taking that type that the type uses
  ([Columns follow the card type](#responses-go-to-and-settings)), and choosing the type keeps the column while the
  type uses it, else takes the first column it does. Up to 10 rules; **Remove Rule** (the row's cross) on
  each. Unpicking a rule's last answer leaves it as it was (a rule keeps one answer). Choosing another board under
  **Board** clears the rules (their types and columns were the old board's); Undo brings them back. Choosing another
  default Card Type keeps them, but a rule on the new default type goes (its answers now make that type anyway).
- **The default**: the destination's own Card Type and Column (the sentence then reads "Otherwise, each response
  becomes a **Task** card in **New** on **Requests**.") cover every other answer: an unanswered question, an answer no rule names, a question in a section
  the response did not show, and any rule that is broken.
- **Order**: rules are read top to bottom and the first that matches wins (a Multiple Choice could match two).
- **Each rule's mapping**: Title and Description are the form's (a question going to Title names every card, whatever
  its type, and is not listed under a rule). Fields are per type, as a field belongs to its type: under each rule,
  **Answers on <Type> cards** lists each question that can go to one of that type's fields, each a select of
  Description (the default) and the type's fields that take it (by [the mapping table](#mapping-where-an-answer-goes);
  a field another question uses there marked taken, and choosing it moves it). Changing a rule's type clears its
  fields. The questions' own Answer Goes To
  is the default type's, unchanged; it adds a line when rules exist: "For <Default> cards. Rules map their own
  types' fields under Responses Go To."
- **Set Automatically** belongs to the default type. On a rule's type a set value fills its field only where that
  type has the field with that id and the value resolves (the built-ins Priority, Labels, Start and Due among them);
  others are left off quietly.
- **Broken rules fail visibly, never drop a response**: a rule whose question was deleted or no longer fits, none of
  whose answers is still offered, whose card type was deleted or no board takes any more, or whose column no board
  taking that type has any more,
  **Problems with this Form** lists it ("A card type rule's question was removed: responses use the default card
  type.", and the like), on its question's card too while the question is there. A rule's mapping to a field later
  removed from its type goes to Description and is listed as a broken mapping, and a required field of a rule's type
  no required question fills is listed as for the default type. They are publish problems (they hold back Publish
  Form and turning Accepting Responses back on), but a form already taking responses keeps taking them with the
  default type until they are fixed.
- **Filed on the api**: the api picks the type, its column and its mapping from the stored form and the checked
  answers on each response, by the same code as the builder's preview. A respondent never sends a type, a column or
  a field: anything else in the body is ignored.
- **What a Response Makes** previews the default type's card; with rules, a row of chips above it (the default and
  each rule's type) switches the preview to that type's card, its sample answer chosen to match the rule.
- **Agents**: read_form lists `cardTypeRules` (each `when` in words, "Request Type is Bug", its card type and column
  by name, and `broken` with the reason), checks them among its problems, and try_form files its test card by them
  as the api does. add_form and change_form keep a form's rules; rules are set in the editor for now (responds_to
  to another board clears them, as Board does).
- **Who**: an Editor sets rules; a Participant or Viewer sees nothing new (the cards arrive as any response's do).
- **Through a deploy**: the rules ride on the stored form. An editor tab opened before the build that brought them
  reads the form with its own older `readForm`, which drops `typeRules`, so its next edit to that form would save the
  form without them; that tab is shown the new version prompt ([stale builds](../016-platform/stale-builds.md)) and
  the rules can be added again. The responses meanwhile never fail: with no rules every response takes the default
  type. From this build on, `readForm` keeps `typeRules`, so later additions to a rule round-trip through it.

### Look

A form wears its tab's look, in the builder and on the form link's page alike, so a form on a hand-drawn Doodle tab
reads hand-drawn and one on a Boardroom tab reads crisp. The form card stays white (light) or the dark card colour,
so text contrast never depends on the theme.

- **Colour**: always the tab theme's own colour for each half (the theme's line colour; on Default, the brand blue
  of each half, sky-700 in light and sky-400 in dark), never the card type's or the starter's. It paints the cover's default band, the accent bars, focus
  rings, selected choices, the progress bar, links and the filled buttons, whose labels take whichever of white or
  slate-900 reads better on it (at least 4.5:1 on every built-in theme). A colour an earlier build stored on a form (`accent`) is dropped when the form is read.
- **Font**: the tab font, on everything in the form (a tab with none keeps the app font).
- **Finish**: **Flexible** draws boxes as they are; **Professional** squares their corners (2 px); **Sketch** draws
  every box (cards, fields, choices, ratings, buttons) by hand: a wandering outline at a marker's 2 px in ink
  (slate 700 light, slate 300 dark), neighbours wobbling differently, with a pencil-offset shadow; **Marker** draws
  every box in a felt-tip's 3 px, its ink 86% opaque, its corners a touch uneven (neighbours differently), with no
  shadow. Focus, a pick and an error keep their own outline colours.
- **Backdrop**: the theme's canvas colour, its light or dark half following the viewer, with the tab's **canvas
  style** over it when someone picked one in Tab Style's Canvas (a Form tab is in Plan, whose own canvas is plain):
  a static pattern or an animated one moving behind the form (still under reduced motion), at the tab's pattern
  colour (a colour the theme painted follows the viewer's half), size, speed and strength. In the builder and
  Preview it is the canvas's own style; on the form link's page it comes with the look (`look.canvas`) and stays put
  as the form scrolls.
- The look dresses the form alone: the builder's status bar and the cog's panel are the editor's and keep its look.
- **In the Explorer**: a project whose first tab is a Form tab shows the form, drawn on its look, as its snapshot
  ([Project snapshots](../006-project/project-snapshots.md)), never "Nothing drawn yet"; a tab holding a form is
  never empty, so the empty-project clean-up keeps it.

### Preview

**Preview** (left of Share Form, in the top-right corner) hides every piece of editing chrome and draws the form
exactly as the form link does, working: sections, validation and the confirmation. Escape or **Edit Form** (the same
button, filled while previewing) returns; both start at the form's top.

**Submit in Preview makes the card**, so the whole road from question to board can be tried before the link goes out:
the answers are checked as the api checks them, and the card a response would make lands on the destination, in its
column, with every answer mapped, except that

- its title starts **"Preview: "** (then the Title answer, or the form's heading when no question goes to Title);
- on a **published** form it is a counted **response** (`POST .../tabs/:tabId/form-preview`, an Editor's): it takes
  the next response number and counts toward the total and the limit, is taken while the form is closed too, and
  sends no email; a previewer who had seen every response has seen it too (one with others unseen keeps them new);
- on a form with **no link yet** there is no count to add it to: the editor makes the card itself (no number, no
  **New** dot, the Editor in Created By, one undo step).

The confirmation adds "This was a preview: its card, marked Preview, is on <board>." A destination that cannot take
a card refuses with "Preview can't add its card until Responses Go To names a card type and column."
A form whose responses go to a sheet, in a plan kept only in this browser, refuses with "Preview can't add its row
while this plan is only in this browser. Sync it to liveplanner to try it.": the api writes a sheet's rows, and it has
no copy of the plan. A board's card is made in the editor there, as for a form with no link yet.

### Question types

| Type                | The respondent sees                                                              | Settings                                                                      | Kept as                       |
| ------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------- |
| **Short Answer**    | A one-line text box                                                              | Placeholder, typed into its box                                               | Text, up to 200 characters    |
| **Paragraph**       | A growing text area                                                              | Placeholder, typed into its box                                               | Text, up to 2,000 characters  |
| **Number**          | A number box                                                                     | Placeholder, typed into its box; Minimum, Maximum, Whole Numbers Only         | A number                      |
| **Email**           | An email box                                                                     | Placeholder, typed into its box                                               | An email address              |
| **Link**            | A web address box                                                                | Placeholder, typed into its box                                               | An `https://` URL             |
| **Date**            | A date picker                                                                    |                                                                               | A date (`YYYY-MM-DD`)         |
| **Date and Time**   | A date-and-time picker, in the respondent's own time zone                        |                                                                               | A moment (UTC, with its zone) |
| **Date Range**      | Two date pickers, From and To (date-and-time pickers with Include Time)          | Include Time                                                                  | A start and an end            |
| **Phone**           | A phone box (a phone's number pad on a phone)                                    | Placeholder, typed into its box                                               | A phone number, as typed      |
| **Single Choice**   | Radio buttons (or a dropdown past 7 options)                                     | Options (2 to 20), Show as Dropdown                                           | One option                    |
| **Multiple Choice** | Checkboxes                                                                       | Options (2 to 20), Minimum and Maximum Picks                                  | A list of options             |
| **Rating**          | Stars, or numbered buttons on a scale (Numbers' labels under the first and last) | Scale 3 to 10 (5 by default), Stars or Numbers, Low and High labels (Numbers) | A whole number 1 to the scale |
| **Checkbox**        | One checkbox beside the prompt ("I agree to..."), its own words beside the box   | Words Beside the Box (up to 120; "Tick if it applies", or "Required")         | true or false                 |
| **Duration**        | A text box ("Such as 2h 30m")                                                    | Placeholder, typed into its box                                               | Whole minutes                 |
| **Colour**          | Twelve swatches and **Custom** (any colour)                                      |                                                                               | A colour (`#rrggbb`)          |

- A **Duration** answer is read as a Duration field reads one ("2h 30m", "90m", "1.5h"): "Enter a duration like 2h 30m,
  90m or 1.5h" otherwise. A **Colour** answer is a swatch or a custom colour: "Pick a colour" otherwise. Custom opens
  the one colour picker (docs/specs/004-interface-design/colour-picker.md) in a popover, loaded only when opened.
- A prompt is 1 to 200 characters ("Untitled Question" until typed); help text up to 500.
- Options are 1 to 100 characters (a Choice field's limit, as a question's options may become its field's), unique
  ignoring case (a repeat is put back), edited as a list: Enter adds the next ("Option 3", selected), Backspace in an
  empty one removes it, pasting several lines adds one option a line. An option **moves by its grip** (six dots in the
  gutter at its left, on hover or keyboard focus, always on a touch screen; none on a lone option): drag it (mouse,
  pen or touch) and a line in the form colour marks the gap it will drop into, letting go places it there as one undo
  step, and Escape cancels, leaving the question open. The grip's tooltip names the keys ("Drag to Reorder (Alt+↑
  Alt+↓)"): Alt+Up and Alt+Down in an option's text move it, and so do Up and Down on its grip, focus staying on the
  option moved. **Add “Other”**
  adds an Other option with its own text box to Single and Multiple Choice; typing in it picks it, and its text is
  kept as the answer. An Other text that repeats one of the options is that option: on Multiple Choice it merges
  with it first, and only then are the picks counted against the question's least and most, so ticking A and typing
  A in Other is one pick.
- A **required** question is marked with a red asterisk and its accessible name says "required". A required
  Checkbox must be ticked.
- A **Number** answer is read as the respondent's locale writes it: the box offers a decimal keypad, which has a comma
  on a German or French phone, so the browser reads `3,5` as 3.5 and `1.234,5` as 1234.5 before it checks the answer
  and sends it (`withLocaleNumbers`, `packages/forms/src/locale-number.ts`); the box keeps showing what was typed. A
  group mark counts only between thousands, so an en-US `3,5` is not read as 35. The server checks plain decimal numbers only (`0x1A` or `0b11` is "Enter a
  number", never 26 or 3).
- A **Date and Time** answer is read in the respondent's own time zone and sent as its UTC instant with that zone
  (`2026-10-31T17:00:00Z[Europe/London]`, as a [Date and Time field](../026-plan/item-types.md#date-and-time-fields)
  keeps it); a time that is not a real moment says "Enter a real date and time". In a card's Description or a sheet's
  row it reads in the zone it was given in, with the zone named ("Fri 31 Oct 2026, 17:00 (Europe/London)").
- A **Date Range** answer is its two ends; both are needed ("Enter both dates", or "Enter a real date"), and an end
  before its start is refused ("The end is before the start"). **Include Time** (off) makes each end a date and time,
  read as a Date and Time answer is. In a Description or a sheet's row it reads "2026-10-31 to 2026-11-02" (with
  times, each end as a Date and Time answer reads it).
- A **Phone** answer is checked as a [Phone field](../026-plan/item-types.md#phone-fields) checks a number (digits,
  spaces, brackets, dashes and a leading `+`, at least 3 digits): "Enter a phone number like +44 20 7946 0958". Its box
  is `type="tel"` with `autocomplete="tel"`, so a phone shows its number pad and can fill the respondent's own
  number. Its placeholder is "+44 20 7946 0958" until one is typed.

### Mapping: where an answer goes

Every question's answer is kept on the response's card. **Answer Goes To** offers:

- **Description** (the default): the answer is written into the card's Description under its prompt, in form order:
  each unmapped answered question a bold line of the prompt, then the answer (choices joined by commas, a Rating as
  "4 / 5", a Checkbox as Yes or No). Unanswered questions are left out.
- **Title**: Short Answer, Email, Phone, Number, Single Choice and Date questions may map to Title; one question at most
  (picking it for one unmaps it from another, saying so).
- **A custom field** of the destination card type whose kind takes the answer (below), or a **New Field** of the right
  kind, named as the Editor types it (the prompt to start, up to 32 characters; a name the type's fields already have
  is refused, saying to pick that field instead), added to the card type with **Create** or Enter. A field mapped by
  another question is shown as taken.

The panel (460 px wide, a sheet on a phone) is headed **Answer Goes To**, "Where “<prompt>” lands on each response's
<Type> card.", then groups its choices as tiles with icons: **On the Card** (Description, Title), **<Type> Fields**
(each field with its kind's icon and "<Kind> field", or who uses it now), and the New Field box with the kind it
makes.

| Question type   | Field kinds it may map to                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| Short Answer    | Text, Long Text                                                                                            |
| Paragraph       | Long Text                                                                                                  |
| Number          | Number, Currency, Percent (Whole Numbers Only, 0..100)                                                     |
| Email           | Email, Text                                                                                                |
| Link            | Link, Text, Pull Request                                                                                   |
| Date            | Date                                                                                                       |
| Date and Time   | Date and Time                                                                                              |
| Date Range      | Date Range (its Include Time matching)                                                                     |
| Phone           | Phone, Text                                                                                                |
| Single Choice   | Choice (options matched by name), Text, Labels                                                             |
| Multiple Choice | Multiple Choice (options matched by name), Long Text, Labels, Checklist (every option a row, picks ticked) |
| Rating          | Rating (scale equal or larger), Number, Percent                                                            |
| Checkbox        | Checkbox                                                                                                   |
| Duration        | Duration (not Time Spent, which time tracking keeps), Number                                               |
| Colour          | Colour, Text                                                                                               |

**Every card field kind** a form can fill is in the table above, so **Add Questions for {Type}'s Fields** offers a
question for each (a Percent field a Whole Numbers Only Number from 0 to 100, Labels and a Checklist a Multiple
Choice). Six kinds are left out, each for a reason: **Person** (a respondent has no account to name, and the plan's
people are not public), **Image** (an upload from anyone with the link is an abuse door we do not open), **Comments**
and **Votes** (the plan's own activity, not an answer), **Link to Card** (a respondent cannot see the plan's cards)
and **Calculated** (worked out from other fields, never typed), with **Time Spent** (kept by time tracking).

- A Single or Multiple Choice question may map to a Choice or Multiple Choice field only while the field holds every
  option it offers and it has no Other (an Other answer is no option of the field), case aside. A pick is kept as
  the field spells the option ("Yes" for a question's "yes"), so the card sits in that option's row and matches its
  filter. Mapped, it keeps the field's
  options in step: an option added or renamed on the question is added to the field. The field never loses an
  option this way (a card may hold it): one removed or renamed on the question stays on the field.
- A mapping whose field is later deleted, hidden from the type, or no longer fits (its kind or options changed)
  falls back to Description: the question's chip turns amber reading "Description (its field was removed)", an
  unselected question says "Goes to Description", and Answer Goes To explains, until changed.
- New Field "<Prompt>" is offered while the type has fewer than 12 custom fields, and says so at the limit. It makes
  the kind the question's type makes, options included; a choice with **Other** gets a text field instead (Text for
  Single Choice, Long Text for Multiple Choice), as its Other answer is no option of a choice field.
- When nothing maps to Title, a card's title is the **form's heading and the response number** ("Bug Report #14").
  Answer Goes To shows a tip on a question that could be the Title while nothing is: "Tip: map one question to Title
  so cards read well on the board."

### New card field kinds

Two kinds join the [custom field kinds](../026-plan/item-types.md) so form answers keep their shape on a card:

- **Multiple Choice**: several of up to 20 named options. Its value is a list of option names in option order. On a
  card it reads as the names joined by commas; the panel edits it as option chips with a list to pick from, as Choice
  ([Choice and Multiple Choice in the card panel](../026-plan/item-types.md#choice-fields)); a board cannot lane by it (a card
  belongs in one lane). The type editor takes its options one a line, as Choice's.
- **Rating**: a whole number from 1 to the field's scale (3 to 10, `scale`, 5 by default, chosen in the type editor
  as "Out of 3" to "Out of 10"), drawn as that many stars filled to the value (or "7 / 10" when the scale is past 5);
  the panel edits it with a radio group of stars (numbers past 5): a click, or the arrow keys, Home and End. Clearing
  is the ✕ beside it.

Both are added from the type editor's Add Field tiles like any other kind (making twelve tiles, six to a row), are
carried by CSV (Multiple Choice as names joined by `; `, read back from semicolons, or from commas when every part is
an option; Rating as its number, refused outside its scale), the MCP card tools (`change_card_types` takes
`multichoice` with options and `rating` with `scale`; `change_items` takes picks by name and a rating within its
scale; `list_items` lists a rating's scale) and Sheets card references (a Multiple Choice as its text, a Rating as its
number).

### The Forms tour

A guided tour, as [Plan's](../026-plan/plan-tour.md) is (`components/tour/FormTourHost.tsx`, its steps in
`form-tour-steps.ts`), started from the footer's **Start Forms Tour** button, left of Search
([Editor tours](../007-editor/editor-tour.md) "Where it appears"). It is on offer while an Editor has a Form tab open
and the editor is ready (hydrated, no start panel, not read-only, not locked, not embedded), until it is taken: then
it is off the button until Settings' **Forms Tour** row is on again. A press while another tour is on screen does
nothing. It never starts or offers itself: until 25 October
2026 it offered itself once, on a banner asking "Getting started with Forms?", 800 ms after a Form tab first opened.
A press starts its first step. It does rather than points, on the person's own form, with an example question it takes
away again:

1. **Add a Question**: adds a Short Answer question, "What should we call you?", after the form's last question, and
   highlights it;
2. **Edit It in Place**: opens that question in the builder (its wording, description, answers and Required);
3. **Any Kind of Answer**: opens its type menu;
4. **Try It as They Will**: turns on Preview, the form as respondents see it, and highlights the example question
   there to answer (not the whole page), saying Edit Form returns; it turns Preview off after;
5. **Where Responses Go**: opens the cog's panel;
6. **Responses Arrive Here** (a board) or **Responses Land Here** (a sheet): it opens the tab the form's responses go
   to and comes back to the form after, only when the form has one;
7. **Share It**: opens the Share Form dialog and closes it after (skipped on a phone);

then its last card, **That Is Your Form**, a step card in the tour popover. The example question is added and deleted with no undo step
(`changeFormQuietly`), so Undo never brings it back, and the tour leaves Preview and deletes it however it ends. A step's target below the fold of a long form (the add bar) is scrolled into
view as its ring lands, as every tour's is ([Mechanics](../007-editor/editor-tour.md#mechanics)). Opening any tab but the form or where its responses go ends it as skipped.
A run starting, and ending (completed or skipped), writes `formTourSeen` (synced preferences), which feeds Settings'
Tours › **Forms Tour** row and keeps the tour off the button while set. **Show Me Around** at the foot of the cog's
panel starts it at once, taken or not, whenever it could run. Its events are `UI` `Opened` `FormTourOffer` (the first
time the button shows it in a page load), `Started` `FormTour` (a press), `View` `FormTourStep<Step>` and `Ended`
`FormTourCompleted`/`FormTourSkipped`, charted as the **Forms Tour** stack.

## Publishing and the form link

- **Share Form** (the header's Share on a Form tab, an Editor's) opens the **Share Form** dialog, separate from the
  project's Share dialog:
  - Its header is the [dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md), drawn as the form handed out: rings spreading from the bottom right,
    where a link badge (its ring spreading twice, motion allowing) reaches the two people who will answer.
    A form as the title mark. On a phone, where it is a sheet, the band runs up under the
    grab handle.
  - Its line: "Anyone with the link can answer, not see your plan."
  - Not yet published: a line on what publishing does ("Each response becomes a card on your board", or "a row in
    your sheet" for a sheet form) and **Publish Form**, which makes the form link. A form must be connected to a
    working board (its column and card type) or sheet to publish. While it has any problem, Publish Form is held
    back under "Before publishing:", every problem a line together (`FormProblems`): responses with nowhere to go
    ("Responses have nowhere to go." and the reason) with **Choose Destination**, then each failing check, a
    question's or section's with **Show** (closing the dialog and selecting the question, or scrolling to the
    section):
    - "Add a question: a form needs at least one." (no questions);
    - "A question has no wording yet.";
    - "A choice question has no options." (a Single or Multiple Choice with none);
    - "An answer goes to a card field that was removed or no longer fits." (a broken mapping);
    - "A section shows only on an answer that is no longer there." (a broken section rule);
    - "{Field} is required on {Type} cards: add a required question that goes to it." (a
      [required field](../026-plan/item-types.md#required-fields) of the card type with no required question
      mapped to it in a section every response sees: the first section, or one with no Show If; one line per
      field). A required Link to Card field cannot be asked by a form, so a card type with one takes no form.
      A form already published keeps taking responses when a field becomes required later; the problem is listed
      under "Problems with this Form" until it is fixed.
      The api checks the same (`publishProblems`) and refuses with 409 `form_not_ready` and the problems.
      Publish Form first waits (up to 5 seconds) for this page's pending save, since the api checks the stored form:
      a question worded a moment before was otherwise refused as unworded, with nothing listed to fix.
  - Published: any problem since publishing listed the same way under "Problems with this Form"; the link in a
    read-only field with **Copy Link** (it reads "Copied" for a moment), **Open** (a new
    browser tab), **Accepting Responses** with the count so far, and **Delete Link**, which asks first ("Delete this
    link? People with it will see this form isn’t available. Publishing again makes a new link.").
  - Published, under the link: **More Ways to Share**, a disclosure closed by default (nothing in it loads until it
    opens), holding a three-way switch, **QR Code**, **Embed** and **Pre-filled Link**, each a panel drawn only while
    picked. They exist only while the form has a live link; before that the dialog offers Publish Form alone.
    - **QR Code**: the form link as a QR code (error correction M, a quiet zone of four modules), drawn black on
      white in both halves so every phone camera reads it, made in the browser by a small library (`uqr`, MIT) loaded
      only when the panel first opens. **Download PNG** (at least 1024 px square, each module whole pixels, named
      `<form heading> QR Code.png`) and **Download SVG** (`… QR Code.svg`). Nothing is sent anywhere to make it. A
      failed load says "We couldn’t make the QR code. Check your connection and try again." with **Try Again**.
    - **Embed**: an `<iframe>` snippet for the form link, read-only, with **Copy Code** ("Copied" for a moment):
      `<iframe src="<link>" title="<form heading>" width="100%" height="<h>" style="border:0;max-width:640px" loading="lazy"></iframe>`,
      `<h>` 720 by default, with a **Height** choice of Short (520), Medium (720) and Tall (960). A line under it:
      "Paste it into your website's HTML. The form scrolls inside the frame." The form link's page is the one page
      of the editor that other sites may frame (the editor worker leaves out `X-Frame-Options` for `/form/…` only):
      it carries no signed-in action, its requests send no cookies or tokens, so framing it reopens nothing the
      deny guards. Every other page still refuses framing.
    - **Pre-filled Link**: every question of the form, each with the control a respondent sees, to pick answers
      people start with; **Copy Pre-filled Link** copies the form link with those answers (see
      [Pre-filled answers](#filling-in-a-form)), and the link under the questions shows what will be copied. An
      answer that would not pass the form's checks (an Other option, a wrong value) is left out of the link, and
      "Pick answers above to fill them in for whoever opens the link." shows while nothing is picked. **Clear**
      empties every pick. The picks live in the dialog alone and are gone once it closes.
    - Only an Editor reaches Share Form, so only an Editor sees these.
  - A project kept on this device only (an offline project) cannot publish until it is synced, so Share Form offers
    the same move the project's Share dialog does ([Offline mode](../006-project/offline-mode.md#sharing-an-offline-project)):
    the shared sync prompt (`SyncProjectPrompt`, the one `ShareOfflineGate` draws) says **This Project Is Offline**,
    "It is saved only in this browser, so this form can't be published yet. Sync it to liveplanner to publish it: the
    form link and its responses need it on our servers. You can take it offline again any time.", with **Sync
    Project**. It syncs the project in place; the toast confirms and the same dialog carries straight on to the
    unpublished view (Publish Form, held while the link is first read), so the Editor publishes without reopening
    anything. Nothing uploads before Sync Project is pressed, nor before the reader is known; a failed sync says
    why and leaves the button to try again. Only an Editor reaches Share Form, so only an Editor can sync from it.
- The form link is `/form/<code>`: a code of 22 random characters (base 62, about 131 bits), separate from every
  share link. It grants **nothing** on the project: no read, no room, no images.
- One live link per Form tab. Its response number carries on across a deleted or suspended link and a new one: a
  deleted link is kept, closed and marked, so its number is remembered and its code never answers again. Two
  responses at once never pass the Response Limit between them.
- **Open**: the form accepts responses while it is open, its Close On time has not passed, its Response Limit is not
  reached, and its project is not in the Trash. Otherwise it is **closed**, and the form link shows the closed page.
  Closing and reopening keep the link and the response number.
- **Live**: the form link always shows the form as its Form tab holds it now. A question added, reworded or removed
  takes effect for the next person to open the link; a respondent already filling it in submits against what they
  saw, and an answer to a question since removed is dropped, never refused.
- A Board or Sheet tab whose deletion would leave a form with nowhere to send its responses warns first: a Sheet tab
  holding a form's sheet, and a Board tab holding the **only** board that shows a form's cards. Delete's confirmation
  ("Delete this tab?") carries an amber line, "“<Form>” sends its responses here: it stops taking them, keeping its link, until it has somewhere to send them." ("<n> forms
  send their responses here: they stop taking them, keeping their links, until they have somewhere to send them." for several), under "Delete this
  tab?": the one tab delete that asks first, as an undo cannot reopen the forms. Deleting it **pauses** each such form in the same request
  (its link stops taking responses on the api, whoever deletes the tab, and keeps its code and count); the form's
  connect box then asks again, and once it has somewhere to send them Accepting Responses opens the same link again.
  A board deleted while another board still shows the form's cards warns of nothing and pauses nothing: the cards
  keep arriving and show on the boards that are left (a board whose content this session has not loaded proves
  nothing, so the warning stands; the api decides).
  An undo brings the tab back; the form stays paused until an Editor reopens it.
- **A live form is locked**: while a form takes responses, its content cannot change, so nobody fills in a form that
  shifts under them and every answer keeps its meaning. Its questions, sections, heading, cover and Responses Go To
  are read-only in the builder, and a strip under the status bar says so: "Taking responses, so
  it can't be changed. Edit Form stops it taking responses while you edit; its link stays the same.", with **Edit
  Form**, which closes the form (as Accepting Responses off does). Its Settings (Close On, the response limit, its
  messages) stay an Editor's, as they never change what a response means. Responses Go To says "Locked while the form
  takes responses: Edit Form unlocks it."
- Accepting Responses cannot be turned on while the form has problems (Problems with this Form): the switch is
  disabled with "Fix this form's problems first: Share Form lists them." (Settings) or "Closed until the problems
  below are fixed." (Share Form), and the api refuses it as it refuses a publish (409 `form_destination_missing` /
  `form_not_ready`). Closing always works.
- A Form tab deleted deletes its form link in the same request. Its Delete asks first, as an undo brings the form back but not its link: "If this form has a link, the link is deleted with it: undo brings the form back, not its link." (`FORM_TAB_DELETE_WARNING`). A project copied, a tab duplicated or a project
  restored from a file copies the form **unpublished**: a copy never answers the original's link.
- A copy keeps its destination: a duplicated tab's still makes the same card type in the same column; a copied
  project's holds while a board of the copy shows that card, and otherwise reads as needing a choice (below).
- Publishing needs a destination that holds: its card type still in the plan, and **a board that shows that card**,
  one of the plan's live boards with a column of its status that takes its type (any board: none is named, see
  [Responses Go To](#responses-go-to-and-settings)). **Publish Form** is held back with the reason otherwise, so a
  form never takes responses whose cards nobody would see. A published form whose destination breaks
  with the reason and **Choose Destination**, which opens the Responses Go To tab.

## Filling in a form

The form link opens a page of its own, outside the editor: no Explorer, no project chrome, no sign-in prompt, and
no editor code loaded (its own small bundle).

- **Look**: the form in its tab's [look](#look) (colour, font, finish and backdrop, each following the respondent's
  system). The Report This Form panel keeps liveplanner's own look. A footer: "Made with liveplanner" linking to the marketing site, and
  **Report This Form** (below).
- **Sections**: one section at a time, a progress bar across the top ("Section 2 of 3"), **Back** and **Next**; Next
  checks only that section's questions. The last section's button is **Submit**. Sections that do not show for the
  answers so far are stepped over and not counted ([Showing a section only sometimes](#showing-a-section-only-sometimes)).
  On the first section, the first section's title and description (when set) sit under the form's heading and
  description, after a rule.
- **How long it takes**: under the heading, a clock and the time left ("About 3 min left", "Under a minute left"),
  counted again as each answer goes in (`secondsLeft`, `packages/forms/src/time-estimate.ts`): each unanswered question
  counts its type's usual time (a Checkbox 4 s, a Rating 6 s, a Short Answer 20 s, a Paragraph a minute, and so on)
  and each content block its words at 200 a minute (3 s at least), over this section and the sections after it that
  show. Past one section it reads both: "About 1 min in this section · About 4 min left in all". Gone once nothing is
  left. No progress bar of its own (the sections' bar shows progress); a polite live region, so a screen reader hears
  it settle.
- **Answers are kept while filling in**: in the browser's local storage per form, so a reload, a wrong Back or a
  tab closed by mistake keeps what was typed; cleared on submit. They are kept for 24 hours from the last change
  (`DRAFT_KEEP_MS`), then dropped as if never typed, so they do not sit on a shared computer for good; a form only
  opened, or emptied again, keeps nothing. A form that opens with answers kept from an earlier visit says so under
  its heading card, "Your answers from earlier are still here, kept in this browser.", with **Start Again**, which
  empties the form and what was kept at once. **Submit Another Response** starts afresh.
- **Clear Form**: once anything is answered, **Clear Form** sits at the start of the row holding Back, Next and
  Submit. It asks first, in place ("Clear every answer?", **Clear** and **Keep**), then empties every answer here and
  in the browser and returns to the first section. Preview has it too.
- **Enter**: in a one-line answer (Short Answer, Number, Email, Link, Phone, a date, an Other box) Enter moves to the
  next question's answer, and after the section's last to Next or Submit, which it only focuses: Enter never sends
  the form on its own. A Paragraph keeps Enter for a new line; Enter with Shift, Alt, Ctrl or ⌘, or while an input
  method is composing, is left alone.
- **Pre-filled answers**: the form link may carry answers in its address, one parameter per question,
  `?q.<questionId>=<value>` (a Multiple Choice repeats it once per pick, a Date Range gives it twice, start then end;
  a tick box takes `true`; a Date `YYYY-MM-DD`, a Rating its number). The page reads them once, as the form opens,
  through the same answer checks as a typed answer, and never trusts them: a parameter naming no question of the form,
  a value its question would refuse (not an option, out of the scale, not a date, too long), an Other option and
  anything for a question of another type are each ignored without a word, so a bad link still opens the form. A
  Multiple Choice may carry fewer picks than its minimum (Next asks for the rest). A pre-filled answer is an ordinary
  answer: shown in its control, changeable, checked again on Next and Submit, kept in the draft. Answers already kept
  for this form in the browser win over the address. Nothing is ever sent on its own: the respondent still presses
  Submit.
- **Checking answers**: each field is checked when it loses focus (an empty one only on Next or Submit, so tabbing
  through is no mistake) and again on Next or Submit. A press of Back, Next or Submit keeps focus in the field, so its
  check never moves the button out from under the press (Next and Submit check it with the rest). An error shows under
  the question in red with an icon ("This question is required", "Enter an email address like name@example.com",
  "Enter a whole number from 1 to 10", "Pick at most 3"), the question's border turns red, and on Next or Submit a
  summary at the top lists every error as a link to its question, with focus moved to the summary.
- **Clear Answer**: an optional question answered by a pick with no empty choice of its own (Single Choice as radio
  buttons, Rating, Colour) shows **Clear Answer** under its control once it is answered, so a slip is never an answer
  for good. It takes the pick back, and focus returns to the question's first choice. A required question has none
  (its pick can only change), nor does a dropdown (it has "Choose…") or a text, date or tick answer (emptied in its
  own box). Never drawn in the builder's picture of a question.
- **The limit on a text answer**: a Short Answer (200 characters) and a Paragraph (2,000) stop taking keys at their
  limit and cut a paste short, so the count shows before that happens: from 80% of the limit, "1,640 of 2,000
  characters" under the box at its right; at the limit, in amber, "2,000 of 2,000 characters: nothing more is kept".
  A screen reader hears it once, at the limit ("Character limit reached: 2,000 characters. Nothing more is kept."),
  never at every key.
- **Submitting**: the button reads "Sending…" with a spinner and is disabled; on success the page shows the
  **confirmation**: a check mark drawn in, the form's heading, its Confirmation Message, and **Submit Another
  Response**. A failure keeps every answer and says why: "We couldn’t send your response. Check your connection and
  try again.", "This form is busy. Try again in a few minutes." or "You’ve sent a lot of responses. Wait a minute and
  try again."; a form closed or full meanwhile shows "This form has just closed, so your response wasn’t recorded."
  An answer the api refuses goes back to its section, its error shown.
- **Loading**: grey placeholder cards; a form that cannot be read says "We couldn’t load this form" with **Try
  Again**. The page's title is the form's heading.
- **Closed**: the form's heading and its Closed Message, nothing else. **Not found** (a deleted or unknown link):
  "This form isn’t available" and "It may have been deleted, or the link may be wrong."
- **Accessibility**: every question is a labelled control or a named group (`radiogroup`, `group`); help text is the control's
  description; errors are linked with `aria-describedby` and `aria-invalid`; the error summary is a focusable
  `role="alert"` region; stars are a radio group with arrow-key movement and labels ("4 stars of 5"); everything is
  usable by keyboard alone; contrast meets WCAG 2.2 AA on every theme; the check mark's draw-in is still under
  reduced motion.
- **Report This Form** opens a short form in place under the footer: a reason (Spam, Phishing or Asking for
  Passwords, Offensive, Something Else) and an optional note of up to 300 characters, **Cancel** and **Send Report**;
  "Thanks. We’ve recorded your report." after. One report per browser per form (a random id kept in the browser). Moderation is by reports
  alone: nobody reviews by hand. Once reports have come
  from three distinct browsers on three distinct networks, the form link is **suspended** for good: it shows the not
  found page, its Form tab says "This form’s link was suspended after reports from respondents", and the owner is
  emailed. Publishing again makes a new link; a project whose form links have been suspended twice cannot publish
  another.
- No password warning beside Submit: Report This Form's **Asking for Passwords** covers a form that asks for one.

## What a response makes

On submit the api, in one write:

1. reads the Form tab's form as it now stands and checks it is open (else `form_closed`);
2. checks each answer against its question (type, required, limits, options); a missing required answer or a bad
   value refuses the response with the question's id and reason, which the page shows under the question;
3. takes the next **response number**;
4. makes **one card** in the destination: the card type, the status (a new card is never refused a status its type
   leaves out), at the bottom of that column; its Title, Description and custom fields from the mappings; its
   creator the form itself (`createdBy`: the name "<Form> form", the form's colour), so its panel says "Created by
   Bug Report form"; and `fromForm` (`<form tab id>:<response number>`), a plain field no card face draws;
5. relays the new card to the project's room, so everyone with the board open sees it arrive.

- The card's panel says so at the foot of Details, under Created by: "Form response #14, 15 Oct 2026, 14:02".
- The answers are checked again on the api, and the card it would make is checked by the item store before a number
  is taken, so a refused response never uses one.
- A response is only its card. Editing or deleting the card edits or deletes the response; there is no second copy.
- The project's item store limit ([Items](../026-plan/items.md#limits)) holds: a project at its limit refuses
  responses (`form_full`; the page says the form has just closed); the Form tab's status bar says "Responses are
  paused: this project holds as many cards as it can."

## Responses to a Sheet

Responses Go To opens on a switch: **Cards on a Board** (above: a card each, answers mapped to fields) or **Rows in a
Sheet** (a row each, a column per question, no mapping; `form.sheet`: `{ tabId, sheetId }`). Switching keeps the
board settings, for switching back.

- **Choosing the sheet**: **Sheet** lists the project's Sheet tabs' sheets by their tab's name ("Budget", "Budget 2"
  for a second on it), its last choice **+ New Sheet**: a Sheet tab "<Form> Responses" after the Form tab (in its
  theme), a blank sheet on it the destination, made at once so the form stays open. Picking Rows in a Sheet with no sheet
  yet makes one the same way. A sentence reads it back: "Each response becomes a row on **Budget**, a column per
  question. No mapping needed." A sheet no longer on its tab says "Its sheet was removed. Choose where responses go."
  and pauses the form, as a broken board destination does.
- **In the builder**: a question's footer reads "Its own column in the sheet" in place of the Answer goes to badge.
- **Columns before any response**: while an Editor has the Form tab open, the sheet holds a column for **#**,
  **Submitted** and every question as soon as the sheet is chosen and as each question is added, a moment after the
  last edit (so typing a wording writes one header, not one per letter). A question whose wording changes takes its
  column's header with it while that header still reads the old wording; a header renamed in the sheet is kept. A
  question still reading **Untitled Question** (no wording typed yet) gets no column: its first real wording finds or
  makes one as any header does, so a question named slowly still matches the template's column of that name. A
  question renamed while its column holds no answer yet moves to another column whose header reads its new wording
  (one no other question holds), so a name typed letter by letter, with a pause after its first letters, still lands
  in the template's column; the half-typed header it leaves is cleared, and the column stays. A column that holds an
  answer never moves: the question keeps it and its header follows the wording, as above. These
  writes are no undo step and change nothing but headers. A tab-scoped link's Editor does not write them (the sheet is
  on another tab); the first response does.
- **Linked by column, not by heading**: the form remembers each column it uses (`form.sheet.columns`, question id →
  the column's id; `#` and `at` for **#** and **Submitted**), so renaming a heading in the sheet, or moving its column,
  keeps it linked. A question with no remembered column (a form from before, or one an agent changed) finds its column
  by its header, as before, and the builder remembers it from then on. A remembered column that was deleted is
  forgotten: the question finds or makes another.
- **The header row**: a sheet's headers need not be on its first row. Among the sheet's top 12 rows the header row is
  the first one holding a cell that reads one of the form's headers (ignoring case), else the first with two or more
  text cells (a table head under a title, such as the Contacts template's headers on row 4), else row 1. A blank
  sheet has none, so row 1 becomes it, as before. Headers the form adds go on that row after its last header, and the
  response goes below it (never on or above it). The builder's header sync and the api's response row both find it
  with `headerRowIndex` in `@liveplanner/forms`, so a form pointed at Contacts fills rows under the template's headers
  instead of writing a second header row on row 1. An agent pointing a form at a sheet (MCP or CLI) plans its headers
  on the same `sheetColumnPlan` the builder uses, honouring the form's remembered columns, so both pick the same
  columns. A sheet where an agent already wrote a second set of headers on row 1 (before it read the header row) is
  left as it is: that row now matches the form's headers first, so its answers keep going under it.
- **The row** (`responseRowWrite`, `@liveplanner/forms`): the sheet's header row holds the headers, **#**,
  **Submitted** and each question's wording (a repeated wording gets " (2)"); a question finds its remembered column,
  else its column by its header, ignoring case, and one with neither takes the next free column after the last header
  (columns added in one insert when the sheet has too few). Headers the form writes are bold, and a sheet given its
  first headers has row 1 frozen (a sheet that already had headers keeps its freeze). The response takes the first row after the last row holding a value (a styled but
  empty row, such as a banded look's, does not count; rows added when there are none).
- **A template's table with a total**: when the last row holding a value is a **total row** under the header (every
  value in it a formula, at least one over a range of rows, such as the Contacts template's row 11), the response
  goes inside the table instead of under the total: the first empty row between the header and the total, else a
  new row inserted just above the total. The total's ranges that ended on the row above it grow to take the new row
  in, so "6 contacts" reads "7 contacts", and the new row takes the row above's own formulas (Contacts' Days Since
  and Follow Up), each moved down to read its new row, as filling down would; a column the response writes keeps the
  answer, and a formula that reads another sheet's rows, or a row below, is not copied. A sheet with values under its total, or no total, is one a person has
  made their own: it keeps taking the first row after its last value, as above. Only the table's first 256 rows
  under the header are looked at for an empty one; a longer table takes the new row above its total.
  Its cells: the response number, the time ("2026-10-15 14:03 UTC"; the api knows no one's zone), and each answer: a
  Number or Rating as a number, a Checkbox as true or false, the rest as text (several picks "Vegan, Halal"); an
  unanswered question leaves its cell empty.
- **Stored** through the sheet store's own write (`storeSheetWrite`: validation, caps, the rev guard, the relay),
  unchecked against the sheet's validation rules so a response always lands; by the form's person ("<Form> form").
  A sheet too full refuses as `form_full`. **A counted response is never lost**: the row is planned against the sheet
  as stored and stored only if the sheet has not changed since (else planned again, up to the store's retries), and
  every planned cell must land; a row that cannot be written gives its number back (the count does not grow) and the
  respondent sees why (`form_full`, `form_closed` or `form_busy`), never Thanks.
- **Preview**: a published form's preview is a counted row (its number, "· Preview" after its time); an unpublished
  form's preview is written by the api too (`.../form-preview` with no link), its # reading **Preview**.
- **Elsewhere**: the response count opens the sheet's tab; the Inbox names the sheet's tab; no board shows the
  form's Form strip. Publishing checks no mappings for a sheet form.
- **Columns filled in automatically** (`form.sheet.fixed`): under the sheet, **Extra Columns** (closed until opened)
  adds up to 10 columns every response's row fills without a question: each a header (made distinct from the form's
  others, as a repeated wording is) and a value, **Text** (up to 500 characters), **Number**, or **Submitted Date**
  (plus 0 to 365 days, read as a board's is, in the zone of the browser that set it, else UTC; written YYYY-MM-DD).
  They take their columns after the questions', remembered by column (`columns`, the extra column's id) as a
  question's are. The api writes them into the row it plans, never the respondent's browser.
- **A removed column keeps its data**: an extra column removed from the form, like a deleted question, leaves its
  column in the sheet as it is, its header and every value earlier rows hold. The form forgets the column (it drops
  from `columns`), so later rows leave it empty; the form never deletes a sheet's column or anything people's
  responses wrote. An extra column added again under the same header finds that column by its header, as a question
  with no remembered column does.

## Hearing about responses

- **The board's Form strip**: a board on a Board tab that a form sends its responses to shows, leading its widgets
  (in the header, or in the band's controls card when the board fills its tab), one pill per such form, with no one
  adding it: the clipboard glyph, the form's name, a dot (green while accepting, grey closed or unpublished, its state
  read out), "3 responses · 1 new", **Copy Form Link** (an Editor's, once published; it reads "Copied") and **Open
  Form** (opens the Form tab). It reads the count without marking anything seen (only opening the Form tab does), and
  refreshes as the Form tab's status bar does. It is not a stored widget: it comes and goes with the form's
  destination. A board published as a roadmap shows a Roadmap pill of the same shape after the Form pills
  ([public-roadmap.md](../026-plan/public-roadmap.md) "On the board"); beside it on a phone, the Form pill leaves
  Copy Form Link to the Form tab's Share Form, so its count and Open Form still fit. The same board shown in a Dashboard slot has no strip, until it is maximised from the slot (a board there is simplified:
  [Dashboard tab](../026-plan/plan-tabs.md#dashboard-tab) "A board in a slot is simplified").
  **Short of room** (Work Tracker 1288: on a 390 px phone the pill ran on under the top-right corner card, the Share
  icon over "0 responses"), the strip gives way inside the header, which keeps clear of the corner card: the form's
  name truncates first, and on a phone the pill leaves the name out of sight (still its accessible name, and named by
  Open Form's tooltip) and shows the count alone ("0", the word "responses" kept out of sight; the pill is named
  "Request Form, 0 responses"), so the glyph, the dot, the count and the buttons stay whole; the count truncates only
  past that.
  The board's widgets after it give way too: a widget zone left no room is clipped at its edge, and one left less room
  than More draws nothing, never running on under the corner card ([board widgets](../026-plan/board-widgets.md#more)).
- **On the board**: a card made by a response shows a **New** dot (the brand colour, beside its flag, named "New
  response") until it is opened in this browser, or until a week has passed. What has been opened is kept per browser.
- **On the Form tab**: the **status bar** over the form: its state (**Not Published**, **Accepting Responses**,
  **Paused**, **Closed**, **Suspended**, or **Draft** for an offline project; a form switched on but past its Close
  On or at its Response Limit reads **Closed**, as its link is, and is not locked), the count ("14 responses · 3 new",
  new to this reader), which opens the destination's tab (its tooltip names it), then **Summary**
  ([The Summary](#the-summary)). For an Editor while the form has
  any problem, the bottom-right cluster shows **Problems** (a warning triangle and its count) to the left of Style;
  it opens a popover over it listing them under "Problems with this Form", one row each with a chevron; a press
  anywhere on a row takes you to it (the question or section, or Responses Go To) and closes the popover. A form-level
  one with nowhere to go (no questions yet) is plain text.
- **Shortcuts on the open question**: Alt+Up and Alt+Down move it, Ctrl or ⌘ D duplicates it, Ctrl or ⌘ Shift
  Backspace deletes it; each button's tooltip shows its keys ("Duplicate (⌘D)", "Alt+↑" spelled as this computer
  does, `keyLabel`), and the buttons carry `aria-keyshortcuts`.
- **A question with a problem** (no wording, a choice with no options, an answer whose field is gone) wears an amber
  exclamation mark at the end of its title line, centred on it, an Editor's, selected or not (after the type menu while
  it is open): its tooltip says what is wrong, and a press
  opens the question to fix it. It goes once the problem does. The count is read when the tab opens and every 30 seconds while it is shown; a read still
  in flight when the person publishes, switches Accepting Responses or deletes the link is dropped, so the state
  they set never flips back to what that read saw.
- **Not Taking Responses**: for an Editor, a form that has been published but takes no responses now shows one red
  (danger) state in the status bar's first place, in place of Closed, Paused or Suspended (never beside them), so a
  paused form is never missed: the warning triangle and **Not Taking Responses**, at the palette's own size (13 px
  medium), a button whose tooltip says why and what it opens. The reasons,
  first match wins (`formNotTakingReason`):
  - **Suspended** (the link was suspended after reports): "Its link was suspended after reports. Share Form publishes
    a new one." Opens Share Form.
  - **Paused** (its destination broke): "Responses have nowhere to go. Choose where they go to take them again." Opens
    Responses Go To.
  - **Switched off** (Accepting Responses off): "Accepting Responses is off, so the link shows your closed message.
    Turn it on in Share Form." Opens Share Form.
  - **Closed On passed**: "Its Close On time has passed. Change it in Settings to take responses again." Opens
    Settings.
  - **Response Limit reached**: "It reached its Response Limit. Raise it in Settings to take responses again." Opens
    Settings.
  - **Project full** (as many cards as it can hold): "This project holds as many cards as it can. Remove some to
    take responses again." Opens the tab responses go to, when there is one.
    A form never published, a Draft (offline) one and one taking responses show none, and a sheet form is never full
    (its rows are not cards). Its red is `red-700` on white (6.4:1; 5.9:1 on its `red-50` hover) and `red-300` on the
    dark bar (`slate-900`, 9.3:1; 8.7:1 on its hover), all past WCAG AA's 4.5:1. Its accessible name carries the reason
    ("Not Taking Responses. Accepting Responses is off, ..."), so the tooltip never holds the only copy of it. Participants and Viewers see
    the state pill (Paused, Closed, Suspended) and no warning: what it opens is an Editor's.
- **Inbox**: a **Form Responses** section in the Explorer's [Inbox](../013-workspace/inbox.md) lists each live
  form, in a project the reader owns or reaches through a team, that has responses the reader has not seen: "3 new
  responses to **Bug Report**", its project's chip, newest response first; a row opens the destination board (the
  Form tab when it has none). Unseen is counted by response number: opening the Form tab marks every response so far
  seen for that reader, and publishing marks them seen for the publisher. The Inbox's own badge still counts only
  what is assigned to the reader.
- **Webhooks**: a liveworkspace webhook listening for **Form Response** posts each response as it lands ("A new
  response to “Bug Report” on “Triage”"), for the project's own scope (its owner's, or its team's): the form's name
  and how many new responses, never the answers, which stay on the board or sheet
  ([Webhooks](../../../../liveworkspace/docs/specs/004-index/webhooks.md)).
- **Email**: the project's owner gets "New response to Bug Report", naming the card's title and its project, with
  **Open the board**. At most one email per form per 15 minutes: the next one sent says "And 4 more responses have
  arrived since the last email." Turned off with **Someone Fills In My Form** in Settings' email notifications;
  never sent where email is not configured (a deployment without it). On a team project the owner is whoever made it,
  and only while they may still read it: once they leave or are removed from the team, neither this email nor the
  suspended-form one reaches them (the shared check in
  [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md), "Who gets
  what").

## The Summary

The status bar's **Summary** (a chart glyph and the word, after the count, pressed while it shows) draws the form's
responses summed up question by question, in place of the form; pressing it again, Escape, Preview or the cog
returns to the form. It is the answer to "how are the answers going?" without opening the board or building a
Dashboard.

- **Read from where the responses are**: a response is only its card or its row, so the Summary reads those as they
  stand now. A board form reads every card a response to this Form tab made (`fromForm`), each answer from where it
  went: the Title, its card field, or its block of the Description (a card made by a card type rule, where the rule
  mapped it). A sheet form reads every row holding a response number, each answer from the column the form remembers
  for it. So a card retitled or a cell retyped changes the Summary, a deleted card or row leaves it, and a Preview
  counted as a response is in it. Its head says so: "14 Responses", "Read from the cards on Bugs as they are now:
  changing or deleting a card changes this.", and **Open Bugs**.
- **Each question** is a card: its wording, "12 of 14 answered", then by type:
  - **Single Choice, Multiple Choice**: a row an option, in the form's order: its name, how many picked it and their
    share of those who answered, over a thin bar. An answer that is not an option (an Other answer, or an option
    since renamed) counts under **Other**, once a response.
  - **Checkbox**: Yes and No, the same way. **Colour**: the colours given, most given first (twelve at most), each
    with its swatch.
  - **Rating**: its average to one decimal ("4.2", "Average of 5") beside a bar for each step, highest first.
  - **Number**: Average, Lowest and Highest.
  - **Every other type** (text, dates, contact details, Duration): the newest five answers, and under them "The
    newest 5 of 31. Every answer is on Bugs." when there are more.
  - A question nobody answered says "Nobody has answered this one."
- **Bars** are one hue (the brand colour) and show how many; the count and the share stand beside each in ink, so
  nothing is read from colour alone. A share is of the people who answered that question, never "0%" for someone nor
  "100%" short of everyone.
- **No responses**: the empty state "No Responses Yet", "Each response becomes a card on Bugs, and its answers are
  summed up here.", with **Share Form** for an Editor.
- **A sheet still loading** shows placeholder cards; one that cannot be read says "We couldn’t read <sheet>" with
  **Try Again**.
- **Who sees it**: an Editor, a Participant and a Viewer alike, as each can already open the board or sheet it reads;
  it changes nothing, so no role is refused. A session through a share link to this one Form tab has no Summary: it
  does not reach the tab the responses are on.
- Loaded only when first opened (its own chunk), and worked out in the browser from what the project already holds:
  no request of its own for a board form.

## Who may do what

| Action                                                   | Editor                                 | Participant | Viewer |
| -------------------------------------------------------- | -------------------------------------- | ----------- | ------ |
| See the Form tab (as a Preview, no editing chrome)       | ✓                                      | ✓           | ✓      |
| Build: questions, sections, mappings, destination, look  | ✓                                      |             |        |
| Publish, open, close, delete the link, see the form link | ✓                                      |             |        |
| Start a form: New Form, a form template, the Forms tour  | ✓                                      |             |        |
| Edit Form on a live form (stops it taking responses)     | ✓                                      |             |        |
| See the response count, which opens the destination      | ✓                                      | ✓           | ✓      |
| Open the Summary (not through a link to one Form tab)    | ✓                                      | ✓           | ✓      |
| See Not Taking Responses, which opens its fix            | ✓                                      |             |        |
| Sync a project kept Offline from Share Form              | ✓                                      |             |        |
| More Ways to Share: QR code, embed code, pre-filled link | ✓                                      |             |        |
| Fill in the form through its link                        | anyone with the link, signed in or not |             |        |

A Participant or Viewer sees the form drawn as the form link draws it (working, but sending nothing and making no
card: only an Editor's Preview makes one), with a
line over it: "This is a form. Its responses become cards on **Bugs**." ("rows in" for a sheet). A tab-scoped share link to a Form tab shows the
same. The form link's code is never sent to a Participant or a Viewer; they see the status and the count. An Editor on a link to one Form tab builds its form but never changes what its responses make: a card type and column send cards to every board that takes them, which is beyond one tab, so a destination set by someone with wider access stays as it is (a sheet on the tab itself may still be chosen) ([Tab-scoped share links](../013-workspace/tab-scoped-share-links.md#structure)). A link to another tab reaches no Form tab's link, count or Preview: the api answers it 404, as for any tab it cannot see. A locked
Form tab reads as a Viewer's does. Each is gated on the session's `can.level === 'edit'`, never on `isReadOnly` alone: a Participant's
session can add content elsewhere, never to a form.

## Abuse and limits

- **Rate limits**: 60 a minute from one network (an IPv4 /24 or IPv6 /56), for a form's reads
  and its responses each, enough for a classroom behind one address; and 500 responses an hour to one form from
  everyone. Past them `429 rate_limited` / `form_busy`, and the page says so (above).
- **A hidden field** respondents never see: a response that fills it is dropped (answered as a success, so a bot
  learns nothing), counted in telemetry.
- **Size**: a response body is at most 64 KB; a form holds at most 10 sections and 100 questions.
- **A form link** reads the form as it stands, never from a cache (`Cache-Control: no-store`): an edit, a close or a
  delete shows at once. A read is three small rows (the link, the project, the tab), cheap at any rate the limiter
  lets through.
- Every miss (an unknown, deleted or suspended code, a project in the Trash, a tab gone or no longer a Form tab)
  answers the same `404 form_not_found`.
- No respondent identity is kept: no address, no account, no cookie. A response's card carries the answers alone.

### Tiers

With Pro off nothing here applies. With [Pro on](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) each response spends one of the plan's **owner's** Form Responses
for the UTC calendar month (Free 100 from 2026-12-06, Pro 10,000, Pro for Teams 5,000 a member, pooled), counted over every form the
owner has in every plan (owner, 2026-11-22): a team's for a plan in a team's library, otherwise the owning person's,
never the respondent's or a collaborator's.

- The spend is made once the response has its number, before its card or row is made; refused, the number goes
  back. A Preview never spends. A response that then makes nothing (its card or row could not be written) gives its
  number back but not its spend: the service has no refund, and such a failure is rare.
- The hourly cap and the form's own Response Limit stay in force on every tier, and are checked first: a response
  they turn away spends nothing.
- A guest's plan and a plan that is nobody's yet spend nothing (019 "A guest's item"): the hourly cap and the
  Response Limit are all they have.
- **Out of reach is not refused:** with the subscription service out of reach a response is taken, uncounted. When
  the service refuses the request (it cannot be checked) the response is turned away as busy (`429 form_busy`, try
  again), never as closed.
- Past the owner's month the form reads **closed** to respondents, with one neutral message whatever the form's own
  Closed Message says: "This form isn't accepting responses right now. Please try again later." It names no tier and
  offers nothing. The refused response is `409 form_closed`. The link remembers the month it was refused in and the
  limit it met, so the public page and later responses read closed with no call to the service.
- The form opens again by itself on the first of the next month (UTC), or as soon as the owner's tier allows more
  (a larger limit than the one met; a response that finds the link closed asks for the owner's limits once more
  first, so a form opens on the response after an upgrade). Nothing about the form or its link changes: its switch
  stays on.
- The Form tab's link read carries `month` (`limit` and `full`) and `owner` (the owner's scope), so the editor can
  say whether the form is paused and ask the subscription service which action to offer. What the owner used is
  theirs alone (019 "What a collaborator is told"): the editor reads it from the owner's own subscription.
- **What the editor shows** (Pro on only): Share Form, once published, and Settings show the owner or a member of
  the owning team a meter, **Form responses this month** ("60 of 100"), over every form they own. A form that is
  switched on with its owner's month used (the link read says so, or the meter's own count has reached the limit,
  so the owner never sees a full meter beside Accepting Responses) reads **Paused** in the status bar, in amber (it opens again by itself, so
  never the red Not Taking Responses), and under the bar a notice: "Your forms have taken Free's 100 responses for
  the month. This form takes responses again on 1 December, or now with 10,000 a month on Pro." with **Upgrade to
  Pro** for the plan's owner or an admin of the owning team (a team reads "This team's forms have taken…"), **Ask an
  Admin** for another member of it, and for anyone else "This plan's owner has used this month's form responses.
  This form takes responses again on 1 December." with no number, tier or offer. **View Responses** opens the tab
  the responses go to. The lock strip under it then says "Live, so it can't be changed. Edit Form unlocks it while
  you edit; its link stays the same.", since it takes no responses meanwhile.

## Agents

An agent builds, reads, tries and publishes a form as an Editor does, through five MCP tools
([MCP server](../015-api/mcp-server.md) §4.9e) and the CLI's `form` commands, one engine for both
(`packages/agent-verbs/src/forms/`). A form's responses stay what they are everywhere: cards (`list_items`,
`change_items`, `fromForm` among their fields) or rows (`read_sheet`). `read_project` shows a Form tab as `kind=form`
and names `read_form` for it.

The bar: an agent asked for "an RSVP form for the party, send me the link" makes a form someone would publish as it
stands, its answers landing where a person would have sent them, and hands back a link that works, in a few calls.

**Named as the builder names them.** Questions by id or prompt (case aside), sections by id, title or place (`1` the
first), a destination's board by its tab's name or the board's title, its card type and column by name, a sheet by
its name in Responses Go To ("Budget", "Budget 2"), and a mapping by the card field's name. An unknown name is refused
with the ones there are. Question types go by their ids (`short`, `paragraph`, `number`, `email`, `link`, `date`,
`datetime`, `daterange`, `phone`, `single`, `multi`, `rating`, `checkbox`; a `daterange` takes `withTime`), each described with the builder's name for it.

- **`read_form`** (read): the Form tab named (or the project's first): its heading and description, its sections
  in order (each with its rule as the question's prompt and the answers), each question with every setting it has
  and where its answer goes (**Title**, **Description**, or the field's name; a broken mapping says it fell back),
  where responses go (the board, card type and column, or the sheet, by name; or nowhere, and why), its settings
  (Close On as an ISO time, the limit, the two messages), its **state** (`draft` for a project kept on a device,
  `not_published`, `accepting`, `closed` with why, `paused`, `suspended`), the response count, the **form link**
  (an Editor's only, as the api hands out the code) and its **problems** in Share Form's words. A board form lists
  its **setAutomatically** fields (`{ field, fieldId, value? | submitted?, broken? }`, `broken` when the value no
  longer resolves, the problem `broken_fixed` naming the field and its id), a sheet form its **extraColumns**
  (`{ id, header, column, value? | submitted? }`, `column` the header as written in the sheet). With `image`, a
  picture of the form as respondents see it on its tab's look.
- **`add_form`** (write): a new Form tab after the project's last tab, from a **starter** (`bug-report`, `feedback`,
  `feature-request`, `rsvp`, `job-application`, `contact`; everything Start Planning makes with it) or from
  **questions** (or **sections** of them), named by `name` (the form's heading and the tab's), in the project's
  theme unless given one. With no `projectId` it makes a new project named after the form first, its one tab the
  Form tab (and a responses tab after it). **Responses go** (`respondsTo`):
  - `{ to: "board" }`: each response a card. A response makes a card of a type in a column, never a board's
    ([Card targets](../026-plan/items.md#card-targets)), so `board` only says where to read the type and column
    from: with `board`, an existing one, its first column unless `column` names one, its card type `cardType` (by
    name) or the board's first; with `cardType` and no `board`, the first board that already shows that type (no
    new board); with neither, or when no board shows the type, a new Board tab "<Form> Responses" (New, In
    Progress, Done) taking the form's card type alone, so its cards are never made where nobody sees them;
  - `{ to: "sheet" }`: to a new Sheet tab "<Form> Responses", as + New Sheet does, its sheet named after the tab and
    given its header row at once (`#`, `Submitted`, each question; bold, frozen), as the first response would write
    it, so it reads as the form's before anyone answers; with `sheet`, an existing one;
  - left out: a starter's own way; for questions, a new board.
    A board form's card type is the one named (one the project lacks is the ready-made type of that name, brought in,
    else a new type of that name), or a new type named after the form (as + New Card Type), which a board confining
    its types also takes. A question's `goesTo` (`title`, `description`, or a field's name) maps its answer: a name
    the card type lacks makes that field, of the kind the question's type makes (New Field), options included; a
    choice with **Other** gets a text field (Long Text for Multiple Choice), as its Other answer is no option of a
    choice field; a new choice or rating field is drawn on the card face, as a starter's are. A first section's
    description given to `add_form` is the form's description, and a title given it is said not to show. A Close On
    time with no offset is UTC. Each problem `read_form` lists names its question or section.
    **Set Automatically** and **Extra Columns** come with it: `setAutomatically` (board forms) is a list of
    `{ field, value? | submitted? }`, each a `set_field` change, and `extraColumns` (sheet forms) a list of
    `{ header, value? | submitted? }`, each an `add_column` change, applied after the questions and where responses
    go; a refusal names its entry (`setAutomatically 2: ...`) and nothing is made.
    `read_form`'s picture flows a long form into a second column, a section heading never ending a column without its
    first question, and says how many questions it could not fit.
- **`change_form`** (destructive, as it deletes): up to 50 changes in order, applied as one write and one undo step
  for people: `add_question` `{ question, section?, after?, before? }`, `set_question` `{ question, set }` (a type change
  keeps what the new type can use, as the type button does), `delete_question`, `move_question`
  `{ question, section?, after?, before? }` (`before` the first question puts it first), `add_section` `{ title?, description?, after? }` (after a question splits there,
  as Add Section does; else an empty section at the end), `set_section` `{ section, title?, description?,
showIf? }` (`showIf: null` is Always), `delete_section` (its questions join the section before), `set_form`
  `{ heading?, description?, cover?, theme? }` (the theme is the Form tab's, which the form's look follows; an id no theme has is refused naming the ones there are, by the tool and by `POST tabs/<id>/form`, never stored), `settings` `{ closesAt?, limit?, confirmation?, closedMessage? }` (null
  clears one), `responds_to` (as `add_form`'s), and the values filled in automatically:
  - `set_field` `{ field, value?, submitted? }` (board forms, [Set Automatically](#responses-go-to-and-settings)):
    the card field by name (or id) gets `value` on every response's card (a Choice field's option, Multiple Choice
    options, labels as a list or a comma-separated text, text up to 500 characters, a number, a priority: urgent,
    high, medium or low), or a Date field (Start, Due, a custom Date) `submitted: { days?, timeZone? }` (the
    submitted day plus 0 to 365 days, read in the IANA `timeZone` given, else UTC). `value: null` stops setting it
    (a field since removed from the type is named by its id). Refused: a field that takes no set value (with the ones
    that do), a field a question's answer goes to (one source per field), a value of the wrong kind or an option the
    field lacks (with its options), a sheet form (`fixed_on_sheet`: use `add_column`), more than 20 fields. A
    question's `goesTo` is refused for a field set automatically.
  - `add_column` `{ header, value?, submitted? }`, `set_column` `{ column, header?, value?, submitted? }` and
    `delete_column` `{ column }` (sheet forms, [Extra Columns](#responses-to-a-sheet)): a column by its id or header;
    its value a text (up to 500), a number, or `submitted` as above (the default for a new column, as Add Column
    makes it). Up to 10; a board form is refused (`columns_on_board`: use `set_field`). Deleting one leaves its column
    and values in the sheet, as the builder does.

  Older agents that send none of these are untouched: every field is optional and a form's set values and extra
  columns stay as they are. Each is checked as the builder checks it (limits, unique options,
  a mapping that fits, a rule on an earlier choice), and a refusal writes nothing and names the change. A sheet
  form's sheet gains a header for each question it lacks one for, after its last header (bold, its width fitted), as a response would
  write it; it is read for this only when the form now asks for a header it did not. `read_form` names each
  question's sheet column (`column`) on a sheet form.

- **`share_form`** (destructive, as `delete_link` ends a link people may have): `publish` (makes the form link; on a closed form, opens it again), `close`, or
  `delete_link`. A form its own Settings close (past its Close On, or at its Response Limit) stays closed after a
  publish, so the answer says so and names the setting to change with `change_form` (`closesAt`, `limit`), never
  "already taking responses". A form with problems is refused with every problem, as Share Form lists them. The answer is the
  state, the link and the count.
- **`try_form`** (write): the builder's [Preview](#preview) for an agent, to check a form end to end. `answers` by
  question id or prompt, as a respondent gives them (an option for a single choice, a list for several; on a choice
  with **Other**, text that is no option is the Other answer). They are checked as the form link checks them before
  anything is sent: a wrong one is refused (`invalid_answers`) with each question's error in the form's own words and
  a choice's options, an unknown question with the questions there are, and nothing is written. Answers to a section
  that does not show for these answers are left out and said so. Then it makes what Submit in Preview makes, titled
  "Preview: ...": on a **published** form, or one whose responses go to a **sheet**, through `.../form-preview` (a
  published form counts it: its number, toward the total and the limit, taken while closed too, no email); on an
  unpublished board form, the card through the items route, numbered by nothing, as the editor makes it itself. A
  form whose responses go nowhere, or an unpublished one whose board is gone, is refused
  (`form_destination_missing`). It answers what it made (a card or a row), where (the board and column, or the
  sheet), the response number or none, the card's title, and the card's id when it made the card itself.
- **A live form is locked for agents too**: while it takes responses, `change_form` refuses every change but
  `settings`, saying to close it with `share_form` first (its link stays); the api refuses a changeset that changes
  anything else about it (`form_locked`), whoever sends it.
- **Share roles**: reading needs read access to the tab; the link's code only ever reaches an Editor; building and
  publishing are an Editor's, as the api gates them (a Participant's or Viewer's token is refused).
- **How it is written**: a new Form tab is a changeset whose `replace` names its `form` (the form whole, read by the
  same sanitiser the editor reads with), so it lists in the project's changes as the agent's. An existing form is
  replaced through its own route, `POST /api/projects/:id/tabs/:tabId/form` `{ form, rev }`, at the revision the
  agent read (409 `form_changed` when someone changed it since), relayed to open editors as an editor's own edit;
  a changeset never replaces an existing form (it writes and relays elements, and a form is none). Card types are
  saved as `change_card_types` saves them, at their revision; a new responses board or sheet is a changeset that
  makes a Board or Sheet tab (`replace` of elements with `kind`), its sheet made under the id the form names. Every
  check is made before anything is written, so a refusal leaves the project as it was.
- **The CLI**: `form get`, `form add` (`--starter`, or `--from` a JSON file of `add_form` input), `form change` (a
  JSON file of changes, or stdin), `form share` (`publish`, `close`, `delete_link`) and `form try` (a JSON file of
  answers, or stdin).
- An empty list of changes is a read: nothing is written.

## Telemetry

| Category | Action   | Type                                                    | When                                                  |
| -------- | -------- | ------------------------------------------------------- | ----------------------------------------------------- |
| Form     | Created  | the starter (`Blank`, `BugReport`, `Rsvp`, ...)         | A starter is chosen on Start Planning                 |
| Form     | Created  | `FromBoard`                                             | New Form on a board's cog                             |
| Form     | Added    | the question type (`ShortAnswer`, `Rating`, ...)        | Add Question                                          |
| Form     | Added    | `FromCardType`                                          | Questions made from a card type's fields              |
| Form     | Linked   | `ConnectNewBoard` / `ConnectNewSheet` / `ConnectChoose` | The connect box's three choices                       |
| Form     | Shared   | `Link`                                                  | Publish Form                                          |
| Form     | Shared   | `BoardCopy`                                             | Copy Form Link on a board's Form strip                |
| Form     | Shared   | `QrPng` / `QrSvg`                                       | Download PNG / Download SVG on QR Code                |
| Form     | Shared   | `Embed`                                                 | Copy Code on Embed                                    |
| Form     | Shared   | `Prefilled`                                             | Copy Pre-filled Link                                  |
| Form     | Toggled  | `Open` / `Closed`                                       | Accepting Responses flipped (before the change lands) |
| Form     | Opened   | `NotTaking` + the reason (`NotTakingSwitchedOff`, ...)  | Not Taking Responses pressed                          |
| Form     | Opened   | `Summary`                                               | The Summary opened from the status bar                |
| Form     | Moved    | `SyncedToShare`                                         | Sync Project pressed in Share Form                    |
| Form     | Sent     | `Response` / `Dropped` (hidden field)                   | The api accepts or drops a response (server-side)     |
| Form     | Sent     | `Preview`                                               | An Editor's Preview makes its card                    |
| Form     | Reported | `Spam` / `Phishing` / `Offensive` / `Other`             | A report is filed (server-side)                       |
| Activity | Selected | `FormResponses`                                         | A Form Responses row in the Inbox                     |
| UI       | Toggled  | `NotifyFormResponsesOn` / `NotifyFormResponsesOff`      | The email switch in Settings                          |
| Email    | Sent     | `FormResponse` / `FormSuspended`                        | Those emails go (server-side)                         |

Every chart is on the public dashboard's **Forms** stack.

## Out of scope

- Signing in to respond, one response per person, editing a response after submitting.
- File uploads, logic that skips sections by an answer, quizzes and scores.
- Charts of answers over time, filtering the Summary, or exporting it (a Dashboard over the board, or the sheet,
  covers them).
- Importing questions from another form (a list of wordings can be pasted in).
- Pictures on a form's questions (a choice with pictures): content blocks and the cover hold them for now.
- Respondents uploading pictures or files (an abuse door; see the field kinds left out under
  [Mapping](#mapping-where-an-answer-goes)).
