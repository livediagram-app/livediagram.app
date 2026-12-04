# Walk stick

Derived from [Avatar mode](../avatar-mode.md) "Walking" (the walk stick, Work Tracker 1536; on every device, Work
Tracker 1560; a phone's corner, Work Tracker 1561), with
[3D view](../3d-view.md) "Turning the camera" and [Chair](../../009-elements/chair.md) "Any movement stands you up".

## Files

| File                                                           | Role                                                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `packages/avatar/src/walk-stick.ts`                            | Pure: `stickPush`, `stickPace`, `steerDirection`, `steerPace`, the constants, the channel               |
| `packages/avatar/src/arrow-turn.ts`                            | The camera's turn as set (exact); `planDir` rounds it, `planVector` turns a screen vector               |
| `packages/avatar/src/hooks/useAvatarStick.ts`                  | The walk's listener on the channel: writes `heldRef.current.stick`, stands you up, rests                |
| `packages/avatar/src/hooks/useAvatarKeys.ts`                   | `AvatarHeldKeys.stick`; a key change keeps the stick's push                                             |
| `packages/avatar/src/hooks/useAvatarWalkLoop.ts`               | Steers by `steerDirection`, at `steerPace`                                                              |
| `apps/editor/components/canvas/walk-stick/WalkStick.tsx`       | The pad and the knob: its own pointer, the knob moved by a ref, the run rim, the spring, its hover card |
| `apps/editor/components/canvas/walk-stick/walk-stick-place.ts` | `walkStickCorner`: whether it shows, where in the row, and whether a phone's Turn and Fit show (pure)   |
| `apps/editor/components/canvas/CanvasChrome.tsx`               | Mounts the stick in the bottom-right cluster's row while the avatar palette shows                       |
| `apps/editor/components/calls/useCallDockFit.ts`               | Counts the stick as one of the row's buttons (its `[data-cluster-buttons]` span), unchanged             |
| `apps/editor/hooks/canvas/useCanvasPinchZoom.ts`               | Counts only the touches not on the stick (`[data-walk-stick]`)                                          |
| `apps/editor/hooks/canvas/useCanvasPanAndMarquee.ts`           | A pan follows only the pointer that started it (`PanState.pointerId`)                                   |
| `apps/editor/hooks/canvas/useCanvasSurfaceGestures.ts`         | Starts a pan with its pointer's id; the stick is `[data-floating-panel]`, so it walks never             |

## Domain and naming

| Term        | Identifier             | Meaning                                                                                    |
| ----------- | ---------------------- | ------------------------------------------------------------------------------------------ |
| Walk stick  | `WalkStick`            | The on-screen thumbstick (never "joystick" or "d-pad" in code or copy)                     |
| Push        | `StickPush`            | The knob's offset over its travel, screen space, length 0 to 1                             |
| Pace        | `stickPace(m)`         | The walk-speed factor for a push of length `m`: 0 in the dead zone, up to the run's factor |
| Stick steer | `AvatarHeldKeys.stick` | The push turned onto the plan, as the loop reads it; absent when the stick does not steer  |
| Rested      | `spent` (in the hook)  | A press whose steering a sit (or a shove, a reaction, a jump to a spot) cut off            |
| Channel     | `listenToStick`, ...   | One listener per page (the active walk); the stick writes `pressStick` / `moveStick` / ... |

## Behaviour and state

1. `pointerdown` on the pad, a primary press only while no other pointer holds it: `setPointerCapture`,
   `preventDefault`, the pad's centre measured once (`getBoundingClientRect`), `pressStick()`.
2. Every `pointermove` of that pointer: `stickPush(dx, dy, STICK_TRAVEL_PX)` gives the push and the knob's offset; the
   knob is moved by `style.transform = translate3d(...)` on its ref (no React state), the rim's `data-running` is set
   when `stickPace(m) > 1`, and `moveStick(push)` tells the walk.
3. `pointerup`, `pointercancel` and `lostpointercapture` of that pointer: `releaseStick()`, the knob's transform back
   to none with the spring transition (none under reduced motion), `data-running` cleared.
4. `useAvatarStick`, while the mode is on, holds the channel's listener:
   - `press`: a new gesture; `spent` and `steering` false.
   - `move(push)`: ignored while `spent` or `walkInputBlocked()`. If steering and `heldRef.current.stick` is gone (a
     sit, a shove, a reaction or a teleport reset `heldRef`), the press is `spent` and nothing steers until the
     next press. A push in the dead zone writes `stick: undefined` (the character stops). Otherwise the first push of
     the press calls `onSteer()` (`stopWalk`, aim cleared, `standUp`) and `track('Canvas', 'Used', 'WalkStick')`, then
     every push writes `heldRef.current = { ...heldRef.current, stick: planVector(push) }` and wakes the loop.
   - `release`: `stick` dropped, `steering` and `spent` false.
   - Leaving the mode removes the listener and drops the stick.
5. The loop's `steerDirection(held)` is the stick's unit vector when it steers, else `arrowDirection(held)`; its
   speed is `avatarWalkSpeed(scale) * steerPace(held)`: `stickPace(|stick|)` for the stick, else 1 or the run's factor
   with Shift. A click (`walkTo`) and the busy test read `steerDirection` too, so a tap while the stick steers walks
   nowhere, as with an arrow held.
6. A key change (`useAvatarKeys`) rebuilds the arrows and keeps `stick`; the stick wins while both steer.
7. `planVector(push)` turns the screen push by the camera's exact turn (`setArrowTurn` is passed the exact value; only
   `planDir` rounds it), the same turn `screenToPlan` uses for a pan.

