# Wildlife blueprint

Implements [Wildlife](../wildlife.md) and the life in a [Fish Tank](../../009-elements/fish-tank.md).

## Modules

| File                                                        | What it does                                                                                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/editor/lib/real-3d/wildlife-places.ts`                | `wildlifePlaces(elements, tabId, grassFloor)`: perches, paths, blooms, ponds (and rivers), the outdoors' extent; `wildlifeKey`.       |
| `apps/editor/lib/real-3d/wildlife-motion.ts`                | `birdsAt`, `flockAt`, `pigeonHomes` / `pigeonGround`, `PigeonScatter`, `butterfliesAt`, `ducksAt`: poses into a `POSE_STRIDE` buffer. |
| `apps/editor/lib/real-3d/models/wildlife.ts`                | The creatures' meshes (songbird, pigeon, butterfly, duck, fish, bubble, water plant) with per-corner `bend` and `tint`.               |
| `apps/editor/lib/real-3d/fish-tank-life.ts`                 | `fishTanks`, `fishTankKey`, `tankFish`, `tankBubbles`, `tankPlants`.                                                                  |
| `apps/editor/lib/real-3d/models/fish-tank.ts`               | The tank's static model and `fishTankWater` (the box the fish swim in).                                                               |
| `apps/editor/lib/real-3d/wildlife-setting.ts`               | `wildlifeOn()`: the `wildlife` preference, cached, read again on a preferences change.                                                |
| `apps/editor/components/canvas/real-3d/creature-mesh.ts`    | `CreatureKind`: one instanced mesh per kind; wings (`wings`) or tails and leaves (`swing`) moved in the vertex shader.                |
| `apps/editor/components/canvas/real-3d/wildlife-mesh.ts`    | `Wildlife`: the four outdoor kinds plus `FishTankLife`, posed per frame.                                                              |
| `apps/editor/components/canvas/real-3d/useSceneWildlife.ts` | Builds `Wildlife` the first time a tab has a place or a tank; re-reads places only when the keys change.                              |

`Real3DLayer` calls `wildRef.current?.update(Date.now() / 1000, projection, standing, wildlifeOn())` each drawn frame,
`standing` being the visible characters' positions (the same list the doors read). It never calls `stir()`.

## Determinism

Each slot's random numbers are mulberry32 steps seeded from FNV-1a of the tab's id (a tank's id for its fish) and the
slot's keys, as `road-traffic.ts`. A bird's perch for spell `k` is a fresh pick unless the spell's own draw says stay,
looking back at most six spells. Only `PigeonScatter` keeps state, per viewer.

## Pose buffer

`POSE_STRIDE` = 8: x, y, z, heading (nose along `(cos, sin)`), pitch, flap, fold, tone. `CreatureKind.draw` writes the
instance matrix as `Rz(heading) · Rx(pitch)` at a fixed scale, `wingPose = (flap, fold)` and the tone's colour.

## Performance (measured)

`wildlife-mesh.test.ts`, 2026-11-28, Apple laptop, 1,800 frames: every outdoor cap full (17 creatures on average) and
12 Fish Tanks (228 fish, bubbles and plants): **0.1 ms a frame** of CPU (0.03 ms without the tanks); the budget is
0.3 ms. Seven draws in all. Triangles (counted): songbird 320, pigeon 392, butterfly 57, duck 456, fish 167, bubble 42,
water plant 24.
