# Outdoor lights

Status: **approved** (the owner, 2026-11-28, of PR #2365: "We should have things to put outside to light up as well
like Lampposts, Festoon lighting etc, and a variety of other things, you choose"). Five pieces that light a garden, a
park, a campus or a beach after dark, beside the [Street Lamp](office-amenities.md#lamps): a **Lamppost**, **Festoon
Lights**, a **Bollard Light**, a **Lantern** and a **Garden Torch**. They are [Office](office.md) pieces in every way not
said here: drawn upright from the room's camera, no settings `…`, no words on them, an Editor's to place, move and
delete, and walked round by everyone in [Avatar mode](../008-canvas/avatar-mode.md).

## Why

A Space at night ([Sky, light and weather](../008-canvas/sky-and-weather.md)) is only as inviting as its lights. One
kind of street lamp lights a road; a park wants a heritage lamppost, a terrace a string of festoon bulbs, a path a row
of low bollards, a garden a lantern on the step and a beach the flicker of torches. Each is scenery by day and a pool
of warm light by night, so a team's evening walk round the campus reads as a real place.

## Where they live

**Garden** (`collab-garden`), in a group of their own, **Lights**, after **Paths and Fences**: Street Lamp (moved here
from Paths and Fences), Lamppost, Festoon Lights, Bollard Light, Lantern, Garden Torch.

Shape kinds: `lamppost`, `festoon-lights`, `bollard-light`, `lantern`, `garden-torch`.

## The pieces

| Piece          | Default size | Walking                                                      | Glows                                 |
| -------------- | ------------ | ------------------------------------------------------------ | ------------------------------------- |
| Lamppost       | 72 × 184     | Scenery: its base blocks; the post, arms and globes never do | two globes, the widest pool of all    |
| Festoon Lights | 320 × 96     | Never blocks: walked under (its two poles are slim)          | a warm bulb every 32 px along its sag |
| Bollard Light  | 24 × 48      | Scenery: the bollard blocks                                  | a band round its head, a small pool   |
| Lantern        | 32 × 52      | Scenery: its foot blocks                                     | its candle, flickering                |
| Garden Torch   | 24 × 120     | Scenery: its foot blocks; the pole and flame above never do  | its flame, flickering, a warm pool    |

- **Lamppost**: a classic heritage lamppost, distinct from the Street Lamp's single lantern: a fluted post in deep
  green iron (`#2d4a3e`, its own) on a stepped square base, a scrolled crossbar near its top with an arm each side,
  each holding a round white globe, and a finial over the middle. Taller than a Street Lamp.
- **Festoon Lights**: a string of round warm bulbs hung between two slim black poles, sagging between them. **Drawn to
  its size** as the Road is: stretched longer, the poles stay at the ends and the string sags further with more bulbs
  (one every 32 px); turned (Rotate Left / Right), it runs down the canvas instead, its sides swapping about its middle
  as the Road's do ([Turning furniture](furniture-facing.md)). It is not aspect locked.
- **Bollard Light**: a low round bollard in charcoal with a glowing band of frosted glass under its cap, for lining a
  path or a drive.
- **Lantern**: a black iron lantern standing on the ground: a square foot, four glass sides round a lit candle, a
  peaked roof and a ring handle. Its candle flickers after dark.
- **Garden Torch**: a tall bamboo garden torch: a pole bound twice, a woven cup and a flame. The flame burns day and
  night, as the Campfire's does; after dark it glows and flickers.
- **Turned**: only Festoon Lights turns; the others read the same from every side.
- Their colours are their own (iron, glass, bamboo, bulbs): none takes the theme.

## After dark

They light with the lamps ([Sky, light and weather](../008-canvas/sky-and-weather.md#time-of-day)): by day each stands
unlit; from golden evening on, each glowing part (a globe, a bulb, a band, a candle, a flame) is lit from within, a
soft warm halo shines round it and a warm pool falls on the ground round its foot, brightest at night. The Street Lamp
is the measure: a lamp outdoors reads as clearly lit at 22:00, never blown out by day.

- **Flicker**: the Lantern's candle and the Garden Torch's flame flicker gently after dark, each to its own rhythm
  (from its place on the board, the same for everyone, nothing sent). The others are steady.
- **Reduced motion**: no flicker; the light is steady.
- **Cost**: the light is drawn, never a light in the scene: every lamp's halos, pools and cores on the board are three
  draws in all, however many there are.

## Share roles

- **Editor**: places, moves, resizes (Festoon Lights), turns (Festoon Lights) and deletes each piece.
- **Participant**: has no palette, so it places none; sees them light and walks round them like everyone.
- **Viewer**: sees them light and walks round them like everyone (walking is presence, which a Viewer has).

Nothing here stores anything but the elements themselves: no state, no delta, no presence of their own. The light is
each viewer's own clock.

## In the templates

- **City Park**: a Lamppost either side of the plaza along the cross path and one by the path down to the bridge,
  Festoon Lights behind the picnic table.
- **Company Campus**: Bollard Lights lining the main path to the gate, above and below its Street Lamps.
- **Garden Retreat**: Lanterns at the pond's edge and Festoon Lights behind the benches round the campfire.
- **Beach Offsite**: four Garden Torches round the campfire circle.

After [The immersive pass](../012-collaboration/immersive-templates.md) (planned), every lit site takes its light by place
([Light outdoors](../012-collaboration/immersive-templates.md#light-outdoors)): Lampposts in parks, plazas and
promenades, Bollard Lights along narrow paths, Festoon Lights by terraces and food courts, Lanterns at doors, ponds
and bridges, Garden Torches on beaches and round fires; the entries above stay as they are.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

Placing one: `Element · Added · <Kind>` (`Lamppost`, `Festoon-lights`, `Bollard-light`, `Lantern`, `Garden-torch`).

## Export

An export draws each piece's art exactly as the canvas does (the shared drawing table), in the paper's ink; Festoon
Lights at its size.

## Not in scope

- Switching a light off and on, dimming, or coloured bulbs (the bulbs are warm white).
- A real light per lamp (shadows cast by lamps): the light is drawn.
- Lights hung on walls or trees (fairy lights round a Tree, a neon sign): a follow-up.
- A Fire Pit or Brazier: the [Campfire](social-pieces.md) is the fire to gather round.
