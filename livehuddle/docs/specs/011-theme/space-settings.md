# Space Settings

Status: **built** (the owner, 2026-11-30). Blueprint: [blueprints/space-settings.md](blueprints/space-settings.md).

One screen that sets how a tab of a Space feels to be in: what it stands on, its weather, and its time of day.

## Why

The owner (2026-11-30): "I want a tab style menu back for livehuddle, but in it I don't choose like themes I choose
from Floor, Weather, Night & Day Cycle. I don't need one click presets, just let me configure each one of those via a
single Space Settings screen rather than separate ones. Any changes I make should apply to this tab only, but I can copy
them to all tabs in the space."

Until then the floor had a dialog of its own ([Floors](floors.md)), and the weather and the light could not be set at
all: they followed the Space's id and each viewer's clock ([Sky, light and weather](../008-canvas/sky-and-weather.md)).
The [Tab Style dialog](canvas-and-theme-dialog.md) stays gone: no themes, looks, fonts or finishes come back with it.

## Where it opens

- **The tab menu**: a **Space Settings** row (a glyph of a sun over a tiled floor) in the tab menu's own group, from the
  open tab's `...` and from the canvas right-click, in Edit and in Walk. The menu's other rows stay as they are.
- **The bottom-right cluster**: the **Space Settings** button stands where the Floor button stood (on a desktop just
  left of Undo and Redo, on a phone first in the row), with the same glyph; on a wide desktop it is named
  **Space Settings**. Its hover card: **Space Settings**, "This tab's floor, weather and night and day." It shows in
  Edit only, as Undo and Redo do ([Avatar mode](../008-canvas/avatar-mode.md#no-editing-chrome-while-walking)); an
  embed, zen mode or hidden chrome hides it too. Both open the one screen.
- The Floor button and the Floor dialog are retired into it: there is one screen, not one per setting.

## The screen

On a desktop a popover hanging from the cluster's **Space Settings** button, the Space in full view beside it (its
title and line in a plain header, no art); a second press on the button closes it. On a phone a drawer from the foot of
the screen. Opened from the tab menu's row with no button on screen (Walk), a centred modal (the owner, 2026-11-30).
The drawer and the modal carry the
[dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md) and its own art: a floor of
tiles in perspective under a sun and a drifting cloud, the sun in the accent rising into place, motion allowing. The
title is **Space Settings**, its line "For <tab name> only. Copy them to every tab of the Space below."

- **Three sections**, as a row of three tiles with glyphs under the header: **Floor**, **Weather** and
  **Night & Day**. One shows at a time; Floor first. The body keeps one steady height whichever is shown (it scrolls
  inside on a short screen), so the screen never jumps.
- **Floor**: the fifteen floors as picture tiles, exactly as [Floors](floors.md#the-floors) lists and draws them (three
  across on a phone, five on a desktop), the tab's floor ringed.
- **Weather**: five tiles with glyphs, the tab's choice ringed:

  | Choice    | Stored `weather` | What it does                                                                                |
  | --------- | ---------------- | ------------------------------------------------------------------------------------------- |
  | Automatic | absent           | Comes and goes as it always has: mostly clear, now and then cloud or rain, snow in December |
  | Clear     | `clear`          | Always clear                                                                                |
  | Cloudy    | `clouds`         | Cloud shadows always drift over the ground                                                  |
  | Rain      | `rain`           | Always raining outdoors                                                                     |
  | Snow      | `snow`           | Always snowing outdoors, in any month                                                       |

  A fixed weather is at full strength all the time (no fading in and out). Rain and snow still never fall inside a
  room. Under reduced motion there is no weather, whatever the tab says.

- **Night & Day**: six tiles, each with its slice of sky. **Follow the Clock** (the default) lets the light follow each
  viewer's own clock, as it always has. The other five hold the tab at one moment for everyone: **Sunrise** (06:30),
  **Day** (12:00), **Sunset** (18:30), **Dusk** (20:00) and **Night** (23:00), each on its look's key in the sky's day
  (the owner, 2026-11-30: "on day night cycle let me also lock in either day OR night", "and maybe others like
  sunset etc"). With a moment held, an **Exact Time** slider fine-tunes it, from 00:00 to 23:45 in quarter hours, its
  readout the time and the look it falls in (`18:30, Golden Evening`); the track is painted with the sky's colour
  through the day. A tile is marked while the tab's hour is exactly its own.
  A viewer with **Always Daylight** on (Settings > Appearance) still sees Day: that is their own preference, and the
  section says so to an editor who has it on.
- **The footer**: "Changes apply to this tab only." and a **Copy to All Tabs** button (a glyph of stacked tabs), its
  hover card "Give every tab of this Space this tab's floor, weather and night and day. One undo puts them back." It is
  greyed on a Space with one tab.
- **Night & Day and Weather show in the 3D view**; the flat plan draws only the floor. The sections' lines say so.

## Applying a change

- **At once, to this tab only**: each pick and slider move changes the open tab for everyone in the room
  straight away, and the dialog stays open so another can be tried. Closing it (the X, Escape, a click outside)
  dismisses it, nothing rolled back.
- **One undo step each**: a pick and a whole slider drag (not one per tick). Picking what the tab
  already has does nothing (no undo step, no event).
- **Copy to All Tabs** gives every other tab of the Space this tab's floor, weather and night and day (a setting this
  tab leaves at its default clears the others' to the default too), as **one** undo step, and says what it did in a
  toast ("Copied this tab's Space Settings to 3 other tabs."). A tab not yet opened in this browser is loaded first, so
  none is skipped; one that cannot load keeps its own, and the toast says so. Nothing else about the tabs changes.

## Stored data

Each setting lives on the tab (`Tab`, `packages/document`), so every tab keeps its own and they sync and save as any
tab edit does (a `tab-meta` patch to the room, the tab's autosave).

| Setting     | Field               | Values                                      | Absent means (today's look)               |
| ----------- | ------------------- | ------------------------------------------- | ----------------------------------------- |
| Floor       | `backgroundPattern` | a floor id or `blank` ([Floors](floors.md)) | the theme's own pattern, as always        |
| Weather     | `weather`           | `clear`, `clouds`, `rain`, `snow`           | Automatic: the shared, occasional weather |
| Night & Day | `timeOfDay`         | an hour, 0 to under 24, in quarter hours    | the cycle: each viewer's own clock        |

- **No migration.** Nothing was stored for the weather or the light before: Automatic and the cycle are what every
  stored Space already showed, so an absent field reads as exactly that and old Spaces keep their look. The floor was
  already the tab's.
- **Read defensively**: an unknown `weather` reads as Automatic; a `timeOfDay` that is not a finite number in range
  reads as the cycle. Choosing Automatic or turning the cycle on removes the field rather than storing a default.
- The api's OpenAPI `Tab` schema carries both fields.

## Share roles

| Role        | Space Settings                                                 | The settings                         |
| ----------- | -------------------------------------------------------------- | ------------------------------------ |
| Editor      | The tab menu row (Edit and Walk) and the cluster button (Edit) | Changes them for everyone on the tab |
| Participant | No row, no button (the session's `can.level` is not `edit`)    | Sees the tab's floor, weather, light |
| Viewer      | No row, no button                                              | Sees the tab's floor, weather, light |

A tab-scoped Editor's link changes the tabs it may (its own tab); Copy to All Tabs needs an Editor of the whole Space.
The room drops a Participant's or Viewer's tab change whatever sends it (`share-roles.test.ts`).

## Telemetry

- Opening: `track('UI', 'Opened', 'SpaceSettings')`.
- A floor pick: `track('Canvas', 'Changed', <Floor>)`, as it always was ([Floors](floors.md#telemetry)).
- A weather pick: `track('Canvas', 'Changed', 'Weather')`; Follow the Clock: `'DayNightCycle'`; a moment or a slider
  drag: `'TimeOfDay'` (debounced, once a drag).
- Copy to All Tabs: `track('Tab', 'Changed', 'SpaceSettingsAllTabs')`.

## Out of scope

- One-click presets or looks, themes, fonts and finishes (the owner: "I don't need one click presets").
- A Space-wide setting: every setting is the tab's.
- A per-viewer override other than Always Daylight; the window views stay picked by the floor.
