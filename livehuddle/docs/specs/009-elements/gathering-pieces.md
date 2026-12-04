# Gathering pieces

Status: **approved** (owner, 2026-11-28, the immersive batch). Four pieces that give people a reason to gather in a
Space and something to do together once they are there: a **Chess Table** two people sit at and play (chess, or
draughts), **Balloons** that burst into confetti when a crowd gathers round them, a **Karaoke Mic** whose singer's
lyrics scroll on the nearest Screen, and a **Team Garden** that grows over days as the team spends time in the Space.
They are [Office](office.md) pieces in every way not said here: drawn upright from the room's camera, placed at a fixed
size, aspect locked, no settings `…`, no words of their own, an Editor's to place, move and delete, and walked, sat at
and used by everyone in [Avatar mode](../008-canvas/avatar-mode.md). None of them turns
([Turning furniture](furniture-facing.md) "What turns"): each looks the same from every side.

## Why

A Space with rooms and desks holds meetings; people stay for the moments in between. A board game over a coffee, a
birthday everyone turns up for, a song at the end of a long week and a garden the team keeps alive are the small
rituals that make a place a team's own. Each one here is shared: what one person does, everyone on the tab sees.

## Where they live

| Category   | Group  | Pieces                                     |
| ---------- | ------ | ------------------------------------------ |
| **Fun**    |        | Chess Table, after the Dartboard; Balloons |
| **Bar**    |        | Karaoke Mic, after the Jukebox             |
| **Garden** | Plants | Team Garden, after the Tree                |

Shape kinds: `chess-table`, `balloons`, `karaoke-mic`, `garden-bed`.

In the templates: the Games Night Den's Den has a Chess Table and Balloons, the Sports Bar's Screen Lounge a Karaoke
Mic before its Screens, and the Garden Retreat a Team Garden on its lawn.

After [The immersive pass](../012-collaboration/immersive-templates.md) (planned):

- **Chess Table**: the Virtual Office's Lounge, the Company Campus by its fountain, the Startup HQ's Games Room, two on
  the School Quad, the Hotel's Library Lounge, the Co-working Tower's Roof Bar, the Family House's Living Room, the
  City Townhouse's Roof Terrace, the Country Cottage's Snug, the Garden Retreat's lawn, two in the City Park, the
  Beach Offsite, the Cafe inside and on its terrace, a second in the Games Night Den; six as the Networking Mixer's
  speed-networking row, and one each in the Sprint Studio, the Onboarding Centre, the Celebration Hall, the Mountain
  Lodge and two in the Riverside Town's square ([New Space templates](../012-collaboration/new-space-templates.md)).
- **Balloons**: at the stage in the All-Hands Hall, the Conference Venue, the Startup HQ's Town Hall, the Hotel's
  Ballroom, the Co-working Tower's Event Floor, the Hackathon Hall, the Festival Field (four) and the City Park's
  bandstand; in the Family House's Playroom, the Beach Offsite's Tiki Bar, the Rooftop Bar, the Expo Hall's sponsor
  booths, the Arcade Lounge's Party Room (three) and the Games Night Den's Games Room; eight round the Celebration
  Hall's Party Hall, and in the Onboarding Centre, the Networking Mixer, the Riverside Town and the Career Fair.
- **Karaoke Mic**, always in a room with a Screen: the Hotel's Rooftop Bar, the Co-working Tower's Event Floor, the
  Family House's Playroom, the City Townhouse's Music Room, the Beach Offsite's Tiki Bar, the Festival Field's Main
  Stage, the Rooftop Bar, the Arcade Lounge's Party Room, the Games Night Den's Games Room and the Music Hall's Green
  Room; the Networking Mixer's host stage and the Celebration Hall's Party Hall.
- **Team Garden**: the Company Campus and the Startup HQ (two each), the School Quad (three), the Family House's back
  garden and the City Townhouse's Roof Terrace (two each), the Country Cottage (three), the Garden Retreat's
  Greenhouse, the City Park, the Rooftop Bar (two each), the Wellness Studio's Meditation Room and garden (two each);
  the Onboarding Centre's garden exit and four in the Riverside Town's Community Garden.

## How each one walks

