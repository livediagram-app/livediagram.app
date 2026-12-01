# Video and screen share bubbles blueprint

Derived from [Video and screen share bubbles](../video-and-screen-bubbles.md). Builds on the
[proximity audio blueprint](proximity-audio.md); paths are livehuddle's, `../packages/…` the monorepo's.

## Domain and naming

| Term         | Identifier                                                           | Meaning                                                                |
| ------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| media kind   | `CallMedia` (`'video' \| 'screen'`)                                  | What a bubble shows                                                    |
| track names  | `CALL_VIDEO_TRACK_NAME` (`cam`), `CALL_SCREEN_TRACK_NAME` (`screen`) | Beside the microphone's `mic`                                          |
| layer        | `CallLayer` (`'h' \| 'f'`)                                           | The camera's small and large simulcast encodings                       |
| camera state | `CallSelf.camera`: `off`, `starting`, `on`, `blocked`                | This browser's camera                                                  |
| screen state | `CallSelf.screen`: `off`, `starting`, `on`                           | This browser's share                                                   |
| preview      | `CallSelf.previewCamera`, `CallSelf.previewScreen`                   | A local preview's camera and screen state, beside the call's           |
| can preview  | `CallSelf.canPreviewCamera`, `CallSelf.canPreviewScreen`             | Avatar mode, `can.takePart`, and the browser can capture that kind     |
| maximised    | `CallMaximised` `{ id, media }` or null                              | The one bubble this viewer has opened large (`id` `self` for your own) |
| seen         | `pickSeen(…)`                                                        | The bubbles received: earshot, on screen, nearest, capped              |
| starting     | `CallTrackOp.videoStarting` / `screenStarting`, `CallPeer` likewise  | Captured and publishing, no locator yet (Work Tracker 1558)            |
| pending feed | `FeedPending` `{ video, screen }`, `useCallPending()`                | A bubble shown with a spinner: wanted or starting, no stream yet       |

## Behaviour and state

**Choosing bubbles** (`lib/calls/bubbles.ts`, pure): `pickSeen({ self, heard, walkers, peers, view, visible,
miniView, maximised })` returns the presence ids whose camera and whose screen to receive: peers in `heard` with that
locator, inside `view` grown by `BUBBLE_VIEW_MARGIN_PX`, sorted by distance, the first `MAX_VIDEO_BUBBLES` cameras and
`MAX_SCREEN_BUBBLES` screens; the maximised one always kept while it is heard and the tab is visible. While `visible`
is false: nothing, unless `miniView` (the mini view's window is open, Work Tracker 984), when it returns the
`MAX_MINI_VIEW_VIDEOS` nearest cameras in `heard`, ignoring `view` and `maximised`, and no screen, with `small: true`.
`chooseSubscriptions` asks the large layer for the maximised camera only when the answer is not `small`, so a hidden
tab never receives the 1.5 Mbps layer. `ProximityCall` reads `miniView` from `input.miniViewOpen` (default
`miniViewWindow() !== null`) and calls `hear()` on `onMiniViewWindow`, as it does on `visibilitychange`, so opening
or closing the window, or showing the tab, re-decides at once.

**The view** (`components/calls/useCanvasCall.ts`, `useViewRect`): the canvas's transform is
`scale(zoom) translate(offset)` about the wrapper's centre (`origin-center`), so the visible canvas rect is
`computeViewportCanvasRect(size, offset, zoom)` from `@liveworkspace/workbench/lib/viewport`, the one Fit and paste
use: centred on `size / 2 - offset`, `size / zoom` across. Each edge is then snapped to `VIEW_SNAP_PX` on its own.
Anchoring it at `-offset` holds only at 100% and dropped the bubbles right of and below the middle when zoomed in.

**Subscriptions** (`lib/calls/sfu-session.ts`): keyed by `<publisherSessionId>|<trackName>`, so one publisher can be
heard and seen at once. `want(entries)` takes `{ locator, layer? }`; a camera entry subscribes with
`simulcast` for its layer, and a changed layer on a held subscription queues a `layer` call (Realtime's
`tracks/update`) instead of a resubscribe. `publishTrack(name, track, init)` publishes once per name and later swaps
the track (`replaceTrack`, `null` while off), so turning a camera off and on never renegotiates.

**The call** (`lib/calls/call-video.ts`, driven by `proximity-call.ts`): `toggleCamera()` opens the camera (`getUserMedia` at
`CAMERA_CONSTRAINTS`), publishes it with `CAMERA_ENCODINGS` (`f` then `h`), stores it as your own media and sends the
`call-track` op with `video`; off stops the track, swaps `null` in and sends `video: null`. `toggleScreen()` opens
the picker through `pickScreen(getDisplayMedia)` (below), sets `contentHint = 'detail'`, publishes with one encoding
(`SCREEN_MAX_BITRATE`, `SCREEN_MAX_FPS`) and stops on the track's `ended` (the browser's own Stop) as on the button.
A mode that no longer allows `video` or `screen` stops both and drops every bubble. A `visibilitychange` re-picks.

