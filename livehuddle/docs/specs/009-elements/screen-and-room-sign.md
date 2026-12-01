# Screen and Room Sign

Two meeting pieces for a Space ([Office](office.md)): a **Screen** on a room's wall that shows what someone in the room
is sharing, and a **Room Sign** by a room's door that says whether the room is free. Both are placed pieces (a fixed
default size, like the office furniture) in the palette's **Meet** category, and both read the room they belong to
from where they stand. Neither stores anything about who is where: occupancy and sharing are presence and the call,
worked out on every machine, as a [chair's occupancy](chair.md#occupancy-is-presence) is.

## Why

A meeting room in a Space is a call of its own ([Meeting rooms and the
stage](../012-collaboration/meeting-rooms-and-stage.md#rooms-are-calls-part-1-built)), and a screen share already
reaches everyone in it, as a small bubble above the sharer's head ([Video and screen
bubbles](../012-collaboration/video-and-screen-bubbles.md)). A real meeting room puts the share on the wall, where
everyone looks. And before walking in on a meeting, people look at the sign by the door. The [Knock](../012-collaboration/knock.md)
is the polite way in that a sign makes possible.

## A piece's room

Both pieces belong to one **call area**: a Room or an Office Pod (`roomZones`, call-geometry.ts).

- A piece **inside** a room's floor belongs to it (the innermost one, so a Screen in a pod in a room is the pod's).
- A piece **outside every room** (a sign beside the door, on the corridor side) belongs to the nearest room or pod
  whose floor is within **64 canvas px** of the piece's centre, nearest first.
- Otherwise it has no room: a Screen still plays its video link or shows its idle face; a Room Sign reads **No Room**.
- Worked out from the board alone (`meetingPieceRoom`), only when the board changes, never on a step.

## Screen

A flat wall screen: a dark panel in a thin bezel, a small status light on its lower edge, a soft shadow on the wall.

- **Default 192 × 120**, its proportions kept. Placed like any office piece (a tap places it at its size, a drag moves
  the drop). Not a destination, never blocks walking, takes no label (it has nothing to write on).
