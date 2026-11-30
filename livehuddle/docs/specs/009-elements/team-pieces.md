# Team pieces

Status: **approved** (owner, 2026-11-07; Work Tracker #546, #547, #558, #548). The pieces that make a Space feel like
a team's own place: a **Calendar Wall** with notes pinned to days, a **Suggestion Box** anyone taking part can drop an
anonymous note into, a **Signpost** whose arrows walk you to the nearest places, and a **Team Photo Wall** showing the
people in the Space now. Two more say how the team is doing without a word (owner, 2026-11-28, the immersive
batch's team utility): a **Focus Light** on a desk that glows with its sitter's status, and a **Plan Board** on a wall
that shows a liveplanner board live. They are [Office](office.md) pieces in every way not said here: drawn upright from the room's
camera, placed at a fixed size, aspect locked, no settings `…`, no words of their own, an Editor's to place, move and
delete, and seen by everyone in [Avatar mode](../008-canvas/avatar-mode.md).

## Why

Teams like a shared view of the month, a low-pressure way to share an idea, a way to find their way round a big
outdoor campus, and a wall that shows who belongs. A real office has all four; a Space built only from rooms and
desks has none.

## Where they live

| Category   | Tiles, in palette order                                                                         |
| ---------- | ----------------------------------------------------------------------------------------------- |
| **Meet**   | Calendar Wall, Suggestion Box and Team Photo Wall after the Clock, then the [Poster](poster.md) |
| **Travel** | Signpost after the Directory                                                                    |
| **Office** | Focus Light after the Desk Lamp                                                                 |
| **Meet**   | Plan Board after the Calendar Wall                                                              |

Shape kinds: `calendar-wall`, `suggestion-box`, `signpost`, `photo-wall`, `focus-light`, `plan-board`.

## How each one walks

| Piece           | Default size | Walking                                                                   |
| --------------- | ------------ | ------------------------------------------------------------------------- |
| Calendar Wall   | 200 × 160    | Hangs on a wall: never blocks, never a destination                        |
| Suggestion Box  | 64 × 112     | Scenery: its foot blocks                                                  |
| Signpost        | 120 × 144    | Scenery: its foot blocks                                                  |
| Team Photo Wall | 176 × 112    | Hangs on a wall: never blocks, never a destination; a click walks past it |
| Focus Light     | 28 × 36      | Stands on a desk, as the Desk Lamp: never blocks, never a destination     |
| Plan Board      | 320 × 200    | Hangs on a wall: never blocks, never a destination; a click opens it      |

A walking click on the Calendar Wall opens its calendar, on the Suggestion Box opens the box, and on the Signpost
walks you to its top place (the nearest); a click on one of the Signpost's arrows walks you to that arrow's place.

## Calendar Wall

A large wall planner: a red header band hung from two binder rings, a white sheet ruled into a month of days.

- **The face shows this month** on the viewer's own clock: the month and year in the header, the weekday initials
  (Monday first), the day numbers, and today circled in the theme's red. A day holding notes shows a small note tab in
  its corner in the colour of its newest note, and a count when it holds more than one. The month turns over on its own
  at midnight, the same minute clock the Clock uses.
- **A note** is the [Notice Board](social-pieces.md#notice-board)'s note with a **day**: a short title (optional), a
  body, the author's name, the date it was pinned, an optional colour, and the day it is pinned to (`YYYY-MM-DD`). A
  note with no day (none is made, but one could be stored) counts on the day it was pinned. A calendar holds up to 50
  notes, as a board does; once full, pinning says so.
- **Opening it**: the face's **Calendar** button (a walking click anywhere on it) opens the calendar large: the month
  with **‹** and **›** to step a month, **Today** to come back, each day a button showing its notes' tabs. A note's
  day is from 2000 to 2100, so **‹** stops at January 2000 and **›** at December 2100, and a day spilling over past
  either end is an empty cell rather than a day to pin to. Pressing a
  day selects it (today is selected on opening) and lists its notes below, newest first, each with its title, body,
  author and pin date, and an **Unpin** for those who may. Under the list, for those who may pin, the add box: title,
  body with a live 280 counter, the five colours and **Pin to 5 Nov**. While walking it opens in the reader, at reading
  size; otherwise as a popover by the button.
- **It changes as a Notice Board does**: a pin and an unpin are each one delta (`notice-pin`, `notice-unpin`), the
  note carrying its day; the room relays a Participant's only when signed with its own adder key, and the participant
  content rule merges a calendar's notes exactly as a board's. Not undoable, like a comment.
- **Export** draws the sheet ruled and blank: the month shown is the viewer's, so a still image has none.

## Suggestion Box

A wooden box on a post, a slot in its lid with a note half posted, a lightbulb on its front.

**Turned** ([Turning furniture](furniture-facing.md)): from behind, its plain back with the door it is emptied by and
a brass lock, the note still standing in the slot; to face left, its lid down the canvas with the slot along it, its
end toward you and a strip of its front with the lightbulb down the left. The **Suggest** button stays under the box,
centred and never mirrored, at every facing.

- **Dropping a note**: the face's **Suggest** button (a walking click anywhere on it) opens the box: a text box (up to
  500 characters, with a live counter) and **Drop It In**. A dropped note leaves no name, no colour and no title; the
  box thanks you (**Dropped in. Only Editors read these, and never who wrote them.**) and is ready for another.
- **Truly anonymous to its readers.** A note is stored as its text and the day it was dropped (`YYYY-MM-DD`, UTC),
  nothing else: no author, no adder key, no time of day, no share link, no network address. The api writes no log line
  that names the sender with the note, and the note never rides the room, so nobody's screen sees it arrive. What an
  Editor reads is the text and the day.
- **Not part of the Space's content.** Notes are kept beside the Space, in its own store (`suggestions`, in the
  Space's Durable Object), never in the box element. So they are in no tab read, export, copy, template, version, API
  or agent read, Community post or Download All My Data; nothing but the box's own read below reaches them.
- **Editors read them**: an Editor's box opens on the notes, newest day first (and newest first within a day), each
  with its day ("5 Nov") and **Remove**, the add box below theirs too. A **Refresh** fetches again: a drop is not sent
  live. The box reads **No notes yet** when empty.
- **Up to 200 notes a box.** A full box refuses a drop (**The box is full. An Editor can empty it.**). A box never
  closes otherwise: a locked box still takes notes ([Element locking](../008-canvas/element-locking.md) keeps only the
  pointer from picking it up).
- **Where notes go**: deleting the box leaves its notes unread (undo brings the box back with them); they go with
  the tab or the Space. Removing a note removes it for good.
- **A Space saved Offline** has nobody else to collect from: the box says **Share this Space to collect
  suggestions.** and drops nothing.

## Signpost

A wooden signpost on a mound of grass: a post with a cap and up to three arrow boards.

- **Its places** are the [Directory](directory.md)'s, on the signpost's own tab: the Rooms, Office Pods and Stages,
  named as the Directory names them (an unnamed one by its position, "Room 2"). The signpost shows the **three
  nearest**, by the distance from the post's foot to each place's arrival point, nearest on the top board.
- **Each board names its place** and points the way: right when the place's arrival lies right of the post, left
  otherwise. A long name is cut with an ellipsis; the whole name is in its tooltip (**Walk to Kitchen**).
- **Pressing an arrow walks you there**, by the Directory's **Walk There**: round the place's own walls to its doorway,
  then in. Not walking, it enters Avatar mode first, as the Directory does. A walking click anywhere else on the
  signpost walks to the top board's place.
- **No places yet**: the boards stay blank and the signpost's tooltip says **No Places Yet: add a room, an office pod
  or a stage and it appears here.** A signpost with fewer than three places leaves the rest blank.
- <a id="signpost-in-3d"></a>**In Real 3D** (the owner, 2026-11-28: "sign post doesn't seem to do anything, doesn't
  have anything in each sign"): each board is an arm that turns on the post to point at its place, the way it lies
  from the post's foot on the floor, so it points true whichever way the camera turns. Each arm carries its place's
  name on both faces, never mirrored, in the [lettering Room Signs use](../008-canvas/3d-engine.md#room-names-read-in-3d)
  (geometry, crisp at Walk zoom, built once per name), cut with an ellipsis as on the flat face. The arms are the
  three nearest places, top to bottom, as above; a board with no place stays a blank board across the post. They
  follow the tab: a room renamed, added, moved or deleted turns or renames them at the next build of the scene, and
  only a signpost whose arms changed is built again.
- **Pressing an arm in Real 3D** walks you to that arm's place: the press is told apart by the height it lands at on
  the post (each arm its own band). A press on the post, its cap or its mound walks to the top arm's place.
  Hovering an arm shows **Walk to Kitchen** beside the pointer; hovering a signpost with no places shows the No
  Places Yet line.
- It stores nothing: the places are the tab's, so every screen shows the same boards.
- **Export** draws the post and its boards blank.

## Team Photo Wall

A long wooden panel with a brass plate, holding eight picture frames in two rows of four.

- **It shows the people in the Space now**, from presence (the decision on the card: never the share list, so it
  shows nothing a visitor cannot already see on the canvas): you first, then everyone else in the Directory's order
  (the people on this tab, then those on other tabs). Each fills a frame with their character's portrait, front on,
  on a wash of their colour, named in a tooltip and in the wall's label for a screen reader (**Team photo wall: Sam
  (you), Priya and Jo**).
- **Their look** is the character they walk as; someone this screen has not seen walking shows the default character
  in their colour.
- **Eight frames at most.** Up to eight people fill eight frames; more than eight fill seven and the last reads
  **+N** with everyone left in its tooltip. The frames never grow, so a big Space never makes a big wall.
- **An empty frame** is part of the drawing: a pale mat with a soft silhouette, so a wall with few people looks like a
  wall with room to grow, never broken. An export, a preview and a palette tile draw every frame empty.
- Nothing is stored, nothing is sent: it reads the presence this screen already holds, and changes only when someone
  arrives, leaves or changes their look or name.

## Focus Light

A small status light for a desk: a round walnut base, a short brass stem and a frosted glass dome that glows.

- **Its desk** is the Desk, Hot Desk or Standing Desk whose box holds the light's middle (the smallest, when desks
  overlap), else the nearest one whose box comes within **24 canvas px** of it. Worked out from the board alone
  (`focusLightDesk`), only when the board changes, never on a step. A light with no desk stays dark and says
  **No Desk** in its tooltip: move it onto a desk.
- **Its person** is whoever presence says sits at its desk (the seat claim, [Chair](chair.md#occupancy-is-presence)):
  nobody is ever named on the light by a setting, and nothing is stored. A desk of several seats (none today) reads
  its first held seat.
- **What it shows**, from that person's status as the walk palette sets it ([Avatar mode "Status"](../008-canvas/avatar-mode.md)),
  the status everyone already sees over their head:

  | Light     | When                                                                      |
  | --------- | ------------------------------------------------------------------------- |
  | **Red**   | Focusing, Do Not Disturb, In a Meeting or Busy: please don't drop by      |
  | **Green** | Available, Need Help, a Mood, or no status at all: they are at their desk |
  | **Off**   | Nobody sits there, or the sitter is Away, Out to Lunch or On a Break      |

  A status a seat piece lays over yours (a Nap Pod's Focusing) is the one shown, as it is over your head; a desk sets
  none. "In a call" is not a status of its own in livehuddle (everyone near you is in your call): **In a Meeting** and
  **Do Not Disturb** are how a person says it, and both are red.

- **Its look**: the dome glows in the light's colour (a calm `#e5484d` red, a `#30a46c` green) with a soft halo on
  the desk round it; off, the dome is a cool frosted grey and there is no halo. The change is a 200 ms fade, none with
  reduced motion. Its tooltip (and its name for a screen reader) says the light and who: **Focus Light: Red, Priya is
  Focusing**, **Focus Light: Green, Sam (you)**, **Focus Light: Off, nobody at this desk**.
- **Automatically on a Hot Desk** (the desk claim the Hot Desk already has, [Workday pieces "Standing Desk, Hot
  Desk"](workday-pieces.md#standing-desk-hot-desk)): a held Hot Desk's raised name card carries a small status dot
  before the sitter's name in the same colour, red or green, and none while the light would be off. No setting and no
  piece to place: every Hot Desk has it. A Focus Light placed on a Hot Desk shows the same light as its card.
- **Cost**: the lights' states are worked out from presence each time someone sits, stands or changes status (a
  handful of desks against the sitters, once per presence change), and only a light whose state changed redraws.
  Nothing per step or per frame, nothing sent: everyone's status and seat already ride presence.
- **In Real 3D**: the base and stem are the piece's model, standing on the desk's top as the Desk Lamp does; the dome
  is drawn over it by one mesh for every Focus Light on the tab, each dome tinted red, green or frosted grey, written
  only when a light's state changes ([3D engine](../008-canvas/3d-engine.md)). A Hot Desk's dot is its card's, on the
  flat canvas.
- **Export** draws the light off.

## Plan Board

The liveplanner one of the [App boards](app-boards.md) (owner, 2026-11-30: "a different type of board for each of our
apps"): its sizes, its logo with no plan chosen, New Plan and the Meet category's Boards group are that spec's; the
rest of this section is every board's, in its own app's words.

A team's plan on the office wall: an aluminium-framed whiteboard with a marker tray, the liveplanner mark and **Plan
Board** in its header strip, and below it a liveplanner board, its columns and its cards' titles, live.

- **Placed as a Screen is** ([Screen](screen-and-room-sign.md#screen)): it hangs on the nearest wall, its back to it,
  at 320 × 200 (the Medium; [App boards "Sizes"](app-boards.md#sizes) has the Small, Large and Wall), its proportions
  kept. Never blocks walking, never a destination, takes no label.
- **Kept when a tab is read back.** It shares its kind, `plan-board`, with the board the retired Plan mode drew; the
  stored-tab migration drops only that old board, the one carrying Plan's `planBoard` columns or standing on a tab that was Plan's, so a saved Plan Board
  stays on its wall after a reload.
- **Choosing the plan.** An Editor chooses it in **Show on the Plan Board**, the Screen's dialog with its File source
  alone and the Plan Board's own header art, listing **liveplanner plans only** (Paste a Share Link, Find a File and Recent, each kept to `liveplanner`:
  a pasted link to another app says **That isn't a plan**). It opens from the element menu's **Plan Board** section
  (**Choose**, **Clear** and, once chosen, **Open in liveplanner**).
  Choosing keeps the link (`liveItem`) and nothing of the plan's words: the board stores **no name**
  (`liveName` is kept empty), so no title of the plan is in the Space at all.
- **Which board.** A plan opens on its first tab. To show another board, an Editor opens the Plan Board large, goes to
  the board in the plan's own tab switcher, and presses **Show This Board on the Plan Board**: the board keeps that
  tab for everyone (`liveTab`, its id alone: the name is kept empty, as the plan's is). The menu says **First Board**
  or **A Chosen Board**, never a name.
- **What a viewer sees**, each with their own access to the plan, never the Editor's
  ([Live embeds "Each reader's own access"](../../../../liveworkspace/docs/specs/004-index/live-embeds.md#each-readers-own-access)):
  - **Can open the plan, board on screen**: the plan's own read-only frame, laid out at `PLAN_BOARD_LAYOUT_WIDTH`
    (800 px) and scaled to the board, so its columns and card titles read on the wall; a small **Live** dot in the
    header once it shows. The frame is laid out by its own width, never a phone's list because the device is touch
    and the board is short (live-embeds.md "Laid out by its frame"). It is always the plan's light theme, since the
    board is a white whiteboard in any light: a dark plan inside it showed a dark page under a white strip. Opened
    large, the plan follows your device and your theme, as every file overlay does.
  - **Before it shows** (loading, off screen, or no live place left): the board's **still**: three blank columns of
    blank card bars in the whiteboard's own greys. It is the same for every plan, so it shows nothing of this one.
  - **Cannot open it** (no access, or signed out): the still behind frosted glass, a lock and **Locked Plan**, and
    "You don't have access to this plan." Never the plan's name or any of its titles, on the wall or opened large.
    Opened large it offers **Request Access** (signed in) and **Open in liveplanner**, as every live embed does.
  - **In the Trash or gone**: **No Longer There**; a failure: **Couldn't show it just now**, with **Try Again** opened
    large.
  - **No plan chosen**: the liveplanner logo on the white face ([App boards "The face"](app-boards.md#the-face)), for
    everyone. An Editor's press, walking or editing, opens Show on the Plan Board to make a plan or attach one (the
    face reads only whether the session is an Editor's, never the editor's context). A Participant's or a Viewer's
    press while walking opens it in the
    [reader](../008-canvas/avatar-mode.md#the-reader) titled **Plan Board**, under the Plan Board's own illustrated
    header (a framed board of three columns of card bars, one card in the accent; `app-board-hero-art.tsx`) with
    the line "A plan from liveplanner, live on the wall once an Editor chooses one.", over a copy of its face.
- **Live by push, never polled.** The frame is liveplanner's own live board, joined to the plan's realtime room, so a
  card moved or renamed reaches the wall as its people make it. livehuddle asks nothing on a timer. It goes live only
  while the board is on screen, with one of the page's live places (`LIVE_EMBEDS_MAX`, 3, shared with every Screen),
  and gives the place up 2 s after it leaves the view; its ticket renews through the host every 30 minutes
  ([Live embeds "Loading only on screen"](../../../../liveworkspace/docs/specs/004-index/live-embeds.md#loading-only-on-screen)).
- **Pressing it** (a click that is not a drag) opens the plan large in the Screen's **file overlay**, read-only with the
  viewer's own access, with **Open in liveplanner** (the plan in its own app, in a new browser tab) and, for an Editor,
  **Show This Board on the Plan Board**. Counted as `Canvas · Used · PlanBoardOpen`.
- **In Real 3D** the board hangs on its wall, wholly under the wall's top, as a framed whiteboard. Its face reads
  white whatever the scene's light, unlit as a Screen's glass is, the Whiteboard's face beside it the same
  (whiteboard.md "In 3D"). It shows on its wall what the flat face shows, like a TV on the wall (Work Tracker 1537):
  the plan's live frame under the header strip once it shows, so a card moved or renamed reaches the wall in the room
  without a click; the still with **Locked Plan**, **No Longer There** or **Couldn't show it just now** over it; and
  the model's own still while it loads, before it is on screen or with no plan chosen. The frame is still a page,
  never part of the scene: it lies on the board's face as the camera moves, turns and tilts, and whatever stands in
  front of the board (a character, a plant, a wall easing back) hides it as it hides the board
  ([3D engine "A live wall screen shows its page"](../008-canvas/3d-engine.md#a-live-wall-screen-shows-its-page)). It
  takes no pointer: pressing the board opens the overlay as on the flat canvas, and walking past it never stops at it.
  It goes with its wall when the wall is cut away, and shows the still while the board is dragged.
- **Community and exports** draw the still: a Community copy loses the link (`redactElementsForCommunity`), so no
  stranger is told of the plan; an export shows the blank columns.

### What it costs

- **No plan, or off screen**: nothing beyond its drawing.
- **Live**: one frame, a whole liveplanner page (its scripts once per page load, then its realtime socket), at most
  three such frames on a page across every Plan Board and Screen. Its updates are the plan's own pushes: no request
  from livehuddle per change, no polling. Where a page has more live boards than places, the rest show their still.

## In the templates

After [The immersive pass](../012-collaboration/immersive-templates.md) (planned):

- **Focus Light**: on the working desks of the Virtual Office (seven), the Coworking Space (six), the Team Pod (four),
  the Company Campus (eight), the Startup HQ (six), the Hotel's Work suites, the Co-working Tower's Hot Desks
  (twelve), the City Townhouse's Home Office (three) and the Sprint Studio (eight).
- **Plan Board**: the Virtual Office's Desks, the Team Pod, the Client Lounge's Pitch Room, the Company Campus's Desks,
  the Startup HQ's Studio, the Co-working Tower's Hot Desks, the Family House's Study, the City Townhouse's Home
  Office, the Beach Offsite's Beach Hut, the Training Room, the Classroom and the Hackathon Hall; the Sprint Studio's
  Stand-up Corner, the Onboarding Centre's How We Work and the Mountain Lodge's Workshop Room ([New Space templates](../012-collaboration/new-space-templates.md)).
- **Calendar Wall**: the Virtual Office's Kitchen, the Coworking Space, the School Quad's two classrooms, the City
  Townhouse's Kitchen-Diner, the Classroom and the Sprint Studio's Planning Room, beside the Family House's Study.
- **Signpost**: at path junctions in the Company Campus, the Conference Venue and the Festival Field (three each), the
  City Park and the Expo Hall, at the gate of the School Quad, the Country Cottage and the Garden Retreat, in the
  Classroom's Lobby and the Art Gallery's Sculpture Garden; the Onboarding Centre's numbered trail, the Riverside
  Town's junctions, the Mountain Lodge and the Career Fair.
- **Team Photo Wall**: the Virtual Office's Reception, the All-Hands Hall's Foyer, the Interview Suite, the Client
  Lounge, the Hotel's Lobby, the Games Night Den's Hall, the Sports Bar's trophy wall and the Music Hall's Foyer; the
  Onboarding Centre and the Celebration Hall's Photo Booth.
- **Suggestion Box**: the Sprint Studio's Retro Room, the Onboarding Centre's Ask Anything and the Celebration Hall's
  Gift Room join the ones there now.

## The wire

- **Calendar Wall**: the Notice Board's `notice-pin` and `notice-unpin` element deltas, unchanged, the note's `day`
  validated with the rest of the note. The room's signer rule, the ledger, the participant content rule and the
  editor's merge all treat a calendar's notes as a board's.
- **Suggestion Box**: three routes on the Space ([API](../015-api/api.md)):
  - `POST /api/documents/:id/tabs/:tabId/suggestions` `{ elementId, text }`: drop a note. Participants and Editors
    (`gateParticipate`); 201 with an empty body (no id, so a dropper cannot later point at their note). 400 for no
    text or text over 500 characters, 404 for no such box on the tab, 409
    `box_full` at 200.
  - `GET /api/documents/:id/tabs/:tabId/suggestions?elementId=`: the box's notes, `{ suggestions: [{ id, text, day
}] }`, newest first. Editors only (`gateEdit`).
  - `DELETE /api/documents/:id/tabs/:tabId/suggestions/:suggestionId`: remove one. Editors only; 204, 404 when it is
    not there.
- **Signpost** and **Team Photo Wall**: nothing. The signpost reads the tab, the photo wall presence.
- **Focus Light**: nothing. It reads seats and statuses from presence, which already carries both.
- **Plan Board**: the element's own fields (`liveItem`, `liveTab` with its name empty, `liveName` empty) through the ordinary
  element patch, as a Screen's file. The plan's content reaches only the viewer's own frame.

## Share roles

| Who             | Calendar Wall                                  | Suggestion Box                                 | Signpost         | Team Photo Wall |
| --------------- | ---------------------------------------------- | ---------------------------------------------- | ---------------- | --------------- |
| **Editor**      | Places it; pins notes, unpins any              | Places it; drops notes, reads and removes them | Places it; walks | Places it; sees |
| **Participant** | Pins notes signed with its key, unpins its own | Drops notes; never reads any, its own included | Walks            | Sees            |
| **Viewer**      | Reads the notes                                | Sees the box; drops nothing, reads nothing     | Walks            | Sees            |

| Who             | Focus Light                   | Plan Board                                                                    |
| --------------- | ----------------------------- | ----------------------------------------------------------------------------- |
| **Editor**      | Places, moves, deletes it     | Places, moves, resizes, deletes it; chooses or clears the plan; picks a board |
| **Participant** | Sees it; lights it by sitting | Sees it and opens it large, live only with their own access to the plan       |
| **Viewer**      | Sees it; lights it by sitting | Sees it and opens it large, live only with their own access to the plan       |

Choosing the plan and its board is editing (`can.edit`). Seeing the plan is each person's own access to it, whatever
their role in the Space: an Editor who can't open the plan sees **Locked Plan** too.

A Viewer reads a calendar for the reason it reads a Notice Board: it is the Space's content. It drops no suggestion
because a Viewer adds nothing to a Space; a team that wants visitors' ideas gives them a Participant link.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · <Kind>` (`Calendar-wall`, `Suggestion-box`, `Signpost`, `Photo-wall`,
  `Focus-light`, `Plan-board`).
- A Plan Board's plan chosen, cleared or a board shown: `Element · Changed · Plan-board`; opening it large:
  `Canvas · Used · PlanBoardOpen`; its frame going live counts as every live embed does, `Canvas · Used · LiveEmbed`.
  Never the plan, never who. A Focus Light sends nothing.
- Pinning or unpinning a calendar note: `Element · Changed · Calendar-wall`; dropping a suggestion:
  `Element · Changed · Suggestion-box`. Never the note, never who.

## Not in scope

- A calendar that shows a month other than the viewer's own on its face, events with times, repeats or reminders, or
  a link to an outside calendar.
- Replying to a suggestion, voting on one, or telling its writer it was read.
- A signpost whose places an Editor picks, or arrows that point to another tab.
- A Focus Light set by hand, one that follows a person to any desk, a schedule (focus hours) or a light for the
  Phone Booth's call.
- A Plan Board that edits the plan in place (it is read-only, as every live embed), shows a board of another app, or
  draws the plan's cards in the 3D scene.
- A photo wall of the Space's members, uploaded photos, or a wall that remembers who was in. Who was in a tab and
  when is the room's own record, not a piece: [Tab attendance](../012-collaboration/tab-attendance.md).
