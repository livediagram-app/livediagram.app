# The Receptionist: blueprint

Derived from [the Receptionist](../receptionist.md). The spec decides; this file only adds engineering precision.

## Files

| File                                                                | Role                                                                                            |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `apps/editor/lib/receptionist/receptionist-day.ts`                  | His day: world (pad, area, stops, rooms, route grid), legs, seeded stops, routes, walking       |
| `apps/editor/lib/receptionist/receptionist-timeline.ts`             | His pose at a moment: his day, or a detour (greet, talk, lead), and when it next changes        |
| `apps/editor/lib/receptionist/receptionist-topics.ts`               | The fifteen topics, their targets, the role filter and telemetry tokens                         |
| `apps/editor/lib/receptionist/receptionist-store.ts`                | The bubble's state and the person, shared by the canvas layer and the host                      |
| `apps/editor/lib/receptionist/receptionist-look.ts`                 | His character and shirt colour                                                                  |
| `apps/editor/lib/reduced-motion.ts`                                 | Reduced motion as it changes (shared with the office dog)                                       |
| `apps/editor/components/canvas/receptionist/useReceptionist.ts`     | His world, his detour and his clock on this screen                                              |
| `apps/editor/components/canvas/receptionist/ReceptionistLayer.tsx`  | Draws him, the press that asks him, Escape and walking away                                     |
| `apps/editor/components/canvas/receptionist/ReceptionistBubble.tsx` | His bubble: the list, every topic, an answer; kept on screen                                    |
| `apps/editor/components/canvas/receptionist/TypedLine.tsx`          | His line typed out a letter at a time (`TYPE_CPS`), laid out whole from the start               |
| `apps/editor/components/palette/ReceptionistMenuSection.tsx`        | The Avatar Pad menu's Receptionist switch: asked to leave, or brought back                      |
| `apps/editor/lib/office/reception-bell.ts`                          | `onBellRung`: every ring on the tab, yours (`SELF_RINGER`) or anyone's                          |
| `apps/editor/components/canvas/receptionist/ReceptionistRing.tsx`   | The ring round the control an answer names                                                      |
| `apps/editor/components/tour/ReceptionistHost.tsx`                  | The person: role, heard topics, welcome or hello, the footer's Ask Receptionist, Settings rerun |

## Behaviour and state

- **One pure clock.** `receptionistPose(world, now, detour)` is the whole of where he is. `now` is cut into legs of
  `RECEPTIONIST_LEG_MS`; leg `n`'s stop is `receptionistStop(world, n)`, seeded by `hashId(padId) ^ n`, so every screen agrees
  with nothing sent. Each leg he walks from leg `n - 1`'s stop at `RECEPTIONIST_SPEED`, then does the stop's thing.