## Interfaces and contracts

- `stickPush(dx, dy, travel): { x, y, knobX, knobY }`: `x, y` the push (length at most 1), `knob*` the offset in px
  clamped to `travel`. A zero or non-finite offset is the centre.
- `stickPace(m)`: 0 for `m < STICK_DEAD_ZONE`; `STICK_SLOWEST` rising linearly to 1 at `STICK_WALK_TO`; 1 rising to
  `AVATAR_RUN_FACTOR` at 1. Clamped to `[0, 1]` first.
- Channel: `listenToStick(fn)` (answers its stop), `pressStick()`, `moveStick(push)`, `releaseStick()`. No listener: the calls
  do nothing.
- `planVector(v, quarters = turn)`: `v` turned `-quarters` quarter turns (clockwise on screen is positive).
- `walkStickCorner({ phone, walking, avatarStripShown })`: `{ stick, phoneTurnAndFit }`. `stick` is `null` without
  the avatar palette, else `'corner'` on a phone (the row's only button while walking) or `'beside-dial'` (the inner
  row's item just before `ViewDialReader`); `phoneTurnAndFit` is `phone && !walking`, so a phone's
  `Space3DTurnButtons` and `ViewZoomControls pinchOnly` (its Fit) show only while editing.

## Errors and edge cases

- A second finger landing on the pad is not the stick's: the pad follows the first pointer only.
- The thumb sliding off the pad keeps steering (captured); lifting anywhere releases it.
- A tab blur or the mode ending mid-drag: the walk drops `stick` (the keys' blur reset, the leave effect); the stick's
  release later finds no listener or a reset hold and does nothing harmful.
- A walk-input block (a reader, a start, a dialog) mid-drag: pushes are ignored, the character stops (`stick` cleared
  on the first ignored push).
- Turning the camera mid-drag: the next push is turned by the new angle; a held still thumb keeps its old plan way
  until it moves (pushes come from `pointermove`).

## Security and trust

- Local input only: nothing is sent but the walk's usual presence. The telemetry carries no way, length or time.

## Performance and limits

- Per `pointermove`: one `stickPush`, one transform write, one attribute write, one object for `heldRef`, a no-op
  wake while the loop runs. No React state and no render per move; the stick renders on mount and when its
  placement changes.
- Per frame: `steerDirection` and `steerPace` add one `hypot` to the loop's step.
- Listeners: the pad's own React handlers; the channel's single listener lives as long as the mode. Placement is the
  row's flex layout: nothing is measured, so no observer runs.
- The pinch's touch filter walks `e.touches` (at most a few) per touch event.

## Presentation and UX

- The pad: 128 px round (`STICK_SIZE_PX`), the chrome's card (white, slate border, large soft shadow; slate-900 and
  slate-700 in dark), four small chevrons at its compass points (slate-500, slate-400 in dark). The knob: 56 px (`STICK_KNOB_PX`), white
  with a brand ring and a brand dot (slate-700 and brand-400 in dark), a deeper shadow while held (`data-held`).
- The rim lights `ring-brand-400` while the push runs (`data-running`).
- Travel: 40 px (`STICK_TRAVEL_PX`), so the knob's edge passes the pad's by 4 px at the rim, as a real stick's does.
- The spring back: `transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)`; none under reduced motion (`useReducedMotion`).
- Placement: an item of the bottom-right cluster's row (`relative shrink-0`), on its bottom line with the row's
  gutters, UI scale and landscape-notch inset. A desktop or tablet: the inner `flex items-end gap-2` row, after
  Space Settings and Undo / Redo (both hidden while walking), just before the 128 px view dial. A phone: the row's
  last item, in the corner, where Turn Left, Turn Right and Fit stood (they return on leaving the walk). With the
  Call dock in the row the stick is in the buttons' column, so `useCallDockFit` counts its 128 px and lifts the dock
  a line when the two do not fit.
- Pointer: `cursor-grab`, `cursor-grabbing` while held (`data-[held]`). Hover card (`HoverCard`): **Walk Stick**,
  "Drag to walk that way, further to run. The arrow keys steer too." (`WALK_STICK_HINT`).

## Accessibility

- `aria-hidden` and out of the tab order: a pointer-only twin of the arrow keys, which stay the accessible way to
  steer. Its hover card describes it to a mouse (`aria-describedby` to the card's hidden copy).
- Reduced motion: no spring, the knob returns at once.
- Contrast: the knob's brand ring and the chevrons sit on the white or slate-900 pad (non-text, 3:1 at least).

## Web Experience

- Mounted only while walking with the avatar palette up. It enters the row with the walk, as the avatar palette and the
  Call dock do (the strip morph), so the shift is the mode's own, never a later jump; its 128 px box is fixed from its
  first render.

## Observability

- `Canvas·Used·WalkStick`, once per press that steers, charted as Walk Stick Used in In the Space.

## Testing

| Rule                                                         | Test                                                                     |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Push clamps to the travel, dead zone, pace walk to run       | `packages/avatar/src/walk-stick.test.ts`                                 |
| The channel reaches the one listener, none is a no-op        | `packages/avatar/src/walk-stick.test.ts`                                 |
| Screen push turned by the exact camera turn                  | `packages/avatar/src/arrow-turn.test.ts`                                 |
| The stick steers over the arrows; pace from push             | `packages/avatar/src/walk-stick.test.ts` (`steerDirection`, `steerPace`) |
| First push stands you up, sit rests the press, release stops | `packages/avatar/src/hooks/useAvatarStick.test.tsx`                      |
| Pad drag moves the knob, tells the walk; release recentres   | `apps/editor/components/canvas/walk-stick/WalkStick.test.tsx`            |
| Shown on every device while walking only; a phone's corner   | `apps/editor/components/canvas/walk-stick/walk-stick-place.test.ts`      |
| Mouse drag steers; placed by the row; hover card             | `apps/editor/components/canvas/walk-stick/WalkStick.test.tsx`            |
| A pinch ignores the stick's finger                           | `apps/editor/hooks/canvas/useCanvasPinchZoom.test.tsx`                   |
| A pan follows only its own pointer                           | `apps/editor/hooks/canvas/useCanvasPanAndMarquee.test.tsx`               |

## Constants and configuration

| Constant          | Value | Provenance                                                          | Safe range |
| ----------------- | ----- | ------------------------------------------------------------------- | ---------- |
| `STICK_SIZE_PX`   | 128   | A thumb's reach on a phone; Apple's 44 pt target three times over   | 112 to 144 |
| `STICK_KNOB_PX`   | 56    | Bigger than a thumb's pad, so it is seen under it                   | 48 to 64   |
| `STICK_TRAVEL_PX` | 40    | The knob reaches just past the rim                                  | 32 to 48   |
| `STICK_DEAD_ZONE` | 0.15  | A resting thumb's wobble never walks                                | 0.1 to 0.2 |
| `STICK_SLOWEST`   | 0.4   | A creep past the dead zone, slower than a walk                      | 0.3 to 0.6 |
| `STICK_WALK_TO`   | 0.75  | Three quarters out is the size's own walk; the rest of the way runs | 0.6 to 0.9 |

## Defaults ledger

Rows D299 to D302 in [DEFAULTS.md](DEFAULTS.md).
