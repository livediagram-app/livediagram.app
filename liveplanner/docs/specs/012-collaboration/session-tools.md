# Session tools (timer + voting)

Live **session tools** that make a shared board interactive: a per-tab **timer** and per-tab
**dot-voting** (on a Plan board, cast on its cards), both synced to every participant in real time.

A **Session tab** is something else: a tab kind that works through a queue of cards ([Session tabs](../026-plan/session-tabs.md)). Its state is `Tab.session` (`session-tab.ts`); these tools are `Tab.timer` and `Tab.vote` (`session.ts`), and they stay on every tab, a Session tab's included.

## Why they need no new infrastructure

Both tools store their state as optional **`Tab` fields**: `tab.timer` and
`tab.vote` (`packages/project/src/tab-type.ts`, helpers in `session.ts`). That
means they ride the **existing tab-sync pipeline** with zero realtime / API
changes: a control mutates the tab via `commitTabs` → autosave (`useAutosave`,
600 ms debounce) `PUT`s the tab to the plan's store → the `{kind:'tab'}` RoomOp broadcasts it
to peers (`useRoomConnection` merges it). So **late-joiners and reloads see
current state for free**, and persistence is automatic.

`commitTabs` does **not** push undo history; starting a timer or placing a dot
isn't undoable.

**One exception, learned the hard way: dots needed their own op.** Everything
above holds for the timer and for a vote's lifecycle, which have a single
writer. It did not hold for `vote.votes`, which every participant writes at
once; see "Casting a dot" below.

## Roles

The realtime room already **drops view-role mutations** ([API app](../015-api/api.md)). So every
control + every dot cast is naturally **edit-role only**: whoever runs the session and the
participants share an edit link; **view-role visitors watch** the timer and
live counts but can't control or vote. No extra gating code.

## Starting one from the canvas

Both tools can also be started by a [Session button](session-button.md), a canvas element carrying "5 minute timer" or "vote, 3 dots each", so a board can carry its own session instead of relying on whoever built it. It presses through the same entry points described below, so every rule here still applies, the edit-role gate included.

## The session panes

