# Presentation mode

> **Status: implemented.** The deck model and its pure helpers live in
> `packages/document/src/slide-deck.ts`, persistence in the document's own
> `presentation` column (`document-room/document-schema.ts`), and the editor surface in `useSlideDeck.ts`,
> `SlideDeckPanel.tsx`, `PresentationHost.tsx`, `PresentationOverlay.tsx`,
> `PresentationHud.tsx` and `PresentationElementPopover.tsx`. The two open
> questions at the end are follow-ups, not blockers.

Present a document as a **slide deck**: full-screen, one slide at a time, each slide showing a set of elements you picked. Built for the "walk someone through this on a call or a projector" moment.

## Why

A finished canvas shows everything at once, which is great for reference and bad for narration. Presenters today zoom around manually with the laser pointer, and the audience watches the mouse hunt for the next box.

## What a slide is

**A slide is an explicit, ordered set of elements you chose, from one tab.** Not a region of canvas, not a camera position, not a layer.

- **A slide belongs to a single tab**, and names elements on it. **The DECK is what spans tabs**: slide 1 can come from Tab A, slide 2 from Tab C, slide 3 from Tab A again. The presentation is a view over the whole document; each slide within it is not.
- Keeping a slide inside one tab is what makes it well-defined. A slide mixing tabs has no answer to which backdrop it wears, and elements from two tabs share no coordinate space, so "fit this slide" would have no meaning.
- **An element can be on any number of slides.** Membership is a list, not a partition, so a title that belongs on every slide simply appears in every slide's list.
- **Slide order is the deck's own order**, independent of tab order, element array order, and z-order. Reordering slides never restacks anything on the canvas.

- A stored slide that names a page (`pageId`) or a Plan card (`itemId`), both other products' content, has nothing
  to show: it is dropped on read, and the deck keeps the rest.

```ts
type Slide = {
  id: string;
  // Shown in the panel and the presenter HUD. Absent = "Slide N".
  name?: string;
  // The one tab this slide draws from. Its backdrop, theme and coordinate
  // space are the slide's.
  tabId: TabId;
  elementIds: ElementId[];
  // What you mean to SAY over this slide. The slide's own, not any
  // element's. See Presenter notes below.
  notes?: string;
  // Left out of the run without being deleted. Absent = shown. A separate
  // idea from deleting: a slide you might want next week, a backup detail
  // for a question you may not get, a section you cut for time.
  hidden?: boolean;
  // How long you MEAN to spend here. Optional, and only ever a target: the
  // deck never advances itself on it. See Pacing below.
  minutes?: number;
};

type Deck = { slides: Slide[] };

// The stored envelope. An array from day one even though v1 ships exactly
// one deck: "the deck for the exec review" and "the deck for the team
// walkthrough" are an obvious want over the same document, and shipping
// `{ slides }` now would mean a data migration to add the second. An array
// with one member costs nothing today and keeps that door open.
type StoredPresentation = { decks: Deck[] };
```

- **Dangling ids resolve at read time.** An element deleted after being added to a slide is skipped, exactly as [Layers](../006-document/layers.md) resolves an unknown `layerId` rather than rewriting element data on delete. No cleanup pass, no delete-path coupling, and undo restores the element back onto its slides for free. A slide whose whole TAB is deleted is skipped the same way.
- A slide whose ids all dangle renders empty rather than being auto-removed: silently deleting someone's slide because they deleted its contents is worse than an empty slide they can see and fix.
- **Arrows come along.** An arrow whose endpoints are both on the slide is included automatically even when it was not added explicitly, so building a slide from a selection of boxes does not need the connectors hand-picked. An arrow added explicitly always shows.

### Persistence

This is the one part of the feature that is not free. Tab bodies live in their own table, so there is **no document-level JSON blob to extend**, unlike layers, which ride the opaque tab body and needed no api change at all.

- A `presentation TEXT NULL` column on the document's own `document` row, holding the serialised `Deck`.
- The api's document DTO in `@livediagram/api-schema` carries it through, and the read / save routes round-trip it.
- Null / absent = no deck, which is every existing document.
- **A copy keeps the deck.** Make a Copy (and every copy the index asks for: Duplicate, a copy through a share
  link or a Community post) carries the deck with its slides re-pointed at the copy's fresh tab ids, as Import a
  copy of the item's file already did (`@liveworkspace/api-kit/copied-deck`). A copy that left it behind opened with
  no slides and none of the speaker notes. A slide on a tab the copy does not take is left out, and a tab-scoped
  visitor's copy, which never saw the deck, carries none. An unreadable deck is dropped rather than carried broken.

### Decks a template seeds

A template people present (the Roadmap, the Business Model Canvas, the Incident Postmortem, the Gantt chart, the OKR
tree, the funnel, the Venn diagram, the strategy pyramid, the comparison table and both milestone timelines) arrives
with its slides, so **Present** runs it straight away in the order its talk track tells it. Each is a deck written by
hand with the template (`template-slides-data.ts` in `@livediagram/templates`), never one guessed from the canvas:

- **An overview, then each part.** The first slide shows the whole board; then one slide per part in talk order (the
  canvas's nine blocks in their numbered order, a roadmap's goal then Now, Next and Later, a postmortem's summary,
  timeline, five whys, lessons and actions). Every slide is named and carries the talk track's line for it as its
  presenter notes.
- **Found by label, held as ordinary slides.** A slide names its part by the labels on it (a heading, a card's title);
  `templateSlides` finds them on the tab the template built, takes in the panel each sits in and whatever lies within,
  and writes plain element ids with fresh slide ids. A connector pinned at both ends is left to come along by itself
  (above). A drawn line with a free end (a Gantt's week rules and Today line, a timeline's axis) is written onto the
  overview, which shows the whole board (when its other end, if pinned, is on an element the board shows), and onto no
  section, where it would point at what the section leaves out (a pyramid tier's leader line). From then on they are the person's own slides: renamed,
  reordered, hidden or deleted like any other. A part whose label is no longer on the tab is left out, never seeded
  empty.
- **Where it happens.** A document made from a presented template (`/new?template=`, the new-document wizard, the
  workspace frame's New document, the MCP's `create_document`, and the index's template door that makes a project
  kit's part, [kits](../../../../liveworkspace/docs/specs/004-index/kits.md) "The apps' door") is created with the deck
  (`newDocumentPresentation`, the create's `presentation`, the door's file's `presentation`). A presented template picked on an empty tab of a document that already exists, in the
  editor or through the MCP's `add_tab`, **appends** its slides after the deck's own, so slides someone already made
  keep their places. The editor appends through the deck's own save (`appendSlides`); `add_tab` asks the api to append them
  (`PUT /documents/:id` with `appendSlides`), which adds them after the stored deck's own and tells the room, so
  everyone with the document open gets them at once and their next deck edit keeps them (see
  [Slides an agent appends](#slides-an-agent-appends)).
- **The others seed nothing.** Workshop boards are run, not presented, and a diagram is read whole; neither touches
  the deck.

## Entry and the Slide Deck panel

### Where it lives

**Slide Deck is a page in the footer's Tools** (owner, 2026-11-17), under Collaborate: its glyph, **Slide Deck**, "Build slides from the canvas and present them.", opening inside Tools under the back bar ([footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md) "Opening a tool inside Tools"). It is no longer in the selection-mode dropdown, and it is not a canvas tool: the command palette's Slide Deck, and any other path that asks for the tool, opens Tools at that page instead. The page is the panel's content without its frame: no slide count (owner 2026-11-17: the list shows the slides, and the row was wasted space) and no settings gear (owner 2026-11-17: every presenter setting is in Settings > Presenting, Transition, Speed, Slide Size, Auto-Advance, Click to Advance, Loop the Deck, Show Position, Keep Controls Visible, Hide the Pointer, Show Elapsed Time and Show Slide Budget, so the deck has one place for them), then the list and its buttons. The list grows with Tools (owner, 2026-11-17: no inner scrollbar at a fixed 208 px); it scrolls only once Tools reaches the screen's height. Building a slide still works as it did, select on the canvas, open the page, press New Slide from Selection. Opening it does **not** start presenting: Start is a deliberate second act. Unlike other tools it **stays open** while you work on the canvas (owner, 2026-11-17): a press outside Tools, such as selecting elements for a slide, leaves it open; its close button or Escape shuts it.

The paragraphs below on the panel describe that page's content; where they say "tool" or "panel", read the Tools page.

The tool and the panel are both called **Slide Deck**, the thing you are making, rather than "Presentation", which names the act of showing it. You spend far more time building a deck than running one, and the tool you pick is the workbench, not the performance. "Presentation mode" stays the name of what Start puts you into, and of this spec.

**Slide Deck is desktop-only**, like Spotlight. Building a deck is a workbench job: a slide list with thumbnails, drag-to-reorder rows, and a canvas selection you add from, all at once, and a phone-width viewport (below the 640px `sm` breakpoint, `isMobileViewportSync`) has room for the panel or the canvas but not both. So on a phone the tool is **not offered**: it is left out of the tool dropdown and the command palette, and `pickCanvasTool` refuses it (with a toast saying so) for any path that still asks. A viewport that shrinks past the breakpoint while the tool is picked drops back to Hand, the phone's default tool, so the panel never renders in a layout it does not fit. A deck built on desktop is untouched; it simply cannot be edited or started from a phone.

It joins `CanvasTool` only, **not** `SELECTION_MODES`: there is no Slide Deck Mode Button, because handing a collaborator's screen into a full-screen deck is not something one person should do to another.

The **Slide Deck panel** is the seventh tool panel, on exactly the contract the other six share (`useCanvasToolPanels`): mounted only while its tool is active, joins the corner-docking stack. It is the **single home for everything about the deck**: build it, order it, check it, start it, so there is never a second place to look. Its header carries a **`?`** to the help article. The presenter settings live in Settings > Presenting alone (the gear it once carried went 2026-11-17); a running presentation's cog keeps the few changed in front of the room. It carries:

- **The slide list**, in deck order, each row with its position, name, tab, member count, and a **preview thumbnail** from the shared headless SVG renderer (`useSlideThumbnails`, the same renderer the Layers panel rows, the Map and the exports use). One difference from the layer previews and the reason it is its own hook: every layer preview shares ONE viewBox, the tab's content bounds, so each band shows where its elements sit. Slides cannot, because a deck spans tabs and two tabs share no coordinate space, so each slide is framed to its own bounds, which is also what the presentation does when it runs.
- **New slide from selection**: the primary authoring path. Select elements on the canvas, press the button; the slide takes the active tab. Also **Add selection to slide** for growing one, which is offered only while you are on that slide's own tab (a slide holds one tab's elements, so adding from another tab is not a thing to disallow politely, it is a thing that cannot be expressed).
- **An empty deck stays empty.** No "one per tab" starter, and nothing guessed from what is on the canvas. A generated deck is a deck you have to read and prune before you can trust it, and pruning somebody else's guesses is slower than making the three slides you meant. The one exception is a presented template, whose slides are written by hand with the template ([Decks a template seeds](#decks-a-template-seeds)).
- **Remove from slide**: the other half of adding. Membership is edited for the life of the deck, not just when a slide is created.
- **Every verb lives in the row's `…` menu**, built from the shared menu furniture the Explorer's rows and the tab context menu use, in the same shape: a quick-action icon **toolbar** (rename, notes, duplicate, with delete pinned right), then labelled accordion categories: **Selection** (add / remove what you have selected, with a line above the buttons saying what they act on) and **Visibility** (hide this slide from the run, or show it again). A menu that looks like this one and like nothing else in the app is a menu people have to learn twice.
- **Deleting a slide happens at once**, and a toast ("Deleted “Roadmap”.") offers **Undo**, which puts the slide back at its place in the deck ([Undo, not confirm](../../../../liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md)). The elements always stay on the canvas; the arrangement is what the deck holds, and since the deck has no undo history of its own, the toast is its way back. Undo keeps slides added since and never brings back one a collaborator deleted.
- **Hidden slides** are skipped by `presentableSlides`, which is the ONE place the run is decided, so the count on the Present button, the `7 / 23` in the HUD, and what advancing lands on can never disagree about the deck's length. The row shows a struck-through name and an eye marker, so a hidden slide is visible in the panel and invisible in the show. A row itself does ONE thing: press it to open that slide, because a panel the width of the palette cannot carry five controls per row and stay legible.
- **Reorder** by dragging rows. The order does NOT change while you drag: a caret shows where the row will land and the move commits on release, the way the tab bar reorders ([Tab folders](../006-document/tab-folders.md)). Reordering live reshuffled the list under the pointer, which moved the very row you were aiming at. Pointer events rather than HTML5 dnd, so it works on touch.
- **Rename** inline, **delete**, and **duplicate** a slide.
- **Presenter notes** opened from the row's `…` menu, written in a text area under the list, with the slide's optional **time budget** beside them: the two things you decide about a slide while writing the talk rather than while giving it (see Pacing). Here rather than on the canvas, because a note is about the slide rather than about anything on it, and behind the menu rather than always-on so the panel never grows a text area you did not ask for.
- Selecting a row **switches to that slide's tab and highlights its members on the canvas**. This is how you check a slide without presenting, and it is why a slide names its tab rather than inferring one.
- **Present**: enters the full-screen deck at slide 1, with a badge carrying the slide count.

### The header's Present button

A deck you have built should be one press away from wherever you are in the document, without
picking the Slide Deck tool first. So while the deck has **at least one presentable slide**
(`presentableSlides`: not hidden, its tab still there), the editor header carries a **Present**
button (a play glyph and the word), immediately to the **left of Share** (or, for a visitor, of the
account controls, where Share would sit). Pressing it starts the presentation at slide 1, exactly
as the panel's Present does (`start()`, so the cross-tab load and the overlay preload are the same);
while that load runs the button reads **Starting** and is disabled. Its hover card names the count:
"Present the slide deck: 6 slides."

- **Not shown** when the deck is empty, when every slide is hidden or points at a deleted tab, on a
  phone (below `sm`, where presenting is not offered), during the welcome flow, or before the
  document has hydrated. Nothing to present means no button, never a disabled one.
- **Every role**, as presenting itself is: an Editor, a Participant and a Viewer on a share link
  all see it, because presenting changes nothing.
- Telemetry `UI · Opened · HeaderPresent` on the press, before `start()` logs
  `UI · Started · Presentation`.

### The rows

Each row names the slide by its name, else its **headline** (the text with the most weight on it, its type size by
its length up to 40 characters, so a heading outweighs a huge short figure), else "Slide n", with quiet markers: a
notes glyph when it has speaker notes, its minutes, and "Hidden" with the crossed eye. The panel's header carries a
count badge with the shown slides' planned minutes ("6 slides · 14 min").

### What the panel does not do

Reorder tabs. It was asked for while a slide belonged to a tab and the deck was "tab order, then layer order", and the model moved on: slide order is its own array now, so reordering tabs changes nothing about the deck. Everything that DOES affect the presentation lives in this panel; a control that looks like deck management but only reshuffles the tab bar would undermine exactly that promise.

## Presenting

- **Full screen.** Browser fullscreen where available, all chrome hidden (the zen treatment, [Zen mode](../007-editor/zen-mode.md)). A refused request (no user gesture, a browser that declines) leaves the deck running in the window and logs `[presentation] fullscreen-refused` with the reason; leaving it logs `[presentation] fullscreen-exit-failed` if that is refused.
- **One slide at a time.** Only that slide's elements render. This is a deck, not a progressive reveal of a canvas: advancing does not accumulate.
- **The backdrop is the slide's tab's**: its background colour, pattern and theme. Well-defined precisely because a slide belongs to one tab.
- **Framing:** fit to the content bounds of the slide's elements (`contentBounds` + `computeFitToScreen`), with padding. **If a slide contains exactly one frame element, its bounds are used instead**: that gives precise, authored framing using an element the product already has, with nothing new to learn.
- **Nothing on a slide can be CHANGED.** No editing, moving, resizing or deleting; and none of the session verbs either: no voting, no starting or pausing a timer, no ticking a Done check, no firing a reaction pad. You are on a projector in front of a room, and a stray click that alters the document is not a feature.
  - Live DATA still displays. A timer somebody started before the presentation goes on counting down on the slide, and a poll shows the results it has. That is the slide reporting the document, not the audience changing it, and freezing a running clock mid-sentence would read as a bug.
- **Everything on a slide can be READ.** Clicking an element opens a **read-only popover** carrying what that element has to say: its **note** ([Document structure](../006-document/document-structure.md), rendered rich per [Rich-text notes](../009-elements/rich-text-notes.md)), its **comment thread** ([Canvas and palette](../008-canvas/canvas-and-palette.md)), and its **assigned actions** ([Assigned actions](assigned-actions.md)) with assignee and status. Nothing in the popover is editable, and there is no composer: you can show the room the objection somebody left on this box, and you cannot answer it from here.
  - This is the line the whole mode runs on, and it is worth stating as one sentence: **read anything, change nothing.** Inspecting is not editing, and a presenter being unable to show the note attached to the thing they are pointing at would be a strange kind of presentation.
  - The element popover is a different thing from the HUD's notes popover, and they do not overlap. The HUD's carries the SLIDE's presenter note, what you mean to say. This one carries the ELEMENT's, what the document records about that box.
- **A click on empty space advances the slide; a click on an element opens its popover.** The disambiguation matters, because click-to-advance and click-to-inspect are the same gesture on different targets. Clicking outside an open popover closes it rather than advancing, so dismissing never skips a slide.
- **Rendered by the real canvas**, not by the static SVG renderer. Two reasons, and the first one is now load-bearing rather than tidy: a slide has to RESPOND to clicks and carry live element state, which a rasterised or SVG snapshot cannot do at all. The second is that there is then exactly one thing that knows how an element looks, so presenting cannot drift from the canvas the first time an element gains a feature.
- **The pointing tools stay available**: Laser ([Laser Panel](../008-canvas/laser-panel.md)) and Spotlight ([Spotlight Panel](../008-canvas/spotlight-panel.md)) both work while presenting, and neither breaks the rule above because neither touches the document. This is the room the laser was built for: [Laser Panel](../008-canvas/laser-panel.md) opens by calling it "the presenting tool", and a spotlight is how you read one lane of a dense slide to a room. Both keep their device-local recipes, so the pen and the shroud you tuned for this projector are the ones you get. `L` arms the laser and `S` the spotlight; the same key again puts the pointer back, so arming one is never a trap.
  - While one is armed the click-catcher stands down, because both tools need the pointer on the canvas to work at all. Click-to-advance goes with it: mid-stroke a click means "point", not "next slide". The keys and the HUD's own buttons still advance, and the tool is handed back on exit so a presenter does not land in the editor still holding the laser.
  - The laser still **broadcasts**, as it does everywhere else ([Laser Panel](../008-canvas/laser-panel.md), "Everyone sees your pen"). Presenting is local, but the laser is the document's tool and your camera is on a real tab: a collaborator reading that tab should see the dot you are pointing with, which is the whole point of a shared pointer. Suppressing it would mean a second laser path existing only here, to hide something somebody may be watching on purpose. Spotlight raises no such question: it is a local view treatment and always was ([Spotlight Panel](../008-canvas/spotlight-panel.md), "Still local, still not broadcast").
  - The presenter still does not see anyone ELSE's cursor or laser, as above. It is your screen on a projector.
- **The screen is kept awake** for the duration (`navigator.wakeLock`, released on exit). A slide you talk over for five minutes is a slide the laptop dims, and a presenter waking their own screen mid-sentence is a small indignity a deck should not cause. Where the API is absent or the request is refused, the deck runs exactly as before.
- **Advance** with `→`, `Space`, `Page Down`, or click. **Back** with `←`, `Page Up`. `Home` / `End` jump to the ends.
- **The editor's own shortcuts are off** for as long as a deck is running. The overlay consumes the keys it uses, but everything else propagated straight through, so pressing `G` in front of a room armed a parallelogram on a canvas you cannot draw on and the next click dropped it. One derived flag (`keyboardEnabled = shortcutsEnabled && !presenting`) feeds every keyboard surface (the shortcut hook and the canvas a11y traversal) rather than the overlay swallowing keys it does not understand, so a surface added later is covered by the flag it already takes.
- Advancing past the last slide shows an end state; one more advance exits.

### Motion

A deck should feel like a deck, and the transitions are what sell it.

- **Entering**: the first slide animates in as a card arriving on screen (scale up from slightly small, fading in) over the darkened editor behind it. Starting a presentation should look like something opened, not like the page swapped. It **waits for the screen to settle** first: going fullscreen resizes the canvas and the slide is refitted to it, and an entrance that started before that landed arrived and then jumped. Until then the slide is held hidden (`data-slide-move="pending"`); it waits for the fullscreen change (or its refusal, or a 600 ms failsafe) and two frames for the refit, and where there is no fullscreen to wait for it arrives at once (`whenScreenSettles`). The reveal then runs as a transition typed `slide-in`, which the surface's View Transition animates as the card arriving.
- **Between slides**: the outgoing slide slides out to the LEFT while the incoming one slides in from the RIGHT, moving together. Going **back** mirrors it: out to the right, in from the left, so the direction always says which way you are travelling through the deck. A **Fade** crosses the two; **None** cuts.
- **How a move animates**: the move runs in `startTransition` typed `slide-forward`, `slide-back` or `slide-fade` (`slideTransitionType`). The canvas `<main>` sits in a `<ViewTransition default="none">` whose `update` is keyed by those types, so the browser takes a picture of the surface before and after the move and animates the two pictures (`::view-transition-old` / `::view-transition-new`, in `canvas-motion.css`). Nothing is copied in the DOM and nothing waits on `animationend`. **None** and reduced motion run the move without a transition.
- **Why a View Transition**: measured at 4x CPU slowdown on a 100-element slide, a key press paints in under 16 ms (136 to 144 ms with the earlier DOM copy) and the longest main-thread task drops from about 112 ms to 41 to 81 ms, for about the same total work.
- **Quick presses all land**: React holds a transition while a View Transition runs, so a step (`←`, `→`, a click, the HUD's buttons) counts from the slide last asked for, not the slide on screen, and the deck then animates to it. So does the deck's end: a quick second Next past the last slide wraps to the first with Loop on (and stops at the end state with it off), and Home, End or a slide picked from the list land exactly there.
- **Only the slide moves**: the document root takes no part in the transition, so the HUD and the darkened editor neither cross-fade nor freeze. Editing never starts a View Transition: the surface animates only for the slide types.
- **Exiting**: back to the editor at once, the view restored in the same commit.
- **Reduced motion** (the OS setting or the in-app preference) cuts between slides and shows the first slide without the card arriving, like every other motion under reduced motion ([Motion](../004-interface-design/motion.md) "Reduced motion").
- The travel is **the full width of the screen**, and what travels is the picture of the whole canvas SURFACE, so the backdrop goes with it: the whole screen moves rather than what's on the canvas sliding around inside a stationary frame. A gentle nudge was tried first and read as a wobble.
- The curve is a plain **decelerate** with no overshoot. Easing with a long slow tail reads as rubber-banding: the slide appears to arrive, then keeps creeping.
- One moving picture at any slide size: a hundred-element slide moves as smoothly as a one-element slide, and the canvas's content wrapper, which carries the pan/zoom transform, is never animated. The fit measures `offsetWidth/offsetHeight` (layout size) rather than `getBoundingClientRect` (the transformed box).

### The HUD

Top-right, carrying: the position (`7 / 23`), the slide's name, **previous** and **next** buttons, a **jump button**, a **notes button**, a **settings cog**, and a **close button**. The two nav buttons exist because a presenter on a projector often has a mouse and no keyboard within reach, and "click anywhere to advance" is neither discoverable nor able to go back. It **fades out when the pointer is idle and returns on any pointer movement**, so a still screen is clean for the room and every control is one twitch of the mouse away.

The HUD does not fade while a popover is open, or the popover would be left orphaned over the slide. To a screen reader it is a region named "Presentation controls", so the position and name it shows belong to a landmark while the editor's own are hidden.

**Jumping to a slide.** `→` and `←` walk the deck and `Home` / `End` reach its ends, which is everything you need while the talk goes to plan. It goes to plan until somebody asks about the part of the canvas you showed nine slides ago, and arrowing back through nine slides in front of a room is the moment a deck feels like a toy.

The jump button (or `G`) opens a popover listing every slide by position and name, with the current one marked. A slide's name there, in the HUD and in what a screen reader is told, is the first it has of: its own name, an item slide's card, the headline on it (as the deck panel's row reads it), the name of the page it shows, the name of its tab, and only then "Slide n" (`presentedSlideName`); picking one goes straight there. The list is the RUN, in deck order: hidden slides are not in it, because a slide left out of the presentation has no position to jump to. Click again, `Esc`, or picking a slide closes it, and `Esc` closes it before it leaves the deck (the popover precedence below).

`Esc` closes an open popover before it leaves the deck. Both popovers can be open over a slide and both take `Esc`, so without an order the key that dismisses a list would end the presentation.

**Announcing the slide.** The HUD carries an `aria-live="polite"` region reading the position and name on every change of slide or of the deck's length ("Slide 7 of 23, Architecture"), never on an edit that leaves the slide on screen as it is. The deck is otherwise an entirely visual surface, and a presenter driving it with a screen reader gets nothing back from a slide changing silently.

**Notes open in a popover** from the notes button (or `N`), anchored under it, sized so the slide stays readable behind. Click again, `Esc`, or advancing the slide closes it.

**The button is only there when the slide HAS notes**, and `N` is inert without them. It began as a permanent button carrying a dot when a script was waiting; a control that opens an empty card lies about there being something to read, and its ABSENCE says "nothing to say here" faster than any dot could. The presence of the button is the signal now. Advancing onto a slide with no script also closes the popover, so an empty card can never be left sitting over a slide.

On demand is the whole point: nothing about your script is on screen until you ask for it. It is worth being clear-eyed that the room sees the popover while it is open, because there is one screen and you are sharing it. That is the deliberate trade for not building a second-window presenter console, which stays out of scope.

### Pacing

Both parts are off by default and both are the presenter's, not the document's.

**Elapsed time**: a clock in the HUD counting from Start. You cannot pace a talk you cannot time, and the alternative is a phone face-up beside the laptop.

**Per-slide budget**: when the current slide carries `minutes`, the HUD shows the time spent on it against that target and marks it once it is over. Budgets are authored per slide in the Slide Deck panel, beside the notes, because deciding a slide is worth four minutes is a thing you do while writing the talk, not while giving it.

The deck **never advances itself** on a budget, and going over is marked rather than enforced. A slide that moved on because its four minutes were up would cut off the answer you were giving. The agenda element ([Agenda](agenda.md)) already models minutes-per-segment this way for a room, and it does not drive the clock either; this is the same idea pointed at the presenter instead of the audience.

### Presenter settings

The presenter settings live in **Settings > Presenting** (a top-level category of its own, right after Editor),
set before the talk, and follow the person's account. The rule is that the HUD's cog opens ON a
projector, in front of a room, so it keeps only what is changed there: **Transition** with its **Speed**, then
**Pacing** (**Show Elapsed Time**, **Show Slide Budget**), and a line saying the rest is in Settings, under
Presenting. Anything needing thought belongs before you start, which is why per-slide budgets are authored in the
panel and only their DISPLAY is switched here. The Slide Deck panel's gear keeps the full set too, as the door
before the talk.

- **Transition**: Slide, Fade or None, plus a **speed** (Quick / Normal / Slow) which disappears when the transition is None, rather than sitting there greyed out. The speed drives the animation through a `--lvd-slide-ms` custom property, so the keyframes stay one definition.
- **Auto-Advance**: Off, 5s, 10s, 30s or 60s. With Loop, this is the whole "leave it running on the wall" setup. Paused while a popover is open, because something the presenter is reading must not be swept away by a timer they had forgotten about. The timer runs from the slide's arrival; a re-render (a collaborator's edit, the clock) never restarts it.
- **Slide Size**: Fill Screen (a small slide is blown up) or Actual Size (never past 100%), for authors whose slides are already the size they meant.
- **Keep Controls Visible**: stop the HUD fading when the pointer rests.
- **Hide the Pointer**: a still cursor left on a projector is a distraction. Driven by the same idle signal that fades the HUD, so the two come back together; a hidden cursor you could not bring back would be a trap.
- **Click to Advance**: off for a presenter who gestures at the screen with
  the mouse and would rather drive from the keys alone.
- **Loop the Deck**: the last slide returns to the first instead of the end
  state, for a deck left running in a room.
- **Show Position**: the counter and slide name, off for a clean screen.
- **Show Elapsed Time**: the clock counting from Start. Off by default: a
  timer nobody asked for is a timer reminding the room you are behind.
- **Show Slide Budget**: the time on this slide against its `minutes`, for the
  slides that carry one. Off by default, and inert on a deck where nobody set
  any.

Settings groups them **Slides** (Transition, Speed, Slide Size), **Playback** (Auto-Advance, Click to Advance, Loop
the Deck) and **While Presenting** (Show Position, Keep Controls Visible, Hide the Pointer, Show Elapsed Time, Show
Slide Budget).

The person's own, not a property of the document: one `presentation` object in their preferences
(`lib/presentation-config.ts` reads and writes it, trusting it only once parsed), so the settings follow a
signed-in account and stay in this browser for a guest. Until the first change, what this browser kept before
(its old device-local key) is read, so nobody loses their choices in the move.

### Leaving

Two ways out, because a presenter mid-sentence should not have to remember one:

- **`Esc`**, any time.
- **The close button** in the HUD.

Exiting restores the previous tab, viewport, chrome and **keyboard focus**: back on the control that started the deck (the header's or the Slides panel's Present), or the canvas when that control is gone, never the page itself, where a keyboard user had to Tab in again from the top. The viewport matters more than it sounds: a deck leaves the camera wherever the last slide needed it, often 250% on one box, so without the restore you came back to a canvas you had to go and find.

- Available to **every role including share-link viewers**: presenting is read-only by nature, and a viewer narrating a shared document is a core case.

### Cross-tab loading

Tabs load lazily ([Per-tab storage](../006-document/per-tab-storage.md)), so a deck whose slides reach into a tab nobody has visited would stall mid-presentation. `loadAllTabs()` already exists in `usePerTabLoad.ts`: a one-shot parallel fetch of every unloaded tab, built for cross-tab element search, and Start awaits it. A slide whose tab still cannot be resolved is skipped rather than blocking the deck.

## Presenter notes

**Each slide carries its own notes**, written and edited in the Slide Deck panel: pick a slide, type what you mean to say over it. They are the slide's, stored on the slide.

They are deliberately NOT the elements' existing `note?` field ([Document structure](../006-document/document-structure.md), rich text per [Rich-text notes](../009-elements/rich-text-notes.md)), which the previous draft reused. That field is a note about a _thing_ ("this queue is the one that backs up") and it belongs to the element wherever it appears. What a presenter needs is a note about a _moment_ in a talk, and the same element on two slides usually wants two different things said about it. Deriving slide notes by gathering up element notes gives you neither: a caption assembled from three elements' annotations, in element order, saying nothing you chose to say.

- Plain text in v1, not rich text. It is a script you read off, and the rich-text editor is a surface to maintain for something nobody will bold.
- During a presentation they live behind the HUD's notes button, opened on demand. See The HUD above.
- A Community post's link ([Community](../025-community/community.md) "Viewing a post's document") reads the deck without them: they are the presenter's, not what the document shows.

## Realtime: presenting is local, and that is the design

**Presenting broadcasts nothing.** The delivery mechanism is you sharing your screen in the meeting you are already in. Collaborators with the document open see the document, not your deck; nobody is pulled into your slide, nobody's viewport moves, nobody has to be told a presentation started.

This is a stance, not a v1 shortcut. "Follow the presenter" was the obvious v2 and is **not planned**: it makes presenting something that happens TO other people, which is the opposite of the point. You are showing a room what you want them to see, on your screen. Somebody else reading the same document in another window is doing their own work and should be left alone.

What it saves is real. Presenting needs **no room op, no api-schema change, and nothing in the Durable Object**. Remote cursors and lasers are hidden from the presenter's own view (they would puncture the illusion on a projector), and edits arriving mid-presentation apply underneath as normal, so a slide re-renders if one of its members changed.

**The presenter stays on their slide.** The running deck remembers the slide on screen by its id, not its place in the run, so a collaborator deleting a tab, or hiding, adding or moving a slide, never moves the presenter to another slide or ends the deck. When the slide on screen itself goes, the one now in its place shows (the last one if it was last); the end state comes only once no slide is left. Such an edit is not a move: no transition plays, the auto-advance timer keeps running from the slide's arrival, and nothing is announced.

### Deck edits are ordinary document data

The deck itself IS shared: a teammate opening the document sees your slides and can edit them. Deck changes ride the normal document save and arrive for other people on their next load, like the document's name does.

**No live `deck` room op for a person's edits.** It was specced and dropped once presenting went local: a deck is small, rarely touched, and in practice authored by one person for one meeting, so the realtime path would be carrying a message almost nobody sends. The cost is last-write-wins at whole-deck granularity if two people edit slides in the same session without reloading, which is the same exposure the document name already has and is proportionate to how often it will happen. If it turns out to bite, a `deck` op carrying the whole (small) deck is a small addition, deliberately unlike the granular per-element merge in [Realtime conflict resolution](realtime-conflict-resolution.md).

### Slides an agent appends

The one deck write that is not a person's is an agent's: `add_tab` with a presented template appends that template's
slides ([Decks a template seeds](#decks-a-template-seeds)). The person with the document open did not make them and
would not know to reload, so last-write-wins there meant their next deck edit wrote the agent's slides away. So an
append is its own write and its own room op:

- **The api appends.** `PUT /documents/:id` takes `appendSlides` (a list of slides, never with `presentation`): it
  adds each slide whose id the stored deck does not already hold after the first deck's own, keeps any later deck,
  and refuses a deck past the deck cap. Slides that are not slides (no id, no tab, no element list) refuse the
  request (`invalid appendSlides`). The write lands only if the stored deck is still the one it read, so a person's
  whole-deck save landing in between is merged into, never written over; it tries again on a lost race, five times at
  most, then answers 409 `deck_busy` having written nothing.
- **The room is told.** The slides it added go to the room as a `deck-slides` op, a system kind only the api sends
  (a client socket's is dropped), sequenced so an editor whose socket blipped replays it. When the room can no longer replay the gap, the editor's
  resync reads the stored deck back too and takes in the slides it lacks, saving nothing; it skips that while a deck
  save of its own is waiting or went out in the last 10 seconds, so a slide deleted here does not come back. A tab-scoped session is
  not sent it, as it is not sent any other change that names no tab of its own.
- **An open editor takes them in.** It appends each slide it does not hold (by id) after its deck's own, so a replay
  adds nothing twice. The appended slides are already stored, so taking them in saves nothing, unless this editor's
  own deck save is waiting to go or went out within the last 10 seconds: that save may have been written after the
  append without them, so the editor saves its deck again with them in. A Viewer takes them in and never saves.
- **Older clients keep working.** An editor from before the op ignores it (as before, its next deck edit can write
  the slides away until it reloads). An MCP package that meets an api from before `appendSlides` sees the slides
  missing from the answer and falls back to writing the whole deck, as it did.

## Implementation shape

Per the no-god-files rule: `useSlideDeck.ts` (deck state, current index, keyboard, camera targets), `SlideDeckPanel.tsx` (the sixth tool panel, built like `EraserPanel` / `FormatPanel`), and `PresentationOverlay.tsx` (the full-screen surface Start puts you into: the slide surface and its transitions, the auto-hiding HUD, the notes, the end state). The element popover reuses the existing read surfaces rather than growing a third rendering of a comment thread: the same components the canvas popover and the Collaborate panel already draw, with their composers and action buttons not passed. `CommentPanelFace` already takes its handlers optionally for exactly this reason (a surface with no comment session renders the thread readable but inert), so presenting is a caller that omits them. Deck helpers stay pure and live in `packages/document` beside the element helpers: resolving a slide to its elements, pulling in implied arrows, and computing a slide's bounds are all `(Deck, Tab[]) -> ...` functions with no React in them, so they are testable and reusable by the api and MCP package.

The additions above land on that same shape rather than growing the overlay. The jump popover and the pacing readout are HUD components fed by `useSlideDeck`; the wake lock and the elapsed clock are effects it owns, both released on exit beside the viewport restore that already happens there. The presenter settings gain two booleans in `lib/presentation-config.ts`, which keeps them in the person's preferences. Laser and Spotlight need nothing new at all: they are canvas tools the overlay stops suppressing. The deck export is a third value on the existing `exportScope` union plus a loop over slides in the export path, and the per-slide bounds it needs is the pure helper above, which is the reason it costs so little.

## Telemetry

Per [Telemetry + public transparency dashboard](../017-telemetry/telemetry.md), enough to answer "is this used, and which parts" without a flood.

**Building a deck**: `UI·Opened·SlideDeck` (the tool picked), `UI·Added·Slide`
(created or duplicated), `UI·Removed·Slide`, `UI·Moved·Slide` (one per
completed drag, since the reorder only commits on release),
`UI·Toggled·SlideHidden` / `UI·Toggled·SlideShown` (which way it went matters:
"people hide slides" and "people unhide them" are different findings), and
`UI·Changed·SlideNotes` once per editing session, fired on the first keystroke:
per-keystroke would be a flood and per-open would count looking without
typing.

**Running one**: `UI·Started·Presentation`, `UI·Closed·Presentation`,
`UI·Opened·PresenterNotes`, `UI·Opened·PresentationSettings`, and
`UI·Opened·SlideElementDetail`, which is the whole question "read anything,
change nothing" was written to answer.

**Settings**: `UI·Changed·Presentation-<field>`. The FIELD, not the value:
what is worth learning is which settings people reach for at all, and values
would multiply the vocabulary for no extra signal.

**Still no per-slide-advance event.** A fifty-slide deck would emit fifty
events per run to tell us something the start / close pair already implies.

## Out of scope (v1)

- Follow-the-presenter sync. **Not planned**, see Realtime above: it inverts what presenting is for.
- Dual-screen presenter console (notes on your laptop, slide on the projector). Per-slide notes ship; a second-window console does not.
- Export the deck to PDF or PPT. (The framing rule above makes it tractable later: every slide already has bounds, and the export renderer already draws a bounded element set.)
- Per-element build animation WITHIN a slide (clicking to reveal one box at a time). Slide-to-slide transitions ship, see Motion; building up a single slide does not.
- Auto-generating a deck from a document (see the empty-deck rule above: deliberate, not deferred).
- A slide that mixes tabs. Ruled out by the model, not postponed.
- CHANGING anything from a presentation. Ruled out, not postponed. Reading is in (see Presenting): clicking an element shows its note, comments and actions.

## Settled

The three questions this draft opened with are answered, and the answers are in the body above rather than left hanging here:

- **Empty deck**: it stays empty. No seeding.
- **Interaction while presenting**: read anything, change nothing. Clicking an element opens a read-only popover of its note, comments and actions; no session verb and no edit is reachable. Live data still displays.
- **Slide backdrop**: the slide's tab's, which is well-defined because a slide belongs to one tab.
- **Presenter notes on screen**: behind a notes button in the HUD, opened in a popover on demand.

## Open questions

1. **Duplicating a slide across tabs.** Duplicate copies a slide within its tab. Should there be a "copy this slide to another tab" that maps to equivalent elements, or is that a fantasy given elements are not equivalent across tabs?
2. **A deleted tab's slides.** They are skipped at read time (above), so a deck can carry invisible slides that come back if the tab is restored by undo. Is silent-skip right, or should the panel show them struck through so you know they are there?
