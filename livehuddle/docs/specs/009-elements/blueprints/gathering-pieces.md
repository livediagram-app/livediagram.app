# Gathering pieces: blueprint

Derived from [Gathering pieces](../gathering-pieces.md). Implementation detail only; the spec decides.

## Domain and naming

| Term (spec)     | Identifier                                                 | Where                                                            |
| --------------- | ---------------------------------------------------------- | ---------------------------------------------------------------- |
| The four kinds  | `GATHERING_KINDS`, `isGatheringShape(kind)`                | `packages/document/src/gathering-kinds.ts` (a leaf)              |
| Chess Table     | shape kind `chess-table`                                   | same                                                             |
| Balloons        | shape kind `balloons`                                      | same                                                             |
| Karaoke Mic     | shape kind `karaoke-mic`                                   | same                                                             |
| Team Garden     | shape kind `garden-bed`                                    | same                                                             |
| Their drawings  | `OFFICE_GATHERING_ART` (front on every side)               | `packages/document/src/office-gathering.ts`                      |
| Stored state    | `ShapeElement.piecePlay: PiecePlay`                        | `packages/document/src/piece-play.ts`                            |
| An act          | `PlayAct`, delta `{ kind: 'piece-play', act }`             | same; `element-deltas.ts`                                        |
| A board game    | `BoardGame { rules, id, moves, white?, black?, end?, at }` | `packages/document/src/board-game.ts`                            |
| Chess rules     | `chessPosition`, `chessMoves`, `playChess`                 | `packages/document/src/board-rules/chess.ts`                     |
| Draughts rules  | `draughtsPosition`, `draughtsMoves`, `playDraughts`        | `packages/document/src/board-rules/draughts.ts`                  |
| The songs       | `KARAOKE_SONGS`                                            | `packages/document/src/karaoke-songs.ts`                         |
| Growth          | `gardenStage(play)`, `gardenWilted(play, now)`             | `packages/document/src/team-garden.ts`                           |
| Seats           | `CHESS_TABLE_SEATS`, `KARAOKE_MIC_SEATS`                   | `packages/avatar/src/gathering-seats.ts`                         |
| Footprints      | `OFFICE_FOOTPRINT` rows                                    | `packages/avatar/src/office-geometry.ts`                         |
| The layer       | `GatheringLayer` (pills, banner, lyrics)                   | `apps/editor/components/canvas/gathering/`                       |
| Models          | `GATHERING_MODELS`                                         | `apps/editor/lib/real-3d/models/gathering.ts`                    |
| Confetti, drops | moment acts `balloons`, `garden-bed`                       | `apps/editor/components/canvas/real-3d/moment-acts-gathering.ts` |

## Behaviour and state

### Stored state (`piecePlay`)