Each tool has a purpose-built pane (`components/panels/session-studio/`: `TimerPane`, `VotePane`),
described under its section below. A pane shows the tool's **set-up** while it is idle and its **live** controls once it
runs. The panes open from the [Session strip](#the-session-strip) in the bottom bar, one popover per
tool. The tab menu (the tab's ⋯ and the canvas right-click menu) has **no** session tools: each tool
has its own button on the strip.

## One UI per tool, in three places

A session tool's controls are ONE component, rendered in the Session strip's
popover, in the element's `…` quick menu, and in that element's right-click
**Session** category. Three separate implementations of the same question would drift: different controls and
different wording.

The bodies are CONTROLLED (`TimerSetupBody`, `VoteSetupBody`), which is what lets one component serve both jobs: in the
strip's popover the value is local state and means "what I am about to start"; on an
element it is the element's stored config, so setting it configures the button
AND the Start button runs it now with that value. One number doing both, so no
mode flag is needed.

The element menus read the session verbs off `EditorContext` rather than taking
them as props, because threading them would mean new props on `Canvas` and
every element face, and the faces are memoised so a canvas of a hundred
elements does not re-render on unrelated state. That is safe because of WHERE
the bodies mount: `ElementEllipsisMenu` invokes its children only while the
popover is open, so nothing subscribes until somebody asks to see it.

The element popover matches the strip popover's pane width (`w-72`), so a pane's controls wrap the
same in both surfaces.

## Timer

`tab.timer: { mode: 'countdown' | 'stopwatch'; running; durationMs?; anchorAt?; frozenMs?; startedAt? }`.

`startedAt` is the instant the run was started, minted by `startTimer` (which
returns it) and carried unchanged through pause, resume and extend; Reset and a
length change from the Timer menu start a new run without it.

- Controlled from the [Session strip](#the-session-strip)'s **Timer** button. Countdown and Stopwatch are one **Timer** tool with a
  mode switch, since a tab runs one timer (the telemetry types stay
  `CountdownTimer` / `StopwatchTimer`). A countdown's length is set on the
  **dial**: drag the handle round (one lap = an hour, the wedge IS the time),
  tap a preset (1 / 3 / 5 / 10 / 15 / 30 min), or step a minute with − / +,
  up to `TIMER_MINUTES_RANGE.max` (2 hours; a length past one lap draws an
  outer lap ring). The dial is a `role="slider"` and takes arrow keys (±1),
  Page Up/Down (±5), Home / End. Dragging past twelve **sticks at the pin**
  rather than wrapping 59 → 1 (`dialDragMinutes`). A press elsewhere on the dial jumps to that time; a press
  on the handle (within two minutes of it, round the dial) takes hold of it where it is (`dialPressGrabsHandle`),
  so grabbing a 1-minute handle a hair left of twelve never reads as a full lap. Running, the same dial is
  the readout: the wedge drains toward twelve, turning amber in the last
  minute and red at zero; a stopwatch sweeps a ring once a minute. Under it
  sit round transport buttons, **Reset / Pause|Resume / End** (and **Again**
  once a countdown hits zero, which restarts it at its length), plus
  **+30s / +1 min / +5 min** on a countdown (`extendTimer`: the end instant
  and the length grow together, so the wedge stays a true fraction instead of
  jumping back to full; telemetry `Changed TimerExtended`).
- **One timer per tab**: `tab.timer` is a single value. While one exists the
  Timer pane shows it instead of the set-up, so there is no way to start a
  second one by accident; ending it returns to the set-up.
- Clients tick **locally off an absolute wall-clock anchor** (`anchorAt` =
  countdown end-time or stopwatch start instant), so there is **no per-second
  network chatter**: every client computes the same value via the pure
  `timerDisplayMs(timer, now)`. Pausing freezes the value into `frozenMs`;
  resuming re-anchors. Minor cross-client clock skew is acceptable for a
  workshop timer (out of scope: a server-authoritative clock).
- The running timer is the **Timer button** of the [Session strip](#the-session-strip) in the
  bottom-right cluster. The button shows the live clock, ticking ~4×/sec while running, with the
  countdown's drain behind it, and it flashes when a countdown hits 0:00. Pressing it opens the
  live Timer pane as a popover above it: the dial, the +30s / +1 min / +5 min extensions and
  Reset / Pause or Resume / End. View-role visitors get the dial alone. There is no timer band at the top of the canvas.

## Voting (dot-voting)

`tab.vote: { active; revealed; votesPerPerson; votes: Record<elementId, participantId[]> }`,
with one participant id per dot, so stacking N dots on one element is N entries.

### Voting on Plan cards

Plan has no voting of its own: a vote on a tab with Plan boards is this vote, cast on **cards**
(docs/specs/026-plan/items.md "Votes").

- **What takes dots**: the cards the tab's boards show (each board's own cards, as it draws them), and Plan card
  elements, each voting on its card. A card's dots are keyed `item:<itemId>` in `votes` (`itemVoteKey`), so a
  card shown on two boards, or as a card element too, is one card with one count. Plan board and Plan view
  elements take no dots themselves (`isVotable`), so a board stays workable through a vote. A card face down
  under **Hide writing** takes no dots until its board shows it.
- **On the card**: the same stepper as an element's (cast, take back, the count as privacy allows), in the card's
  corner; the card keeps working otherwise (open, drag). The Vote panel and the results walkthrough name a card
  by its title and number.
- **The tally stays**: when the host **ends** the vote, each card's dots are added to the card's stored votes
  (`votes`, per voter, as pseudonymous person ids), in one write by the host's editor; Top Voted, sorting and the
  card's ▲ count read it afterwards. Revealing does not write; clearing a vote that never ended writes nothing.
  Undo does not take a tally back.
- **Count In**: when the tab's card types offer more than one Votes field (item-types.md "Comments and Votes
  fields"), the Vote set-up lists them (the built-in **Votes** first, the default) and the tally lands in the
  one picked (`voteField` on the vote, sent as `field` with the tally). A card whose type lacks it takes its
  dots in the built-in Votes.

### Casting a dot: the one thing that is not plain tab state

A dot travels as its own room op, `{ kind: 'vote', tabId, elementId, voter, delta: 1 | -1 }`,
sent the instant it is cast. Everything else about a vote rides the ordinary
tab-sync pipeline described above; this one field cannot, and the reason is
worth keeping because it is easy to re-introduce.

`votes` is a single map that **every participant writes at the same time**, and
tab meta travelled between peers as a whole-object patch: `{ ...tab, ...patch }`
on receipt, replacing the field. So a peer's patch, built from a snapshot taken
before your dot arrived, silently erased it. The window was the full 600 ms
autosave debounce, because dots waited for the autosave like any other tab
change. A retro with six voters and six dots each lost votes and saw dots
retract on their own; with that many people casting at once, collisions were
close to certain.

It also drifted the budget. `votesSpentBy` counts your remaining dots out of
that same map, so a clobber did not just lose a dot; it handed it back as
spendable, and a stale snapshot restoring a retracted dot took one away.

The fix carries the **change**, not the state, so concurrent dots commute: every
peer applies both in whatever order they land and converges on the same map
(`applyVoteDelta`, `packages/project/src/session.ts`). It is the same move
[Realtime conflict resolution](realtime-conflict-resolution.md) made for elements, on the one
field where concurrent writers are the whole point rather than the exception.

Two rules keep it honest:

- **`votes` changing ALONE is dots**, and is withheld from the tab-meta patch
  (`voteChangeIsDotsOnly`). Shipping it there as well would put the clobber
  straight back.
- **`votes` changing alongside any other vote field is a lifecycle event**:
  start, end, reveal, clear, or stepping the results walkthrough. Those are the
  host's alone, so there is exactly one writer, and the whole object still
  travels as a patch (which is also how a start or a clear resets the map).

`vote` is a MUTATION op: it gets a seq, lands in the catch-up log so a
reconnecting peer replays the dots it missed, and is refused from a view-role
sender, matching the fact that casting already requires edit rights.

`applyVoteDelta` deliberately does **not** check the budget. Whether somebody
_may_ cast is a rule enforced where the press happens; a dot a peer has already
cast is a fact, and refusing to apply it would leave that peer's screen
disagreeing with the room forever.

**Dots are keyed by the collab key** ([Collaboration race hardening](collab-race-hardening.md)), `participantKey`, not the
owner id: the owner id is a guest's credential, and a dot op broadcasts its
voter to every socket. The budget and the host (`startedBy`) use it too.

**A vote has a round** ([Collaboration race hardening](collab-race-hardening.md)). `TabVote.round` is a random id minted at
Start, and every `vote` op carries it. A receiver drops a dot whose round is
not the open vote's, or that arrives when no vote is open, so a dot cast just
before End or before a new Start cannot land in the wrong round. Within one
round the map moves ONLY by deltas: a tab-meta patch or whole-tab op whose
vote has the same round (End, Reveal, stepping the walkthrough) takes the
other fields and keeps the receiver's `votes` (`mergeIncomingVote`). Only a
new round or a clear replaces the map. Before the round, a lifecycle patch
carried the host's map as of their save and erased every dot still in
flight, and each participant's first save after Start re-sent the whole map.
A vote persisted before the round shipped has none and keeps the old
behaviour.

Residual, stated plainly: two clients still autosave the whole tab, so a save
that lands before an op is applied can persist a map missing a dot. They
converge within a round-trip and the next save writes the converged map, so
this is a much smaller window than the one it replaces rather than none at all.
Ending a vote persists the host's final state. Server-side merge of the map is
[Collaboration race hardening](collab-race-hardening.md) phase 3.

- Controlled from the [Session strip](#the-session-strip)'s **Vote** button: the dot budget is picked as a **row of dots** (tap the fifth for
  five each, `VOTE_DOTS_RANGE` 1-10, the same range as the Session button),
  a **Dots per item** choice (**Any number**, the default and classic
  stacking, or **One each**, which caps each participant at one dot per
  element so the budget becomes "pick your top N"; hidden when the budget
  is one dot, and stored as `TabVote.onePerElement`, absent = stacking),
  the privacy switches are cards that say what the room will not see, then
  **Start vote** → **End vote** → **Show results** → **Clear vote**. Running,
  the pane shows a three-step track (Voting · Ended · Results), live counts of
  dots placed and distinct voters, the rules in force as chips, and ONE
  primary button for the next step (Clear vote stays available as a
  secondary until results are shown).
- **Votable targets** (`isVotable`): shapes, sticky notes, and images, **not**
  the `frame` shape (a section backdrop) and not text / freehand / table /
  arrow / annotation. Nor the controls: the Behaviour elements and the
  collaboration panels (temperature, decision, comment and action panels), whose own presses answer them, so a dot would give
  one tap two meanings.
  Nor the readouts (stat row, pie, bar and line charts, Sankey, progress bar and
  ring, legend, diagram key) or a checklist: a readout shows what the board says
  and a checklist is a to-do list, like the action panel, so neither is an idea
  to rank. A template's numbers and checklists can then sit on the Stickies layer
  (usable when the board is locked) without picking up a stepper.
- **Casting**: while `vote.active`, pressing a votable element places one of
  your dots (`BoxedElementView` intercepts the pointer-down before
  select/drag); your budget (`votesPerPerson`), and the one-per-item rule when it is on, are enforced by `canCastVote`, the one check the cast handler and the stepper's plus both read.
  Non-votable elements still select normally so the canvas stays editable.
  Counts are **live**. While casting is open, every votable element carries a
  **stepper** (minus, the count, plus) reading `0` before anything lands.
  Plus casts one of your dots, minus retracts one. It replaced a bare
  click-to-retract count that only appeared once an element already had a
  dot, which made the first dot on a canvas an act of faith: nothing on
  screen said an element was a target or how to add to it. Minus is
  disabled at zero and plus once your budget is spent (or, on a one-per-item vote, once you have a dot on that element), rather than
  hidden, so the row's width (and so the plus's position) never shifts
  under the pointer mid-vote. The stepper sits INSIDE the element's
  bottom-right corner (clearance from the edge, and from a neighbour's
  stepper on a packed canvas) and stops its own pointer events so a minus
  can't bubble into the element-body cast and re-add what it just removed.
  Its fill is **opaque in both modes**, brand-tinted once it holds your dots: it is drawn on the element, and a
  sticky note stays pale on a dark canvas, so a translucent tint took the note's colour under the dark mode's
  light count and your own dots disappeared.
  **On a small note when zoomed out it folds to a badge.** The stepper keeps its size on screen (about 84 by 34 px),
  so at a zoomed-out view, such as a phone's fit of a whole board, it would cover a small note's text, and the text is
  what people are choosing between. Below 100% zoom, when the element on screen is narrower than twice the stepper
  (168 px) or shorter than three times it (102 px), the stepper collapses to a **vote badge** at the element's
  bottom-right corner, hung a third off it: the count (as privacy allows) and a small plus, brand-filled once it holds
  your dots. The badge's touch target is 44 px though it draws smaller. A tap (or Enter) on it opens the full stepper
  for that element, focus on its plus; a press anywhere else, Escape, or the element growing past the threshold
  closes it again. Only one is open at a time, as a press on another badge is a press elsewhere.
  **Smaller still it shrinks to a dot.** When the element on screen is narrower or shorter than the badge's footprint
  (32 px: the 24 px badge and the third of it hung off the corner), as at a phone's full Fit of a large board where a
  note is about 23 px, the badge would be bigger than its note and cover its neighbours, so the badge (and, once casting closes, the read-only count) shrinks to a **vote
  dot**: 8 px, tucked inside the element's bottom-right corner, brand-filled while it holds your dots, dark while it
  holds only other people's (as privacy allows), hollow while empty. The dot takes no press of its own: a tap on the
  element still casts a dot, and zooming in brings the badge back to open the stepper or take a dot back. At 100% and above
  nothing changes, and pressing the element itself still casts. Plan cards on a board never zoom, so they keep the
  stepper.
  Once casting closes it reverts to a read-only count: a result to read,
  not a control. **Nothing floats over the canvas for a vote.** How many dots
  you have left shows on the [Session strip](#the-session-strip)'s Vote
  button as a count badge, and in words ("2 of 3 dots left") at the top of the
  Vote panel, for anyone who can cast.
- **Vote privacy**: two per-vote switches set before **Start vote** (see
  "Vote privacy" below); they live on the vote, not as a user preference.
- **End vote** closes casting (tallies stay). **Show results** sets
  `revealed`; the pill flags joint winners by comparing to the tab-wide max
  (`voteMax`). **Clear** removes the session.
- **Results walkthrough** (`useVoteReview`): revealing results starts a
  guided review of every voted element, most dots first (ties keep element
  order). The current pick pulses an amber focus highlight
  (`lvd-vote-focus`) and the viewport **centres it on screen** (always, via
  `scrollIntoView`'s `center` option, not just an edge-pull pan); the
  **Vote panel** leads with "Top result X of N · N votes" and **Previous** /
  **Next** buttons, and the last pick shows **Done**, which exits the walkthrough
  **and clears the vote session** (same effect as Clear vote on the Vote panel),
  removing the pills and rings. The Vote button's dot turns amber while it
  runs. A walkthrough started anywhere else (a vote element's menu)
  **opens the Vote popover** for whoever drives it, so Previous and Next are
  on screen; followers' popovers stay as they were. While a walkthrough is active the
  static winner rings are suppressed so attention lands on the single
  focused pick.
- **The walkthrough position is SHARED** (`vote.reviewIndex`), and only the
  host moves it. Per-participant local state ("everyone reviews at their own pace")
  would leave a host saying "look at this one" no way to actually put the room on it, which is the whole
  point of walking results together. Followers get the readout and the
  focus; the Previous / Next / Done buttons and the Vote panel's clickable
  rows are hidden for them rather than rendered as no-ops.

## The Session strip

The running session tools live in **one strip in the bottom-right cluster**, the way Plan mode's
the Trash, Find a Card and Card Types share one strip. It sits **left of Layers** (or of the mode's
own strip: the Plan strip in Plan mode), right
after Undo and Redo. **An editor always has both buttons** where the strip shows, running or not, so a session tool
is one press away. Idle, a button is just its glyph and opens that tool's set-up pane, the same form a session
button element's menu offers; running, it opens the live tool:

- **Timer**: idle, the timer glyph, opening the Timer set-up. While the tab has a timer, the glyph
  and the live clock, so the time reads without opening anything; it opens the live Timer pane
  (see Timer above).
- **Vote**: the vote glyph, opening the vote set-up. While the tab has a vote it opens the **Vote
  panel** (below), and the glyph carries your dots left as a count badge while casting is open
  (for anyone who can cast), else a live dot: green, or amber during the results walkthrough.

**A view-role visitor**, who cannot start anything, gets only the buttons of tools that are
running, and their popovers read-only (the Timer's dial without its controls); with nothing
running they get no strip.

**Where the strip shows** (`sessionStripTools`): in **Plan**, Timer and Vote (cards take the dots,
[Voting on Plan cards](#voting-on-plan-cards)) show only on a tab with a board made for voting, one taking a card
type with a **Votes** field (a Retro's Notes and Ideas, or a type someone gave Votes), and never on a Dashboard tab;
a timer or vote already running keeps its button so it can be stopped. Elsewhere the strip is absent, even while a
tool runs (a session button on the canvas still starts one there). A popover whose button leaves (a tab switch)
closes.

Order, left to right: Timer, Vote. **On a phone** the strip stays in the cluster's one row, between Undo and Redo and Layers: the cluster's buttons share the row's width, each from 36px up to the usual 44px (always 44px tall to tap), with 6px gaps, so Undo, Redo, the two tools, Layers, the theme brush and Fit fill the row on a 375px screen and up. Beside the strip, on a phone, the Plan strip folds into one **More Card Tools** button (an ellipsis), whose menu holds **AI** (on a Board, Sheet, Form or Dashboard tab, [Plan AI](../026-plan/plan-ai.md#the-button)), **Card Types** and the **Trash** (an editor's alone), each opening its panel above that button as its own button would; so a voting board at 390px still keeps the cluster in one row. On a narrower screen the cluster wraps from the right, so Undo is never pushed off the screen. Each segment opens its
panel as a **popover hanging above it** with an arrow at the button, and a second press closes
it. **While a vote runs, on a desktop, nothing else closes its popover**: a press on the
canvas (casting a dot) leaves it up, because whoever runs the vote watches turnout
while the room works. Every popover closes on its own **when the activity ends** (the timer or vote
is cleared), rather than turning back into the set-up under the pointer. The
**Timer**'s popover always closes on a press outside, running or not: its clock is already on the
button, so there is nothing to watch in it. So do an idle tool's popover and any popover on a
phone (where it would cover the canvas being voted on). They share the editor's one open-popover slot with Layers, Collaborate
and the Explorer. Nothing opens on its own: a vote somebody starts lights its button and
leaves the canvas clear. The strip shows in Zen mode as well, because a session in progress is the one
piece of chrome a session still needs there; it is hidden only in the welcome flow, with the rest of the cluster.

## The Vote panel

A **`VotePanel`** on the shared `MovablePanel`, opened as a popover from the
[Session strip](#the-session-strip)'s Vote button. Present only while a vote is
on the tab. Two phases, one panel:

- **While casting is open: turnout.** Dots cast against dots available, how
  many people have finished, and one row per voter showing their budget as
  filled / hollow pips. This exists because the canvas pills answer "what is
  winning" but never "is everyone done", which is the question that decides
  when to press End vote. It deliberately counts **people, not just dots**:
  "8 of 12 dots" reads as nearly finished when one person holds all four
  remaining, which is exactly when you shouldn't call it. The people are those
  who can cast: one per person however many tabs they have open, never a
  view-link guest or an agent row (the [Participant responses](participant-responses.md) "Who counts" rule). A line
  under the rows says who the vote waits on: people who haven't cast a dot ("1 person hasn't voted yet"), then
  people with dots left ("1 person has dots left"), and "Everyone here has voted" only once every dot is spent.
- **Once results are revealed: the ranked list.** Every voted element, most
  dots first, each row clickable to **jump the results walkthrough** straight
  to that element (`jumpToVoteResult`, the same clamped setter Previous /
  Next use). The list renders from the SAME `results` array the walkthrough
  steps through, so the two can never disagree about the ranking. Joint
  winners are flagged by comparing to the top count, matching the amber rings
  rather than "index 0".

**Voter rows carry no names, and can't.** Dots are keyed by the local
participant id, while the room's presence roster is keyed by a server-random
per-connection id ([Public API and API tokens](../015-api/public-api-and-tokens.md) §6); the two never match, so a client has no way
to turn a voter into a person. For a dot-vote that is a happy accident, and
the turnout numbers answer the host's actual question without it.
Naming voters would mean writing names alongside the dots, which would make
every dot trivially attributable in stored data, the opposite of the
direction "Vote privacy" below takes.

The panel is **read-only for view-role** (the End vote / Show results buttons
are hidden); viewers still watch turnout and results, matching the rest of
[Session tools (timer + voting)](session-tools.md).

Turnout stays visible under **hide running counts**: it reports participation
(who has spent what budget), never which element anyone chose, so it doesn't
leak what that switch protects. The ranked list is the tallies, so it only
ever renders after the reveal.

## Who runs a vote

`vote.startedBy` records the participant that started it, and `isVoteHost`
is the single gate. **Only the host can End / Show results / Clear the vote,
or move the results focus.** Everyone else casts dots and watches.

Ending is the reason: you can always start another vote, but you cannot get
the dots back, so an accidental End by a participant costs the room the whole
round. The same gate covers reveal, clear, and the walkthrough so "whose vote
is this" has one answer rather than three.

- Enforced in `useTabSession` (the handlers no-op for a non-host) **and** in
  the UI (the controls aren't rendered for one). This is a session
  guard, not a security boundary: the vote is an ordinary tab field, so any
  edit-role peer could still write it directly. That matches the rest of
  [Session tools (timer + voting)](session-tools.md), where roles are the only real gate.
- `startedBy` is **optional**, and `isVoteHost` treats its absence as "anyone
  may drive". A vote persisted before this shipped would otherwise become
  unendable: nobody matches a missing starter.
- The host's controls live on the **Vote panel**: **End vote** while
  casting, then **Show results**, then **Clear vote** once results are up.
  The panel also lists the **rules the vote runs under** as chips (`voteRules`:
  dots each, One per item, the layer, and the privacy in force now), so
  nobody has to ask.

## Vote privacy

Dot-voting is only as honest as what participants can see before it closes.
Two things leak the room's leaning while casting is open: **where everyone's
pointer is** (peer cursors visibly converge on the sticky
they like) and **the running tallies** (a count pill that climbs tells you
what to pile onto). Two independent switches on the vote address them:

`tab.vote` carries `hideCursors?: boolean` and `hideCounts?: boolean`. Both
are **optional** so a vote persisted before this shipped decodes unchanged
and behaves as it always did (absent = off).

- **Set once, at start.** Both switches sit in **Tab menu → Collaborate →
  Vote** above **Start vote**, alongside the dots-per-person stepper, and are
  written into the `TabVote` by `startVote`. There is **no mid-vote toggle**:
  to change them, end the vote and start a new one. That keeps the rule a
  participant can rely on ("cursors were hidden for the whole of this vote")
  instead of a setting the host can flip once they've seen where
  people are pointing.
- **Room-wide, not per-viewer.** The flags ride `tab.vote`, so every client
  on the tab reads the same values off the synced tab; nobody can opt back
  into seeing cursors. Late-joiners and reloads get the current setting for
  free, like the rest of the session state.
- **Any edit-role participant can start a privacy-mode vote**, exactly as
  they can start any vote. No owner-only gate ([Session tools (timer + voting)](session-tools.md) has never had one).

### Hide participant cursors (default **on**)

While `vote.active`, peer **cursors** are neither drawn nor sent:

- **Render:** `usePresenceRows` returns empty `remoteCursorRows`, so nothing reaches the canvas
  overlays.
- **Wire:** `useEditorBroadcast` stops emitting `cursor` room ops altogether. Suppressing the send (not just the paint) is the point: a
  render-only gate would still put every participant's coordinates on the
  socket for anyone with devtools open. It also drops the room's busiest
  packet stream for the duration of the vote.
- **Which switches are in force is shown on the Vote panel** as rule chips
  ("Cursors hidden", "Counts hidden"), phase-aware: cursors come back the
  moment voting closes, counts once the results show.
- **Presence stays**: the tab avatar stack, the "who's on this tab" dots and
  the per-element **selection badges + selection lock** ([Editor app](../007-editor/editor-app.md)) are
  untouched. You can still see who is in the room, and an element someone
  else holds still names them; silently locking an element with no
  explanation would read as a bug, and the lock is a correctness mechanism
  rather than an intent signal.
- **Restored the moment casting closes** (`vote.active` goes false), i.e. on
  **End vote** or **Clear**, not at **Show results**. Hidden is exactly
  "while the vote is open", which is the rule that's easy to state and
  impossible to get wrong.

### Hide running counts (default **off**)

While the vote is **unrevealed**, the tally pill on each element shows only
**your own** dots (so you can still see and retract what you spent); other
participants' dots are excluded from the number and no pill appears on an
element you haven't voted on. **Show results** reveals the true totals and
the winner rings as usual; the existing reveal step is the natural gate, so
this switch changes _when_ counts appear rather than adding a new phase.

It defaults **off** because live counts are load-bearing for ordinary
dot-voting (see "Counts are **live**" above); a host running a blind
vote opts in.

## Telemetry ([Telemetry + public transparency dashboard](../017-telemetry/telemetry.md))

`track('Tab', 'Started', 'CountdownTimer' | 'StopwatchTimer' | 'Vote')`,
`track('Tab', 'Ended', 'Vote')`, `track('Tab', 'Revealed', 'Vote')`,
`track('Tab', 'Ended', 'VoteReview')` when Done exits the results
walkthrough, and `track('Element', 'Voted')` on each dot. The `Started` /
`Ended` / `Revealed` / `Voted` actions were added to the closed
`TELEMETRY_ACTIONS` enum.

## Out of scope (v1)

Poll-style voting (options rather than dots), a server-authoritative clock, a
timer-end sound, and view-role casting.

Anonymous voting was in this list until the two **Vote privacy** switches
above shipped. What's still out of scope there: **anonymity in the stored
data**. `vote.votes` remains `elementId -> participantId[]`, so the switches
hide who's pointing where and (optionally) the running totals, but a
determined participant reading the synced tab could still attribute dots.
Making casts unattributable would mean dropping the participant id, which
breaks both the per-person budget (`votesSpentBy`) and retraction: a real
design change, not a toggle.
