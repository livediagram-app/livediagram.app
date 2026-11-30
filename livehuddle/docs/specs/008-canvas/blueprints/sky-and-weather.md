# Sky, light and weather blueprint

Derived from [Sky, light and weather](../sky-and-weather.md). Part of the [Real 3D blueprint](3d-engine.md).

## Files

| File                                                        | Role                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/editor/lib/real-3d/time-of-day.ts`                    | Pure. `SKY_KEYS` (the five looks at their hours), `skyLookAt(hour)` blends them, `localHour(date)`, `DAY_HOUR`, `SKY_REFRESH_MS`.                                                                                                                                                                                |
| `apps/editor/lib/real-3d/weather.ts`                        | Pure. `weatherAt(spaceId, utcMs, reduced)`: the spell (`SPELL_MS`), its kind (`clear`, `clouds`, `rain`, `snow`) and its `amount` (0 to 1).                                                                                                                                                                      |
| `apps/editor/lib/real-3d/indoor-boxes.ts`                   | Pure. `indoorBoxes(elements)`: the axis-aligned box of every Room, Corridor and Office Pod (a turned one's box round it); `indoorAt`.                                                                                                                                                                            |
| `apps/editor/lib/real-3d/precip-field.ts`                   | Pure. `precipField(focus, boxes, kind, out)`: the drops' (or flakes') and rings' places in the 21 x 21 cells round the focus's cell.                                                                                                                                                                             |
| `apps/editor/lib/real-3d/night-wash.ts`                     | Pure. `nightWash(boxes)`: the floor wash's triangles, split along every box edge into outdoor and indoor cells.                                                                                                                                                                                                  |
| `apps/editor/lib/real-3d/lamp-lights.ts`                    | Pure. `lampLights(elements)`: each lamp's halo (its shade or lantern, at its height) and pool (on the floor or desk) by kind.                                                                                                                                                                                    |
| `apps/editor/lib/real-3d/window-views.ts`                   | Pure. `windowPanes(walls, elements)`: each window wall's pane quads, inside (the view) and outside (the glow), with the panorama's `u`, each window's view index and wall id (none for See Through); `writePaneFades` writes each window's fade from its wall's (Real3DLayer's cut-away), only where it changed. |
| `apps/editor/components/canvas/real-3d/sky-light.ts`        | Applies a sky look to the scene's sun and sky light (`Look.sky`, `Look.from`), the night wash's two meshes, the rooms' light, the ceiling pools and the lamps' glow layers.                                                                                                                                      |
| `apps/editor/components/canvas/real-3d/room-light.ts`       | `patchRoomLight()` (once, from `createLook`): the Lambert chunk patch and its three shared uniforms; `RoomLight` (boxes nearest the view, night, glow); `nearestRoomBoxes`.                                                                                                                                      |
| `apps/editor/components/canvas/real-3d/glow-spots.ts`       | `glowMaterial` (additive, `aFlicker` per instance, `FLICKER_TIME`), `glowLayer` (one instanced quad per layer), `anyFlicker`.                                                                                                                                                                                    |
| `apps/editor/lib/real-3d/ceiling-lights.ts`                 | Pure. `ceilingLights(boxes)`: a pool every `CEILING_SPACING` (220) across each indoor box, at most `CEILING_MAX` (600).                                                                                                                                                                                          |
| `apps/editor/components/canvas/real-3d/weather-mesh.ts`     | The rain streaks (`LineSegments`), rings, snow (`Points`) and cloud shadows, each one shader material whose only per-frame input is `uTime`.                                                                                                                                                                     |
| `apps/editor/components/canvas/real-3d/window-view-art.ts`  | Paints the one panorama texture (city, countryside, sea and mountains, each with its lights row) on a 1024 x 2048 canvas in eight rows of 256, once per page.                                                                                                                                                    |
| `apps/editor/components/canvas/real-3d/window-view-mesh.ts` | The windows' one mesh and shader (sky colours, scrolled clouds, the view and its night lights, the outside glow).                                                                                                                                                                                                |
| `apps/editor/components/canvas/real-3d/useSceneSky.ts`      | The hook Real3DLayer calls: builds the above from the board and the walls, reads `alwaysDaylight`, and its `update(now, focus)` per frame.                                                                                                                                                                       |

## Behaviour and state

- **The hour** (`skyHour`): the review pin, else `DAY_HOUR` (13) while `alwaysDaylight` is true, else the tab's fixed
  `timeOfDay` ([Space Settings](../../011-theme/blueprints/space-settings.md)), else `localHour(new Date())`,
  fractional (14:30 is 14.5). `alwaysDaylight` is read from `readUserPreferences()` at mount and on
  `PREFERENCES_CHANGED_EVENT`.
- **The look** (`SkyLook`): `sunColour`, `sunStrength`, `sunFrom` {x, y, z}, `skyColour`, `groundColour`,
  `skyStrength`, `wash` {colour, alpha}, `glow` (lamps and windows, 0 to 1), `fog` (rgba string), `night` (0 to 1,
  for the window view's sky and lights). `skyLookAt(h)` finds the two keys either side of `h` (wrapping at 24) and
  blends every number linearly, each colour per channel.
- **Keys** (hour: values): 0 and 5 Night; 6.5 Morning; 9 and 16.5 Day; 18.5 Golden evening; 20 Dusk; 21 and 24 Night.
  Day is `createLook`'s own numbers (sun `0xfff0d8` 1.75 from `SUN_FROM`, sky `0xe4efff` over `0xcbbf9f` 2.2).
- **Weather** (`tabWeatherAt`): reduced motion is clear; else the review pin; else the tab's fixed `weather` at
  `amount` 1 (`clear` at 0); else, Automatic, `weatherAt`: `spell = floor(utcMs / SPELL_MS)`; `u = fnv1a(spaceId + ':' + spell) / 2^32`. `u < 0.1` rain (snow
  when the spell starts in December, UTC), `u < 0.28` clouds, else clear. `amount` ramps over `FADE_MS` at each edge
  whose neighbouring spell's kind differs. Reduced motion: always `{ kind: 'clear', amount: 0 }`. Rain and snow
  multiply the sun by `1 - 0.45 * amount` and grey the sky toward `0xb8c2cc` by `0.35 * amount`; clouds by `0.9`.
- **Per frame** `update(now, focus)`: every `SKY_REFRESH_MS` (20 s) or when Always Daylight flips or the tab's settings change, recompute the look and
  the weather and apply them; each frame, when weather shows, set `uTime` and, when the focus moved into another
  cell (`CELL` 256 px), refill the drop field. The window view's `uTime` is set each frame. Nothing calls `stir()`.
- **Night wash**: drawn only while `wash.alpha > 0.005`. The outdoor mesh blends normally (navy, `wash.alpha`, half on
  dark paper); the indoor mesh is a warm white `#ffe7c2` at `0.1 * night`. `renderOrder` -3, `depthWrite` false,
  `depthTest` true, at z 0.2, so every model hides it. Rebuilt when the indoor boxes change.