- Chess Table: `{ piece: 'board', game: BoardGame }`. `moves` are coordinate strings: chess `e2e4`, `e7e8q` (a
  promotion's piece letter last); draughts every square the man lands on in order, `c3d4`, `c3e5g7`. `white` and
  `black` are `{ by, name }` (left seat and right seat; draughts' Dark and Light). `end` is `{ winner: 'white' |
'black' | null, why: 'mate' | 'stalemate' | 'resign' | 'no-moves' }`. `at` is the last act's sender clock.
- Balloons: `{ piece: 'balloons', seq, at, message?, ids }`; `ids` the last 8 burst ids.
- Karaoke Mic: `{ piece: 'karaoke', song: { title, lines } | null, startedAt, by }`.
- Team Garden: `{ piece: 'garden', minutes, lastVisit, lastWater, ids }`; `ids` the last 16 visit and water ids.
- `isPiecePlay(value, kind)` validates the stored shape per kind (validate-shape, the ledger); absent reads as the
  idle state (`idlePlay(kind)`): no game (an empty chess game is drawn), seq 0, no song, 0 minutes.

### Acts (`applyPlayAct(el, act)`, pure)

- `board-move { game, ply, move, by, name }`: applies when `game` is the stored game's id, `ply` its move count, the
  game has no `end`, the side to move's player is absent or `by`, and `move` is among the position's legal moves.
  Appends the move, records the side's player when absent, sets `at`, and `end` when the next side has no legal move
  (chess: `mate` when in check, else `stalemate`; draughts: `no-moves`).
- `board-resign { game, by, side }`: `side` names the resigning side; applies when `game` matches, no `end`, and the
  side's player is `by` or absent. `end = { winner: other, why: 'resign' }`.
- `board-new { game, rules, by, at }`: applies when `game` differs from the stored id and the stored game has ended,
  has no moves, names `by` as a player, or `at - stored.at >= BOARD_ABANDON_MS`.
- `celebrate { id, at }`: applies when `id` is not in `ids` and `at - stored.at >= BURST_GAP_MS` (or seq 0):
  `seq + 1`, `at`, `id` pushed (8 kept).
- `celebrate-message { message }`: trimmed, cut to `BALLOON_MESSAGE_MAX`; empty clears it.
- `karaoke-sing { song, startedAt, by }`: a song is a picked title from `KARAOKE_SONGS` or pasted lines, bounded by
  `KARAOKE_LINES_MAX` and `KARAOKE_LINE_MAX`, blank lines dropped. `karaoke-stop` sets `song: null`.
- `garden-visit { id, minutes, at }`: `minutes` clamped 1 to `GARDEN_VISIT_MINUTES`; `minutes += it`,
  `lastVisit = max`. `garden-water { id, at }`: applies when `at - lastWater >= WATER_GAP_MS`; `minutes +=
WATER_BONUS_MINUTES`, `lastWater = at`, `lastVisit = max`.
- Chess positions are kept by game object in a `WeakMap`, so a move appended to a cached position is one apply, not
  a replay; a cold game replays its moves once (a 300 ply game in under 15 ms, measured by the test budget).

### The room and the ledger

- `room-op-kinds.ts` `PARTICIPATION_DELTA_KINDS` takes `piece-play`. `answersAsSelf`: a `board-*` or `karaoke-sing`
  act needs `act.by === adderKey`; `celebrate-message` is refused; the rest name nobody.
- `collab-ledger.ts` keeps `play: { acts: Record<id, { act, seq }> }` per element, the last `PLAY_LEDGER_MAX` (64)
  acts by seq; a merge re-applies those past the cursor in seq order. Board acts key by `game:ply` (`new` by game id),
  the rest by their id or kind.
- `element-deltas.ts` `mergeIncomingElement` keeps the local `piecePlay`, and `withoutDeltaFields` drops it, as a
  Timer's `pieceTimer` is.

### The editor

- `GatheringFaces.tsx` (`components/canvas/gathering/`, drawn by `PieceArt` over each piece's art): each piece's
  pills, portalled through the piece bubbles' host (`PieceBubblePortal`) so they stand up over the piece in 3D. The
  Chess Table's opens the Board for anyone; the Balloons' Celebrate (an Editor or a Participant) and Message (an
  Editor, `usePieceEditor`); the Karaoke Mic's Sing or Stop for its holder (`useMicHolder`); the Team Garden's stage
  and Water. The faces read the session from the `lib/timer-piece-controls.ts` store (`useTimerTakePart`,
  `usePieceEditor`), never the editor's context, and send through `sendPieceDelta`.
- `GatheringLayer` (in `CanvasCharactersLayer`, memoised on plain props, your feet from the coarse copy) works out the
  crowd round each bunch (`crowdBursts`, at most ten looks a second), the Team Garden's minutes (a 60 s interval
  counting visible minutes, flushing ten at a time as one `garden-visit` per garden on the tab), who holds each mic
  (written to `apps/editor/lib/gathering/mic-holders.ts`), the `karaoke-stop` when you walk off the mic mid-song, the banner for
  `BANNER_MS` after a burst it saw arrive, and the lyrics card on the nearest Screen (`lyricsScreen`), ticking every
  500 ms only while a song shows.
- A burst or a watering is played when its `seq` (the garden's `lastWater`) rises past what this screen last saw (first
  sight only records it), so a late joiner never replays an old one; it calls `playMoment` for the 3D confetti or drops.
- The Board (`ChessBoardDialog`), Sing (`KaraokeDialog`) and Message (`BalloonsMessageDialog`) modals load with
  `lazy()` the first time one opens, read the editor context for the signing key (`signingKeyOf`) and send with
  `applyElementDelta`. The pure rules they read (who moves, legal targets, the check ring, square names) are
  `apps/editor/lib/gathering/gathering-logic.ts`.

### 3D

- `apps/editor/lib/real-3d/models/gathering.ts`: the Chess Table builds its pieces from `ctx.play` (the board's 64 squares, from
  `boardSquares(game)`), so a move rebuilds only that table's model (the scene keys a piece's model by its element).
  Balloons are lathed ovals on ribbon lines; the Garden builds its stage's plants and, wilted, droops and browns them.
- `ModelContext.play` carries the piece's `piecePlay` and, for the garden, `wilted`; `scene-pieces.ts` keys a garden's
  build by stage and wilted so the day it wilts rebuilds it once.
- Moments: `balloons` holds the piece still with its balloons left out (`keep`) while it plays confetti, about 60
  flakes as boxes from `BOX_GEO`, placed by time and `rand(seed)`; `garden-bed` plays drops falling into the soil.

## Constants and configuration

| Constant               | Value                 | Safe range  | Provenance                         |
| ---------------------- | --------------------- | ----------- | ---------------------------------- |
| `BOARD_MOVES_MAX`      | 600                   | 300 to 1000 | a long chess game is under 300 ply |
| `BOARD_ABANDON_MS`     | 600000                | 5 to 30 min | spec "ten minutes"                 |
| `BALLOON_MESSAGE_MAX`  | 60                    | 40 to 100   | spec                               |
| `GATHER_REACH_PX`      | 120                   | 80 to 200   | spec                               |
| `GATHER_COUNT`         | 3                     | fixed       | spec                               |
| `GATHER_COOLDOWN_MS`   | 120000                | 1 to 5 min  | spec                               |
| `BURST_GAP_MS`         | 10000                 | 5 to 30 s   | spec "ten seconds"                 |
| `BANNER_MS`            | 6000                  | 4 to 10 s   | spec                               |
| `CONFETTI_FLAKES`      | 60                    | 30 to 120   | spec "about sixty"                 |
| `KARAOKE_LINES_MAX`    | 60                    | fixed       | spec                               |
| `KARAOKE_LINE_MAX`     | 80                    | fixed       | spec                               |
| `KARAOKE_LINE_MS`      | 3500                  | 2.5 to 5 s  | spec                               |
| `KARAOKE_SCREEN_REACH` | 800                   | 400 to 1200 | spec                               |
| `GARDEN_STAGES`        | 0, 60, 240, 720, 1800 | fixed       | spec                               |
| `GARDEN_VISIT_MINUTES` | 10                    | fixed       | spec                               |
| `WATER_BONUS_MINUTES`  | 30                    | fixed       | spec                               |
| `WATER_GAP_MS`         | 600000                | fixed       | spec                               |
| `GARDEN_WILT_MS`       | 604800000             | fixed       | spec "a week"                      |
| `PLAY_LEDGER_MAX`      | 64                    | 32 to 256   | acts a save can lag by             |

## Performance and limits

- A stored game is at most 600 moves of 4 to 26 characters: under 16 KB on the element. A move's apply is one legal
  move generation on a cached position (chess about 0.05 ms).
- The layer re-renders on the coarse copy (at most 10 times a second while people walk) and on board changes; pills
  are a handful of nodes per piece. The lyrics card ticks once a line (3.5 s), only while shown.
- A board move rebuilds one table's model: the cost of an Editor nudging that table.
- Confetti is 60 small meshes for three seconds, only while a burst plays and the scene draws.

## Testing

- `packages/document/src/board-rules/chess.test.ts`: perft from the start (depth 1 to 3: 20, 400, 8902), castling, en passant, promotion,
  check, mate (fool's mate), stalemate.
- `packages/document/src/board-rules/draughts.test.ts`: opening moves (7), forced capture, multi-jump, crowning ends the move, no-moves loss.
- `piece-play.test.ts`: every act's apply and refusal, idempotence, the role rule (`answersAsSelf`) and the ledger.
- `team-garden.test.ts`, the models' `every-kind.test.ts`, the moment acts' test, the layer's role test.
- A CPU budget: a 300 ply game's cold replay, and a move applied, within budget (`cpuMsOf`).
