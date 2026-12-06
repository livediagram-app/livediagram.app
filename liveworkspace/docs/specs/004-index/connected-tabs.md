# Connected tabs

A **connected tab** is a tab in one item that stands for another item, in any app: a diagram's tab bar holds a tab
showing liveplanner's logo and the plan's name, and clicking it opens the plan. It lets a person jump from one part
of a project to another wherever each part lives. The person connecting chooses the role anyone opening it gets,
Editor unless they change it, and may connect both ways at once, so the other item gains a tab back.

Built in parts (Work Tracker #569). What each part brings is in the blueprint's
[Build order](blueprints/connected-tabs.md#build-order); until a part lands, what it describes is not reachable.

## Names

- The **host** is the item whose tab bar holds the connected tab; the **target** is the item it stands for. Host and
  target may be in the same app or different ones, never the same item.
- A **connection** is the index's record of one connected tab: its host and the host tab holding it, its target, and
  the share link made for it. Each has an id (`TabConnection.id`).
- The share link a connection makes is its **pass**: an ordinary share link on the target
  ([Sharing and access](one-explorer-contracts.md#sharing-and-access)), marked as the connection's.
- **Both ways**: two connections made together, one on each item, each the other's **pair**.

## What a connected tab is

A connected tab is a tab like any other in its host: it has a place in the order, it can sit in a tab folder, it can
be dragged, and it can be removed. It has no content of its own. It shows the target app's logo and the target's
name, which it follows, unless an Editor has given the tab a name of its own ([A tab's own name](#a-tabs-own-name)).

The host app keeps on the tab only what is not secret, `TabConnection = {id, app, itemId}`: which connection, and
which app and item it stands for (`packages/index-client` `connections.ts`). The pass's code is never kept in the
host. It lives on the index and is handed out, one open at a time, to someone who may read the tab. So a host's
exports, copies, offline copies, Community copies, agents' reads and every tab list carry no way into the target.

## Connecting

From an editor's start screen, **Connect File** (the start screen's sidebar's foot entry, pinned
to its very bottom under a hairline, apart from the categories; an app may draw its own entries above or below it in
the same foot group, in its row's look (liveplanner's Describe a Plan above, its Import below), and Connect File itself
stays as every app draws it; on a phone the last chip of the row; on one line, led by every
app's logo stacked, overlapping, where a row's icon goes, the host's too) lists the person's most recent items across every app
(the index's Recent, the host itself left out), each with its app's logo. Above the list:

- **Role**: the level the pass grants, Editor first and chosen, then Participant and Viewer. The role is picked
  before the file. No line shows under it; a screen reader hears what it means with the control: "Anyone who can open
  this <host kind> can edit the file you connect." A file whose app does not offer the chosen role (livehuddle has no
  Viewer) is listed but cannot be picked while it is chosen, saying so ("livehuddle has no Viewer role").
- **Connect both files**: off by default, with no line under it; a screen reader hears what it does, or
  why it cannot be turned on, with the switch. In a start panel drawn in its tab's theme, the switch takes the theme's
  colours on and off, as the panel's other switches do.
- **Find a file**: narrows the list by name as the person types.

One tap on an item connects it. The host gains a connected tab at the end of its tab bar, loose, and it becomes the
open tab at once, showing its page ready to open the file (below). The empty tab the start screen was on gives way to
it (one change, so undo brings that tab back), unless it is the item's only tab, so a tab added only to connect a file
leaves no blank tab behind. An item the host is already connected to is marked
Connected; a tap on it goes to that tab rather than making a second. When both ways was asked and the other file
could not be reached, a toast says so ("<name> could not be reached, so it has no tab back here."); the host's tab
stands.

The entry shows only where connecting can work: the person is signed in, the item is on the server (not an offline
item), and the session may change its tabs (an Editor's, not a tab-scoped link's, an embed's, a workbench's
or a Community visitor's). Elsewhere the sidebar has no such entry.

**From the tab bar.** An app may also offer **Connect a File** on its tab bar, right of Add tab, so connecting is one
press from anywhere rather than New Tab, then Connect File. It is the liveworkspace logo (the platform's prism, drawn
small, its light or dark look following the bar's) in a button the size of Add tab, its tooltip "Connect a File". It
shows on a desktop only, where the strip has room: on a phone or a narrow window it is gone and Connect File stays on
the start screen. It shows where the start screen's entry would, and only there. A press opens the same Connect list
(role, both ways, Find a file, Recent) in a centred dialog under the dialog hero header ([dialog-hero-header.md](dialog-hero-header.md): two files joined by a link, the title Connect File and its line), in every app, liveknowledge's sidebar Connect File too; a connection made there adds its tab at the end of the bar,
loose, and opens it, as from the start screen, with no empty tab to give way. Closing the dialog leaves nothing
behind. livediagram, liveplanner, livedocuments and livedesign offer it (Work Tracker 1374); livehuddle does not yet.

Who may connect:

- To add the tab, Editor on the whole host (its grant at `edit`, for every tab). A link limited to one tab never
  connects a file, not even into its own tab (owner, Work Tracker 1457), as the hidden entry above says.
- To make the pass, the right to manage the target's share links: its owner, or a joined member of its team. Items
  the person may not share are listed but cannot be picked, saying why ("Only its owner can share it").
- Both ways also needs the right to manage the host's share links, and Editor on the target (which managing gives).
  When the person lacks it, the switch is off and says why.

The index checks every one of these itself when the connection is made, from the person's token and the host's
grant, never from what the editor says it may do.

## A file made beside it

A template can offer a fitting file in another app to sit beside what it makes: livedocuments' Design Doc and Status
Report offer a liveplanner plan, since a design and a status report both describe work that a plan tracks (Work
Tracker 1281). An offer is only ever a choice: nothing is made in another app until the person presses it.

- **Where.** While the item holds a tab made from a template with an offer, its Connect File list shows one more row
  under the role and both-ways switches, under a **Suggested** heading, above Find a file: **Make a plan beside it**,
  the target app's logo on a tile with a small plus, and the line "New liveplanner Project Planner, connected to this
  <host kind>". It shows only while none of the item's tabs is connected to that app: one plan beside it is enough,
  and Connect File still lists any other. The rest of the list is unchanged.
- **Pressed**, one request makes the file and connects it (`POST /items/:id/beside`): the index makes a new item of
  the person's own through the target app's template door ([kits.md](kits.md) "The apps' door"), named
  "<host title> Plan" (capped as any title), from the offered template, in the host's folder when the host is the
  person's own in their My Work, else at the top of their My Work. It then connects that item to the host as
  Connecting does, at the role chosen above and both ways when the switch is on. The host's tab goes in and becomes
  the open tab, as for any connection. The row shows "Making" while it runs, and the rest of the list waits.
- **Who may.** As for connecting (Editor on the whole host, never a tab-scoped link, both ways only for who manages it), signed in: a guest cannot
  keep the file it would make. The person owns the new item, so they may always make its pass.
- **When it fails.** Nothing is made when the template door fails, and the row says "The plan could not be made just
  now. Try again." When the connection is refused (the host's or the plan's limits), the plan just made is deleted
  for good (an empty starter, made a moment ago) and the row says why, as a file's row does. When the host's tab add
  fails afterwards, the connection is taken back as for any connect, and the plan stays in the person's My Work.
- **Limits.** Each press makes an item, so it counts against the same per-person limit as starting a kit
  (`KIT_RUN_LIMITER`, 10 a minute, kits.md "Limits").
- **The catalogue.** The offers are data in `packages/index-client` (`BESIDE_OFFERS`), read by the editors (to show
  the row) and by the index (to make the file), and the index makes only these: today one, `plan`, liveplanner's
  `project-planner` named "Plan". A test in liveplanner checks the template exists, as for kits' parts.
- **Telemetry.** It is a connection: `Tab·Added·Connected` or `Tab·Added·ConnectedBoth`, as Connecting counts it.

A connection stands once its tab is in the host. The host app tells the index when it has put the tab in (it
**confirms** the connection), and the index's reverse write confirms the reverse once the target app answers. When the
editor's add fails after the index made the connection, the editor takes it back at once, and its pass goes with it.
A connection still unconfirmed an hour after it was made (the editor closed mid-add, say) is swept by the index with
its pass, so a pass never outlives a tab that never appeared.

## Both ways

Both ways makes the pair in one request: a pass on the target and the host's connected tab, and a pass on the host
and a connected tab at the end of the target's tab bar, at the same role. The index writes the target's tab through
the target app's internal door (below); people with the target open see it arrive. If that write fails, the reverse
connection and its pass are taken back and the person is told the other file could not be reached; the host's own
connection stands.

A pair is two connections: removing either tab leaves the other.

## Linked from a Send to

Every Send to picker offers to join the two files themselves, not only the thing sent (Work Tracker 1429; owner,
2026-11-24). A sent item links back to its exact place (its Sent From), but the source file and the destination file
know nothing of each other; **Connect as tabs** gives each a connected tab that opens the other, so a person moves
between them as wholes. The pickers that offer it: Send to Plan, Send to Diagram and Send to Knowledge Base (every app
that offers them, from the shared picker), Make Plan Cards (livediagram) and View As Diagram (liveplanner).

- **The option.** A switch row, "Connect as tabs", under the picker's destination, its line naming what it does. Once a
  destination is picked the picker asks the index how the two files stand (`GET /items/:source/linked-tabs`) and shows:
  - **Already connected** (each file has a tab for the other): a tick and "Connected as tabs", no switch, and the send
    adds no tab.
  - **Missing a tab** on a side the person may change: the switch, **on by default**, adding only what is missing.
  - **One way** (the person may change only one file's tabs): the switch, on, and its line says "Only <file> gets a
    tab: you can't change <other>'s tabs."
  - **Neither** file's tabs are the person's to change: the row, off and disabled, says why.
  - A destination still to be made (New Plan, New Diagram): on; the new file is the person's own.
- **After the send.** Only once the send has made its cards, diagram or section does the editor ask the index to link
  the files (`POST /items/:source/linked-tabs`). The new tabs arrive in every open editor of each file as a reverse
  tab does. A link that fails never undoes the send: a toast says the files were not connected; one made one way says
  which file got its tab.
- **Linked, not shared.** A linked connection makes no pass and widens nothing: each reader opens the other file with
  their own access (its owner, a member of its team, or a link they opened before). Someone who can read one file but
  not the other sees the tab, the other file's app and name, and in place of its preview a locked card, "You don't have
  access to <name>", with Request Access ([request access](request-access.md)); Open never appears for them, and no
  picture, address or code reaches them.
- **Who may.** A signed-in person, in person (and liveplanner's agents for their person, [below](#agents-and-the-cli)),
  who can read both files. Each file gets its tab only when the person may change its tabs: Editor on the whole file
  (its owner, a member of its team, or an Editor link they opened; never a tab-scoped link). The index checks both
  sides on every link, whatever the picker showed.
- **Never twice.** A file that already holds a connected tab to the other (made here, by Connect File, or by a Send to
  before) gets nothing more: sending again between the same two files reuses the connection.
- **Removing it.** Removing a linked tab from either file removes its pair from the other file too: the index takes
  both connections away and asks the other file's app to remove its tab (an internal door, with that app's key).
  Neither file is touched beyond that tab, and nothing that was sent (cards, sections, diagrams, their chips and Sent
  From) goes. A pair made with Connect File keeps its own rule: removing either tab leaves the other.
- **Limits.** Each linked tab counts towards its file's `CONNECTIONS_PER_ITEM`; a full file gets no tab and the toast
  says so.

## Opening

Clicking a connected tab asks the index for it with the host's grant. The index answers only when the grant is for
the connection's host, covers the tab holding it (a tab-scoped grant for another tab sees nothing) and did not come
through a public link (a Community post's). It answers the target's app, its current name and where to go:

- the target's own address when the reader reaches the target themselves (its owner, or a member of its team);
- else the pass's share address (`${site}${sharePath}<code>`, from `packages/sites`), which opens at the pass's role
  and asks for the target's share password when it has one, as any link does.

The address is always built by the index from the sites registry and the stored ids, never kept or taken as text, so
a connected tab can only ever lead to one of our apps. A target in another app opens in a new browser tab; one in the
same app opens in place. When the name the index answers differs from the tab's, an Editor's editor renames the tab
to match; a tab with a name of its own keeps it, and only the target's name it holds beside it changes.

A connected tab opens its file only when a person presses Open on its page, under the file's preview. Pressing the
tab itself only makes it the open tab: its page shows **ready**, with the preview and Open, and goes nowhere by
itself, so a person looks at the file's picture first and chooses to go. The same holds however else it becomes the
open tab (the editor loading on it, the tab just connected, a tab closed beside it, undo), so reloading a host whose
open tab is connected to the same app never sends the reader away in a loop.

A connected tab that opens nothing says why, in place of the target, with what can be done:

| Why                                                      | Shown                                                       |
| -------------------------------------------------------- | ----------------------------------------------------------- |
| The target just went, its host not told yet (moments)    | "This file is no longer there." Remove                      |
| Its pass was deleted (from the target's Share) or lapsed | "This connection's link was removed." Connect Again, Remove |
| The tab came with a copy, an export or an import         | "Connect this copy to <name>." Connect Again, Remove        |
| The host is offline (an offline item, or no network)     | "Connected files open when you are online."                 |
| A linked tab whose file the reader cannot open           | "You don't have access to <name>." Request Access           |

Connect Again makes a new connection to the same target in the same tab, under the same rules as connecting.

## How it looks

Every app draws the connected tab and the Connect list from one shared place (`packages/workbench`), so they look
and behave alike everywhere.

**The tab.** A tab like its neighbours, in the same shape and slots, led by the target app's logo (its Living Prism,
the size of a tab's padlock) before the name. A target in another app carries a small arrow after the name, saying
it opens in a new browser tab; one in the same app carries none. A tab that opens nothing carries a small amber dot
in place of the arrow, so a broken connection shows without opening it. Where the app lets an Editor rename it
([A tab's own name](#a-tabs-own-name)), a double-click on the open tab and its menu's Rename do so; elsewhere a
double-click does nothing. A screen reader hears "<name>, connected <app> file" (or "connected
file, needs attention"), and for a renamed tab the file's own name after it; pressing it opens nothing, so it never says where the file opens. It is dragged, foldered and selected like any tab (selecting it shows its page; the file opens from Open there), and its menu offers, as plain rows, Rename (where the
app offers it), Connect Again (only when it opens nothing), Organise in Tab Folder and, last under a hairline, Remove Tab; never Duplicate.

**The tab's page.** Opened, a connected tab shows one calm card in place of a canvas: the target's preview (the
same picture the Explorer shows of it, never more visible than the file), the target app's logo on its lower edge, then
the target's name and a line. Shown, the page asks the index once where the tab leads, as Open would but going
nowhere, and draws the picture its answer names; a file reached through the connection's link shows that link's
picture. While it is asked for, the picture's place shows a quiet placeholder; a file with no picture (empty, gone,
its link removed, the host offline, or the index out of reach) shows the logo alone, as before. A visitor whose share link lands on a connected tab is asked for their name first, as on any
tab, and sees the card once they have joined:

| State                                | Line                                         | Actions (an Editor)       |
| ------------------------------------ | -------------------------------------------- | ------------------------- |
| Ready (not yet opened)               | "A connected <app> file."                    | Open (everyone)           |
| Opening                              | "Opening <name> in <app>…", the logo turning | none                      |
| Opened in a new tab (another app)    | "<name> is open in a new tab."               | Open Again                |
| Opened in place (the same app)       | the target itself; no card                   | none                      |
| The target just went, host not told  | "This file is no longer there."              | Remove Tab                |
| Its pass deleted or lapsed           | "This connection's link was removed."        | Connect Again, Remove Tab |
| A copy's, an export's or an import's | "Connect this copy to <name>."               | Connect Again, Remove Tab |
| Offline                              | "Connected files open when you are online."  | none                      |
| Anything else (the network, limits)  | "<name> could not be opened just now."       | Try Again                 |

A connected tab holds no content: its page stands where the canvas would be, so nothing is drawn, typed or pasted
onto it (the editor blocks every edit on it, as on a locked tab), and the empty tab's start screen never shows on it.

Open Again exists because a browser may block a new tab it did not see a click make. A Participant or Viewer sees the
same card without Remove Tab or Connect Again (Remove Tab takes the tab away and never touches the file), and is
told "Ask an editor to connect it again" where only an editor can mend it; Open Again and Try Again are everyone's.

**The Connect list.** On the start screen's Connect File, in the start panel's own colours: the title,
the role as a three-way switch, the both-ways switch (each with no line under it; its words, "The file you connect gets
a tab back to this <host kind>." when allowed, else why not, are the switch's description for a screen reader), Find a file, then Recent, one row per file: its app's logo on a tile, its
name, and its app and when it was last opened. A row is pressed once to connect. While it connects it shows a spinner
and the rest wait; a row already connected says Connected and goes to its tab; a row that cannot be picked is dimmed
and says why; a failure says why on the row, in words ("This file has too many links already."), and leaves the list
as it was. Loading shows quiet placeholder rows; nothing recent says so with a way to the Explorer; a failed load says
so with Try Again.

**Always the newest names** (Work Tracker 1460). The list is never one read at page load: each opening (the start
screen's Connect File, the tab bar's Connect a File, liveknowledge's sidebar Connect File) reads Recent from the index
afresh, and so does the page coming back into view while the list shows (a file renamed in another tab, then back
here). The rows on screen stay while that read is on its way and when it fails; only an opening shows the placeholder
rows. Every other list that picks a file does the same: Embed File's Recent and Find a File
([live-embeds.md](live-embeds.md)), a link's files in Element Resources, Send to Diagram, Send to Plan, Send to
Knowledgebase and Link a Sheet. So a rename made anywhere shows the next time the list opens or is looked at again,
with no reload.

## A tab's own name

An app may let an Editor name a connected tab as any tab (livediagram, liveplanner, livedocuments and livedesign do, Work Tracker 1374): its menu's **Rename**,
or a double-click on the open tab, opens the tab's name field in place. The name is this host's label for the tab and
nothing more: the target keeps its own name, and nothing is written to it.

- **Kept on the host's tab.** The tab's `name` is the label, so every place that shows the host's tabs (the tab bar,
  its folders, search, agents' reads, the Drive file) shows it. Beside it the tab keeps `targetName`, the target's name
  as last seen, in its body. A tab with no `targetName` has no name of its own and follows the target as before. Each host's tab summaries carry `targetName` beside
  `connection`, read out of a connected tab's body where the outline is built (no column of its own), so a renamed tab
  names its file from the first paint, before its body loads.
- **Following.** An open's answered name (and Connect Again's) goes to `targetName` on a renamed tab, never to its
  name; on any other tab it goes to the name, as before.
- **The file's name on show.** Pointing at a renamed connected tab shows "Connected to <targetName>"; a screen reader
  hears it after the tab's phrase. Its page's card names the target by `targetName`, the file it opens.
- **Back to the file's name.** Renaming the tab to nothing, or to the target's own name, drops `targetName`: the tab
  takes the target's name and follows it again.
- **Who may.** Whoever may change the host's tabs (an Editor's session, not a tab-scoped link's, an embed's or a
  workbench's), as for any rename. A tab-scoped link's save keeps both the stored name and `targetName`, and its room
  patch of either is refused.
- **Syncing.** It is a tab edit like any rename: saved with the tab, sent to everyone with the host open, kept by an
  Offline copy, undone by Undo.

## Embedding it live

A connected tab only goes to its file. To show the file live, read-only, inside the host, an Editor places a
[live embed](live-embeds.md) with Embed File, which lists the host's connected files first. Embed File asks the role
as this list does and, for a file the person may share that is not yet connected, connects it one way at that role
(a connected tab like any other, made through the same door) before embedding it (Work Tracker 1375). A live embed
never uses the connection's pass: each reader sees the file with their own access, or its snapshot; the tab is the
way in for the rest.

## Removing

Removing a connected tab (its tab menu's Remove, the same as any tab) removes the tab and nothing of the target. The
host app tells the index once the tab has left the host, however it left (the editor, an agent, an offline copy
syncing, an undo that never came back), and the index deletes the connection and its pass: everyone it let in is
sent away from the target as with any deleted link. The telling goes through the host's outbox, written with the
delete itself, so an index out of reach then is told later, with the outbox's retries (Work Tracker #618). It names
the connection's own id and the tab, so a later connection made in the same tab (Connect Again) is never the one
removed. Undoing the removal brings the tab back without its pass; it
offers Connect Again.

Moving the host to the Trash keeps its connections; purging it deletes them and their passes. Moving the target to
the Trash takes its tab out of every host ([When the file goes to the Trash](#when-the-file-goes-to-the-trash)).

Undoing a removal never restores access (Work Tracker #572): a grace period before the pass goes would leave a live
share link nobody can see. The tab comes back offering Connect Again. Reverting the host to a snapshot that held the
tab does the same: the tab comes back connected, never as an empty tab, and offers Connect Again
([snapshots.md "Revert"](../014-snapshots/snapshots.md#revert)).

A pass can also be deleted from the target's Share dialog, where it is listed as "Connected from <host>" (the host
app's logo and the host's title, on the pass under its link): the connected tab then offers Connect Again.

## When the file goes to the Trash

A connected tab follows its file in and out of the Trash, in every host, both ways and in every app (Work Tracker
1599; owner, 2026-12-06): deleting a file never leaves a dead tab to clean up by hand, in place after place.

- **Into the Trash.** Moving the target to the Trash (Delete in any Explorer or editor, a Space made by Call whose
  call ended) takes its connected tab out of every item it was connected to, at once; an empty item tidied away by
  the daily clean-up takes it out at the next sweep (below). Everyone
  with a host open sees the tab go, as when someone removes a tab. The connection and its pass stay on the index,
  unused while the file is in the Trash (a file in the Trash opens for no one). A host whose open tab it was lands on
  its first tab, as when anyone removes the open tab: never a blank view, and nothing opens by itself, so no reload
  loops. A host whose only tab it was is given an empty tab first (named as any first tab, "Tab 1"), so it is never
  left with none.
- **Back out of the Trash.** Restoring the target puts its connected tab back in every host still holding its
  connection, at the end of the tab bar, loose, named after the file, still connected: no Connect Again. It opens as
  before: through its pass, if the pass is still there, else offering Connect Again. A restore never makes a pass or
  widens one (#572): a pass deleted while the file was in the Trash stays deleted. A host that has since reached its
  50 connected tabs cannot take the tab back: that connection and its pass are deleted, which only takes access away.
  The tab's place, folder and own name are not kept: it comes back as a newly connected tab does.
- **Purged.** Purging the target (Delete Forever, Empty Trash, or its Trash days running out: 7 on Free, 30 on Pro)
  deletes its connections and their passes for good; a tab still in a host (one purged straight from where it lived)
  is removed from it, as the Trash would have done.
- **The other way round.** The rule is the file's, not the side's: when the host goes to the Trash its own connected
  tabs stay in it, and its tab in every item it is connected to (a both-ways pair's tab back, a linked tab) goes and
  comes back with it, as above.
- **Who sees it.** No one: the tab is gone from the host while its file is in the Trash, for every role alike (Editor,
  Participant and Viewer, a tab-scoped link, a Community visitor). Whoever may move the target to the Trash or restore
  it (its owner, or its team's) takes the tab out or puts it back; no host's role is asked, as for any tab the index
  writes (the reverse tab).
- **Out of reach.** The index tells each host's app when the file moves. A host app out of reach then, and every
  connected tab left over from before this rule (a tab saying "This file is no longer there"), is caught up by the
  index's sweep every 15 minutes, which retries until the host's app answers. A host open offline hears it with the
  rest of the item's changes once it is back online. Until a host is told, its tab says "This file is no longer there."
  with Remove, as before.

## Telemetry

Each editor counts, under its own app, through the shared workbench code: `Tab·Added·Connected` (a file connected one
way), `Tab·Added·ConnectedBoth` (both ways asked), `Tab·Added·ConnectedAgain` (Connect Again) and
`Tab·Opened·Connected` (a person opened a connected tab). Connect as tabs counts `Tab·Added·ConnectedBoth` when both files got a tab and
`Tab·Added·Connected` when one did. Never a name, an id or an app: the question is whether
people connect files and follow them. An app that offers the tab bar's Connect a File or a tab's own name counts them
itself: `Tab·Opened·ConnectButton` (the button pressed), `Tab·Changed·ConnectedName` (a connected tab given a name of
its own) and `Tab·Changed·ConnectedNameReset` (renamed back to following its file). The automatic follow counts nothing.

## Security

- **The pass widens who reaches the target, on purpose.** Anyone who can open the connected tab in the host,
  whatever their role there (a Viewer included), gets the pass's role on the target. The role picker says so in
  words, and the default is Editor because the person asked for that. Only someone who may already share the target
  can make a pass to it.
- **The code stays on the index.** It is handed to a reader of the host per open, with `Cache-Control: no-store`, and
  never written into the host's content, its exports, its copies, its Community post, an agent's read or a connection's message.
  A public (Community) link's grant opens no connection; a tab-scoped grant opens only a connection in its tab.
- **Copies carry nothing.** A tab copied into another item keeps `{id, app, itemId}`, and the index refuses that id
  anywhere but its own host and tab. A tab forged by hand (an edited export, say) holds ids that open nothing, and
  its address is built from the registry, so it cannot lead elsewhere. A copy through a Community link keeps no
  connection, and a Community visitor reads none: a stranger is told of no other item.
- **A connected tab stays in its host.** It is never shared into another item (a tab shared between items), and a
  tab of content is never turned into one: only a new tab, or one already connected (Connect Again), takes a
  connection.
- **The cross-app write is narrow.** The only write into another app's item is the reverse tab: the index calls the
  target app's internal door with that app's own key (`INDEX_KEY`, as for revocations), carrying one connected tab and
  nothing else. The app appends it at the end of the tab bar, never replaces or edits an existing tab, refuses a
  malformed connection, does nothing a second time for the same connection id, and refuses past
  `CONNECTIONS_PER_ITEM`. The index makes that call only after checking the person may manage the host's links and
  edit the target, in the same request; the tab's name is the host's title as the index has it, not the browser's.
- **Removing only takes access away.** Anyone who may edit the host may remove its connected tab, which deletes a
  pass on a target they may not own. That narrows who reaches the target and never widens it; the target's History
  shows it as `unshared`.
- **Passes are links.** They count towards the target's `SHARE_LINKS_PER_ITEM`, are rate limited, closed by its
  share password, never expire unless changed in Share, and are listed in its Share dialog, so its owner sees and can
  end every way in.
- **A linked tab shares nothing.** A connection made by Connect as tabs has no pass: its open door answers a reader
  only with the access they already hold (`403 connection_locked` otherwise, naming nothing new), so it never lets
  anyone into the other file. Its cross-app writes are the reverse tab's (adding) and its removal (taking that tab
  away again), each through the app's internal door with the app's own key.
- **Opens are limited.** The open door is rate limited per caller, and a connection id is random, so ids cannot be
  walked.

## Limits

- At most `CONNECTIONS_PER_ITEM` (50) connected tabs in one host; past it, `409 connection_limit`.
- An item cannot be connected to itself (`400 connection_self`).
- A role the target's app does not offer is `400 level_not_offered`, as for any link.

## Agents and the CLI

Agents and the CLI read connected tabs (their app and name, never a code) and cannot make them: making a connection
mints a share link, which an agent does through Share, on purpose. The one exception mints nothing: liveplanner's
`change_items` add with `sentFrom` may ask `connectTabs: true`, and the index links the source and the plan as tabs for
the token's person, under [Linked from a Send to](#linked-from-a-send-to)'s rules (their own read on both, their own
Editor access for each tab). The index refuses an app acting for a person (an
API token's, the Drive mirror, the data export) at both the make and the open door. Only two writes put a new `connection` on a tab: the
editor's add after the index made the connection, and the index's reverse write. A copy, the Drive file and an
editor's create (an Offline Mode sync) carry the one a tab already had. An agent's or the API's tab write (a
changeset, a token's create) keeps none, and a well-formed one is read as exactly `{id, app, itemId}`, anything else
in it dropped.