- **Rooms lit**: `patchRoomLight` appends to `ShaderChunk.lights_pars_begin` (under `#ifdef LAMBERT`) `uRoomLight`
  (vec4: rgb light, w box count), `uRoomBoxes[32]` (vec4 x0 y0 x1 y1) and `uPartGlow` (vec4: x glow), and to
  `lights_fragment_end` the light: when `w > 0.5` and `geometryPosition.z < 180`, the first box holding the point adds
  `uRoomLight.rgb * diffuseColor.rgb` to `indirectDiffuse`; a fragment whose `diffuseColor` has a channel over 1.02 (a
  part built over-bright) adds `diffuseColor.rgb * uPartGlow.x` to its emissive. The values live in Float32Arrays put
  on `ShaderLib.lambert.uniforms`, which three's `cloneUniforms` keeps by reference, so one write reaches every
  program. `RoomLight.setNight(night, glow)` writes `#fff0d8 * 0.62 * night` (w 0 below 0.01 night) and `0.75 * glow`;
  `follow(focus)` re-picks the 32 nearest boxes when a board has more and the focus enters another 512 px cell.
- **Ceiling pools**: one `glowLayer` of `ceilingLights(boxes)` at z 0.5, `renderOrder` -2, `#ffe2b0` at `0.3 * night`.
- **Lamp glow**: three `glowLayer`s of one quad (pools at `renderOrder` -1, halos 1, cores 2, a core a third of its
  halo) with a soft radial texture made once, additive; opacities `0.95`, `0.7` and `1` times `glow` (a day of 0
  hides them). Rebuilt when the lamps change. `flickers` is true when any spot has a phase; while it is and the lamps
  are lit and motion is allowed, `update` sets `FLICKER_TIME` and answers true (ambient: software WebGL sleeps).
- **Window views**: one geometry, attributes `position`, `uv` (u along the panorama, v up the pane), `side` (1 inside,
  0 outside), `view` (the window's `WINDOW_VIEW_INDEX`: -1 Auto, 0 city, 1 countryside, 2 sea, 3 mountains). Inside:
  sky gradient by `night` and `warm`, clouds from the cloud row at `u + uTime * 0.004`, the view's row over it (Auto
  takes city or country by `uView`), its lights row times `night`, stars where `night` is high. A See Through window
  gets no quads at all (`windowPanes` skips it), leaving the frame's transparent glass slab. Outside: a warm
  `0xffd27a` at `glow * 0.85`, discarded when `glow` is 0. Rebuilt with the walls.

## Interfaces and contracts

