# Calls from other apps

Status: **built** (Work Tracker 1367). livehuddle is the meeting room for every app: **Start a Call Here** on a
diagram, a plan, a document, a design or a knowledgebase opens a livehuddle call about it in a new browser tab
([Start a Call Here](../../../../liveworkspace/docs/specs/004-index/item-calls.md), the platform's spec: starting,
joining, invites, Meetings and the rules). This file says what livehuddle does with such a call: the Space it is, what
the call shows, and the Wrap Up.

## The Space

A call is an ordinary Space, made from the **Document Room** template (Work Tracker 1427, [Document
Room](virtual-office-template.md#document-room): chairs facing a big wall screen, one room, so everyone in it hears
everyone) by the index as the host's, named "<item title> Call", with a Participant link that lets the item's readers
in. **The item is already on its Screen**: the index asks the template door for the Space with `screen: {app, itemId,
name}`, and every Screen of the new Space keeps that file (`liveItem`, `liveName`), so the file is on the wall for
everyone who walks in, each with their own access ([A file on the
Screen](../009-elements/screen-and-room-sign.md#a-file-on-the-screen)). A Space is never a file a Screen shows: a
`screen` naming livehuddle is ignored. A call in someone's [Calls
Space](../../../../liveworkspace/docs/specs/004-index/item-calls.md#your-calls-space) changes nothing in that Space,
its Screens included, as before; an Editor there can choose the file in Show on the Screen. Its
audio, video and screen share are livehuddle's own calls ([Proximity audio](proximity-audio.md), [Video and screen
bubbles](video-and-screen-bubbles.md)): no second video stack. Presenting the item is the Screen; screen share stays for anything else. Everything a Space
offers works in it, and its minutes are the host's as any Space's ([Call Minutes](call-minutes.md)).

**A Space made for a call is deleted when the call ends** (Work Tracker 1445, the platform's [When a call
ends](../../../../liveworkspace/docs/specs/004-index/item-calls.md#when-a-call-ends)). The index marks it made by
Call on the call's record when it makes it, and once the call has been live and stood empty for two minutes, moves the
Space to its host's Trash within the quarter hour, as an Explorer Delete would. Anything drawn on its walls and floors
goes with it; the summary and the actions are already on the item's Meetings, in their knowledgebase and plan.
Someone back in the Space before then keeps the call going. A Calls Space, any Space the index did not make for the
call, and a Space made by Call that its host renamed, moved, archived, chose as their Calls Space or restored from the
Trash are never deleted. livehuddle itself deletes nothing: the room only tells the index who is in it, as below.

**A call in a Calls Space ends and leaves the Space as it was** (Work Tracker 1544, the platform's [Your Calls
Space](../../../../liveworkspace/docs/specs/004-index/item-calls.md#your-calls-space) "When a call there ends"): by
itself, once it has been live and stood empty for two minutes, or at once with **End Call** (below). Either way the
index lets go of the Space, the room drops the call's id, and every open session reads the call again and finds none:
the item's card goes and the Space is a plain Space, everyone still in it. A later call from another item takes the
Space over the same way: everyone in it sees only the new item.

The room keeps the call's id once the index marks it (the internal door `POST /api/internal/items/:id/call`), and from
then on tells the index who is in it, a count and their presence names, at most every 1.5 seconds of changes
(`PUT /app/items/:id/call-people`). A Space that is not a call says nothing. The index clears the mark through the same
door when a call ends there; a room whose count the index answers with "no call here" drops its mark too, so a stale
one goes the first time someone comes in. Marking and clearing both tell every open session to read the call again.

## What the call shows

The corner card at the top right leads with **the item**: its app's logo and its name, at most 22 characters before an
ellipsis, as one button, **Open Item**, which brings the item's tab back to the front (the tab it was started or joined
from), or opens the item in a new tab when that tab is gone. Its hover card reads "This call is about <item> in
<app>. Open Item takes you back to it." Then:

- **Invite** (an account who reaches the item, at Participant or above in the Space; a Viewer of the Space sees no
  Invite, Work Tracker 1458): a centred dialog listing the people who reach the whole item, the
  team's members first, each a check row, at most 10 picked; **Send Invites** sends an Inbox row to each picked
  (the platform's "Invites"), and a toast says "Invited 2 people".
- **Wrap Up** (the host alone): opens the Wrap Up dialog below.
- **End Call** (a call in a Calls Space, for the host or an Editor of the Space with an account): asks first, in the
  one confirm dialog, "End the call about <item>?" with "Everyone stays in this Space. The call ends for everyone and
  is kept in the item's Meetings. Wrap Up first to send its summary." and **End Call** / Cancel. Confirmed, the call
  ends (above), a toast says "Call ended", and the card goes for everyone. A failure says "Couldn't end the call. Try
  again." and leaves it. A Space made by Call has no End Call: its call ends when everyone leaves.

On joining, everyone sees one toast: "This call is about <item>. It isn't recorded." once a session for each call, so
a later call in the same Space says its own item. livehuddle records nothing.

## Wrap Up

A dialog centred on screen (a bottom sheet on a phone), with the hero header (art `meeting`), titled **Wrap Up** with
the line "Send the summary and the actions where they belong." Two parts (its third, **Send Actions to Plan**, went
with the sticky notes it sent, 2026-11-27: [The Write category](../002-project-scope/not-in-livehuddle.md#the-write-category)):

1. **Summary**: a text area holding, to start with, the facts and the notes:
   ```
   Call about <item> (<app>), <date> at <time>, <minutes> minutes.
   With: Ana, Bo, Cy.

   Notes:
   - <each note pinned on the Space's Notice Boards: the boards in reading order, each board's notes in its order,
     a note's title or else its words, first line>
   ```
   **Write With AI** (an account, under Ask AI's key rules: the host's key, their team's, or built-in AI's daily
   allowance; [Ask AI](../../../../liveworkspace/docs/specs/020-ask/ask.md)) asks for a summary of the notes, "What was
   decided, the actions with who owns them, and the questions still open", and puts its answer in the text area,
   under the facts, its citations taken out. While it writes, the button reads **Writing…** and the text area is
   read-only; a failure shows its words under the text area and leaves the text as it was. The text stays editable.
2. **Send To**: a knowledgebase, picked from a list of the knowledgebases the host can edit (most recent first), starting on
   the default the index offers (the one connected to the item, else the newest of the item's team). **Send Summary**
   writes the page, "<item title> Call, <date>", and shows **Open Page** in its place once it is written.

The dialog closes on **Done**, Escape or the close button; nothing is lost by closing it, and Wrap Up opens it again.

## Who sees what

| Role                                    | The item and Open Item | Invite | Wrap Up | End Call (a Calls Space) |
| --------------------------------------- | ---------------------- | ------ | ------- | ------------------------ |
| The host (an Editor of their own Space) | Yes                    | Yes    | Yes     | Yes                      |
| An Editor of the Space (an account)     | Yes                    | Yes    | No      | Yes                      |
| A Participant (an account)              | Yes                    | Yes    | No      | No                       |
| A Viewer of the Space (an account)      | Yes                    | No     | No      | No                       |
| A guest                                 | Yes                    | No     | No      | No                       |

A Space that is no call, or one opened Offline, in an embed or through the Community, shows none of it.

## Telemetry

`UI·Opened·CallItem` (Open Item), `UI·Created·CallInvite` (invites sent), `UI·Used·CallSummaryAi` (Write With AI),
`UI·Created·CallSummary` (a summary written), `UI·Ended·ItemCall` (End Call). Charted in the Calls stack (the platform's "Telemetry").
