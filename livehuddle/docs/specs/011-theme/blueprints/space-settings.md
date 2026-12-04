# Space Settings blueprint

Derived from [Space Settings](../space-settings.md), with the tab-setting rules of
[Sky, light and weather](../../008-canvas/sky-and-weather.md) and the grid of [Floors](../floors.md#the-floor-picker).

## Domain and naming

- **Space Settings**: the screen, `SpaceSettingsDialog` (`apps/editor/components/dialogs/space-settings/`), mounted by
  `SpaceSettingsHost` (reads `EditorContext`). Section ids: `'floor' | 'weather' | 'nightDay'` (`SpaceSettingsSection`).
- **Weather setting**: `TabWeather = 'clear' | 'clouds' | 'rain' | 'snow'` (`packages/document/src/space-settings.ts`),
  stored in `Tab.weather`; Automatic is `null` in code and an absent field in storage. The scene's `WeatherKind`
  (`apps/editor/lib/real-3d/weather.ts`) has the same four values.
- **Time of day setting**: `Tab.timeOfDay`, an hour in `[0, 24)` in `TIME_OF_DAY_STEP` (0.25) steps; the cycle is
  `null` in code and an absent field in storage.
- **Space settings keys**: `SPACE_SETTINGS_KEYS = ['backgroundPattern', 'weather', 'timeOfDay']`, what Copy to All Tabs
  copies (`withSpaceSettingsOf`).
- **Space Settings button**: `SpaceSettingsButton` (`apps/editor/components/canvas/SpaceSettingsButton.tsx`), a
  `ClusterPopoverButton`, tour id `space-settings`. It replaces `FloorButton`; `FloorDialog` becomes `FloorGrid`.

## Behaviour and state

- The open flag lives in the tabs slice (`useEditorTabs`): `spaceSettingsOpen`, `setSpaceSettingsOpen`. Who may open
  it: `canChangeSpaceSettings({ level: can.level, readOnly: isReadOnly })`
  (`apps/editor/lib/space-settings-access.ts`, apart from the screen's words so the first load carries no sky tables),
  true only for `level === 'edit'` and not read-only. `EditorView` passes `onOpenSpaceSettings` to `TabBar` and
  `EditorCanvasHost` to `Canvas` only when it is true; otherwise `undefined`, so neither the row nor the button exists.
- `TabMenu` renders the **Space Settings** row in `ownGroup` when `onOpenSpaceSettings` is set; pressing it calls it and
  closes the menu. A read-only menu (`only`) and a connected tab's menu never show it.
- `CanvasChrome` renders `SpaceSettingsButton` when `onOpenSpaceSettings` is set, `!chromeAway` and `!walking`.
- `SpaceSettingsHost` renders the dialog while `spaceSettingsOpen` and `canChangeSpaceSettings` holds, for the active
  tab; it closes itself (sets the flag false) when the session loses the right. Opening tracks `UI / Opened /
SpaceSettings` once per open.
- The dialog holds only `section` (local state, `'floor'` first). Every value it shows comes from the tab prop, so a
  peer's change moves the ring or the slider while it is open.
- **Floor**: `FloorGrid` calls `setBackgroundPattern` (unchanged: `commitTabs`, `Canvas / Changed / <Floor>`), skipping
  the floor already worn (`floorPickChanges`).
- **Weather**: a tile press calls `setTabWeather(choice)` unless it equals `tabWeatherOf(tab)`; `commitTabs` with
  `withTabWeather` (null deletes the field), then `Canvas / Changed / Weather`.
- **Night & Day**: the switch calls `setDayNightCycle(on, hourNow)`: on deletes `timeOfDay`; off stores
  `normaliseTimeOfDay(hourNow)` where `hourNow` is the viewer's `localHour(new Date())` (or `DAY_HOUR` under Always
  Daylight, what they see); one `commitTabs`, `Canvas / Changed / DayNightCycle`. The slider calls
  `setTabTimeOfDay(hour)` through `patchActiveTabDebounced('timeOfDay', ...)` (one checkpoint per burst, ticks
  after), with debounced `TimeOfDay` telemetry.
- **Copy to All Tabs**: `useApplyStyleToAllTabs` with `restyle: withSpaceSettingsOf` and a `message` of
  `spaceSettingsCopyMessage`; it loads every tab first, commits once, toasts, and tracks `Tab / Changed /
SpaceSettingsAllTabs`. `applying` greys the button while it loads.
- **The scene**: `EditorCanvasHost` passes `tabWeather={tabWeatherOf(activeTab)}` and
  `tabTimeOfDay={tabTimeOfDayOf(activeTab)}`; `Canvas` hands them to `Real3DLayer`, which passes them to `useSceneSky`.
  Each change marks the sky stale, so the next frame works the light and weather out again (no 20 s wait).
  `skyHour({ pinned, alwaysDaylight, fixed, now })`: the review pin, else `DAY_HOUR` under Always Daylight, else the
  tab's fixed hour, else the local clock. `tabWeatherAt(setting, tabId, utcMs, reduced)`: reduced motion is clear;
  else the review pin; else a fixed setting at `amount` 1 (`clear` at 0); else `weatherAt`.

## Interfaces and contracts

- `packages/document`: `TabWeather`, `TAB_WEATHERS`, `TIME_OF_DAY_STEP`, `tabWeatherOf(tab): TabWeather | null`,
  `tabTimeOfDayOf(tab): number | null`, `normaliseTimeOfDay(hour): number`, `withTabWeather(tab, w)`,
  `withTabTimeOfDay(tab, hour | null)`, `SPACE_SETTINGS_KEYS`, `withSpaceSettingsOf(target, source)`. Each `with*`
  returns the same object when nothing changes.
- `Tab` gains `weather?: TabWeather` and `timeOfDay?: number`; the api's generated OpenAPI `Tab` schema follows.
- `useApplyStyleToAllTabs` (workbench) gains an optional `message?: (outcome, source) => string`; absent, the shared
  `styleAllMessage` as before.
- `SpaceSettingsDialog({ tab, tabCount, canvasColour, alwaysDaylight, copying, onSetFloor, onSetWeather,
onSetDayNightCycle, onSetTimeOfDay, onCopyToAllTabs, onClose })`: no editor context, so it renders in tests alone.

## Data and persistence

- Two optional tab fields, saved with the tab body and sent as `tab-meta` patches; a cleared field travels in the
  patch's `clear` list (`tab-broadcast-ops.ts`), so turning the cycle back on reaches every peer.
- No load migration: absent fields read as today's behaviour. Unknown values read as the defaults (`tabWeatherOf`,
  `tabTimeOfDayOf`) and are left as stored until the next change writes over them.