- `skyLookAt(hour: number): SkyLook`: any finite hour, wrapped into [0, 24).
- `weatherAt(spaceId: string, utcMs: number, reduced: boolean): { kind: WeatherKind; amount: number }`.
- `indoorBoxes(elements): readonly Box[]` where `Box = { x0, y0, x1, y1 }`.
- `precipField(focus, boxes, kind, out: Float32Array): number` returns how many drops it wrote (x, y, phase each).
- `nightWash(boxes, region): { outdoor: Float32Array; indoor: Float32Array }` (x, y pairs, triangles).
- `lampLights(elements): readonly LampLight[]`, `LampLight = { x, y, z, halo, px, py, pool, poolZ, flicker? }`.
- `ceilingLights(boxes, max?): { x, y, r }[]`; `nearestRoomBoxes(boxes, focus, out, max?): number`.
- `windowPanes(walls, elements): { positions: Float32Array; uvs: Float32Array; sides: Float32Array; views: Float32Array }`
  (elements carry `windowView`; see `@livehuddle/document` `window-view.ts`).

## Data and persistence

Nothing is stored or sent but `alwaysDaylight` in the synced preferences blob ([User preferences](../../007-editor/user-preferences.md)),
each Window's `windowView` on its element (room-builder.md "Window"), and a tab's optional `weather` and `timeOfDay`
([Space Settings](../../011-theme/space-settings.md#stored-data)).
The Street Lamp is an ordinary `shape` element (`street-lamp`), as are the [outdoor lights](../../009-elements/blueprints/outdoor-lights.md).

## Errors and edge cases

- No 2D canvas (tests, an old browser): the panorama is a 1 x 1 grey `DataTexture`; windows still draw.
- A board with no windows, lamps or rooms: those meshes are empty and not drawn.
- A focus of null: the field stays round the last focus (first `{ x: 0, y: 0 }`).
- A window off every wall stands free: it shows no view (only window walls carry panes).
- A clock change or a tab hidden for hours: the next refresh catches up; nothing accumulates.

## Performance and limits

- Drops: rain `RAIN_PER_CELL` 7, rings 2, snow 6 per cell, 441 cells: at most 3,087 streaks, 882 rings, 2,646 flakes.
- Night wash cells: one per pair of box edges; 60 rooms make at most 121 x 121 cells (29,282 triangles), rebuilt only
  when the rooms change.
- Budgets (`cpuMsOf`, `cpuBudgetMs`): `skyLookAt` and `weatherAt` 1,000 times each within 5 ms; `precipField` for
  rain round 60 rooms within 4 ms; `nightWash` for 60 rooms within 25 ms; `windowPanes` for 200 windows within 5 ms;
  `ceilingLights` for 100 rooms within 3 ms; `nearestRoomBoxes` of 200 rooms 100 times within 15 ms; `setNight` and
  `follow` 1,000 times within 5 ms.
- Rooms lit in the shader: by day one uniform test; at night at most 32 box tests per lit fragment under z 180.

## Accessibility

Reduced motion: no weather, no drifting clouds in windows (`uTime` held at 0) and no flicker (`FLICKER_TIME` held);
the light, which does not move, still follows the clock. Always Daylight is a Settings toggle with its label and description.

## Observability

Settings: `UI · Toggled · AlwaysDaylightOn` / `AlwaysDaylightOff`; placing a Street Lamp `Element · Added · Street-lamp`.
The canvas carries `data-sky` (the nearest key's name) and `data-weather` (the kind) for tests and checks.

## Testing

A review aid: `?sky=<hour>` in the page's address holds the hour and `?weather=<kind>` the weather (at full
strength), so a reviewer sees night or rain at any time; reduced motion still wins over a pinned weather.

`time-of-day.test.ts` (keys, blend, wrap, Day equals the scene's look, budget), `weather.test.ts` (deterministic,
shares within the spell, about 7 in 10 clear over many spells, December snow, fades, reduced motion), `indoor-boxes`,
`precip-field` (no drop indoors, rebuild budget), `night-wash` (indoor and outdoor cover the region exactly, budget),
`lamp-lights` (every lamp kind), `window-views` (inside face toward the window's inside, each window's wall, its fade written only when it changes, budget), the settings
catalogue's round trip, and the Street Lamp's kind lists, footprint and model.

## Constants and configuration

`SPELL_MS` 3 h, `FADE_MS` 10 min, `CELL` 256, `FIELD_CELLS` 10 each way, `RAIN_FALL` 900 px/s from `PRECIP_TOP` 260,
`STREAK` 16, `SNOW_FALL` 60 px/s, `CLOUD_SPAN` 2,400 px, `CLOUD_WIND` 14 px/s, `CLOUD_DARK` 0.16, `SKY_REFRESH_MS` 20 s,
`DAY_HOUR` 13. Rows D154 to D158 and D296 to D298 of [DEFAULTS.md](DEFAULTS.md).

## Assets and external resources

The panorama is painted at runtime from code (no file, no licence): seeded rectangles, hills and soft ellipses.
