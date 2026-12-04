# Wildlife

Status: **approved** (the owner, 2026-11-28: "I want occasionally butterflies and birds in outdoors areas (on grass)
like birds could fly from tree to tree etc"). Part of [Real 3D](3d-engine.md); blueprint:
[blueprints/wildlife.md](blueprints/wildlife.md).

A garden, a park or a campus reads as alive when something else lives in it. Now and then a small bird flies from a
tree to another tree and perches, a flock crosses the sky, pigeons peck on the paths and scatter as you walk up, a
butterfly or two flutters over the lawn and ducks paddle on the pond. Nothing is placed: the creatures come by
themselves wherever a tab has the places they live, and nothing about them is stored or sent.

## Where they live

Every creature lives **out of doors only**: a place counts when its middle is in no Room and no Corridor, so no bird
ever perches in an office and no pigeon pecks in a kitchen. Indoors, only a [Fish Tank](../009-elements/fish-tank.md)
has life in it.

| Creature    | Lives where the tab has                                                                                                                                                                                | At most on a tab   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| Birds       | two or more perches: a Tree (in its crown), an Outdoor Plant (a hedge or bush, on its top), a Fence or Garden Fence (on its top rail), a Fountain (on its basin's rim), a Street Lamp (on its lantern) | 6                  |
| A flock     | any lawn or perch out of doors: it crosses the sky high over them                                                                                                                                      | 5 birds, once      |
| Pigeons     | a Garden Path or a plaza (a square-ish Garden Path) out of doors                                                                                                                                       | 8                  |
| Butterflies | a lawn: a Grass piece, or a tab whose floor is Grass, with an Outdoor Plant, a Tree or open lawn on it                                                                                                 | 4                  |
| Ducks       | a Pond (and a River, where a tab has one)                                                                                                                                                              | 2 a pond, 6 in all |

Each is tiny, low-poly and lit like the rest of the scene, inked like every model, casting its own small shadow: a
small brown songbird (about 10 canvas px long), a grey pigeon with a green-violet neck (about 13), a butterfly in one
of four soft colours (cream, pale yellow, soft blue, pale peach; about 9 across its wings) and a mallard (about 22,
green head, white collar, grey back) or a plain brown duck.

## What each one does

- **Birds**: a bird sits on a perch a while (6 to 30 seconds), now and then turning its head to look about, then
  flies to another perch: it springs up, flies a gentle arc high enough to clear what lies between with its wings
  beating, and lands with a little hop. Now and then it stays on the same perch a while longer. A tab with few perches
  has fewer birds (one for every two perches, at most six).
- **A flock**: every couple of minutes or so (not every time), five birds cross the sky high over the outdoor part of
  the tab in a loose V, wings beating, from one side to the other, in about 15 seconds.
- **Pigeons** peck about a path: each has its own spot, walks a few steps round it now and then and pecks at the
  ground. When a character comes within about two steps (70 canvas px) of a pigeon, it takes off, flying up and away
  from them, and is gone a while (8 to 16 seconds); then it flies back down to its spot, once nobody is standing on it.
  Any character scatters them: yours, other people's, the Receptionist. Which characters are near is what each viewer
  sees, so a scatter happens for everyone at very nearly the same moment, and a pigeon that has gone is back at its
  spot for everyone soon after.
- **Butterflies**: now and then one (sometimes two) comes fluttering down over a lawn, flits between the plants, the
  trees and the open grass for a while at knee height, each wing beat a quick flap, and flutters up and away.
- **Ducks** paddle slowly round their pond, turning gently, and now and then dip: head under, tail up, a moment, then
  back up.

## The same for everyone

Every creature but a scattered pigeon comes from the tab's id, the places on the board and the time on the viewer's
clock alone, so two people whose clocks agree see the same bird land on the same tree at the same moment, with nothing
sent ([Road "Traffic"](../009-elements/road.md#traffic) works the same way). A pigeon's scatter is the one thing each
viewer works out from the characters they see; the characters themselves are shared, so it agrees but for a moment.

## Turning it off, and reduced motion

- **Wildlife** (Settings > Appearance > Spaces, `wildlife`, on by default, synced with your preferences): off, no
  bird, flock, pigeon, butterfly or duck is drawn in any Space for you. A Fish Tank's fish are the piece's own and stay.
  The switch takes effect at once, with no reload.
- **Reduced motion**: no creature at all, as the Road's cars; a Fish Tank's fish hang still.

## Performance

- Each creature kind is one instanced mesh: every bird (the flock's too) is one draw, every pigeon one, every
  butterfly one, every duck one. Wings beat in the vertex shader from one number per creature; nothing is allocated
  per creature or per frame.
- Creatures move in the scene's own frame loop and never wake it, as the cars and the grass's wind do: the scene stays
  at its calm 30 frames a second while they fly.
- A tab with none of the places they live does no wildlife work at all; a creature out of the view is not drawn.
- The places are found again only when what they depend on (trees, plants, fences, fountains, paths, lawns, ponds,
  rooms) changes, never per frame.
- Measured with every cap full (6 birds, a flock of 5, 8 pigeons, 4 butterflies, 6 ducks): see the blueprint.

## Share roles

Wildlife is part of the view: nothing about it is stored or sent, so every role sees it, and no role can place,
move or remove a creature. An Editor shapes where it lives by placing trees, paths, lawns and ponds.

## Telemetry

Turning the setting off and on: `UI · Toggled · WildlifeOff` / `WildlifeOn`. Creatures send nothing.

## Not in scope

- Feeding, catching or petting a creature; a creature that follows you; sounds (birdsong, quacks).
- Creatures indoors (but in a Fish Tank), at night only, or reacting to the weather.
- A Space-wide switch an Editor sets for everyone (each viewer chooses for themselves).
