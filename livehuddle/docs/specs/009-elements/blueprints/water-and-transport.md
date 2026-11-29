# Water and Transport: blueprint

Derived from [Water and Transport](../water-and-transport.md). Modelled on the [Road's blueprint](road.md).

## Files

| File                                                                                                                      | Role                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/avatar/src/water-crossing.ts`                                                                                   | Pure: `RIVER_BANK`, `longRun`, `riverBank`, `riverWater`, `riverWaterBoxes` (the water less the bridges that cross it bank to bank)        |
| `packages/avatar/src/collision.ts`                                                                                        | `river` joins `WATER_KINDS`; its water boxes become `solid`, `water` fence edges                                                           |
| `packages/avatar/src/office-geometry.ts`                                                                                  | `isFloorShape` (river, bridge, train-line); footprints of the Bus Stop and Food Truck; `FOOD_TRUCK_HOURS`, `foodTruckOpen`, `drinkFromNow` |
| `packages/document/src/office-transport.ts`                                                                               | `RIVER_FILL`, `riverParts`, `bridgeParts`, `trainLineParts`, `trainTrack`, `TRAIN_TRACK`, `BUS_STOP_VIEW`, `FOOD_TRUCK_VIEW`               |
| `packages/document/src/piece-variants.ts`                                                                                 | `TRAIN_LINE_VARIANTS` (`plain`, `platform`), the Platform's size                                                                           |
| `packages/document/src/shape-kind.ts`, `shape-kinds.ts`, `office.ts`                                                      | The five kinds; river, bridge and train-line drawn to size                                                                                 |
| `packages/document/src/colors.ts`, `paint-order.ts`, `furniture-facing.ts`, `shape-factory.ts`, `svg-render-faces.ts`     | Fill, backdrop ranks (river and line 1, bridge 2), `turnFlat`, defaults, the SVG faces                                                     |
| `apps/editor/components/canvas/collab/TransportViews.tsx`                                                                 | The 2D views                                                                                                                               |
| `apps/editor/components/palette/tile-defs/transport-tiles.tsx`, `palette-icons-transport.tsx`, `space-category-groups.ts` | The six tiles in Garden, the new **Street** group                                                                                          |
| `apps/editor/lib/real-3d/models/transport.ts`                                                                             | `TRANSPORT_MODELS`: river banks and water, bridge (low or high), track and platform, shelter, truck                                        |
| `apps/editor/lib/real-3d/models/transport-movers.ts`                                                                      | The movers' geometry: carriage (tinted body), bus, leaf, ring, unit box                                                                    |
| `apps/editor/lib/real-3d/bridge-geometry.ts`                                                                              | `bridgeProfile`, `bridgeOverTraffic`, `bridgeTops` (the `PadTop`s a character stands on)                                                   |
| `apps/editor/lib/real-3d/outdoor-motion.ts`                                                                               | Pure: `outdoorRuns` and the schedules (`riverMotion`, `lineMotion`, `busMotion`, `laneHasBus`, `truckMotion`, `fountainMotion`)            |
| `apps/editor/components/canvas/real-3d/fade-instances.ts`                                                                 | `FadeInstances`: one instanced mesh with per-instance colour and an ordered-dissolve fade                                                  |
| `apps/editor/components/canvas/real-3d/outdoor-motion-mesh.ts`                                                            | `OutdoorMotion`: five lazily built `FadeInstances`, `update` each frame                                                                    |
| `apps/editor/components/canvas/real-3d/road-traffic-mesh.ts`                                                              | `update(..., busy)`: a lane with a bus on it sends no car                                                                                  |
| `apps/editor/components/canvas/real-3d/Real3DLayer.tsx`                                                                   | Builds `OutdoorMotion` once the board has one of these pieces; updates it after the traffic; never `stir`                                  |
| `packages/templates/src/template-builders-outdoor.ts`, `template-builders-campus.ts`                                      | City Park's river and bridge; Company Campus's bus stop and food truck across the street                                                   |
| `packages/templates/src/template-3d-fit.ts`, `template-roomy.ts`                                                          | River and line are open air and outdoors only; grow along their length; floor                                                              |

## Domain and naming

| Term        | Identifier         | Meaning                                                                                                                            |
| ----------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Bank        | `RIVER_BANK`       | 14 px each long side (`min(14, across / 5)`); walkable                                                                             |
| Water box   | `riverWaterBoxes`  | The water cut along its length by every bridge covering its whole width                                                            |
| Track band  | `TRAIN_TRACK`      | 96 px across; a Platform's track lies past its platform                                                                            |
| Train slot  | `TRAIN_SLOT_S`     | 150 s; one train each, 3 or 4 carriages at `TRAIN_SPEED` 420 px/s                                                                  |
| Bus slot    | `BUS_SLOT_S`       | 200 s; a bus in `BUS_CHANCE` 0.75 of them, `BUS_DWELL_S` 7 s at the stop                                                           |
| Stop's road | `BUS_REACH`        | 96 px: the nearest driving road this close and alongside                                                                           |
| Lunch       | `FOOD_TRUCK_HOURS` | 11:30 to 14:00 local                                                                                                               |
| Footbridge  | `BRIDGE_HIGH_DECK` | 46 (before `RISE`); 8 steps a flight, each flight `min(80, 0.3 × span)`; low deck 4                                                |
| Step reach  | `FLOOR_STEP_REACH` | 30 as drawn: the highest top a walker steps onto from where it stands (a Stage's deck is 24, a footbridge step 7.2, its deck 64.4) |

## Behaviour and state

- **Seeds and time** as the Road: FNV-1a of the id, mulberry32, `Date.now() / 1000`. Nothing stored or sent.
- **Runs** (`outdoorRuns(elements)`): built when the board changes; an empty result when none of these pieces (or a
  fountain) is present, so a board without them builds no mesh. Lines and stops whose middle lies in a room or
  corridor run nothing.
- **Crossings**: a Road or Garden Path box lying across a line gives the line a crossing at its middle; its lamps blink
  `floor(t * 2) % 2` from 3 s before the train's nose reaches it until its tail is past.
- **Bus lane**: `laneHasBus(stops, roadId, lane, from, to)` answers the Road's traffic per car's window, so no car
  departs onto a lane the bus will be on.
- **Food Truck**: the clock is read every 15 s; walking up while open goes through `drinkFromNow`.
- **Reduced motion**: rivers, trains, buses and fountains draw nothing moving; the crossing posts stand dark; the
  truck's hatch still shows its state.

## Performance and limits

- Capacities: 1536 boxes, 64 leaves, 160 rings, 64 carriages, 24 buses; past them an instance is left out.
- In view by the Road's test (corners and middle projected, 10% margin). Module scratch values; no per-frame allocation.
- Measured (2026-11-28, `cpuMsOf`, Apple laptop, 1800 frames): ten of every piece, about 975 instances a frame, 0.11
  ms of CPU a frame (test budget 0.5 ms). The Road's ten roads: 0.013 ms.

## Testing

- `packages/avatar/src/water-crossing.test.ts`: banks, cuts, part-way bridge, collision across a bridge.
- `packages/document/src/office-transport.test.ts`: drawings, the Platform type, turning, paint order, lunch hours.
- `apps/editor/lib/real-3d/bridge-geometry.test.ts`, `outdoor-motion.test.ts`: profiles, decks, schedules,
  crossings, bus lane, truck, fountain, determinism.
- `apps/editor/components/canvas/real-3d/outdoor-motion-mesh.test.ts`: one instanced mesh per sort, reduced motion,
  off view, the CPU budget.

## Constants and configuration

All in the files above; no settings. Line colours `LINE_TONES` (six), bus cream `#f3ead2` and teal `#2f9c95`.