- **Any size up to a wall** (Work Tracker 1427). Unlike the other placed pieces a Screen keeps its resize handles: an
  Editor drags it from `SCREEN_MIN` (96 × 60) up to `SCREEN_MAX` (1600 × 1000), a wall-filling screen. It keeps its
  proportions (`aspectLocked`). Its menu has no Size section: its Type section's [sizes](#sizes) set its size
  ([Element size](../008-canvas/element-size.md#scope)). A Screen draws
  under the characters and never blocks walking, so a big one over a row of chairs leaves every chair to sit in.
- <a id="sizes"></a>**Sizes** (the owner, 2026-11-27: "I want various sizes of Screen in sub category, like some small
  ones, some much bigger ones"): the Meet category's Screen tile opens five sizes and the free-standing [TV](#tv), as the Tree tile opens its species
  (office.md "Tree species"), each placing a Screen at that size, its proportions 16 by 10:

  | Size    | `variant` | Box       | In 3D                                   |
  | ------- | --------- | --------- | --------------------------------------- |
  | Monitor | `monitor` | 96 × 60   | A small panel on its wall at eye height |
  | Small   | `small`   | 144 × 90  | On its wall at eye height               |
  | Medium  | (none)    | 192 × 120 | On its wall, the default                |
  | Large   | `large`   | 320 × 200 | On a wide stand against its wall        |
  | Cinema  | `cinema`  | 640 × 400 | A cinema's wide frame on a wide stand   |
  | TV      | `tv`      | 120 × 80  | A TV on a low media cabinet, free       |

  The size is stored in `variant` (as a [rug's type](office.md#rug-types)); absent is the Medium, the Screen as it
  always was. A placed Screen changes size in place from the element menu's [Type](office.md#a-pieces-type) section,
  keeping what it shows, its back on its wall and its middle along it. Resizing it by hand keeps its `variant` (the
  name of the size it was placed at). The 3D model scales with it ([3D](../008-canvas/3d-engine.md#models): "The
  Screen scales with its size").

- <a id="tv"></a>**TV** (the owner, 2026-11-30: "I want a TV Type which is decided to free stand not on a wall in the
  screen category"): the sixth type, listed last, **TV**, "A TV on a stand, anywhere in a room". A flat TV on a low
  media cabinet that stands on the floor wherever it is put, for a lounge or a sports bar. It is the one Screen that
  is not a [wall piece](wall-pieces.md): it never snaps to, rides or hangs on a wall, and a cut-down wall never takes
  it with it. Everything else is the Screen's: its room, what it shows (a share, its source, the idle face), pressing
  it, its Screen section and its resize handles.
  - **Its box** is 120 × 80, aspect locked: the drawing is the TV seen from the front, its 16 by 9 panel 0.8 of the
    box's width over a short neck and a cabinet as wide as the box along its foot.
  - **It faces a way** and turns a quarter at a time from the selection toolbar's Rotate buttons and R / Shift+R, as
    furniture does ([Furniture facing](furniture-facing.md#a-turn)), its facing stored in `chairFacing` (absent is
    Down, toward the camera). A turn keeps its centre and swaps its box's sides when it goes onto its side, as a Rug
    does. On the flat canvas it faces Down with its panel showing; facing Up it shows its plain back, and facing Left
    or Right its side: a slim panel on its cabinet. In Real 3D its glass faces its way at every facing.
  - **Retyped** from a wall Screen it stands where the wall Screen hung, its back to that wall, facing into the room;
    retyped from a TV to a wall size it is put on the nearest wall as any wall piece placed there is.

- **What it shows**, the first of these that applies, for each viewer:
  1. **A screen share in its room.** When someone standing in the Screen's room is sharing their screen in the call,
     and this viewer receives that share, the Screen shows it, scaled to fit inside the panel (letterboxed, never
     cropped), with the sharer's name in a small chip in its corner. Your own share shows on the Screen of the room
     you are in. Several sharers in one room: the one nearest the Screen.
  2. **Its source**, which an Editor chooses ([Choosing what it shows](#choosing-what-it-shows)): a **file** from any
     of the apps, or a **video**. A Screen has one source at a time; choosing one replaces the other.
     - **A file** ([A file on the Screen](#a-file-on-the-screen)) shows as a title card, and live in its own app's
       frame while you are in its room.
     - **A video** (`screenUrl`, a YouTube, Vimeo or Loom link) shows the video's poster (a named card for providers
       without one) with a play mark. Nothing third-party loads until somebody opens it, as for every embed.
  3. <a id="the-idle-face"></a>**The idle face** (the owner, 2026-11-27: "when a screen has nothing configured to show, show
     the liveworkspace logo in a pretty way with animated logo opening like when we hover"): a Screen with no file and no
     video (`idleScreen`) shows the liveworkspace logo on its dark glass, the prism above the `live` + `workspace`
     wordmark, centred, in the platform's slate accent with a soft glow behind it. Its name for a screen reader stays
     **No one is sharing**. On the flat canvas the logo is still (the prism at rest). In Real 3D the prism opens and
     turns as the header logo does on hover (brand-mark.md "Size and motion"), on a calm loop: at rest 3 s, open and
     turning 5 s, settling home over 0.45 s, again ([3D](../008-canvas/3d-engine.md#idle-screens-show-the-logo)).
     Reduced motion shows it still and open.
- **Who receives the share** is the call's own rule, unchanged ([Who sees
  what](../012-collaboration/video-and-screen-bubbles.md#who-sees-what)): whoever in the room hears the sharer
  (within earshot, [Rooms are calls](../012-collaboration/meeting-rooms-and-stage.md#rooms-are-calls-part-1-built))
  can receive the share; someone outside the room never does, and sees the source or the idle face. The share's
  bubble rules still apply (the sharer's character is on screen, at most two screens, a hidden tab receives none), so
  the Screen costs no extra traffic: it shows a stream this viewer already receives.
- **Pressing it** (a click that is not a drag, `usePressWithoutDrag`) opens it large:
  - a share opens the call's maximised panel for that sharer ([Maximised](../012-collaboration/video-and-screen-bubbles.md#maximised)),
    exactly as pressing their bubble does;
  - a file opens the **file overlay** ([A file on the Screen](#a-file-on-the-screen) "Opened large");
  - a video opens a large player over the canvas (at most 1280 px wide, 16:9, never more than 90% of the window),
    with the video's name and a **Close** button in a bar above it; Escape or the backdrop closes it. The player
    mounts only then, on the provider's embed origin (youtube-nocookie.com for YouTube).
  - The idle face is not pressable. In Edit a click on an idle Screen selects it and nothing opens: its source is
    chosen from its Screen section ([Choosing what it shows](#choosing-what-it-shows)). Walking, a press on it opens
    it in the reader, as a press on any piece with nothing to press right now does
    ([Avatar mode](../008-canvas/avatar-mode.md) "Clicking a piece").
  - **Every size presses the same** (Work Tracker 1559): in the 3D view a Large or Cinema Screen stands on the floor
    on its stand, its box reaching far into the room, and a press on its model opens it even where a chair, a rug or
    a desk drawn above it covers that floor; in Edit a click on its model opens it as well as selecting it
    ([3D view](../008-canvas/3d-view.md#editing-in-3d)).
- **The same for everyone in the room.** The source is the element's own fields, so a new choice reaches everyone
  with the Space open at once, as any edit does, and each of them sees it with their own access. A video still plays
  for whoever opens it, from the start, on their own screen; play and pause synced across the room is a follow-up
  (Not in scope).
- `screenUrl` is an http(s) address of at most 2,048 characters; a link that is not a YouTube, Vimeo or Loom video
  says "That isn't a video link" and is not saved.
- **No per-frame work**: the face re-renders when the call's received streams change, when who is in its room
  changes, or when its file's frame says something, never on a step or a frame.

### Choosing what it shows

An Editor chooses a Screen's source in **Show on the Screen**, a dialog centred on screen with the hero header (the
Embed File art), titled **Show on the Screen**, "A file from any of our apps, live for everyone with access, or a
video." Two sources sit in a segmented switch under the header, **File** first:

- **File** is Embed File's list (the platform's [Live embeds](../../../../liveworkspace/docs/specs/004-index/live-embeds.md)
  "Making one", its chooser): **Paste a Share Link**, then **Find a File**, which searches every file the person can
  open across livediagram, liveplanner, livedocuments, livedesign and liveknowledge by name (the index's search, as
  the Explorer's filter field), and with nothing typed shows their **Recent** files. A Space, and this Space itself,
  is never listed. Pressing a row puts the file on the Screen and closes the dialog. livehuddle has no connected
  tabs, so the role is not asked and a file is shown with no tab: only people with access see it.
- **Video** is the Video Link field with **Set**, as the menu had it, and a line saying a video plays for whoever
  opens it.
- **The tab or page.** A file of several tabs (a canvas's tabs, a plan's tabs, a document's tabs, a design's pages,
  a knowledgebase's pages) opens on its first. To show another, an Editor opens the Screen large, goes to the tab in
  the file's own switcher, and presses **Show This Tab on the Screen** ([A file on the Screen](#a-file-on-the-screen)
  "Opened large"): the Screen keeps that tab (`liveTab`, its id and name) and opens on it for everyone from then on.
  Choosing it in the file itself means the tabs offered are the Editor's own to see, never names read for someone who
  can't open the file.

It opens from:

- the element menu's **Screen** section: what the Screen shows now (the file's app logo and name, the video's name,
  or **Nothing chosen**), **Choose** (opens the dialog on the source shown, File when none) and **Clear**;
- the walking reader of an idle Screen ([The reader](../008-canvas/avatar-mode.md#the-reader)), **Choose What It
  Shows**, beside Share Your Screen, for an Editor.

### A file on the Screen

The Screen is a live embed's host (the platform's [Live embeds](../../../../liveworkspace/docs/specs/004-index/live-embeds.md),
Work Tracker 1427): it keeps the link (`liveItem`, `{app, itemId}`), the file's name as it was chosen (`liveName`) and
the tab it shows (`liveTab`, absent for the first). It keeps **no snapshot picture** (`livePoster`): a still of the
file would show its content to people who can't open it, so the Screen's still is a **title card** instead.

- **The title card**, on the panel: the file's app logo, its name in two lines at most and its app under it, on the
  screen's dark glass, and a small **Live** dot in the corner once the frame is showing. Its status light is green.
- **Live while you are in its room, or not walking.** A frame is a whole app, so while you walk the Screen asks for
  one only while your character stands in the Screen's room (`ScreenLive.inside` holds you); while you are not
  walking (editing the Space, or looking round it with no character of your own) every Screen on screen asks, as a
  Plan Board does (Work Tracker 1538). Either way only while the Screen is on screen and the page has a place for it
  (the platform's `LIVE_EMBEDS_MAX`, 3, shared with every Plan Board, and its on-screen rules). Then the file's own
  read-only frame, opened with your own access, fades in over the title card. A walker in another room sees the
  title card, and pressing the Screen opens it live anyway. While the Screen is opened large its wall frame is given
  up.
- **In Real 3D** the Screen's glass shows what the flat panel shows, like a TV on the wall (Work Tracker 1538): the
  title card with its status chip, and the live frame over it once it shows, laid out at the glass's own proportions
  (`SCREEN_FRAME_LAYOUT_WIDTH` wide). Each kind of file shows its own app's read-only view: a canvas's tab, a
  document's pages on its tab, a plan's board, a design's page, a knowledgebase's page. A viewer without access sees
  the title card with the lock and **No Access**, never a frame. The panel is a page lying on the glass, never part of
  the scene: it follows the camera and is hidden by whatever stands in front of the Screen
  ([3D engine "A live wall screen shows its page"](../008-canvas/3d-engine.md#a-live-wall-screen-shows-its-page)).
  It takes no pointer: pressing the Screen opens the file overlay, as on the flat canvas. The idle logo, a video's
  poster and a share stay the scene's and the flat face's as they are.
- **Drawn as a screen shows a page.** The wall frame lays the file out at `SCREEN_FRAME_LAYOUT_WIDTH` (1280 px) wide
  and scales it down to the panel, as a real screen shows a desktop page, so a small Screen shows the whole file
  small, never a phone's layout of it, even on a touch phone (it asks to be laid out by its frame, live-embeds.md
  "Laid out by its frame"). It keeps your theme, as the panel around it does. The frame takes no pointer on the
  wall: pressing the Screen opens it, and opened large it follows your device as before.
- **Your own access, always.** The frame's ticket is minted for you, at the view level, by the platform's door (on
  livehuddle's address, `POST /api/workbench/embed-tickets`, forwarded to liveworkspace as for every app). Someone who
  can't open the file never gets a frame: the title card shows a lock and **No Access** in place of Live, and opened
  large says "You don't have access to <name>." with **Request Access** (signed in) and **Open in <App>**. A file in
  the Trash or gone reads **No longer there**; a failure reads **Couldn't show it just now**, with **Try Again**
  opened large.
- **Opened large** (pressing the Screen): the **file overlay**, the reader's dark shell at most 1280 px wide and 90%
  of the window tall, the file's frame filling it at its own size and taking the pointer, so a reader scrolls, pans
  and switches tabs in it at once (read-only, as every live embed). Its bar holds the app logo and the file's name,
  **Show This Tab on the Screen** (an Editor, once the frame is on another tab than the Screen's), **Open in <App>**
  (the file in its own app, in a new browser tab) and **Close**. Escape or the backdrop closes it. Opening counts as
  `Canvas · Used · ScreenOpen`.
- **Community and exports.** A Community copy keeps the title card's name and loses the link, as every live embed
  does (`redactElementsForCommunity`); an export draws the title card (the name and app, no picture).

## Room Sign

A small plaque by a room's door: the room's name over a status line with a coloured dot, and a **Knock** button.

- **A real sign** (furniture-art-style.md): a walnut frame with brass screws at its corners round a cream nameplate,
  lit from above like every piece and with a soft shadow under it; the room's name in dark ink, a **status lamp** that
  glows in its colour (a calm green, amber, a brick red), an enamel strip of the same colour down the nameplate's left
  edge so the state reads from across the room, and Knock a small brass button. The same sign on light and dark paper,
  as real objects are (the owner, 2026-11-17: "it isn't in keeping with the aesthetic").
- **In 3D** its plaque carries its room's name in dark ink, crisp at every zoom, over its status lamp
  ([Room names read in 3D](../008-canvas/3d-engine.md#room-names-read-in-3d)); renaming the room renames the plaque.
  Its lamp and enamel strip follow the status as on the flat sign (green Free, amber In Use, red Do Not Disturb): the
  model is built green, and an In Use or Do Not Disturb sign gets a lit lamp and strip in its colour laid over it,
  written only when a sign's status changes, never per frame (`components/canvas/real-3d/sign-lamps.ts`).

- **Default 120 × 64**, aspect locked. Placed freely beside a door (snapping onto the nearest Door or doorway is a
  follow-up, Not in scope). Not a destination, never blocks walking, takes no label of its own: its name is its room's.
- **The name** is the room's label ("Kitchen"), **Room** for an unnamed room, an Office Pod's label or **Office Pod**,
  or **No Room** when it has none. A room draws no name plate of its own, so its Room Signs are where its name reads
  on a wall ([Office](office.md#the-name)).
- **Added from the room's menu**: a room's element menu holds **Add Room Sign** (an Editor's, in Edit), which hangs
  one flush on the inside face of its back wall and selects it to drag along any wall ([Office](office.md#the-name)).
  A spot another wall piece already holds is passed over for the next free one along the wall.
- <a id="a-sign-on-every-room"></a>**A sign on every room** (the request's "option to show it on every Room's door
  automatically"): a room's element menu holds **Add Signs to Every Room** beside Add Room Sign (an Editor's, in Edit).
  It hangs one Room Sign in every Room on the tab that has none yet (a Room whose floor already holds a sign, or has
  one within the sign's 64 px reach, is passed over), each where Add Room Sign would hang it, all in one change and one
  undo. The button is dimmed with **Every room has a sign** when there is none to add. Office Pods are left out: a pod
  shows its own state on its door. The signs are ordinary Room Signs from then on, placed, moved and deleted one by one;
  nothing stays switched on, so a room added later gets one from its own menu or another press. A setting that drew a
  sign on every door without a piece was weighed and left out: it would be a second, invisible kind of sign that the
  3D view, exports and templates would each need to draw.
- **It hangs inside** (the owner, 2026-11-28: a sign on a front wall's outside face was hidden in Edit, which cuts
  that wall down): every Room Sign a preset or a template puts up hangs inside the room it names, on a wall that stays
  up in Edit: beside a Door in a side or back wall, on that wall's inside face; for a Door in the front wall, on the
  inside face of the side wall on the sign's side of the Door, by the front corner (36 px up from the room's front
  edge, clear of the front wall). Never on the front wall, never outside the room, and never over another piece,
  in plan or as the 3D view hangs it.
- **A template's sign faces the camera** (the owner, 2026-11-28: "a lot of indoor broken room signs on company
  canvas"): the 3D view looks into a room from its front, so a sign on a side wall shows its name on end, edge on.
  Every sign a template puts up therefore hangs on its room's back wall, its name level and read straight on: once a
  template is built and opened out (template-roomy.ts), each sign tries the back wall's standing face out from its
  middle along, and takes the first spot where it hangs well and still reads its room; only a room whose back wall has
  no free spot keeps it on a side wall (up the side wall on its side from the front corner, then the other side), and
  with no spot at all it takes the back wall's first (`hangSignsInside` in `@livehuddle/templates`; a test checks
  every template's every tab, and that almost every sign ends up on a back wall). A sign a person hangs on a side wall
  stays where they put it. A sign beside its
  Door follows the Door as a room opens out; one by the front corner, away from its Door, keeps its place on its
  wall.
- **The status**, from presence alone, the same on every machine:
  - **Free** (a green dot): nobody is inside.
  - **In Use** (an amber dot) with the number of people inside, "In Use · 3", and on the line under it how long it has
    been in use, "12 min", beside the Knock button. "Inside" is a walker on this tab whose feet are in the room's floor and not in a smaller room or pod
    within it (a pod in a room has its own sign); you count while you walk.
  - **Do Not Disturb** (a red dot): an Office Pod whose door is shut (both its seats held, [Office Pod](office.md#office-pod)).
- <a id="who-is-inside"></a>**Who's inside, on the door** (owner, 2026-11-28, the immersive batch: "a meeting room
  door panel ... with the faces/initials of who is inside"): while the room is In Use or Do Not Disturb, the name line
  ends in up to three **faces**, each the person's initials on a disc of their colour with a cream ring, overlapping a
  little, you first; a fourth person and more read **+N** on a last disc. The name is cut short before them. A free
  room shows none. The Room Sign is the door panel: there is no second piece for it.
  - **Hovering** the faces shows a hover card, **Who's Inside**, with everyone's name, you first ("Sam (you), Priya,
    Jo"), at most eight and then "and 3 more".
  - **Walking up** shows the names without a hover: while your character walks within **96 canvas px** of the sign's
    middle (`SIGN_NEAR`) and is not inside its room, a small name tag hangs under the plaque, "Priya, Jo and 2 more"
    (at most three names). It goes as you walk away. Worked out with the sign's other state (below), on the coarse
    copy of your feet, so a step costs nothing more.
  - **A click while walking** knocks (the plaque's Knock) or opens the sign's reader, as before; the reader's Who's
    Inside lists everyone.
  - **The colours stay the sign's three**: Free green, In Use amber, Do Not Disturb red. The request asked for red for
    In Use; red is kept for a shut pod's Do Not Disturb so the two read apart from across the room (a decision for the
    owner to overturn).
  - **In Real 3D** the plaque keeps its name and its status lamp in the status's colour; the faces and the tag are the flat canvas's (Not in
    scope).
- **How long** counts from when this viewer first saw the room go from empty to in use, never stored and never sent:
  presence carries where people stand, not when they arrived. A viewer who opens the Space while a room is already in
  use counts from then, and the time reads "Just now" until a minute passes. Shown as "Just now", "5
  min", "1 h 20 min". It ticks once a minute while the room is in use, and not at all while it is free.
- **Knock**: a small button on the plaque while the room is In Use or Do Not Disturb, for anyone who is walking and is
  not already inside. Pressing it knocks on the room ([Knock](../012-collaboration/knock.md)); for ten seconds it reads
  **Knocked** and does nothing. A free room has no Knock: walk in.
- Re-renders when its room's count, status or name change, and once a minute while In Use; never on a step.

### The sign's reader

Pressing a Room Sign you may not knock on while walking (a free room, a room you are inside, a sign with no room)
opens it in the [reader](../008-canvas/avatar-mode.md#the-reader), laid out as a small meeting-room door panel. It
reads live: it changes as people come and go, and its time ticks once a minute while the room is in use.

- **Header**: the room's name as the title, and under it a status chip in the sign's colour (a dot and **Free**,
  **In Use** or **Do Not Disturb**) beside what the room is (**Room** or **Office Pod**).
- **Two figures** side by side: **Inside**, how many ("Nobody", "1 Person", "3 People"), and **In Use For**, the
  sign's own time ("Just now", "12 min"), or **Not in use** while the room is free.
- **Who's Inside**: one row per person, you first (with a "You" chip), then everyone else as presence lists them:
  their initials on their colour, and their name. An empty room shows an empty state, **Nobody's Inside**, saying
  the room is free to walk into. A shut pod adds a line saying its door is shut while both seats are
  held, and that a knock asks someone to make room.
- **No Room**: a sign too far from any room shows an empty state saying to move it within a short step of a room's or
  pod's floor, and no actions.
- **Footer** (the dialog's action row), by state, with a short reason on its left when an action is not available
  (on a phone, on its own line above the buttons). A button that is not available stays in place, dimmed, and its
  hover card says why:
  - **Knock** (primary) while In Use or Do Not Disturb, as the plaque's button: **Knocked** for ten seconds after a
    knock. Not available to someone inside ("You're inside this room").
  - **Walk In** (secondary while there is a Knock, primary on a free room): walks your character to just inside the
    room's doorway by the Directory's own route ([Walk There](directory.md#walk-there)), and closes the reader. Not
    available to someone already inside, or at a shut pod (its door is shut).
- **Share roles**: the reader is your own view, so every role sees it; Knock and Walk In are the walk's, open to
  anyone walking (a Viewer walks), as the table below says.

## Share roles

| Act                                                 | Editor | Participant | Viewer |
| --------------------------------------------------- | ------ | ----------- | ------ |
| Place, move, resize, delete a Screen or Room Sign   | Yes    | No          | No     |
| Add Room Sign from a room's menu                    | Yes    | No          | No     |
| Add Signs to Every Room                             | Yes    | No          | No     |
| See who's inside on a sign (faces, hover, walk-up)  | Yes    | Yes         | Yes    |
| Choose or clear a Screen's file or video            | Yes    | No          | No     |
| Show This Tab on the Screen                         | Yes    | No          | No     |
| See a Screen (share, video poster, idle) and a Sign | Yes    | Yes         | Yes    |
| Open a Screen large                                 | Yes    | Yes         | Yes    |
| Knock from a Room Sign                              | Yes    | Yes         | Yes    |
| Walk In from a Room Sign's reader                   | Yes    | Yes         | Yes    |

- Placing, resizing and the source are editing (`can.edit`); a Participant has no palette.
- Seeing a file on a Screen is each person's own access to the file, whatever their role in the Space: a Viewer who
  can open the file sees it live, an Editor who can't sees the lock.
- Seeing and opening are your own view. Knocking is presence: anyone who may walk may knock (a Viewer walks).
- Sharing the screen the Screen shows stays an Editor's act ([Share
  roles](../012-collaboration/video-and-screen-bubbles.md#share-roles)).

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · Screen`, `Element · Added · Room-sign`. Add Signs to Every Room counts one
  `Element · Added · Room-sign` per press, however many it hangs.
- A source chosen or cleared, or a tab shown: `Element · Changed · Screen`. A file's frame going live counts as every
  live embed does, `Canvas · Used · LiveEmbed`.
- Opening a Screen large: `Canvas · Used · ScreenOpen`. Knocking is counted by [Knock](../012-collaboration/knock.md).
- Never who, never which room, never the link.

## Export

An export draws a Screen's idle face (its video's named card when it has a link, its file's name and app when it
has a file) and a Room Sign's plaque reading
**Free** under the name **Room**: an export is a still picture of one element, with nobody in it.

## Not in scope

- Play and pause of a Screen's video synced for everyone in the room (it would ride a presence op like a knock, from
  whoever pressed play, with the video's time; the embed's player API differs per provider).
- A Room Sign snapping onto the nearest Door or doorway as it is placed (the placement preview work owns snapping).
- The time in use shared across machines (an optional `enteredAt` on the avatar presence, so a late viewer sees the
  same minutes as everyone else).
- Picking a file's tab in Show on the Screen before it is opened (the dialog would need each app to list a file's
  tabs to someone in another app; the frame already lists them, to the reader's own access).
- A Screen that receives a share whose sharer is off screen (the bubble rules would need to count a Screen in view as
  the sharer in view), or more than two at once.
- A schedule or booking on a Room Sign.
- Who's inside on the 3D plaque (faces drawn on its nameplate would need a texture per sign, rebuilt as people come
  and go; the flat canvas and the reader carry them).