- **A turned room's floor.** `receptionistWorld` finds his room by `roomFloorHolds` and, for a turned or Room Builder
  room, gives a `polygon` area (`roomFloorPolygon`, the room's call floor) inset by `RECEPTIONIST_INSET` through
  `insidePolygonBy`; floor spots are drawn in its bounds and kept only inside. Another room's walk-in spot
  (`rooms`) is turned with its room. All worked out once per world, never per frame.
- **Detours are local.** A greeting (`greetDetour`, held `RECEPTIONIST_GREET_MS`), a talk (`talkDetour`, held until
  released) or a lead to a room (`leadDetour`) walks from wherever he is. When it ends, his day resumes from where
  the detour left him, within that leg.
- **A rung bell** (`bellDetour`) walks him behind that desk, else beside its front, the first spot with a route
  (`receptionistRoute`, which is `findWalkRoute`: null when the spot is in a footprint or a wall's reach, walled off,
  or past the search cap, never findWalkPath's straight line). `behindDeskSpots` lists the behind spots by the desk's
  `chairFacing`: `BEHIND_DESK` then `BEHIND_DESK / 2 + 4` past its back edge, at a quarter, three quarters and half
  along (`BEHIND_ALONG`), then halfway across the gap between that edge and the counter's footprint
  (`officeFootprint`); a spot whose line to the counter's back crosses a wall (the grid's non-solid fences) is dropped.
  An unreachable detour or day stop walks `findWalkPath`'s route, as near as it gets. `useReceptionistWorld` rebuilds
  the fences and grid when `modelFootprintsOn()` changes, as useAvatarWalk does; held `RECEPTIONIST_GREET_MS` with a wave, as a greeting. Yours sets an `answeringYou` flag that opens
  his bubble (`'bell'`) when he stands there. A ring from someone else is skipped while your bubble is open.
- **Seen behind the desk in 3D**: `deskBehind(desks, at)` (receptionist-timeline.ts) finds the desk whose
  `BEHIND_DESK` spot (or nearer) he stands on. While he stands still there with the camera unturned (`turnQuarter`
  0), `ReceptionistLayer` passes `AvatarWalker` a `seatLift` of `(AVATAR_HEIGHT + AVATAR_HEAD_CHROME) * scale`: the
  stylesheet's `--space-seat-lift` draws him that far towards the camera (nothing flat), so his figure, leaning back
  from its feet at the tilt, clears a wall a few px behind him and stays behind the desk's front. Every template's
  spot is on the floor with no wall between it and the desk or within 8 px behind it
  (`receptionist-desk-spot.test.ts`); the Virtual Office's desk stands at y 84 for it (it stood at 48, its spot in the
  back wall's band).
- **Leaving** is `receptionistLeft: true` on his pad (an element field, validated and in the element format), so
  `receptionistWorld` returns null for everyone. The farewell shows for `FAREWELL_MS`, then the layer patches the pad.
- **The detour is keyed by his pad id**: an edit to the tab rebuilds the world and keeps the detour; another tab drops
  it. A greeting for you is a pending flag that outlives a pad change (a new Space draws the blank tab's pad first),
  so he greets you by whichever pad is his when you are there.
- **Beside his pad** (`world.beside`, Work Tracker 800): the spots `BESIDE_PAD` past each side of the pad, level with
  its middle, each through `freeSpawnPoint(spot, fences, FENCE_REACH, spawnBody(scale), spawnHalfWidth(scale))` at
  his size (the fences `useReceptionistWorld` already built), so neither is on, just under, or within half his width
  beside water. Home is `beside.right`; a
  greeting walks to the side nearest him.
- **His chip in the spread** (Work Tracker 799): `ReceptionistLayer` calls `onStanding(at)` when he stops and
  `onStanding(null)` when he sets off or unmounts (an effect on his standing x and y, so never per frame), and draws
  his chip at the `chipShift` the characters layer's spread gives his key.
- **An open bubble holds him**: opening it turns a greeting's timed hold into an open one, released when it closes.
- **The store** (`receptionist-store.ts`, `useSyncExternalStore`) carries `asks` and `greets` as counters, so each ask and
  each greeting is acted on once. The host never resets it; it only closes the bubble when it unmounts.

## Performance and limits

- The route grid is built once per change to the elements, and only while you walk (`useReceptionistWorld`).
- Routes (per grid) and stops (per world) are cached in `WeakMap`s of at most 64 entries each, so the path search runs
  at most twice per leg, not per frame.
- His clock runs `requestAnimationFrame` only while he walks or plays a reaction; standing, one `setTimeout` wakes him
  at his next change (`receptionistNextChangeMs`). Under reduced motion he stands by his pad and no clock runs.
- `TypedLine` sets state only when the letter count changes (one render per letter, under two seconds per line), and
  lays the whole line out hidden beneath so the bubble's placement never re-measures as he types.
- Measured on the Virtual Office template (1440x900, dev build): 60 fps with a 17 ms worst frame while he walks.

## Presentation and UX

- The bubble sits above his name tag (`OVER_NAME`), at reading size (`scale(1 / zoom)`). It is nudged sideways to keep
  16 px inside the canvas and the window, its tail still on his head (`tailOffset`). It stays above him when it fits
  below the chrome along the top (`SPEECH_TOP_CLEAR`, as every speech bubble); otherwise it goes on whichever side of
  him has more room (under his feet without a tail), and the whole bubble scrolls when even that side is too short,
  keeping `SPEECH_TOP_CLEAR` off the bottom edge too, clear of the call dock.
- Room over his head comes first (Work Tracker 1256): when the whole card (`natural`) is taller than the room over his
  head, the pass pans the viewport store down instead of placing (`setOffset`, the shortfall in screen px over the live
  zoom, since the offset is in canvas px) and returns; the next pass measures again. The pan is capped so his feet and
  the lowest `data-bubble-keep-clear` box stay `SPEECH_TOP_CLEAR` off the bottom, and runs at most `PAN_TRIES` (3)
  times an opening (`pans`, reset as it opens): a 3D pan lands a little short under the tilt, so the next passes top it
  up. No viewport store (a test), or the tries spent: the rules below place it where it is.
- In 3D the camera's depth scales the card too: the pass scales it back by `fit` (`r.width / offsetWidth`, kept in
  state and multiplied into the dialog's `scale(fit / zoom)`), so it reads at its flat size and its screen px are its
  own px for the nudge, lift and caps. Only the card over his head wears `fit`: a card still under his feet (the flat
  view's place, as the 3D view turns on) keeps its `fit` for that pass, which puts it over his head, and the next pass
  fits it; a fit measured there scaled itself on every pass and never settled ("Maximum update depth exceeded" on a
  phone's load). `fit` stays within `FIT_RANGE` (0.25 to 4), and a pass that finds the same box sets no state.
- A height cap never leaves fewer than `MIN_LIST_H` (160 px) of its scroller, beside him, over his head or trimmed
  clear of a keep-clear box.
- The card goes under his feet (flat only) only when the room over his head is still short after the pans, there is
  more room below, and the card there could be moved clear of every `data-bubble-keep-clear` box (`clearNudge` is not
  `null` for it); else it stays over his head, capped.
- In 3D (`useInSpace3D()`), when the whole card is still taller than the room over his head and a side of him has room for
  the card's width, it stands beside him (`beside`): nudged `width / 2 + SIDE_GAP` (12 px) to the side with more room,
  its middle level with his head and clamped between `SPEECH_TOP_CLEAR` off the top and bottom (`lift`, a
  `translateY` on the card measured from where it would stand unlifted, so each pass gives the same answer), no tail,
  capped to that height when taller. The keep-clear rule below starts from that nudge.
- It keeps clear of every element marked `data-bubble-keep-clear` (`KEEP_CLEAR_ATTR`, `keep-clear.ts`; a Reception
  Desk's Welcome bubble carries it, Work Tracker 1256). Judged on the whole card, uncapped (its natural height, above
  or below him as placed), so each pass gives the same answer: `clearNudge` takes the in-canvas nudge when the card
  covers no marked box, else the nearest nudge that puts the card's edge `CLEAR_GAP` (8 px) past a box's and stays
  inside the canvas; when none fits (`null`, a phone) and the card is over his head, `clearTrim` caps its height so its
  top stands `CLEAR_GAP` under the lowest covered box's foot (never under `MIN_LIST_H`; the smaller of this and the fit
  cap).
- It is placed after every render, and again (at most once a frame, while it is open) as it opens and whenever the
  viewport store changes or the window resizes: a pan, a camera fit or a phone turning leaves his head's canvas point
  and the zoom as they were, so without that the card stayed where it was, off the screen's side (Work Tracker 912).
  Each of those keeps placing it every frame until the card has stood still `SETTLE_STILL` (8) frames, at most
  `SETTLE_MAX` (120): the 3D camera eases after a pan in DOM writes React never sees. Nothing runs while it is still
  (Work Tracker 1257). Placing measures the card and sets state only when its place changed.
- Topics are full-width rows (`ROW_H` 32 px, `ROW_GAP` 4 px) in a list capped at `VISIBLE_ROWS` (7) rows tall that
  scrolls past it, group headings sticky; a fade at its foot shows there is more until it is scrolled to the end. The
  bubble is a fixed `BUBBLE_W` (300 px) wide so every row is the same width. The action pills sit under the list.
- The Receptionist and his bubble are chrome over the canvas (`[data-receptionist]`, `[data-receptionist-bubble]` in `CHROME_OVER_CANVAS`): a
  press on them is never a walk.
- Replies are `relative` so their phone touch targets (`touch-target-y`) stay their own.

## Testing

| Behaviour                                          | Test                                             |
| -------------------------------------------------- | ------------------------------------------------ |
| World, stops, routes, walking                      | `lib/receptionist/receptionist-day.test.ts`      |
| Day pose, detours, next change                     | `lib/receptionist/receptionist-timeline.test.ts` |
| Topics, role filter, tokens                        | `lib/receptionist/receptionist-topics.test.ts`   |
| Store                                              | `lib/receptionist/receptionist-store.test.ts`    |
| Drawn, pressed, Escape, walking away, greeting     | `ReceptionistLayer.test.tsx`                     |
| Lists, answers, ring, heard, roles, kept on screen | `ReceptionistBubble.test.tsx`                    |
| Offer, welcome, hello, heard, Settings rerun       | `ReceptionistHost.test.tsx`                      |
| Typing, reduced motion                             | `TypedLine.test.tsx`                             |
| Bell rings told to the Receptionist                | `lib/office/reception-bell.test.ts`              |
| Pad menu switch                                    | `ReceptionistMenuSection.test.tsx`               |
| Role levels                                        | `lib/share-roles.test.ts`                        |
