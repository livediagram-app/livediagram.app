# Share roles

**Status: built** for the Viewer, Participant and Editor links, with server-derived collab keys
([The collab key](#the-collab-key)). Token levels, ownership powers and an answers route are planned ([Later](#later)).

Everyone who reaches a document without owning it, by a share link or an embed, does so at one of three **access
levels**: **Viewer**, **Participant** or **Editor**. **Ownership** is not a level: it is a set of powers over the
document, held apart from editing. The research behind this is in `docs/research/access-levels/`.

## Why

A facilitator running a retrospective has to hand the team an edit link so they can add stickies, type and vote.
An edit link also lets them switch the tab's mode, drag frames away, delete the columns and reshape the board, and
in a lively session somebody does. A view link is no answer either: it cannot add a sticky or cast a dot. The
Participant level is the middle: take part in the board, never reshape it.

## The levels

| Level           | Wire name     | May                                                                                                                                                                                                                                                                                                                                                                       |
| --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Viewer**      | `view`        | Look only: open and read every tab it admits; pan, zoom, point, use the laser and spotlight, follow and be followed, appear in the presence stack, present on their own screen, export. Writes nothing: no comment, poll answer, Q&A note or upvote, vote, answer or reaction.                                                                                            |
| **Participant** | `participate` | All of Viewer; comment, reply, resolve and reopen; answer live polls; add to and upvote on Q&A boards; react; take part in session tools; add, write and arrange stickies and text; place images and swap their pictures; grow mind maps; write on any element but a Behaviour, a table's cells included (see [What a Participant changes](#what-a-participant-changes)). |
| **Editor**      | `edit`        | All of Participant; change anything on the drawing, its tabs, its modes and its tools' configuration; hold the facilitator baton.                                                                                                                                                                                                                                         |

- **The levels are a ladder**: every level holds everything below it.
- **A Viewer only looks.** A comment, a poll answer, a Q&A note or upvote, a vote and a reaction are all taking part, which is a Participant's. A Viewer's selection shows its badge and holds nothing: it never stops anyone
  editing the element it looks at.
- **Running a session is facilitation, an Editor's hat**: starting, ending, revealing, clearing and pacing stay with
  editors and the [facilitator baton](../012-collaboration/facilitator.md). A Participant takes part and never
  runs, and never holds the baton.
- **Approving is a Viewer's one write** ([Approvals](approvals.md), the owner's choice, 2026-11-15): a Viewer, a
  Participant or an Editor named as an approver may **Approve** or **Request Changes** on the canvas's open
  approval request. It writes the decision and nothing else, and only for someone named; asking for approval and
  cancelling are an Editor's of the whole canvas.
- **A checklist tick is editing**: it is one shared value, not a person's answer.

## What a Participant changes

A Participant changes the board's **content**, never its **shape**.

| May                                                                                                                                                                        | Never                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Take part in session tools: cast and withdraw dots, answer estimate cards, temperature checks, the Done check and quizzes, drop ideas in the idea box                      | Start, end, reveal, clear or configure a session tool; take the roll; spin or reset a Picker; press Bring Focus; hold the baton                                                                                                                                                                                                                                                                                                            |
| Add a sticky, a text element or an image; grow a mind map (a node as a branch of one already there, with the connector joining them)                                       | Add any other element: shapes, free connectors, frames, templates, kits; a mind node with no branch to grow from                                                                                                                                                                                                                                                                                                                           |
| Write on any element: change its text (a sticky's, a shape's label, a table's cells)                                                                                       | Change any other field of an element it did not add: size, style, rotation, layer, lock; split a shape into shapes or combine shapes ([Split into Shapes and Combine Shapes](../008-canvas/split-and-combine.md)); write on a Behaviour (a poll's question, a timer's or mode button's caption); change an entity's fields, its keys or its relationships' cardinality (a data model's structure, [The entity](../009-elements/entity.md)) |
| Move and resize any sticky or image; recolour any sticky; move any mind node, and turn a mind connector's faces, so a growing map re-lays itself; swap any image's picture | Move, resize or restyle anything else, text boxes included; turn (rotate) anything someone else added                                                                                                                                                                                                                                                                                                                                      |
| Delete anything it added itself, and any mind node (with its connector)                                                                                                    | Delete anything someone else added                                                                                                                                                                                                                                                                                                                                                                                                         |
| Change anything about what it added (size, style, text), so long as it stays something it could add                                                                        | Reorder layers; group; lock; point its connector at anything but two mind nodes                                                                                                                                                                                                                                                                                                                                                            |
| Undo and redo its own changes (the room puts back any part it may not make)                                                                                                | Undo or redo anyone else's                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Nothing about tabs                                                                                                                                                         | Add, rename, reorder or delete tabs; change a tab's mode, theme, canvas or finish; tidy a tab's layout ([Tidy Up](../008-canvas/layout-cleanup.md#the-tidy-up-button)); rename the document                                                                                                                                                                                                                                                |

- **"It added"** means the server recorded the Participant as the element's adder when the element was created.
  An element an Editor added, or one added before this level existed, belongs to nobody a Participant can claim.
- **Stickies and images are the content**, so a Participant arranges them whoever added them: moves and resizes
  them. Shapes, frames, connectors and someone else's text boxes (which often label the structure) stay where
  their author put them; a text box that sizes to its words still follows them when a Participant writes on it,
  a mind node grows to fit the label a Participant writes on it (taller only, in the same change), and so does a
  table row the words a Participant writes in its cells ([Table rows grow to fit their text](../009-elements/table-rows-fit-text.md)).
- **A Participant's pictures show for everyone.** The pictures a Participant places are their own uploads, and
  their editor claims each one for the document as it places it, so every reader (Editor, Participant, Viewer, a link
  guest) sees it, never the placeholder ([Images](../009-elements/images.md#placement-grants)). A Viewer places
  nothing and its claim is refused.
- **Nothing offers what a session cannot do.** A Participant or Viewer sees no Slides button or Slide Deck command,
  no timer controls on a timer element, and an inert face on a mode button set to the Eraser or Format Painter. Empty
  states describe
  instead of instructing: an agenda, roll call or done check with nothing in it says who fills it, a mood meter
  asks only someone who may answer, a comment thread invites only someone who may add. A Viewer's
  selection toolbar offers **Show Comments** on an element that has comments, to read them, and no comment button
  on one that has none (a Participant's offers **Add Comment** everywhere). A right-click on an element (a long-press
  on a touch screen) opens its element menu for every role, holding only what the role may do: an Editor's is the
  full menu; a Participant's offers **Add Comment** (or **View Comments**), **Edit Text** on what it may write on, and
  **Open Link**, **View Note** and **Copy Text** where the element has them; a Viewer's the same without **Edit Text**,
  and **Show Comments** only on an element with comments ([Element menu for Participants and Viewers](../008-canvas/element-menu-quick-bar.md#element-menu-for-participants-and-viewers)). A Participant
  writes on comment panels, as it may.
- **The server is the rule.** A Participant's content changes travel as element changes the server applies one by
  one against the stored tab: a permitted change lands, a forbidden field is left as stored, a forbidden add or
  delete is refused. A stale screen therefore never writes an old copy of the board over a newer one.
- **Undo** takes back the Participant's own steps; an undo that would make a forbidden change is refused like any
  other.
- **A chord the role may not run stays the canvas's.** A Viewer's or Participant's Cmd/Ctrl+A, +D, +Shift+L and the
  z-order chords do nothing rather than reaching the browser, which selected the page's text or opened the bookmark
  dialog; copy stays the browser's, so text on the page can still be copied.

## Building a new feature

Every feature a shared document can reach states, in its own spec, what an Editor, a Participant and a Viewer may do
with it, and is gated and tested to match ([Gate a feature by share role](../../instructions/gate-a-feature-by-share-role.md)).
The defaults: a Viewer only looks; a Participant takes part and adds content but never reshapes the board, runs the
session or changes settings; the rest is an Editor's. The role tests (the participant rule's leak test, the editor
capabilities, the Participant palette, the room) keep a new feature from widening a role by accident.

## Tests

Each feature ships role tests: one per level for each gate in the two tables above ("The levels" and "What a
Participant changes"), including the room's refusal of a Viewer's poll answer, reaction and dot. The tables are held
whole by two matrices, one block per row and one case per level: the room's (`apps/api/src/share-roles.test.ts`: the
op gate, the participant content rule and the baton) and the editor's (`apps/editor/lib/share-roles.test.ts`: `can`,
the session gates read from it, the palette and the selection modes). A row added to either table gets its cases in
both.

- **The editor's Editor-only gates read `can`.** Running a session tool (a collaboration element's reveal, clear, roll
  and round verbs, the Q&A board's and the Quiz's, the Session strip), Bring Focus, a session button and an estimate's
  scale ask `roleGates(can, runBlocked)` (`apps/editor/lib/editor-capabilities.ts`): `run` (an Editor, and the
  facilitator's while someone holds the baton), `shape` (an Editor) and `takePart` (an Editor or a Participant). They
  never ask `isReadOnly` alone, which is true for every level below an Editor and so cannot tell what each may do.

## The Participant palette

- **One category, Participate**, holding just what a Participant may add, as the palette's own tiles: an Event
  Storming board's coloured notes, else Sticky and Text (whatever the mode's Popular holds); then Image. On every mode, Draw included. No Search, no More. A mind map grows from a selected node (Tab, Enter, or Add
  child and Add sibling on its toolbar), not from a tile. Each tile works as an Editor's does: dragged onto the
  canvas it lands where it is let go; pressed, it arms a tap to drop or a drag to draw; its key (N, T, 9, as the tiles show, and 8, the number Text has for everyone) arms it the same way, and no other add key runs (`PARTICIPANT_KEYS`).
- **The selection modes it needs**: Select, Hand, Laser, Spotlight, Isometric and Zen. Eraser, Format
  Painter and Slide Deck are an Editor's. Avatar is in the picker only while you are in it; a Participant enters it,
  like anyone, from a Selection Mode button on the board.

## Ownership

Ownership is a set of powers, held by the document's **owner**: its creator, or whoever moved it into their own
library. Sharing (creating, revoking and rescoping links, the share password) stays with the owner; delete, Trash
and moves stay with the owner and joined team members. No level grants any of them. The full ownership model is
[Later](#later).

## Share links

- The Share dialog offers three role cards, in this order: **Editor** ("Draws with you in real time."),
  **Participant** ("Adds stickies, writes and votes. Can't reshape the board.") and **Viewer** ("Watches, pans and
  zooms. Can't comment, vote or change a thing."). A pass's header band prints `EDITOR`, `PARTICIPANT` or `VIEWER`, each with a
  glyph and a colour that meets WCAG 2.2 AA against its word ([Editor app](../007-editor/editor-app.md#share-dialog)).
- `POST /api/documents/:id/share` takes `role: 'view' | 'participate' | 'edit'`; an omitted role is `edit`, as today.
- **A visit is through one link.** Opening a document through a share link records that link with the visit
  (`shared_with.share_code`). Shared with you, Home and every leg that reads a past visit open the document through
  that same link only while it is live. **Revoking a link** (or deleting the tab it is scoped to) ends every visit it
  granted: those people lose the document from Shared with you, and from the copy and activity legs, even when
  another link of the same level is still live; a newer link reaches them only if they open it. A visit recorded
  before links were recorded keeps the older rule (the oldest live link of its level and scope) until its next open.
- **Losing access is explained, never silent.** A session open on a revoked pass leaves for the Explorer at
  `/explorer?ended=revoked`, which shows a warning toast once ("The link you opened that canvas with was revoked, so
  it is no longer open to you.") and drops the parameter from the address. The reason rides in the address because
  the Explorer is liveworkspace's page (liveworkspace/docs/specs/010-site/site.md "Addresses handed over"): a note in
  this app's `sessionStorage` was never read there, lingered for its minute and could explain a later, unrelated
  refusal. A session
  ended by an access change (a team removal, a share password, [API](../015-api/api.md) "Access changes end the
  sessions they affect") reloads into the access check, and a refusal then reads **No Longer Shared With You** ("Your
  access to this document was removed while you had it open. Ask its owner to share it with you again.") instead of
  "doesn't exist or isn't yours". The editor notes the reason in `sessionStorage` just before it goes and the first
  page after takes it once (`apps/editor/lib/access-notice.ts`, honoured for a minute).
- The collaborators list badges each person Editor, Participant or Viewer; "Shared with you" chips read Edit,
  Participate or View.
- **Embeds look only below Editor**: an embed of a Participant link renders as a Viewer, since an embed has no
  identity screen to put a name on what it adds ([Embeds](embeds.md)).
- The MCP's `share_document` creates a **Participant** link when no level is named.

## Integrity

- **Participation is its own class of room op**, between presence (anyone) and mutation (editors): a Participant's
  socket may cast dots and send answer and idea deltas; every other mutation from it is dropped.
- **Content goes through the server.** A Participant never saves a whole tab and never relays element changes over
  its socket: it sends them to the server, which applies the rule, stores the result, and relays what it accepted
  to everyone.
- **A Participant's answers persist without an editor.** Each content write also folds the room's recorded answers
  (dots, responses, ideas) into the stored tab, and the editor flushes one after an answer.
- **The adder is stamped by the server**, never read from the request, from the caller's identity on the document.
  A copy is nobody's addition: duplicating or pasting an element never carries its adder along.
- **Peers take only what a Participant changed.** The room relays a Participant's update as the fields it changed,
  never the stored element whole, so an Editor's change that has not been saved yet is never undone by it.
- **A Participant answers as itself.** Its dots, responses and reactions must name the collab key the server pinned
  on its session ([below](#the-collab-key)); one in another's name is dropped.
- **A held-back gesture says so.** When the editor holds back a change a Participant may not make (deleting
  someone else's sticky, resizing a shape), it shows one short notice for the burst rather than failing silently.
- A guest who signs in becomes a different adder: stickies added as a guest can no longer be deleted by them. What
  they reacted to or answered as a guest stays theirs ([The collab key](#the-collab-key)): an adder is not a collab key.

### The collab key

A person's **collab key** is the public id their dots, responses (done checks, estimates, temperature checks, quiz
answers, [Per-participant responses](../012-collaboration/participant-responses.md)) and
[comment reactions](../012-collaboration/comment-reactions.md) are recorded under. The server derives it; the
browser never chooses it.

- **From who you are.** `collabKeyFor(person)` (`@liveworkspace/api-kit/collab-key`) is the first 32 hex characters
  of SHA-256(`liveworkspace:collab:v1:<person>`), the person being the account or guest id the grant names. It is
  the same on every device and every document, so a signed-in person's own reactions and answers read as theirs
  everywhere, and their two devices count as one person. It gives nothing away: the hash cannot be turned back into
  the id.
- **Pinned on the session.** The upgrade forwards it as `X-Verified-Collab-Key`, the session keeps it, and the
  roster's `key` is that value whatever the `hello` claimed. The room then tells the session its own key in a
  `collab-key` frame sent to that socket alone, and the editor records its answers and reactions under it from then
  on. Before that (a document only Offline, or the moment before the room answers) the editor uses this
  browser's own key, as it always did.
- **A guest who signs in keeps their entries.** When a guest becomes an account, the index keeps the guest as an
  alias of the account, and every grant for the account names the collab keys of its aliases (`aliases`, at most 32;
  [one-explorer-contracts.md "Becoming an account"](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md#guests)). The upgrade forwards them as `X-Verified-Collab-Aliases`, the session keeps them, and the `collab-key`
  frame carries them beside the key. The room, the api and the editor read dots, responses and reactions under any of the person's keys
  as theirs: shown as theirs, theirs to take back (taking one back clears it under every key of theirs), kept or
  changed as theirs by a whole-tab write, and counted once. New entries go under the session's own key. Nothing
  stored is rewritten (owner, 2026-11-15, Work Tracker 678).
- **A session with no identity** (a link visitor whose guest handoff could not run) gets a random key the room mints
  for that socket. Nobody else can be handed it, so nobody can act under it; it lasts as long as the socket, so after
  a reconnect that visitor's earlier answers no longer read as theirs.
- **Nobody answers or reacts as someone else, at any level.** The room drops a dot or a response naming any key but
  the sender's own, an Editor's included, and stamps every reaction's `by` with the sender's key.
- **Whole-tab writes keep other people's entries.** A write that replaces a tab whole may change only the writer's
  own reactions, responses and dots. The writes are the editor's tab save and its delta save, an agent's changeset and
  its revert (the REST and MCP document updates and the CLI all write through changesets, and a revert is the
  nearest thing here to a version restore), and a document's re-commit, which is what an offline sync sends. For
  anyone else's entry, what is stored is the room ledger's latest on or off for that person when the ledger has one,
  and otherwise what the stored tab held. So another person's live answer the saver had (in the ledger, not saved
  yet) is kept, and one the saver made up, changed or took away is not.
  - **An agent answers as nobody.** A changeset made with a token may change no person's entry; a person's own revert
    may change theirs.
  - **The ledger is asked only where it matters.** Only when the write differs from the stored tab on someone else's
    entry does the api read the ledger, and then only the entries of those elements (and the tab's vote). A room that
    cannot answer keeps the stored entry, and that person's own next save puts theirs back.
  - **A clear still clears.** A new round on a card or a new vote empties the round for everyone, as it always did; a
    deleted element or comment takes its entries with it. A copy (a duplicate, a paste) carries no one's entries.
  - **A new document keeps only its creator's entries** (decided 2026-11-14, Work Tracker 817). Nobody else's entry
    exists there yet, so a create carrying a reaction, response or dot under another person's collab key could only
    be made up: it is dropped, as an agent's (a token's create keeps no one's). What a create keeps is the creator's
    own: under their collab key, or under a browser's own key, which is not a collab key's shape. A canvas made in
    Offline records its creator's entries under that browser's key (the editor has no collab key before the
    room answers), so a canvas taken offline and synced back keeps the answers and reactions it went offline with,
    and a browser key names no one, so keeping it shows nothing as anyone else's. A new tab in a stored document is
    locked like any write. livediagram alone has the whole-tab lock; the other products take this rule with it.
  - **Not tab state:** a live poll's answers live in the room alone ([Vote integrity](../012-collaboration/vote-integrity.md)),
    so no tab write reaches them.
- **Duplicates from old editors collapse.** An editor from before the collab key kept its browser's key, so its save
  could store a reaction under that key beside the same reaction under the person's derived one. Every whole-tab
  write keeps one: a reaction whose key is not a collab key's shape goes when the same comment holds the same emoji,
  under the same name, from a collab key. A browser-keyed reaction can no longer be taken back on its own (only the
  key that left it could, and nobody holds that any more), but reacting again with the same emoji folds it into the
  new one, and un-reacting then takes both away: two clicks, kept on purpose (decided 2026-11-14, Work Tracker 817).
  A one-click take-back would have to match the old reaction by its name alone, and a name is whatever a person
  typed, so anyone who took the same name could take away someone else's reaction.
- **Duplicate responses from old editors stay.** A response (a done check, an estimate, a temperature check, a quiz
  answer) carries only its key, its value and its time, no name, so nothing ties a browser-keyed response to the
  collab-keyed one beside it: collapsing them would mean guessing, and a wrong guess drops another person's answer.
  The two count as two until the card's next round clears them, and each person's own answer under their collab key
  is the one that reads as theirs (decided 2026-11-14, Work Tracker 817).
- **Answers and reactions left before this** were filed under each browser's own key. They still show and count,
  but no longer as yours; answering or reacting again records yours under the new key.
- **An editor from before this**, still open when it ships, keeps its browser's key. The room stamps its reactions
  with the server's key, so peers see them as its person's, but drops its dots and responses until it reloads, which
  the new-version prompt offers.

### Ids a Viewer sees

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

## Moving to three levels

- **Edit links stay Editor; view links stay Viewer, which now only looks.** A view link handed out before this
  change loses commenting, poll answers and the Q&A board (decided 2026-10-10): an owner who wants an audience to
  chime in issues a Participant link.
- **No old reader escalates.** Before the server can write a `participate` link, every reader of a stored level
  reads an unknown value as Viewer. An editor bundle from before this change reads a Participant link as Editor,
  shows editing controls, and the server refuses its first save; a reload fixes it.

## Telemetry

`Document·Shared` and `Document·Joined` take the type `Participate` beside `Edit` and `View`
([Telemetry](../017-telemetry/telemetry.md)).

## Later

**Status: Planned.** Not built yet; today API tokens carry the read-only flag and ownership is checked door by door.
Specified in the research:

- **Token levels**: API tokens carry view, participate or edit instead of the read-only flag.
- **Ownership powers** as a named set every door asks beside the level.
- **An answers route** so a token can take part without a socket.

## Domain language

**Participant** is this access level. The `participants` table and its records are a person's **display identity**
(name, colour); prose calls them that, never "participant" ([Domain language](../003-system-architecture/domain-language.md)).
