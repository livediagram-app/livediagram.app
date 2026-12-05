# Reading and Editing a Page

Owner, 2026-11-21: "I want pages to not always be in edit mode, like you can click edit to edit it and then you save or
cancel. Anybody else on the page in edit mode changes alongside you."

A knowledgebase is read far more than it is written, and what people and agents read should be what someone meant to
publish, not a sentence half typed. So a page opens to **read**, and changes are made in a **draft** that the people
editing share live (everyone who may edit joins them) and that no Viewer sees until it is saved.

## Read mode (the default)

- Every page opens to read, for every role: the writing, the meta row, the right rail, links and embeds all work, and
  nothing in the writing is editable (no caret, no toolbar, no slash menu, no drag handles).
- An Editor and a Participant see **Edit** (pencil icon, primary, at the top right of the page next to Share; also
  the `E` key while reading). A Viewer, a link visitor and an agent never see it.
- **Selecting and copying** (owner, 2026-11-22): every reader (Viewer, Participant, Editor, a link visitor) can
  select the page's writing as on any web page: drag across it, double-click a word, triple-click a paragraph,
  long-press on a phone, and copy it with Cmd/Ctrl+C or the selection menu (a right-click on the words picked, a long press on a phone: Copy, and Send to Plan and Send to Diagram; [the selection menu](../../../../liveworkspace/docs/specs/004-index/send-to-plan.md#the-selection-menu)). What is copied keeps its paragraph breaks
  and list items as plain text, and as rich text its lists stay lists (bullets, numbers and nesting) when pasted
  into another editor. Only the writing selects: the meta row, Linked From, the margins and the canvas round
  the page do not, so a drag there never starts a selection; a press there lets go of a selection, as on any page.
  Selecting never enters edit mode.
- **Double-click to edit** (owner, 2026-11-21; label removed 2026-11-22): while an Editor or Participant reads, a
  double-click on the page being read away from its writing (its margins, the gaps between blocks, the room under the
  last line) opens edit mode. A double-click on the writing selects the word, like any page, and never enters edit
  mode. No label rides under the pointer to announce it: Edit (and its `E` key) is the visible way in. Never over the
  sidebars, the top row or the footer, nor on a link or a control.
- **An empty page** (owner, 2026-11-21), read: a page with nothing under its title shows a drawing of a blank page,
  "Nothing Written Yet", and for whoever may edit **Start Writing** (opens edit mode, the caret in the Title on a
  desktop); a reader is told it has no
  writing yet. Never while editing. Beside Edit, for a signed-in person who may edit, **Describe Structure** drafts the
  page's headings with AI ([Describe to set up](describe-to-set-up.md#describe-structure-on-a-page)); while editing a
  page with nothing under its Title it stands to the left of Cancel.
- **The buttons** (owner, 2026-11-21: "look rubbish"): Edit is a solid accent button with a pencil and its key, E.
  To its right, while the page is read, a square **Zen Mode** button (owner 2026-11-21), white like Cancel and the
  same height as Edit, for Editors and Participants alike; it is not there while editing, nor in an embed or once zen
  is on (zen's way out stands at the page's foot).
  While editing, one capsule holds the draft's status only when there is one (an amber dot and "Unsaved changes
  since ...", or an agent's change; no "Editing" label, owner 2026-11-21), then Cancel and Save, floating 24 px inside the bottom right corner of the document's white area (left of the rail, above the footer;
  owner 2026-11-21), where Edit floats too while reading. The page's reactions stand left of Edit while reading, and left
  of Zen for a Viewer ([Reactions on a page](page-reactions.md)); the draft bar replaces them while editing. Edit, Cancel (with an X) and Save are one size, each standing
  on its own, no capsule round them. No tooltips on them (owner 2026-11-21). Each says it happened: Edit, Save and
  Cancel ripple inward round the document area a person sees, clear of the page tree and the Page Info rail (owner
  2026-11-21): its edge glows and three rings travel in from the edge and fade, one after another, in about 0.9 s
  (brand for Edit and Save, slate for Cancel), and the buttons that take over pop in; a double-click to edit sends a
  96 px ring out from the pointer. Reduced motion turns them off. Save carries the accent, a tick and its keys. The key hints are hidden from assistive technology so
  the buttons are named Edit and Save.
  Both bars step out of sight while a canvas card is open (a guest's name card from Change Name, Work Tracker 1522):
  they float above the canvas layer the card sits on, and on a phone they stood on its Cancel and Join.
- A page made here (New Page, Add Subpage) opens straight into edit mode with the caret in its Title: it was made
  to be written. So does a new blank knowledgebase's first page. The caret comes once the page's writing is on screen,
  which can be a moment after the page shows, so it never takes focus the person has already moved: if, since the
  page was asked for, focus has gone to a control of their choosing (the knowledgebase's menu, the account menu, the
  sidebar), the Title is left alone and focus stays where they put it. Only focus on nothing, the canvas surface the editor
  opens on (not the panels floating over it), or the control that made the page gives way to the Title (for an item in a menu, the button that opened the menu, which takes the focus back as it closes). A keyboard user who tabs or opens a menu while
  the page loads keeps their place.
- While anyone is editing, a Viewer (or someone who left with Cancel) sees a quiet "Being edited by Priya" note (their
  discs) in the meta row, and keeps seeing the saved page: the draft never reaches them.

## Edit mode: one shared draft

- **Edit** opens the page's draft: the saved writing if nobody is editing, or the draft already open if someone is.
  Everyone in edit mode on that page edits the same draft together, live, with each other's carets and selections, as
  pages are edited today. There is one draft a page, never one each.
- **Everyone joins** (owner, 2026-11-21: "Everyone joins edit mode", "except viewers of course"): when someone starts
  editing a page, everyone else on that page who may edit (Editor, Participant) enters edit mode with them, and sees
  their typing live, with a note "Priya started editing “Release Process”. You're editing with them." Opening a page someone is editing
  joins them the same way. A Viewer or link visitor stays reading the saved page. Only a newcomer pulls: after Cancel,
  the people still editing never pull you back until someone else starts.
- The page title is part of the draft: a renamed title reaches the page tree when the draft is saved.
- The top of the page shows the draft bar: who is editing (discs), "Unsaved changes" once the draft differs from the
  saved page, then **Cancel** and **Save** (primary). `Mod-S` saves; `Escape` with the caret not in a menu asks to
  Cancel; while a menu, a dialog or the drawing palette's flyout is open, Escape only closes that, and with a drawing's
  element selected (or its label being typed) Escape lets go of that first. With the caret in the writing, the first
  Escape leaves the writing (the caret goes, [Article pages](../007-editor/article-pages.md)) and the next asks to
  Cancel: one Escape does one thing. Save and Cancel
  let go of whatever was selected in a drawing: reading shows no selection outline and no drawing tools.
- **The Title is always there** (owner, 2026-11-21): Backspace at its start does nothing, and an edit that would remove
  it (a selection across it deleted, a paste over it) leaves it in place, empty if its words went.
- **The Title and the writing** (owner, 2026-11-21): select all (`Mod-A`) takes the box the caret is in, the Title's
  words or all the writing under it, never both; Tab in the Title puts the caret at the start of the writing (a body
  line is made there on a page with none).
- **The page's name while editing** (owner, 2026-11-21): the sidebar shows the draft's Title as it is typed, before
  Save, for the one editing, and so does the browser tab's title ("<page> | <knowledgebase> | liveknowledge"); Save
  makes it the stored name, and Cancel (or discarding) puts the saved name back.
- **Save** makes the draft the saved page for everyone: readers see it at once, search and agents read it, the
  Updated stamp (verification.md "Created and Updated") moves to the person who pressed Save, "Changed since
  verified" is worked out against it, and the draft is gone. Everyone else still in edit mode stays in edit mode on
  the new saved page, with a toast "Priya saved “Release Process”". The person who saved sees a toast naming the page, "Release Process
  Saved" (owner 2026-11-21; a title past 60 characters is cut, "Page Saved" with none).
- **Ask Everyone to Read Again** (a Required Reading page, an Editor; [Required Reading](required-reading.md)): a
  toggle in the draft bar, left of Cancel. Saving with it on asks everyone to read the page again; a save without it
  keeps everyone's confirmations.
- **Cancel** leaves edit mode. If others are still editing, the draft stays theirs and nothing is lost. If you are the
  last one editing and the draft has unsaved changes, Cancel asks first: "Discard your changes to this page?" with
  **Discard Changes** (destructive) and **Keep Editing**. Discarding throws the draft away, with any comment or action started on words only the draft held (its margin marker goes too).
  What counts as a change is what the saved page would store, never how this window draws it: in the narrow view
  ([Page surface](page-surface.md), a phone or a desktop with the page tree and rail open) a picture drawn fitted to
  the narrow column is not a change, so Edit then Cancel on an untouched page asks nothing and stores nothing.
- **Only on a page:** while Version History is open, or the footer shows Ask or Insights, the floating Edit button
  and double-click to edit are gone
  (owner 2026-11-21). So are the floating Edit, Cancel and Save while a new knowledgebase's start screen covers its
  first page: the start's own choices are the way on.
- **Leaving with unsaved changes** (owner 2026-11-21: "require me to cancel or save it before navigating"): opening
  another page (the tree, a breadcrumb, a page link, Linked From, search) while the page you edit has unsaved changes,
  and nobody else is editing it, asks first: "Save Your Changes First?" with **Save and Leave** (saves, then opens
  it) and **Keep Editing** (stays; Cancel on the bar is the way to discard). Closing or reloading the browser tab
  then gets the browser's own leave question. With nothing unsaved, or others still in the draft, leaving just leaves
  edit mode.
- Otherwise leaving the page, closing the tab or losing the connection is not Cancel: the draft is kept (stored in the
  knowledgebase), and the next Edit opens it with "Unsaved changes from Priya, 2 hours ago" and Save / Discard. A draft
  untouched for 30 days is thrown away by the room's daily upkeep.
- Undo and redo work within the draft: Edit starts the undo history and Save or Discard ends it, so undo never
  undoes a save. Version history records saves only, never draft keystrokes.

## What reads the saved page only

Search and its index, Ask and its sources, every agent read (MCP, CLI, the API), page links' hover cards, backlinks,
reading time, On This Page, exports (all but the Drive file, below), a copy of the knowledgebase (Make a Copy, a Community post's copy: the copy
starts with no draft), the Explorer preview, emails and Page Health's checks: always the saved page.
A draft is visible only to the people in edit mode on it (everyone on the page who may edit, "Everyone joins").

**The Drive file keeps drafts.** The `.liveknowledge` file the Drive mirror writes carries each page's draft and its
draft record, because it goes only to the owner's own Google Drive and is the same file a snapshot holds
([Snapshots](../013-workspace/snapshots.md)): stripping drafts there would make a revert lose unpublished writing.
Whatever is shared with anyone else (a copy, a Community post's copy, a published page) never carries a draft. Tests:
`document-room/document-snapshots.test.ts`.

## Agents

An agent's write (where it is allowed one, knowledgebase-for-agents.md) goes to the saved page as today, never into a
draft. If a draft is open, the people editing see "An agent changed the saved page" in the draft bar, with what
changed, and their Save then lands on top (their draft wins for the blocks they changed; the agent's other changes
stay).

## Share roles

- **Editor, Participant:** Edit, co-edit the draft, Save, Cancel, Discard. A Participant is an Editor minus the
  Review Period, the Knowledgebase Style and automations
  ([Knowledgebases and pages](knowledgebases-and-pages.md#share-roles)), none of which is in the draft.
- **Viewer, link visitor:** read mode only; never sees the draft or who is editing beyond the "Being edited" note.
  A view link's visitor reads the saved page.

## Offline

A knowledgebase kept Offline has no shared draft: Edit opens a local draft, Save writes it, Cancel discards it.

## How it is built (summary; [blueprint](blueprints/editing.md))

The draft is a second article flow on the page's tab (`articles.draft`), synced by the same room ops as the page's
writing today, so live co-editing comes from the engine that exists. The saved writing stays in the page's own flow.
Save is one room op that replaces the saved flow's blocks with the draft's (and the title), stamps the page, and drops
the draft; Discard drops it. The index, agents and every read listed above skip the draft flow. Who is in edit mode is
presence (each session's `editing: <tab>`), not stored.