| Piece       | Default size | Walk                                                                                                          |
| ----------- | ------------ | ------------------------------------------------------------------------------------------------------------- |
| Chess Table | 152 × 104    | Two seats, one at each end facing the table (chair rules); walkers pass round it as round the Ping-Pong Table |
| Balloons    | 56 × 104     | Scenery: the weight they are tied to (the bottom fifth) blocks; the balloons above never do                   |
| Karaoke Mic | 40 × 88      | Its round base blocks; a click stands you at it, as at a [Podium](venue-pieces.md#speaking-from-the-podium)   |
| Team Garden | 176 × 80     | Scenery: the raised bed (its lower two thirds) blocks, so you walk round it                                   |

## Chess Table

A small square games table, a board inlaid in its top, a stool at each end.

- **Two seats**: the left end (seat 0) and the right end (seat 1), each sitter facing the table. In chess the left
  seat plays **White** and the right **Black**; in draughts the left plays **Dark** and the right **Light**. The left
  seat moves first in both, as White does in chess and Dark does in English draughts.
- **Who plays** is the [game seats](social-pieces.md#a-game) rule: the sitter on a seat who is an Editor or a
  Participant. A Viewer sitting there sits and only watches.
- **The board shows the game on the table.** The table's top carries the current position in 3D, for everyone on the
  tab: low pieces in cream and walnut (a pawn, a rook, a knight's head, a bishop's mitre, a queen's crown, a king's
  cross), or draughts discs, a king a stack of two. It changes as moves are made, nothing else moves on it.
- **The Board** opens in a centred modal with its own illustrated header ([Dialog hero header](../../../../liveworkspace/docs/specs/004-index/blueprints/dialog-hero-header.md)): the
  eight by eight board, whose turn it is, both players' names and colours (your own side reads **You**, before and after your first move), the last move outlined, a king in check
  ringed in red, and a line saying how it ended (**Checkmate. White wins.**, **Stalemate. A draw.**, **Black
  resigned. White wins.**, **Light has no moves. Dark wins.**). Its pill over the table, **Chess** (or **Draughts**)
  with the players' names, opens it for anyone, so spectators watch from anywhere on the tab; taking a seat to play
  opens it on its own.
- **Moving**: on your turn, press one of your pieces and its legal moves are marked on the board; press one to move
  there. Press the piece again, or another of yours, to change your mind. Only legal moves are offered: a move that
  leaves your own king in check is never one. A pawn reaching the far rank is promoted: a small chooser offers Queen,
  Rook, Bishop and Knight, Queen first. Castling (both sides) and en passant are moves like any other.
- **The rules**: chess is the standard game: check, checkmate and stalemate end it; the fifty move rule, repetition
  and too little material are not called (a player who sees a dead draw offers it by resigning or starting anew).
  Draughts is English draughts (checkers) on the dark squares: men step diagonally forward, capture by jumping and
  must capture when they can, a capture goes on jumping while it can in the same move, a man reaching the far row is
  crowned and its move ends there, kings step and jump both ways; a side with no legal move has lost.
- **A side is claimed by its first move**: the first time a seat's sitter moves for their side, the game records them
  as that side's player (their signing key and name). From then on only they move that side, wherever they are, until
  a new game: standing up for a coffee holds your side.
- **Resign**: either recorded player (or a seat's sitter, before their side has moved) resigns; the other side wins.
- **New Game**: a sitter chooses **Chess** or **Draughts** and starts a new game, which replaces the board for
  everyone. Allowed when the game has ended, when it has no moves yet, when you are one of its players, or when no
  move has been made for ten minutes (an abandoned game never locks the table).
- **Keyboard**: the board is a grid of buttons; Tab reaches it, the arrow keys move between squares, Enter or Space
  presses one. Every square is named for a screen reader (**e4, white knight**, **d5, empty, a legal move**).
- **Reduced motion**: nothing on the board animates in any case; the modal opens without its scale.
- **No pieces on a phone's board under 320 px** is never a problem: the board is the modal's width less its padding,
  at least 256 px, so a square is at least 32 px.

## Balloons

A bunch of five balloons (red, yellow, blue, green, pink) on curled ribbons, tied to a small gift-wrapped weight.

- **A message**: an Editor writes what the balloons celebrate (**Happy Birthday Sam!**), up to 60 characters, in
  their card. No message reads **Celebrate!**.
- **They burst for everyone**: when **three or more** characters stand within 120 px of the weight's foot (anyone
  walking on the tab, Viewers and you included), or when someone presses **Celebrate** on the balloons' pill, the
  balloons pop and confetti falls round them for everyone on the tab, and the message shows over them as a banner for
  six seconds. The balloons float back after the confetti has fallen.
- **Gathering**: the first screen of an Editor or a Participant that sees the crowd sends the burst, once per
  gathering: the crowd must thin below three before it can set the balloons off again, and never sooner than two
  minutes after their last burst. **Celebrate** may be pressed again ten seconds after a burst.
- **Deterministic**: every screen draws the same confetti, worked out from the balloons' id and the burst's number
  alone, so nothing about the fall is sent.
- **Reduced motion**: no pop and no confetti; the banner shows still for its six seconds, the balloons unmoved.
- **In 3D**: the balloons are smooth, lit ovals on their ribbons; at a burst each pops (a quick swell and gone) and
  about sixty flakes of confetti in the five colours flutter down round the weight for three seconds, then the
  balloons are back.

## Karaoke Mic

A microphone on a chrome stand, its round base on the floor, a coiled red cable.

- **Holding the mic** is standing at it: a click or a tap on it walks you to the singer's spot behind it, facing down
  the canvas, exactly as a [Podium](venue-pieces.md#speaking-from-the-podium) stands you at its speaker spot. One
  singer at a time; someone already there holds it, and you stop a step to their side.
- **Your voice carries**: while you hold the mic your voice carries three times as far, as from a Podium
  (`LECTERN_VOICE_REACH`); walls still block it, so a karaoke room is heard in its room. This is the Podium's own
  reach, read from the same presence; a Stage under the mic still reaches the whole tab, as any speaker on it does.
- **Singing**: holding the mic, an Editor or a Participant opens **Sing** from its pill: pick one of the songs (all in
  the public domain) or paste your own lyrics (up to 60 lines of up to 80 characters), then **Start**. **Stop** ends
  it; walking off the mic ends it too.
- **The lyrics show on the nearest Screen**: the [Screen](screen-and-room-sign.md) on the mic's tab nearest the mic,
  within 800 px of it, carries the lyrics for everyone on the tab while someone holds the mic and a song is on: the
  song's title, the current line large and the next one under it, moving on a line every 3.5 seconds from the song's
  start, then **Thanks for singing!** for four seconds. With no Screen in reach the lyrics float over the mic itself.
  A song left with nobody at the mic shows nothing.
- **Reduced motion**: the lines change in place, without sliding up.
- **The songs**: Happy Birthday to You, Twinkle Twinkle Little Star, Row Row Row Your Boat, Auld Lang Syne (its first
  verse and chorus), Daisy Bell and Take Me Out to the Ball Game (their choruses). Every one is in the public domain;
  no copyrighted lyrics are kept in the product. Pasted lyrics are the singer's own words in their Space.

## Team Garden

A raised wooden planter bed of dark soil holding six plants, a little watering can by its end.

- **It grows as the team spends time here.** The bed keeps a count of the minutes the team has spent on its tab
  (`minutes`), and its plants grow through five stages as it rises: **Seeds** (bare soil with a few seed markers),
  **Sprouts** (from 60 minutes), **Seedlings** (240), **Buds** (720) and **Flowers** (1800, thirty hours of the team's
  time: days, for a small team). It never shrinks.
- **Counted sparingly**: each screen of an Editor or a Participant on the bed's tab adds its own minutes, ten at a
  time, once every ten minutes it has been there (while the tab is open and visible), so a team of ten adds about one
  write a minute between them. A Viewer's time is not counted (a Viewer writes nothing).
- **Watering**: anyone who takes part presses **Water** on the bed's pill (walking up to it, or from anywhere on the tab): the plants get 30 minutes
  of growth at once and sparkling drops fall on them, for everyone on the tab. The bed takes a watering at most every
  ten minutes; between, its pill says **Watered just now**.
- **It wilts gently**: when nobody has visited for a week (no minutes and no watering for seven days, by the viewer's
  clock), the plants droop and their leaves brown. Nothing is lost: the next visit or watering revives them.
- **Reduced motion**: the drops are not drawn; the pill says **Watered** all the same.

## The wire

Each piece's shared state is stored on the element (`piecePlay`) and changes only as a **`piece-play`** element delta
carrying one act, which every screen and the room's ledger apply through the same pure function, so concurrent acts
settle in the room's order and every screen lands on the same element ([Collab race
hardening](../012-collaboration/collab-race-hardening.md)). An act that does not apply (a move that is not legal, not
the sender's turn, a stale ply, a burst too soon) changes nothing, on every screen alike.

| Act                             | Sent by                                  | What it does                                                        |
| ------------------------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| `board-move`                    | the side's sitter or recorded player     | one legal move at the game's next ply; claims the side on its first |
| `board-resign`                  | a recorded player, or a seat's sitter    | ends the game, the other side winning                               |
| `board-new`                     | a sitter (or anyone, as New Game allows) | a fresh game of chess or draughts                                   |
| `celebrate`                     | an Editor or a Participant               | one burst, numbered, at most every ten seconds                      |
| `celebrate-message`             | an Editor                                | the balloons' message                                               |
| `karaoke-sing` / `karaoke-stop` | the mic's holder                         | the song and its start, or none                                     |
| `garden-visit`                  | each taking part screen on the tab       | up to ten minutes more                                              |
| `garden-water`                  | an Editor or a Participant               | thirty minutes more, at most every ten minutes                      |

- The room relays a `piece-play` from an Editor or a Participant and drops a Viewer's. A Participant's board act and
  song name its signing key (`by`), which the room checks is the sender's own adder key, as a note's is; the
  balloons' message is an Editor's alone, so the room drops a Participant's `celebrate-message`.
- Every act is idempotent: a burst, a visit and a watering carry an id, and the element keeps the last few, so the
  ledger replaying one onto a save that already holds it changes nothing.
- Nothing is sent per frame: confetti, scrolling lyrics, the drops and the growth are worked out from the stored
  state and the clock on each screen.

## Share roles

| Piece: action                             | Editor | Participant     | Viewer                   |
| ----------------------------------------- | ------ | --------------- | ------------------------ |
| Place, move, delete any of them           | Yes    | No              | No                       |
| Chess Table: sit, open the board, watch   | Yes    | Yes             | Yes                      |
| Chess Table: move, resign, new game       | Yes    | Yes (as itself) | No                       |
| Balloons: see a burst and the message     | Yes    | Yes             | Yes                      |
| Balloons: Celebrate, set off by gathering | Yes    | Yes             | No (counts in the crowd) |
| Balloons: set the message                 | Yes    | No              | No                       |
| Karaoke Mic: hold it, voice carries       | Yes    | Yes             | Yes                      |
| Karaoke Mic: sing (set lyrics), stop      | Yes    | Yes (as itself) | No                       |
| Karaoke Mic: see the lyrics               | Yes    | Yes             | Yes                      |
| Team Garden: see it grow, wilt            | Yes    | Yes             | Yes                      |
| Team Garden: count your time, water it    | Yes    | Yes             | No                       |

A Viewer holds the mic and is heard as any walker standing there is (hearing is presence, as at the Podium), but sets
no lyrics, because a Viewer adds nothing to a Space.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · <Kind>` (`Chess-table`, `Balloons`, `Karaoke-mic`, `Garden-bed`).
- A board game played to its end (checkmate, stalemate, no moves or a resignation): `Canvas · Used · Chess` or
  `Canvas · Used · Draughts`, from the screen whose act ended it, so a game counts once.
- A burst: `Canvas · Used · Celebrate`, from the screen that sent it. A message set: `Element · Changed · Balloons`.
- A song started: `Canvas · Used · Karaoke`. Never the song or the lyrics.
- A watering: `Canvas · Used · WaterGarden`. The minutes counted are never tracked.

## Not in scope

- Clocks for the board, a move list, takebacks, draw offers, or playing the computer; other board games.
- Choosing the balloons' colours, more than one message, or sound.
- Music, a backing track, pitch, scoring a singer, or lyrics timed to a song's beat.
- Choosing what grows in the garden, harvesting it, or a garden that dies.