## Errors and edge cases

- One tab: Copy to All Tabs is disabled. A tab that cannot load keeps its own and the toast says so.
- A peer changes a setting while open: the props follow. The active tab changes while open: the dialog shows the new
  active tab (its name in the subtitle).
- Reduced motion: the dialog still sets the weather; the scene shows none, as before.
- A review pin (`?sky=`, `?weather=`) beats the tab's setting, so screenshots stay reproducible.

## Security and trust

- The editor gate is presentation only. The room drops a `tab-meta` patch from `participate` and `view`
  (`apps/api/src/share-roles.test.ts`), whatever field it carries.

## Performance and limits

- The dialog, its sections and its art are one `next/dynamic` chunk, loaded on first open; the cluster carries only
  the button and the tab menu only the row.
- A setting change costs one sky refresh (the same work the 20 s refresh does), never per frame. The slider ticks
  without history (one checkpoint per drag), so the undo stack never floods.
- Copy to All Tabs is one pass over the tabs (O(tabs)) inside one commit; its load step is the existing
  `loadAllTabs` sweep.
- The slider's gradient is built once per module (25 stops), not per render.

## Presentation and UX

- `Dialog size="3xl"`, sheet on a phone, centred from `sm` up. Header: `HeroDialogHeader` with `spaceSettingsHeroArt`.
- Section switch: a `role="tablist"` row of three tile buttons (glyph over name), `aria-selected`, the picked one in
  the accent; arrow keys move between them.
- Body: `h-[min(26rem,60vh)] overflow-y-auto`, padding 4 / 5; each section opens with one line of what it does.
- Weather: `grid-cols-2 sm:grid-cols-3` tiles (glyph, name, one line), `aria-pressed`, ringed when picked.
- Night & Day: a `SwitchRow` (**Night & Day Cycle**, "Follows each person's own clock"); when off, a range input
  0 to 23.75 step 0.25, its track the sky gradient, the readout `HH:MM, <Look>`; the Always Daylight note under it.
- Footer: a top border; "Changes apply to this tab only." on the left, **Copy to All Tabs** on the right inside a
  `HoverCard`.
- Every control has a pointer cursor and a visible focus ring.

## Accessibility

- Tablist and tabpanel wired with ids; tiles are buttons with `aria-pressed` and their names; the slider has
  `aria-label="Time of Day"` and `aria-valuetext` of the readout. The dialog traps focus and Escape closes.
- The hero art's one motion is `motion-safe` and stops after its runs.

## Web Experience

- Nothing loads at page start; the chunk loads on the first open. The body's fixed height means no layout shift
  between sections.

## Observability

- The telemetry events in the spec are the record. No new log.

## Testing

| Rule                                                                                    | Test                                           |
| --------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Reading, writing and clearing the two fields; same object when equal                    | `packages/document/src/space-settings.test.ts` |
| Unknown and out-of-range values read as the defaults                                    | `packages/document/src/space-settings.test.ts` |
| Copy carries the three keys and clears unset ones, nothing else                         | `packages/document/src/space-settings.test.ts` |
| Fixed hour and weather beat the clock and the spell; pins and Always Daylight beat them | `apps/editor/lib/real-3d/sky-settings.test.ts` |
| Who may change Space Settings; the copy toast's words                                   | `apps/editor/lib/space-settings.test.ts`       |
| The dialog's sections, picks, switch, slider and Copy to All Tabs                       | `SpaceSettingsDialog.test.tsx`                 |
| The tab menu row for an Editor; none for a read-only menu                               | `TabMenu.test.tsx`                             |
| The cluster button shows for an Editor in Edit only                                     | `SpaceSettingsButton.test.tsx`                 |
| A Participant's or Viewer's tab change is dropped                                       | `apps/api/src/share-roles.test.ts`             |
| The hero art keeps the art rules                                                        | `SpaceSettingsHeroArt.test.tsx`                |

## Constants and configuration

| Constant           | Value | Provenance                                          | Safe range   |
| ------------------ | ----- | --------------------------------------------------- | ------------ |
| `TIME_OF_DAY_STEP` | 0.25  | Quarter hours: fine enough to sit between two looks | 0.1 to 1     |
| Body height        | 26rem | The fifteen floor tiles' three rows on a desktop    | 22 to 32 rem |

## Defaults ledger

D11 to D13 in [DEFAULTS.md](DEFAULTS.md).