**The picker hints** (`lib/calls/screen-picker.ts`, #953), the one way both pickers open: `pickScreen(getDisplayMedia,
Controller?)` asks at `SCREEN_CONSTRAINTS`, which carries the size and frame-rate caps plus `selfBrowserSurface:
'exclude'` (livehuddle's own tab is not offered) and `surfaceSwitching: 'include'` (Share this tab instead, on the same
track). Where the browser has `CaptureController` (feature-detected on `globalThis`, Chromium 109+), a fresh one rides
in the options as `controller`, and `setFocusBehavior('no-focus-change')` is called in the same microtask the picker
resolves in (a later call throws and the focus change goes ahead): only for a `browser` or `window` surface (from the
track's `getSettings().displaySurface`, or always when the browser does not say), never throwing (a refusal is
swallowed; the share goes on). Without one (Firefox, Safari) the options carry no `controller` and the two hints are
ignored by the browser. A switch keeps the track, so its constraints (the 1080p cap), its `contentHint` and its
sender's encoding carry over; the track only changes size.

**Local preview** (`lib/calls/local-preview.ts`, in the canvas chunk, never the call's): `LocalPreview` captures the
camera (`getUserMedia` at `CAMERA_CONSTRAINTS`) or a screen (`pickScreen`, as the call does, `contentHint`
`detail`, stopped on `ended`) with no call, shows it as your own media and keeps `previewCamera` / `previewScreen`.
A stop while capture is pending cancels it (a generation count). `take(kind)` hands a stream over without stopping it.
The constraints live in `lib/calls/media-constraints.ts` (re-exported by `call-config.ts`), so the preview pulls no
call code into first load. `canCapture(kind)`: a secure context and `navigator.mediaDevices` with that API.
`useProximityCall` makes one per canvas and routes the buttons: a preview that is on turns off; else a live call that
may send that kind (camera: a speaker, screen: an Editor) toggles as before; else the preview starts. It stops the
preview on leaving the mode, a tab change and unmount. The call gets the preview in its input (`preview`) and, while
live and on every preview change, `adoptPreview()`: it takes each kind it may send under the mode
(`CallVideo.adoptCamera` / `adoptScreen`, the same publish path as a toggle, no capture) and stops a preview of a kind
the mode forbids. On teardown it clears only the own media it held and keeps the rest of `self`
(`resetCallMedia(SELF_MEDIA_ID)`), so a preview it never took survives. `localOnly(self, media)` tells the bubble,
the Call dock and its Screen Share group a stream is a preview (the call's state off, the preview's on).

**Starting feeds** (Work Tracker 1558). The sharer: `CallVideo.sendCamera` / `sendScreen` set
`cameraPublishing` / `screenPublishing` and announce before awaiting the publish, so the op carries `video: null,
videoStarting: true` (`trackSignalOf`, `lib/calls/call-beacon.ts`, from the slots `cameraStarting`, `camera` and
their screen pair: `camera` is now "on and published", `cameraSent`, not merely on). When the publish settles, for
the stream still on, publishing clears, `cameraSent` takes the result, and it announces again: the locator, or
`video: null` with no flag after a failure. `republish()` sets `cameraSent` / `screenSent` on success; `stopCamera` /
`stopScreen` clear both flags. Peers: `receiveCallOp` keeps `videoStarting` / `screenStarting` on the `CallPeer`;
`chooseSubscriptions` counts a starting peer as a candidate to hear, `pickSeen` picks a starting peer as it would a
locator (so a starting feed takes its place in the caps), and `chooseSubscriptions` answers `seen` beside `wants`
(asking nothing for a starting one, which has no locator). `ProximityCall.hear()` hands `seen` to
`setCallFeedsWanted` (`lib/calls/calls-pending-store.ts`), which keys each `<id>|<media>`, starts a
`FEED_START_TIMEOUT_MS` timer for a key new to it, clears the timer of a key that left, and marks a key whose timer
fires expired until it leaves; it notifies only when the set of shown keys changes, so the walk's every `hear()` costs
a compare. Teardown calls `resetCallFeedsWanted()`. Your own: `selfStarting(self)` reads `camera` or `previewCamera`
`starting` (and the screen pair) from `callSelf()`. `useCallPending(media)` joins both into the pending map:
`pendingFeeds(wanted, media, self)`, pure, keeps a kind only while its id has no stream of that kind.

**State** (`lib/calls/calls-store.ts`): `CallPeer` gains `video` and `screen` locators. A separate media store (`calls-media-store.ts`) holds
the streams the bubbles draw (`callMedia()`: presence id → `{ video?, screen? }`, `self` for your own), and the
maximised bubble (`setCallMaximised`). Maximising a bubble that is not received any more clears it.

## Interfaces and contracts

- `CallTrackOp` gains `video?: CallTrackLocator | null` and `screen?: CallTrackLocator | null`, parsed by
  `parseCallTrack` with each locator's `trackName` held to its slot (`parseCallTrackLocator(v, name)`).
- `CallTrackOp` gains `videoStarting?: true` and `screenStarting?: true`: `parseCallTrack` keeps `true`, drops
  `false` and refuses the op for anything else. `CallSignal`'s `call-track` carries them too.
- `CallTracksRequest.publish` gains `trackName?: CallTrackName`. A subscribe locator may carry `layer?: CallLayer`.
- `PUT /api/documents/:id/calls/layer`: `CallLayerRequest = { sessionId, sessionToken, tracks: { mid, sessionId,
trackName, layer }[] }`, at most `MAX_SUBSCRIBE_BATCH`, `trackName` `cam` only. Answers `CallTracksResponse`.
- New refusal: `403 { error: 'calls_editor_only' }` for a screen publish without an Editor's grant.
- `TRACK_KINDS` (`calls-mode.ts`): `mic` audio, `cam` video, `screen` screen.

## Data and persistence

Nothing is stored. Streams live in memory for the call's life and are stopped on leaving.

## Errors and edge cases

- Camera refused: `camera: 'blocked'`, the button reads **Camera Blocked**; pressing it asks again.
- Screen picker cancelled: back to `off`, no error.
- The browser's own Stop on a share (the track's `ended`): the same as Stop Sharing.
- `calls_off` reason `audio-only` on a video or screen request: the mode becomes `audio-only` and camera and share
  stop (never an error).
- A locator refused by Realtime (the publisher left): never asked again until a new locator.
- A `tracks/update` refused (`update_track_error`): the bubble stays on whatever layer it had.
- A starting feed that never arrives: its key expires after `FEED_START_TIMEOUT_MS` and the starting bubble goes; a
  stream arriving later shows as usual. A publish that fails sends `video: null` (or `screen: null`) without the flag,
  so peers drop it at once. A received stream with no first frame: `MediaBubble` stops its spinner after the same
  timeout and keeps the tint.
- An op from an older browser carries no flags: its feeds show from the locator on, the spinner covering only the
  subscription and the first frame.

## Security and trust

- **Stopping someone else's share** (#469). `call-stop-share {targetId}` passes the room's gate from an Editor only
  and is addressed to the target. The room records the target's current screen token (from their last `call-track`)
  as stopped, and the mint route answers `stopped` (as `not_heard`) to a new subscription to that screen until the
  sharer's `call-track` names no screen or a new one. The sharer's call stops its screen unless the room stamped the
  sender something other than an Editor, then (only when a screen was running) calls `onShareStopped(from)`, which
  `useCanvasCall` turns into `toast.info(shareStoppedNotice(name))`, the name looked up in `remoteAvatars` (#504). UI: an Editor-only **Stop** (named "Stop Sam's Screen") on someone else's screen bubble (a
  sibling of the maximise button, top left, on hover, focus or always on a touch screen) and in the maximised panel's
  bar (focus then goes to the panel, never to Stop). Counted `StopOthersShare`.

- A screen publish is checked against the grant's level at the time (`edit`), and the session must be a speaker's.
- The room drops a `call-track` op carrying a `screen` locator or `screenStarting` from anyone but an Editor
  (`room-op-gate.ts`), and relays the flags only in its parsed op.
- A forged or stuck `videoStarting` costs a viewer one spinner bubble for at most `FEED_START_TIMEOUT_MS`: it asks
  the SFU for nothing.
- Track tokens are per publishing session, as before: a locator from another Space is refused before Realtime.

## Performance and limits

- `pickSeen` runs with `hear()`: linear in heard peers plus a sort of at most the heard set.
- `layoutBubbles` runs on every render of the bubble layer (each walk step): a sort of the groups, an order pass of
  at most n² adjacent swaps and a linear pack, with n at most 9 (6 cameras, 2 screens, your own). Held under a CPU
  budget by a test of 1,000 layouts of the worst case.
- A `<video>` per received bubble, at most 6 + 2 + your own two. Bubbles re-render on a walker's step only for their
  own position (one style change), never the video element.
- A hidden tab with the mini view open receives at most `MAX_MINI_VIEW_VIDEOS` (4) cameras on the `h` layer (half
  size, 300 kbps, 24 fps) and nothing else; its decode cost is measured in the space mini view blueprint's
  "Performance and limits".
- Off-screen and hidden-tab rules close subscriptions, so the SFU stops sending; the bubble code adds nothing to the
  canvas chunk until a call starts except the bubble layer, the media store and the local preview (about a hundred
  lines, constraints included). A preview captures only on a press and adds no per-frame work beyond its own bubble.

## Presentation and UX

- **Wrapping** (#487). `layoutBubbles(boxes, prevOrder, view)` takes the visible canvas across (`BubbleView`, from
  the call's snapped view rect, half a snap step in from each edge; each edge is snapped on its own, so the
  right one never lands past the screen's, #503). A row wider than it is cut, in its stable order,
  into runs that fit (a person's group never splits; one wider than the view gets a run alone); each further run is
  lifted its height plus `BUBBLE_GAP_PX`, and a lifted group's tail is hidden. Every run, wrapped or not (#503), is
  held inside the view by `keepInside`: each box's left is clamped between the view's left plus the run before it and
  the view's right less the run from it on. Both bounds step by a box's width plus the gap, as packed lefts do at
  least, so the clamp keeps the order and the gaps and moves only the boxes that would run off; one box wider than the
  view keeps its left end in view. `dy` comes back beside `dx`, and the rects handed to the speech layer include
  the lift.

- **Starting** (Work Tracker 1558): `MediaBubble` takes `stream: MediaStream | null`. Null is a starting bubble
  (`StartingTile` in `components/calls/FeedStarting.tsx`, beside `FeedSpinner` and `useAwaitingFrame`): the same tile
  and ring, `data-call-bubble-starting`, a `role="status"` holding `FeedSpinner` (the shared `Spinner` from
  `@liveworkspace/ui`, 20 px, 14 px compact, white, centred, still under reduced motion) over **Starting…** (10 px,
  white 85%, left off when compact) and a screen-reader line "Sam's Camera is starting"; the name chip stays, no
  maximise button, no hover scale, no Stop, no tags. With a stream, the same spinner sits over the tint until
  `MediaVideo`'s `onFirstFrame` (its `loadeddata`), then fades with the video's 200 ms fade in; a stream without a
  frame after `FEED_START_TIMEOUT_MS` drops the spinner. An `inset` with `stream: null` is a plain circle with a 12 px
  spinner, not a button. `CallBubbles` reads `useCallPending(media)` and counts, lays out and draws a group for a
  pending kind as for a stream (`countOf`, `shownMedia`), so the box is the size the feed will be; the layer shows
  while either map has anything. `TalkingBars` treats a pending id as wearing a bubble. `ScreenView` and the mini
  view read streams only (the spec's choice).
- `components/calls/MediaBubble.tsx`: the one bubble (camera or screen), and `CallBubbles.tsx`, the layer that places
  them above characters (just over the head, `BUBBLE_LIFT_PX` = `AVATAR_HEAD_CHROME` + 8), each with its talking equaliser on its top-left corner (`BubbleBars` in `TalkingBars.tsx`; `TalkingBars` skips anyone wearing a bubble), one bubble when a person has both: the screen, with the camera as `MediaBubble`'s `inset` circle (`data-call-bubble-inset`, bottom left, 34% of the width, its own maximise button beside the screen's, never inside it); `countOf` counts such a group as one bubble.
- **Top chrome** (`layoutBubbles`): `BubbleView.top` is the highest a bubble's top may sit,
  `computeViewportCanvasRect(...).y + SPEECH_TOP_CLEAR / zoom` from the exact (unsnapped) view (`bubbleTop` in
  `useCanvasCall.ts`). A box whose laid-out top (lift included) is above it and that carries `below` (the feet plus
  `BUBBLE_GAP_PX`, set by `CallBubbles`) gets `dy = below - lift - (bottom - height)`: its top at `below`, a wrapped
  run stacking down. `flipped` (id to whether its tail shows: the first run only) goes to `Group`, which draws the tail
  `-top-[5px]` (`data-call-bubble-tail="up"`). The rects handed to speech include the flip.
- **Close together** (`lib/calls/bubble-layout.ts`, pure): `layoutBubbles(boxes, prevOrder)` takes each person's
  bubble group as a box (`{ id, x, bottom, width, height }` in canvas px: centred on the head, bottom
  `BUBBLE_LIFT_PX` over it, `groupWidth(count)` wide, 16:9 tall) and answers each group's sideways nudge `dx`, its
  laid-out rect and the order used. Rows: boxes sorted by top, a box joins the row above when it starts less than
  `BUBBLE_GAP_PX` below the row's lowest bottom. Order within a row: the previous order (`prevOrder`), new ids put in
  by x, then adjacent pairs swapped only when the left one's x is more than `BUBBLE_SWAP_PX` right of the other's
  (a new id swaps on any inversion). Packing: the classic ordered 1D cluster merge, each cluster's left edge the mean
  of its members' wanted lefts less their offsets in it (least squares), merged with the cluster before while they
  come within `BUBBLE_GAP_PX`. `CallBubbles` keeps the order in state, adjusted during render (it settles in one
  extra render, as the order it hands back is already stable), passes each `Group` its `dx`, and writes the rects to
  its `rectsRef` (`useCallBubbleRects`, made in `Canvas.tsx`; emptied with no stream and on unmount) after each commit.
- **Nobody close enough**: `CallBubbles` reads `useCallSelf()` and hands your own group `alone` while the call is
  `live` and `someoneNear` is false; `MediaBubble` then shows `NobodyNearTag` (`data-call-nobody-near`, bottom right,
  where a preview's Only You tag goes, which wins).
- **Crowds** (`crowdedIds` in `lib/calls/bubble-layout.ts`, pure): each bubble wearer's head as `{ id, x, y, count }`;
  two join when within `BUBBLE_CROWD_REACH_PX` (360) across and `BUBBLE_CROWD_RISE_PX` (120) up or down, chained
  (union-find over at most the 9 groups the caps allow); a chain holding `BUBBLE_CROWD_COUNT` (3) bubbles or more is a
  crowd. Someone already in the previous crowd joins at 1.25 times the reach (hysteresis). `CallBubbles` keeps the
  set in state like the order and lays out a crowd's groups at `BUBBLE_COMPACT_WIDTH_PX` (120); `MediaBubble` takes
  the width (eased over `BUBBLE_NUDGE_MS`) and `compact`, which drops the name chip (`data-call-bubble-name`, top
  right, hidden on hover where the maximise mark shows).
- A group's inner row carries the nudge as `translateX(dx)` with a `BUBBLE_NUDGE_MS` ease-out transition (off under
  reduced motion), apart from the outer box's `left`/`top` glide, so a swap slides while a walk keeps its linear
  glide. The tail: a 10 px square turned 45°, the person's colour, under the row, at `tailShift(dx, width)` off the
  row's centre (`-dx` held `BUBBLE_TAIL_INSET_PX` inside each end), with the same transition.
- **Speech clear of bubbles**: `Canvas.tsx` hands the same ref to `AvatarSpeechLayer` as `obstacles`; the layer's
  flight loop lifts each speech bubble by `speechLift` (`packages/avatar/src/speech.ts`, the
  [avatar speech blueprint](../../008-canvas/blueprints/avatar-speech.md)).
- `components/calls/MaximisedBubble.tsx`: the large panel, a fixed overlay outside the canvas transform, marked
  `data-call-maximised`. With the bubble layer (`data-call-bubbles`) it is listed in `CHROME_OVER_CANVAS`
  (`hooks/canvas/useCanvasSurfaceGestures.ts`), so a press on it never starts a walk to the spot behind it.
- `components/calls/ScreenShareStripGroup.tsx`: the **Screen Share** group while you share (the Sharing indicator and
  Stop Sharing), and `useScreenSharing()`, the one boolean the Call dock (`CallDock.tsx`) reads to add it after the
  call group behind a divider. The avatar palette no longer reads it: its look stays. It replaced the floating
  ScreenShareBar.
- `CallStripGroup.tsx`: Camera and Share Screen segments after the microphone (Share Screen hidden while
  the share is on, Stop Sharing being the Screen Share group's); **Video Paused** under audio only.

## Accessibility

Bubbles are buttons with `aria-label` "Maximise Sam's camera"; the panel is a dialog labelled by its title, Escape
restores, focus moves to Restore on open and back to the bubble on close. The Screen Share group's Sharing indicator is a `status` region.
`<video>` elements are muted (`muted`, `playsInline`): voices come through the audio graph.

## Testing

| Rule                                                         | Test                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Locators held to their slot; video and screen fields         | `../packages/api-schema/src/call-voice.test.ts`                           |
| Track kinds for `cam` and `screen`                           | `../packages/api-schema/src/calls-mode.test.ts`                           |
| Publish by name and role; layer route; audio-only refusals   | `apps/api/src/routes/calls.test.ts`                                       |
| Simulcast subscribe and `tracks/update` shapes               | `apps/api/src/calls/realtime-api.test.ts`                                 |
| Room drops a non-Editor's screen locator                     | `apps/api/src/room-op-gate.test.ts`                                       |
| Earshot, viewport, hidden tab, caps, maximised kept          | `apps/editor/lib/calls/bubbles.test.ts`                                   |
| Hidden tab with the mini view: 4 nearest small cameras       | `apps/editor/lib/calls/bubbles.test.ts`, `proximity-call.test.ts`         |
| Rows, nudge, swap hysteresis, layout CPU budget              | `apps/editor/lib/calls/bubble-layout.test.ts`                             |
| Flip under the feet clear of the top chrome, tail up         | `bubble-layout.test.ts`, `CallBubbles.test.tsx`, `useCanvasCall.test.tsx` |
| Speech lift past bubbles                                     | `packages/avatar/src/speech.test.ts`                                      |
| Keys per track, layer change, publish by name                | `apps/editor/lib/calls/sfu-session.test.ts`                               |
| Camera and share on and off, ended, audio-only stops them    | `apps/editor/lib/calls/proximity-call.test.ts`                            |
| Strip segments per role, Video Paused                        | `apps/editor/components/calls/CallStripGroup.test.tsx`                    |
| Preview: captures, sends nothing, stops, cancels, releases   | `apps/editor/lib/calls/local-preview.test.ts`                             |
| Join adopts a preview without a second prompt; roles; mode   | `apps/editor/lib/calls/proximity-call.test.ts`                            |
| Buttons offered without a room; routing; mode and tab stop   | `apps/editor/lib/calls/useProximityCall.test.tsx`                         |
| Preview role per level                                       | `apps/editor/lib/share-roles.test.ts`                                     |
| Bubble, maximise, restore, Escape, Screen Share group        | `apps/editor/components/calls/*.test.tsx`                                 |
| Starting flags parsed; a non-Editor's screenStarting dropped | `call-voice.test.ts`, `apps/api/src/room-op-gate.test.ts`                 |
| Sharer sends starting, then the locator or nothing           | `apps/editor/lib/calls/proximity-call.test.ts`                            |
| A starting peer is heard and seen, asks nothing              | `apps/editor/lib/calls/bubbles.test.ts`, `proximity-call.test.ts`         |
| Pending: wanted minus streams, timeout, self starting        | `apps/editor/lib/calls/calls-pending-store.test.ts`                       |
| Starting bubble, spinner until first frame, inset, layout    | `apps/editor/components/calls/CallBubbles.test.tsx`                       |

## Constants and configuration

| Constant                | Value                               | Why                                        |
| ----------------------- | ----------------------------------- | ------------------------------------------ |
| `MAX_VIDEO_BUBBLES`     | 6                                   | The card's cap: the nearest six            |
| `MAX_SCREEN_BUBBLES`    | 2                                   | A screen is about three bubbles of traffic |
| `MAX_MINI_VIEW_VIDEOS`  | 4                                   | A hidden tab's mini view tiles (D142)      |
| `BUBBLE_VIEW_MARGIN_PX` | 120                                 | An edge bubble does not flicker            |
| `BUBBLE_WIDTH_PX`       | 180                                 | A face and a screen readable at 100%       |
| `BUBBLE_GAP_PX`         | 8                                   | Between bubbles, and a person's two        |
| `BUBBLE_SWAP_PX`        | 24                                  | Crossing needed before two bubbles swap    |
| `BUBBLE_NUDGE_MS`       | 220                                 | A swap slides, quick enough to follow      |
| `BUBBLE_TAIL_INSET_PX`  | 14                                  | The tail stays off the rounded corners     |
| `FEED_START_TIMEOUT_MS` | 45000                               | Past the ~30 s a slow feed takes (WI 1558) |
| `CAMERA_CONSTRAINTS`    | 1280×720, 24 fps ideal              | The large layer's source                   |
| `CAMERA_ENCODINGS`      | `f` 1.5 Mbps; `h` scale 2, 300 kbps | The card's cost figures                    |
| `SCREEN_CONSTRAINTS`    | ≤1920×1080, 5 to 15 fps             | The card's cap                             |
| `SCREEN_MAX_BITRATE`    | 1 Mbps                              | About 0.45 GB per viewer-hour              |
