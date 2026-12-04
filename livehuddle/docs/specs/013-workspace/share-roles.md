# Share roles

Status: **built** (approved on Work Tracker #99; folded back to the code with Work Tracker #190).

livehuddle has the three access levels every liveworkspace product has, with livediagram's meaning
([Share roles](../../../../livediagram/docs/specs/013-workspace/share-roles.md)): **Editor** (`edit`),
**Participant** (`participate`) and **Viewer** (`view`). The levels are a ladder: each holds everything below it.
Ownership is not a level. The wire names and the ladder come from `@liveworkspace/api-schema`
(`packages/api-schema/src/access-levels.ts`), so livehuddle adds nothing to them.

In a meeting app the three read naturally:

- **Editor**: the host. Builds and rearranges the space, runs the session.
- **Participant**: an attendee. Walks, talks, reacts and uses the pieces (pins a note, swings a door, plays
  the Jukebox), never adds to or reshapes the space.
- **Viewer**: an observer. Walks and watches, takes no part that writes or speaks.

## What a new share offers

livehuddle offers **Editor** and **Participant** only, and a new share starts as **Participant**: a space is shared
to bring people into a meeting, where everyone should be able to speak and use the room's pieces. Viewer stays a level
(the ladder and the gates below are unchanged), but nothing new grants it.

- **The Share dialog** (the shared one, in the editor and in the Explorer) lists Editor then Participant in its
  role picker, with Participant chosen when it opens. The levels and the default are livehuddle's entry in the
  platform's per-app table (`APP_LINK_LEVELS`, `APP_DEFAULT_LINK_LEVEL`,
  [Sharing and access](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#sharing-and-access)),
  so the other products keep all three and Editor to start.
- **A Community post's link is not a Viewer pass.** Publishing a space to the Community makes its public link, which
  is always `view` (outside the table above). The Share dialog shows it as a "Community Post" pass, never "Viewer" or
  "Viewer (Legacy)", with no Revoke: unpublishing the post ends it.
- **The api refuses a new Viewer link** rather than quietly making a Participant one: `POST
/api/documents/:id/share {role: "view"}` answers 400 `level_not_offered`, and the index does the same for a
  link made straight on it. A script or an agent that asks for a look-only link learns that livehuddle has none,
  instead of handing out a link that lets people speak and write when they were told it would not. A share with no
  role is Participant.

### Legacy Viewer links

A Viewer link made before this change keeps working exactly as it did: it still opens the space as a Viewer, every
gate below still applies to it, and nobody already in through one is sent away. In the Share dialog its pass reads
**Viewer (Legacy)** in its band, so the owner can tell it apart; they revoke it and issue a Participant pass to move
its people up (passes have no level control in any product). Rescoping a legacy link to another tab keeps it a
Viewer; the index refuses a change to Viewer, never a change away from it.

## Feature by feature (v1)

| Feature                                                                                                                                               | Editor | Participant | Viewer | From                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------- | ------ | --------------------------------------------------------------------------------------------------------- |
| Walk, hop, Behaviours, Reactions, Status                                                                                                              | Yes    | Yes         | Yes    | [Avatar mode](../008-canvas/avatar-mode.md): presence, any role                                           |
| Speak in a speech bubble                                                                                                                              | Yes    | Yes         | No     | [Who may speak](../008-canvas/avatar-mode.md#who-may-speak)                                               |
| Push another character, sit, take a drink                                                                                                             | Yes    | Yes         | Yes    | [Office](../009-elements/office.md#share-roles)                                                           |
| Go through a portal, follow and be followed                                                                                                           | Yes    | Yes         | Yes    | [Portal element](../009-elements/portal-element.md)                                                       |
| Place, move, rename or delete Space elements                                                                                                          | Yes    | No          | No     | [Office](../009-elements/office.md#share-roles)                                                           |
| Make a space or a board from a template                                                                                                               | Yes    | No          | No     | [Virtual Office](../012-collaboration/virtual-office-template.md#share-roles)                             |
| Press Bring Focus                                                                                                                                     | Yes    | No          | No     | [Bring Focus](../../../../livediagram/docs/specs/012-collaboration/bring-focus.md)                        |
| Start, end, reveal or configure a session tool                                                                                                        | Yes    | No          | No     | [Share roles](../../../../livediagram/docs/specs/013-workspace/share-roles.md#what-a-participant-changes) |
| Take part in a session tool (answer, react)                                                                                                           | Yes    | Yes         | No     | as above                                                                                                  |
| See a tab's Attendance (who was in, when)                                                                                                             | Yes    | Yes         | No     | [Tab attendance](../012-collaboration/tab-attendance.md#who-sees-it)                                      |
| Hold the facilitator baton                                                                                                                            | Yes    | No          | No     | [Facilitator](../../../../livediagram/docs/specs/012-collaboration/facilitator.md)                        |
| Write on, arrange or delete stickies and text (no tile adds them, [The Write category](../002-project-scope/not-in-livehuddle.md#the-write-category)) | Yes    | No          | No     | [A Participant walks](#a-participant-walks)                                                               |
| Add an image: paste or drop (no palette tile)                                                                                                         | Yes    | No          | No     | [Images](../009-elements/images.md#share-roles)                                                           |
| A building palette, Undo / Redo, paste, duplicate, delete                                                                                             | Yes¹   | No          | No     | [A Participant walks](#a-participant-walks)                                                               |
| The avatar palette while walking                                                                                                                      | Yes    | Yes         | Yes    | [Avatar mode](../008-canvas/avatar-mode.md#the-avatar-palette)                                            |
| The Call dock (call controls) while walking                                                                                                           | Yes    | Yes         | Yes    | [The Call dock](../008-canvas/avatar-mode.md#the-call-dock)                                               |
| Leave Avatar mode, the Edit \| Walk toggle                                                                                                            | Yes    | No          | No     | [Always walking](#always-walking)                                                                         |
| Pin a note on a Notice Board, unpin your own                                                                                                          | Yes    | Yes         | No     | [Social pieces](../009-elements/social-pieces.md#notice-board)                                            |
| Pin a note on a Calendar Wall, unpin your own                                                                                                         | Yes    | Yes         | No     | [Team pieces](../009-elements/team-pieces.md#calendar-wall)                                               |
| Drop a note in a Suggestion Box                                                                                                                       | Yes    | Yes         | No     | [Team pieces](../009-elements/team-pieces.md#suggestion-box)                                              |
| Read and remove a Suggestion Box's notes                                                                                                              | Yes    | No          | No     | [Team pieces](../009-elements/team-pieces.md#suggestion-box)                                              |
| Start, pause, reset or set a Timer or Stopwatch                                                                                                       | Yes    | Yes         | No     | [Timer and Stopwatch](../009-elements/timer-and-stopwatch.md#share-roles)                                 |
| Play the Arcade Machine, post your own score                                                                                                          | Yes    | Yes         | No     | [Social pieces](../009-elements/social-pieces.md#high-scores)                                             |
| See an Arcade Machine's High Scores                                                                                                                   | Yes    | Yes         | Yes    | [Social pieces](../009-elements/social-pieces.md#high-scores)                                             |
| Clear an Arcade Machine's High Scores                                                                                                                 | Yes    | No          | No     | [Social pieces](../009-elements/social-pieces.md#high-scores)                                             |
| Choose, change or remove a Poster's picture                                                                                                           | Yes    | No          | No     | [Poster](../009-elements/poster.md#share-roles)                                                           |
| Space Settings: a tab's floor, weather and night and day, Copy to All Tabs                                                                            | Yes²   | No          | No     | [Space Settings](../011-theme/space-settings.md#share-roles)                                              |
| Pan, zoom, export                                                                                                                                     | Yes    | Yes         | Yes    | [Share roles](../../../../livediagram/docs/specs/013-workspace/share-roles.md)                            |
| Change tabs, the theme, anything on the board else                                                                                                    | Yes¹   | No          | No     | [Share roles](../../../../livediagram/docs/specs/013-workspace/share-roles.md)                            |

¹ Not while walking: an Editor in Avatar mode has no Undo, Redo or Space Settings button, nor their shortcuts and
commands ([Avatar mode](../008-canvas/avatar-mode.md#no-editing-chrome-while-walking)). A Participant always walks, so never has them.

² The cluster's Space Settings button is gone while walking (¹); the tab menu's Space Settings row stays.

- **Avatar first-class changes no gate.** Walking writes nothing, so every role walks: a Spaces board opening walking
  ([v1 scope](../002-project-scope/v1-scope.md) feature 1) takes anyone into it, and a Participant and a Viewer are
  in it always ([Always walking](#always-walking)).
- **Only an Editor enters and leaves Avatar mode**, through the
  [Edit | Walk toggle](../008-canvas/avatar-mode.md#the-edit--walk-toggle) at the start of the strip (building or
  walking), so a board with no pad, Avatar button or opening walk still lets it walk. `W`
  and `E`, Search's **Walk** and **Edit**, and a Selection Mode button set to Avatar are its other ways in and out
  (owner, 2026-11-06: the Selection Mode picker and the cluster's Walk button gave way to the toggle).
- **The call controls** (the microphone, the camera, Share Screen; the call itself joins by walking, a Viewer listening automatically) sit on the Call dock at the bottom
  centre for every role ([The Call dock](../008-canvas/avatar-mode.md#the-call-dock)), gated as
  [Proximity audio](../012-collaboration/proximity-audio.md#share-roles) and
  [Video and screen bubbles](../012-collaboration/video-and-screen-bubbles.md#share-roles) say. Every role that may
  join a call walks while it does, so there is no role without a dock to hold them.
- **Every gate reads the session's `can`, never `isReadOnly` alone.** Avatar mode makes the canvas read-only for
  everyone in it, so `isReadOnly` cannot tell a Viewer from a walking Editor.
- **The room enforces what the client hides**: it drops a Viewer's `avatar-say`, reaction and answer, and checks an
  Editor's element ops, as livediagram's room does.
- **No lock** makes an Editor read-only: livehuddle has no tab or element lock
  ([Element and Tab Locking](../002-project-scope/not-in-livehuddle.md#element-and-tab-locking)).

## A Participant walks

The owner (2026-11-05): "dont let participants add notes or text elements, they shouldn't have a palette and always
be in avatar mode". A Participant is in a meeting place to meet: it walks, talks and reacts, and it uses the
room's pieces the way anyone in a room would. What a Space holds is the host's.

- **No building palette.** A Participant has no building strip: no Participate category (it held Sticky and Text),
  no Edit | Walk toggle, no Search tiles. Its strip is the [avatar palette](../008-canvas/avatar-mode.md#the-avatar-palette),
  always, since it always walks: its look on the left, Actions and React on the right, and Say. Its tile keys (`N`, `T`, `8`) go with it, and so do paste, duplicate,
  delete, Undo and Redo, select all and the other edit chords: it gets the Viewer's keys (zoom, search, `Tab`)
  plus the walk's.
- **Always in Avatar mode.** A Participant's canvas opens walking on every Space and every tab, whether or not the
  tab offers the walk ([Opening walking](../008-canvas/avatar-mode.md#opening-walking)), on a phone too. Nothing takes
  it out: there is no Edit | Walk toggle on its strip (a switch that could only ever read Walk is not a control), a
  Selection Mode button draws its face but does not press, an Avatar Pad does not toggle the walk off, and the
  editing keys (`E`, `V`) and `Escape` do not leave the mode. Changing tab keeps it walking. Pan and zoom work as
  they do while walking for anyone: the camera follows the character, the zoom controls stay.
- **The pieces it keeps** are piece actions, not content edits: pinning a note on a Notice Board or a Calendar Wall and
  unpinning its own ([Social pieces](../009-elements/social-pieces.md#notice-board), [Team
  pieces](../009-elements/team-pieces.md#calendar-wall)), dropping a note in a Suggestion Box, a Timer or Stopwatch
  ([Timer and Stopwatch](../009-elements/timer-and-stopwatch.md#share-roles)), playing the Arcade Machine and posting its
  own scores ([Social pieces](../009-elements/social-pieces.md#high-scores)), playing the Jukebox, drawing on a
  Whiteboard and erasing its own marks ([Whiteboard](../009-elements/whiteboard.md#share-roles)), knocking, sitting,
  drinks, reactions, speech bubbles and session-tool answers, as the table says. It no longer comments or reacts to
  a comment: livehuddle has no comments ([Comments, actions, links and notes](../002-project-scope/not-in-livehuddle.md#comments-actions-links-and-notes)), and a Viewer has none to show.
- **Its earlier stickies and text stay as they are.** A Space that holds stickies or text a Participant added before
  this change loads and draws them unchanged, still signed with that Participant's adder key. The Participant can no
  longer write on, move, recolour or remove them (nor anything else on the canvas); an Editor can.
- **The room holds the same line.** The participant content rule (`packages/document/src/participant-content.ts`)
  refuses every add and every remove from a Participant, and on an update keeps every field as stored except a
  Notice Board's or a Calendar Wall's notes it signs. Doors open on their own for every role and store no state
  ([Room Builder and Door](../009-elements/room-builder.md#opening-on-their-own)). A refused op comes back with the
  correction that puts the sender's screen right, as before.
- **A Viewer walks too** ([Always walking](#always-walking)).

## Always walking

The owner (2026-11-06): "Participants and Viewers shouldn't see the walk button, it shouldn't be possible for them to
leave avatar mode at all". A Viewer is held in Avatar mode exactly as a Participant is (above): `can.alwaysWalks` is
true for both, false for an Editor alone.

- **Opens walking** on every Space and every tab, on a phone too, and stays walking across tabs.
- **No way out.** No Edit | Walk toggle (a switch that could only read Walk is not a control), so its avatar palette
  starts with the call; a Selection Mode button draws its face but does not press; an Avatar Pad does not
  toggle the walk off; the editing keys (`E`, `V`), `Escape`, Search's tool entries and every programmatic switch
  (`useCanvasTool`'s hold refuses any tool but Avatar) leave it where it is.
- **Its strip is the avatar palette**, always: the look and the actions, and Say
  for a Participant (a Viewer may not speak, so it has no Say).
- **A host's control is a sign to them.** A walking click on a piece that is only a control (a Bring Focus button,
  a Selection Mode button, a Timer or a Stopwatch), when the control is not theirs to press, does nothing: no
  [reader](../008-canvas/avatar-mode.md#the-reader) (it would show the same face, larger and still not pressable)
  and no walk. Bring Focus says why on hover ([Bring Focus](../012-collaboration/bring-focus.md#rules)); owner,
  2026-11-06.
- **Start a Space** is an Editor's, so neither role meets it; if one were open, the avatar palette steps aside as it
  does for anyone ([Not over a start](../008-canvas/avatar-mode.md#not-over-a-start)).

## The collab key

A person's **collab key** is the public id the room pins on their session, the one their [comment reactions](../012-collaboration/comment-reactions.md) were recorded under. livehuddle records nothing under it now: comment reactions left with comments ([Comments, actions, links and notes](../002-project-scope/not-in-livehuddle.md#comments-actions-links-and-notes)), and there are no dots or responses (an older client's `vote` is dropped as a retired op, and a comment delta at the op gate). The server derives it; the browser never
chooses it.

- **From who you are.** `collabKeyFor(person)` (`@liveworkspace/api-kit/collab-key`) is the first 32 hex characters
  of SHA-256(`liveworkspace:collab:v1:<person>`), the person being the account or guest id the grant names. It is
  the same on every device and every document, so a signed-in person's own reactions read as theirs everywhere, and
  their two devices count as one person. It gives nothing away: the hash cannot be turned back into the id.
- **Pinned on the session.** The upgrade forwards it as `X-Verified-Collab-Key`, the session keeps it, and the
  roster's `key` is that value whatever the `hello` claimed. The room then tells the session its own key in a
  `collab-key` frame sent to that socket alone, and the editor records its answers and reactions under it from then on. Before
  that (a document only Offline, or the moment before the room answers) the editor uses this browser's own
  key, as it always did.
- **A guest who signs in keeps their key.** When a guest becomes an account, the index keeps the guest as an alias
  of the account, and every grant for the account names the collab keys of its aliases (`aliases`, at most 32;
  [one-explorer-contracts.md "Becoming an account"](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#guests)). The upgrade forwards them as `X-Verified-Collab-Aliases` and the session keeps them, as in every app, so
  anything recorded under the guest's key reads as the person's (owner, 2026-11-15, Work Tracker 678). livehuddle
  records nothing under a key today, so nothing reads differently yet; closing the account already anonymises the
  Attendance visits made as a guest, from livehuddle's own list of merged guests
  ([Tab attendance](../012-collaboration/tab-attendance.md)).
- **A session with no identity** (a link visitor whose guest handoff could not run) gets a key per browser: its
  first `hello` carries the browser's own secret (a random kept in this browser, never on the roster or in a URL),
  and the room derives the key from it, one-way, so the same browser is the same visitor across reconnects and
  tabs ([Tab attendance](../012-collaboration/tab-attendance.md#one-person-one-visit)). Nobody else holds the
  secret, so nobody can act under the key. A hello with no secret (an older editor) gets a random key the room
  mints for that socket, as before; a session with an identity never takes one from a hello.
- **Nobody acts as someone else, at any level.** The room stamps every reaction's `by` with the sender's key, an
  Editor's included, so a reaction can only ever be the sender's own.
- **Whole-tab writes keep other people's entries.** A write that replaces a tab whole (the tab save, an agent's
  changeset and its revert, which the REST and MCP document updates go through, and a re-commit, which an offline sync
  sends) may change only the writer's own reactions. For anyone else's, what is stored is the room ledger's latest on or
  off for that person when the ledger has one, and otherwise what the stored tab held, so another person's live entry
  the saver had is kept and one it made up, changed or took away is not. A token answers as nobody. The api reads the
  ledger only for the elements where the write differs from the stored tab on someone else's entry; a room that
  cannot answer keeps the stored entry. A reaction stored under an old browser key goes when the same comment holds
  the same emoji, under the same name, from a collab key. The lock is one shared rule
  (`@liveworkspace/model-core/person-entry-lock`, read beside the ledger's `RoomLedgerStore.readKeys`).
- **What stays open.** This product's write paths do not take the lock yet: livediagram's took it first (Work
  Tracker 677, part 1) and this product's follow in a later part. Until then an Editor's whole-tab save can still
  write any of these into the stored tab; the room's ledger keeps each person's latest live entry, so a save made
  before one arrived cannot erase it.
- **Reactions left before this** were filed under each browser's own key. They still show and count, but no longer
  as yours; reacting again records yours under the new key.
- **An editor from before this**, still open when it ships, keeps its browser's key. The room stamps its reactions
  with the server's key, so peers see them as its person's; a reload, which the new-version prompt offers, brings it
  in line.

## Ids a Viewer sees

A Viewer reads names, never other people's account or guest ids (owner, 2026-11-25, Work Tracker 1451). An id ties a
person to every liveworkspace item they touch, and a guest's id is the one their api calls carry, so it is no more a
reader's than the owner id is ([Auth + guest access](../014-identity/auth-and-guest-access.md)).

- **Hidden.** Every person field reads `hidden` unless it is the Viewer's own id: an assigned action's assignee
  (`assignee.userId`, `assignee.memberId`) and assigner (`assignerId`), a comment mention's person (`userId`,
  `memberId`). Names, colours and pictures stay, so the screen reads as it did. A comment's author id was
  already left out for everyone but its author.
- **Keys stay.** A collab key ([The collab key](#the-collab-key)), an adder key and a Q&A voter id are one-way and
  give no id away, so answers, dots, votes, reactions and added stickies count and show as before. Only an entry from
  before those keys that holds an account or guest id (`user_…`, `guest_…`) in an answer, a dot, a dot vote's
  starter or a Q&A vote reads `hidden-<n>`, numbered so a count stays right.
- **For You still works.** The Viewer's own id is never hidden, so a signed-in Viewer's own actions still read as
  theirs. The realtime room holds no id, only each session's collab key: an id is the session's own when it derives
  that key.
- **Where.** The tab read and everything built on it (document views, the MCP's and the CLI's reads), the comment
  list, and every op frame the realtime room sends a Viewer's socket, its catch-up included. A Viewer is a grant
  below Participant, or a room session below Participant (one from before the role stamp included), that is not the
  owner. Participants and Editors read every id, as they always did.
- **Restore on save.** A whole-tab write (the tab save, its delta save, a changeset and its revert) puts every hidden
  value back from the stored tab before anything else reads the write: objects match by field, list entries by `id`,
  and a hidden answer, dot or vote is swapped for the stored one it stood for. So a save made from a Viewer's copy (a
  link raised to Editor while the editor was open) never wipes an id. A hidden value with nothing stored behind it is
  cleared (an assignee's id null, an assigner blank, anything else gone), so the placeholder is never stored.
- **A copy.** A copy made by anyone but the owner keeps no one's id but the copier's, as it already keeps no one's
  comment author id: an assignee's id is cleared, an assigner blank, and an id-shaped key reads `someone-<n>`.
- **One rule.** `@liveworkspace/api-kit/hidden-people` (`hidePeople`, `restoreHiddenPeople`, `copyWithoutPeople`,
  `frameForViewer`) is every product's; this product's api calls it at each of the doors above.

## Approvals: not offered

livehuddle has no **Request Approval**: no Approval tab in the Share dialog, no approval badge and no approver's
banner ([liveworkspace approvals](../../../../liveworkspace/docs/specs/004-index/approvals.md), which livediagram,
livedocuments, livedesign and liveplanner offer; Work Tracker 1145 decided it). A Space is a place to meet, not a piece
of work that goes out for sign-off ([Purpose](../001-project-vision/purpose.md)): nothing in it is handed to a manager
or a client for a yes. Its walls change in every meeting (a sticky added, a Notice Board's note, a Door opened), so an
approval would read **Changed Since Approval** within a minute of the next meeting and say nothing true. So no role
gains or loses anything here: a Viewer still only looks.

The index's approval routes are the platform's and take any item they can open, so a script could still ask for one
on a Space; the editor draws none of it (its corner card is passed no approval badge, so it never bundles one), and livehuddle's api sends no approval email (its index notice handler has no
`approvalRequested`). Should livehuddle ever hold work meant for sign-off, it gains the editor's door as the others
did, and this section becomes its share-role rows.

## Future features

Audio, video and screen sharing get their own rows when they are specified
([Future work](../005-project-roadmap/future-work.md#share-roles)). The proposal there: every role may listen and
watch, a Participant and an Editor may unmute and turn on a camera, and only an Editor may share a screen or mute
someone else.

## Tests

Each feature ships role tests, as every product's do: one per level for each gate in the table, including the
room's refusal of a Viewer's speech, reaction and answer. The Viewer cases now cover legacy Viewer links only, and
the share tests hold the offer: the dialog lists Editor and Participant with Participant chosen, and the api and the
index refuse a new Viewer link while a legacy one still resolves as a Viewer. The table is held whole by two matrices, one row per gate
and one case per level: the room's (`apps/api/src/share-roles.test.ts`: the op gate, the participant content rule and
the baton) and the editor's (`apps/editor/lib/share-roles.test.ts`: `can`, the session gates read from it, the
palettes (`stripPaletteFor`: building and avatar) and the selection modes). A row added here gets its cases in both.

- **The editor's Editor-only gates read `can`.** Running a session tool, Bring Focus and the template start ask
  `roleGates(can, runBlocked)` (`apps/editor/lib/editor-capabilities.ts`): `run` (an Editor, and the facilitator's
  while someone holds the baton), `shape` (an Editor) and `takePart` (an Editor or a Participant). The matrix also
  holds what a walking click on each control piece does per level (`avatarPressOutcome`, `lib/avatar-click-intent`):
  Bring Focus presses on `run`, a Selection Mode button on `!can.alwaysWalks`, a Timer on `takePart`, and otherwise
  nothing, never the reader.
- **A Participant changes no element** but through a piece: a Notice Board's or a Calendar Wall's notes (it adds notes signed with its
  own adder key and removes those, and the participant content rule keeps every other note as stored).
  Every other field of every element, its own earlier stickies and text included, stays as stored.
