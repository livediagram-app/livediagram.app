# Outdoor lights blueprint

Derived from [Outdoor lights](../outdoor-lights.md). The light after dark is the
[Sky, light and weather blueprint](../../008-canvas/blueprints/sky-and-weather.md)'s.

## Files

| File                                                       | Role                                                                                                                                                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/document/src/office-outdoor-lights.ts`           | Pure. `OUTDOOR_LIGHT_TONES`, the four fixed drawings (`OFFICE_OUTDOOR_LIGHT_ART`), and Festoon Lights at its size: `festoonParts(w, h)`, `festoonBulbs(length)`, `festoonSag`.                 |
| `packages/document/src` lists                              | The five kinds in `ShapeKind`, `SHAPE_KINDS`, `OFFICE_KINDS`, the self-drawing, behaviour, animation and SVG lists; `festoon-lights` in `SIZED_OFFICE_KINDS` and `TURNING_KINDS` (`turnFlat`). |
| `packages/avatar/src/office-geometry.ts`                   | The four footprints (`OFFICE_FOOTPRINT`); Festoon Lights has none.                                                                                                                             |
| `apps/editor/lib/real-3d/models/outdoor-lights.ts`         | The 3D models, glowing parts over-bright (x 1.3 to 1.7); `OUTDOOR_LIGHT_Z`, `LAMPPOST_ARM`, `FESTOON_TOP`, `festoonStringZ`.                                                                   |
| `apps/editor/lib/real-3d/lamp-lights.ts`                   | Each light's halo and pool: one spot per kind, the Lamppost's two globes, a Festoon's bulbs; `flicker` phase for the Lantern and the Garden Torch.                                             |
| `apps/editor/components/palette/tile-defs/light-tiles.tsx` | The five tiles; `palette-icons-lights.tsx` their glyphs; `space-category-groups.ts` the Garden's **Lights** group.                                                                             |
| `apps/editor/components/canvas/PieceArt.tsx`               | Festoon Lights through `GardenSizedView` with `festoonParts`; the others through the furniture view.                                                                                           |

## Behaviour and state

- Festoon Lights: along the longer side (`longRun`). Poles `FESTOON_POLE_INSET` (6) in from each end; a bulb every
  `FESTOON_SPACING` (32) of the span between them, at `(i + 0.5) / n`, sagging as `4u(1 - u)`. In 3D the string meets
  each pole at `FESTOON_TOP` (76 as built) and sags `min(18, festoonSag(length, 96) / 2)`.
- Lights: a Bollard Light, a Lantern and a Garden Torch are one spot each at their foot's middle; a Lamppost two
  halos at `±LAMPPOST_ARM` (one pool of 210 between them); a Festoon one halo of 9 per bulb and a pool of 46 under
  every other bulb. `flickerPhase(x, y)` is a hash of the light's canvas place in (0.05, 1].

## Interfaces and contracts

`festoonParts(width, height): FurniturePart[]`, `festoonBulbs(length): { at; sag }[]`, `lampLights(elements)` (now
with `flicker?` and `pool` 0 for none). Nothing is stored but the elements.

## Performance and limits

At most `LAMP_LIGHT_MAX` (1,500) lights on a board. Budgets (`cpuMsOf`): `lampLights` for 200 lights and 20 long
festoons within 6 ms; the five models build within their kind test.

## Testing

`office-outdoor-lights.test.ts` (kinds, sizes, art, festoon parts both ways), `lamps.test.ts` and `sky-builders.test.ts`
(lights per kind, flicker, cap, budget), `every-kind.test.ts` (models whole), palette group tests, the click intent
table, templates' placement tests, and the telemetry vocabulary test.

## Constants and configuration

Rows D300 and D301 of [DEFAULTS.md](DEFAULTS.md).
