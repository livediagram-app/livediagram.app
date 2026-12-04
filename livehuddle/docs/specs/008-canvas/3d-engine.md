# Real 3D

Status: **in progress** (always on, with no setting: the owner, 2026-11-27, "remove the 2d mode entirely, 3d always").

The owner (2026-11-25): "I want it to actually be 3d, not fake 3d, but I don't want the art style to change", and "I
should be able to go into 2d or 3d".

The 3D view today stands each piece's flat drawing up on the floor and fakes depth with a rule per case (a sitter's
lift, legs hidden behind a desk, a piece's end narrowed side on, a pod's furniture stood in a layer of its own). The
rules meet each other on every piece, facing and camera turn, and each fix broke a neighbour. Real 3D replaces the
stood-up drawings with a real scene: what hides what, turning a piece, turning the camera and sitting inside a booth
come from the geometry, not from rules.

## What stays the same

- **The [3D view](3d-view.md)'s camera**: the 52 degree tilt, the zoom and turns (quarter turns, or free with a right-drag) behave as that page says.
  The view is always 3D: there is no flat plan, no switch and no setting.
- **The art.** The same palette and the same dark outlines, lit as real models (below), so a piece seen from the
  default camera looks like its flat drawing and from any other side like the same piece. The owner (2026-11-25):
  "Why is everything so pixelated and ugly now", then chose richer lit models over the pixel grain.
- **What blocks you.** A model stands on the footprint the walk is stopped by, so what you see is what blocks you.
  A turned piece's model is its front's footprint turned with it, on the model's own frame (below, "A turned piece
  is the same piece, turned"), so while 3D draws the walk is stopped by that same turned footprint, not the side
  drawing's own (the owner, 2026-11-27: "I seem to be able to walk into a
  bookcase": on its side the drawing's footprint was a third of the model's length). The switch takes hold the moment
  the 3D view starts or stops drawing: your walk and the Receptionist's routes are worked out again then, never left
  on the other view's footprints until something else changes.
- **Everything you do while walking**: walking, sitting, using pieces, doors, speech, reactions, calls and their
  bubbles, the chips, the cut-away walls in front of you, rooms opening as you come near.

## One world, every camera

The owner (2026-11-25): "other people might also be looking at a different perspective rotation, so it needs to be
consistent across all possible views".

- **The scene is built only from what everyone shares**: the board, and each character's spot, seat, facing and pose.
  Nothing about where a piece, a seat or a character is depends on anyone's camera. The camera (its turn, its zoom)
  is the only thing that is yours, so two people turned different ways see the same room from two sides, with every
  sitter in the same seat and every piece in the same place.
- **Depth is real**: everything is drawn with a depth buffer, so what is nearer the camera hides what is behind it, at
  every height (the owner, 2026-11-25: "I should stand over things I am visually taller than"). You stand taller than a
  bench, a desk or a counter and are seen over it; a bookshelf, lockers or a booth taller than you hide you behind
  them; a sitter on a bench is seen sitting on it from the front and from behind.
- A test renders the same Space from all four turns and checks every sitter's figure overlaps its seat's model in each.

## The scene

- **Floor**: the board's floor layer (the tab's background, rooms' floors, rugs, grass, paths, stickies, text, every
  element that is not a piece of the Space) is drawn flat as today and laid in the scene as the ground.
- **Walls, doors, windows, fences, roofs** are boxes with a thickness: a wall 8 canvas px thick, a Fence 8, a Garden
  Fence 6, a roof on a room on grass (hipped on a box room, flat glass on a glass room, flat on a Room Builder
  outline). A door is its type's own model in its frame (leaves on hinges, sliding panels, a revolving drum), its moving
  parts their own meshes so they open and close as characters come near (3d-view.md "Doorways"). A walking character
  stops with its body at a wall's face, never in it: each wall's reach is grown by its half-thickness and the figure's
  half-width (fence.md "A wall keeps the whole body out of it"). A solid room's paint and wallpaper (office.md "Wall
  paint and wallpaper") colour the inside face of its walls, the outside staying plaster; a wallpaper is one small
  pattern texture and one material per wallpaper, made once and shared by every wall that wears it, laid over the
  painted face, never a texture per room.
- **Pieces** are block models (below), placed on their footprint at their facing. Turning a piece on the plan turns
  its model; turning the camera shows its other sides. Nothing is narrowed, slid, lifted or stood in a layer.
- **Characters** are modelled characters (below). A sitter sits on the seat's real position and height, so they are inside a
  booth, at a desk, on a bench, and hidden by whatever is between them and the camera. Only their name and status
  chips, speech and call bubbles stay flat cards over their heads, always readable, never hidden.

## Models

Each piece kind has a model in the art's unit (one drawing pixel), in its palette, built so that seen from the default
camera it matches its flat front drawing.

- **The Avatar Pad stands with depth** (the owner, 2026-11-27: "landing pad should be 3d btw and have depth") **and is
  grounded, not a teleporter** ("make it less scifi"): a 14 px round oak platform on a walnut foot set in under it, a
  walnut band round its side and a rounded lip, a round rug laid in its top (a terracotta binding, a cream field with a
  sage band) and, in its middle where a character arrives, a walnut medallion rimmed in ochre with a compass rose
  inlaid. Warm woods and soft rug colours, no glow and no lamps. Nothing stands more than a px over its 14 px top, its
  flat drawing hides under the model, and a character standing on it stands on its top, not sunk into it.
- **Believable chairs** (the owner, 2026-11-27: "Improve the aesthetic of the single chair, they look a bit
  rubbish"): no chair is stacked boxes. The Chair is a wooden dining chair: four turned legs tapering to the floor, an
  H of stretchers, a wooden apron under a cushion rolled at its edges, and a back curved round its sitter, tilted a
  little, a wooden shell behind and upholstered in front, carried on raked posts with a ball on each. A Desk's and a
  Hot Desk's chair is an office chair: a five-star base on casters, a gas lift in its sleeve, a padded seat,
  armrests on stems and a padded back on a curved spine. A Meeting Table's chairs are meeting chairs: a padded seat on
  a slim frame with four tapered legs, the back legs rising into posts that carry a padded back. The fabric is the
  seat's colour, the woods and metals the drawings'. Every seat's top is exactly the seat height, and every back stands
  clear of the rays that find the seat ("Sitting fits the figure": 6, 11, 16 and 21 px behind the feet), the dining
  chair's 16 to 21 px behind the feet and the smaller chairs' 11 to 16, so a sitter rests on the cushion, never on the
  back, and the back is found behind them.
- **The Pond is sunk into the ground** (the owner, 2026-11-27: "the pond needs to feel like it has more depth, design
  wise it feels older now"): an oval of its box, a smooth pale stone coping just proud of the lawn with a few pebbles on
  it, wet dark stone inside it and a muddy bank shelving gently down below the floor to the water, so you look down into
  it. The water lies below the floor, darkest in its deep middle and lighter in the shallows by the bank, with a
  sheen of sky on it in a few soft see-through streaks, two or three lily pads (one with a pink flower) and a clump of
  reeds at one edge. The bank shelves more gently than the camera looks down, so from any side you see only what you
  would through the hole in the ground. Low enough to cast no contact shadow; its flat drawing hides under the model.

- **A pool table with detail** (the owner, 2026-11-28: "pool tables look blurry on top, needs more detail"; the balls
  were cubes, the cue a staircase of boxes, the pockets square and the cushions one px proud, so the top melted into a
  flat green smear): on turned walnut legs, an oak apron and oak rails with a walnut trim band under their lip and
  pearl diamond sights on top. The cloth lies 3 px under the rails, a shade lighter toward its middle in soft steps,
  with a faint head string; round it, raised cushions with a sloped nose and angled jaws at each pocket. Six pockets
  read as holes: a black well under a leather lip ringed in brass. Fifteen round balls racked in a triangle on the
  foot spot (the 1 at its apex, the 8 in its middle; the 9 to 15 white-capped stripes), the cue ball behind the head
  string, and a turned cue lying on the cloth (a rubber cap, a dark butt, a brass joint, a maple shaft, a white
  ferrule and a blue tip). Low-poly but round (8 sides to a ball, 10 to a pocket); the same footprint and height.
- **Smooth where the thing is round**: boxes are bevelled (their edges eased, a part thinner than 2.5 units stays
  square), and round things are turned, bent or rounded rather than stacked: trees (a flared trunk, branches and a
  crown of leaf clumps), plants, the Fountain (basin, bowl, water sheet and jets), the Car Park's cars, the Bike Rack's
  bikes and hoops, the Garden Umbrella, the Campfire.
- **Trees by species** (office.md "Tree species"): the Oak, Pine, Birch, Palm, Cherry Blossom, Autumn Maple and
  Willow each have a model of their own, read from the tree's `variant` (a model's context carries it).
- **No blocky soft goods** (the owner, 2026-11-27: "hammock looks blocky", "bar stools look pixelated"): the Hammock's
  sling is one smooth surface sagging between spreader bars (curved along its length, cradled across it, striped),
  slung on ropes from a wooden stand; its lowest point is the seat (`SEAT_Z`, in the middle). The Bar Stool is
  turned: a round foot, a slim pole, a footrest ring, a rounded upholstered seat on a collar, 32 segments round.
- **Stands at a real height** (the owner, 2026-11-27: "Suggestion box should be taller, same with coffee machine
  etc"): a piece people use standing is at the height they would use it beside a character: the Suggestion Box's
  slot at chest height on a tall post, the Coffee Machine and the Printer on a cabinet at counter height (the Kitchen
  Counter's worktop). A Microwave and a Kettle stand at counter height (they go on a counter).
- <a id="room-names-read-in-3d"></a>**Room names read in 3D** (the owner, 2026-11-27: "Room signs aren't readable"):
  a room's name reads on its Room Signs (rooms draw no plate of their own since the owner's 2026-11-28 request,
  [Office](../009-elements/office.md#the-name); the wall nameplate code, `wallLabel`, stays for a wall given a label).
  A Room Sign's plaque carries its room's name in dark ink on cream, never mirrored (its status lamp under
  it). The letters are geometry, not a picture: the browser's bold sans serif drawn once per name on a 128 px tall
  offscreen raster, its ink traced row by row with each edge placed to a fraction of a pixel (read from the raster's
  anti-aliasing) and each stroke laid as a few trapezoids whose sides follow the letter's slants and curves, so a name
  is as crisp as the walls at every zoom, its edges smooth lines rather than pixel steps (the owner, 2026-11-27: "Room
  signs look blurry"), and it never blurs or shimmers. The ink lies a hair over its plate, never far enough proud of it
  to throw an outline or a shadow ring round each letter. About as many triangles as the old rectangles (Meeting Room
  329 trapezoids against 307 rectangles), built once per name in under 1.5 ms. Their capitals are 15 px on a wall (a long name shrinks to fit its plate) and up to 11 px on
  a Room Sign (a tenth of its plaque's width). A wall cut away in front of you drops its plate with it. A
  [Signpost's arms](../009-elements/team-pieces.md#signpost-in-3d) carry their places' names in the same lettering,
  on both faces of each arm, each arm turned to point at its place.
- **Lamps glow without lights** ([Office amenities](../009-elements/office-amenities.md#lamps)): a lamp's shade is a
  lathed shell open at both ends, its inside a brighter warm cream than its outside and a bulb in it, and its pool of
  light a faint warm see-through disc (the glass material) on the floor or the desk. A part built brighter than white
  (a shade's inside, a lantern's glass, a bulb, a flame) is lit from within: after dark it glows of itself
  ([Sky, light and weather](sky-and-weather.md#time-of-day)). No lamp adds a light to the scene, so a room of lamps
  costs what a room of plants does.
- **Roofs** are tiled: courses of tiles up each slope to a capped ridge, eaves and gables hanging past the walls with
  their boards, a soffit under the overhang.

- **Heights keep an order** under a character (56 canvas px): counters, bars and desks 30, pool and foosball tables
  26, a ping-pong table 24, a sofa 20, a bench 18, a bike rack 16; a phone booth, lockers, a fridge, a bookshelf
  taller than a character.
- **Seats** are points in the model (where the sitter's hips go) and the direction they face, so a sitter is placed by
  the model, never by a rule per kind.
- **Materials**: each box takes a colour from the drawing's tones (wood, fabric, metal, glass, screen); glass is
  see-through; a screen glows. A theme's or a tab's colours apply as they do to the flat drawing.
- **Sitting fits the figure** (the owner, 2026-11-27: "the sitting animation on various chairs is borked"): a sitter's
  pose is measured on its own bones. Its hips rest on the seat, its knees over the seat's spot, and its shins reach
  the floor, angled forward when they are longer than the seat is high. The rig's feet hang from its root (they
  plant the walk), so whenever a pose turns the legs (sitting, a jack's spread) each foot is carried to its shin's
  end; nothing stays behind on, or under, the floor. Its back meets the seat's back, never passes through it (the
  owner, 2026-11-27: "he is merged with the back of the chair and hovering in the air"): the seat's back is found one
  canvas px at a time behind the feet, however large the sitter (a step that grew with the figure stepped over a thin
  back and missed it), and the hips go in front of it by how far the figure's own body reaches behind its hip joints,
  measured on the figure. A sitter's seat is searched for once and kept while they stay put.
- **Heights match the people** (the owner, 2026-11-27: the characters were too small beside the furniture): every
  piece stands 1.4 times the height its model is built at (`RISE`), and every wall, door and roof 1.2 times
  (`WALL_RISE`, less, so a corridor's walls never wall off the view), so with the larger character
  (avatar-mode.md, Size) a desk meets a person's waist, a seat their knees, and a doorway clears their head. A sitter's
  hips go to the risen seat; a character on an Avatar Pad stands on its risen top.
- **Every standing kind has a model** (2026-11-25): 65 kinds with a drawing, plus the Screen, the Room Sign and the
  Portal. A kind added later without one stands as a block of its footprint at its kind's height until it gets one.
- **The Portal is a smooth ring** (QA 2026-11-30: its stepped rim read as a pile of bricks up close): a round rim
  swept smoothly round an upright oval as wide as the piece (72 px at most) and 104 px high, touching the floor,
  in the portal's colour brightening to its crown, over a dark mouth filled to the rim's inner edge, with its glow on
  the floor at its foot.
- **Pieces are as deep as they really are** (the owner, 2026-11-27): an Arcade Machine's cabinet stands on most of
  its box's depth (its footprint from 52/112 down), as deep as it is wide and a little more, so you can't walk into its
  back; a Phone Booth's model takes only its box's front 56 px, its back wall just behind the stool, since the
  drawing's top half is the booth seen standing. Templates place both by their models.
- **A model's back is known** (the owner, 2026-11-28: "back of the bar goes through wall"): a piece with a back
  stands its model on the near part of its front drawing, so its back is not its box's back edge (a Kitchen Counter's
  is half its box in; a Bar's back bar stands on its box's back edge, behind the counter its footprint is). Each such
  kind's back is kept with the document (`modelBackFraction`), pinned to the models by a test, and the wall snap and
  the templates set that back, never the box's edge or the footprint, on a wall's face. Facing front or back, no
  model's back passes its box's edge.
- **A turned piece is the same piece, turned** (the owner, 2026-11-30): on its side a piece's model keeps its
  front-on proportions. A side drawing is foreshortened, so its box is not the front's box with its sides swapped (a
  Fish Tank's front box is 112 by 104, its side box 72 by 116), and a model stretched to fill it came out another
  shape. Its model is built at its front's size and proportions (`modelFrame` in the document), and shrunk only as
  far as it needs to stand inside its box: the part of its frame it really stands on (`modelFloor`, the model's
  extent over the floor, pinned to the models by a test) never leaves the box; a model built at one size whatever its
  box (a Bar, a Chair, a Podium) keeps that size and is only placed. A piece with a back (anything not made
  to be sat on) stands its model's back on its box's back edge, so a turned Fridge or Fish Tank snapped to a wall is
  flush on it; a seat keeps its model's middle where its sitters are. Facing front or back, and a piece whose turned
  box is its front's box turned (a Rug, a Road, a Bed), its model fills its box as before. The walk's footprint, the
  wall snap's back and the templates all read the same frame, so what you see is what blocks you on every side.
- <a id="wall-pieces-sit-on-their-wall"></a>**Wall pieces sit on their wall** (the owner, 2026-11-27: "room signs
  shouldn't poke out like that when I am not facing them, they should stay attached to the wall"): a piece made for a
  wall (wall-pieces.md: boards, clocks, the Screen, a Room Sign, a Poster, a Bookshelf, a Fireplace) hangs flat on the face of the
  wall it stands against (`mountedFace`, the face `snapToWallFace` puts it on; a piece hung on a room's back wall's
  standing face is on the room's side), its back on the wall's 3D face and its front out from it (for a piece that
  turns, the back of its model, the footprint's back edge, not the back of its box), at its own height
  (boards at eye height). One that keeps the room's facing (a Screen, a Room Sign) on a side wall lies along that wall
  at its own width about its middle, never standing out from it like a blade. Seen from any turn of the camera it stays
  on its wall; a piece on no wall stands at the back of its box.
- **A Poster hangs its picture** ([Poster](../009-elements/poster.md)): its frame and mat are in the pieces' one
  geometry, as wide and as tall as its box, its middle at eye height; its picture is a textured quad of its own on the
  mat's opening (cover-cropped, at most 1024 px), loaded through the same image read as the Image element and
  released when it changes or goes, so a picture arriving never rebuilds the pieces.
- **A Whiteboard shows its drawing** ([Whiteboard](../009-elements/whiteboard.md#in-3d)): its frame, tray (and the
  easel's legs) are in the pieces' one geometry; the drawing is a textured quad of its own on the writing area, drawn
  from the marks to a 1024 × 640 canvas only when they change (at most four times a second), so the frame's look
  never depends on the drawing and a board with no marks holds no texture. The quad is unlit (a basic material, as
  a Screen's glass): a blank board shows it in the writing area's white, a drawn one its texture, both reading white
  under any light. A Plan Board's face is the same quad with no marks, so it reads white too. (A mark landing is an
  elements change, so the pieces' merged geometry reruns as for any edit.)
- **The Screen scales with its size** ([Screen sizes](../009-elements/screen-and-room-sign.md#sizes)): its panel is
  as wide as the Screen and 9/16 as tall, its bezel and depth growing with it (2 to 8 px). Up to the wall's height
  (the Medium and smaller) it hangs on its wall on a slim bracket, its middle at eye height; a bigger one (Large,
  Cinema) stands on the floor on a wide stand of two splayed feet against its wall, its panel as tall as 9/16 of its
  width up to 280 px (a cinema's wide frame). Every size keeps a camera bar on its top and a status light on its
  lower edge.
- **The TV stands free** ([TV](../009-elements/screen-and-room-sign.md#tv)): never hung, it stands in the middle of
  its box on a low media cabinet as wide as the box (16 px tall at the default size, everything scaled with the box's
  width), its 16 by 9 panel 0.8 of that width on a short neck above it, its glass (the Screen's picture place, where a
  share, a file or the idle logo shows) on its front, turned to its facing.
- <a id="idle-screens-show-the-logo"></a>**An idle Screen shows the logo** ([The idle
  face](../009-elements/screen-and-room-sign.md#the-idle-face)): the Screen's model marks its glass (as a Poster marks
  its opening), and every Screen with nothing chosen gets a quad there, all of them one mesh on one shared canvas
  texture, so twenty idle Screens cost one draw and one texture upload. The texture (the prism and wordmark, drawn
  from @liveworkspace/brand's own geometry) is redrawn at most 15 times a second, only while the 3D view draws, only
  while the prism moves (its 3 s rest costs nothing) and only while an idle Screen is in view; the quads keep the
  logo's proportions on any Screen size. Reduced motion draws it once, open, and never again.
- <a id="a-live-wall-screen-shows-its-page"></a>**A live wall screen shows its page** (Work Tracker 1537, 1538): a
  Plan Board's plan and a Screen's file are pages (a live embed's frame, its own app), never textures, so a card moved
  in the plan shows on the wall as it is made and no picture of a file the viewer can't open is ever drawn. Each face
  that has something to show (a Screen's title card and frame, a Plan Board's frame or its lock) is laid in a layer of
  the page under the scene's canvas, at its layout size (the frame's own width, the face's proportions), and moved
  onto the face's quad with one projective transform (a CSS `matrix3d` from the quad's four corners as the camera
  projects them). The scene draws that quad as a **window**: a mesh that writes depth and clears the canvas to clear,
  so the page shows through it and anything nearer the camera (a character, a plant, a fading wall) draws over it as
  it draws over the board. The window opens only once the face shows something (a frame ready, a title card, a lock),
  so the model's still shows while it loads; it closes while its wall is cut away or its piece is dragged. The layer
  takes no pointer: a press on a screen reaches the scene, which opens it as before. The transforms are written in
  the frame loop only on a frame that draws, and only where one changed (the camera moved, the pieces were built),
  through refs, never React state; a still scene stays asleep. At most `LIVE_EMBEDS_MAX` (3) of them hold a frame,
  the platform's budget unchanged; the rest show their still or title card.
- <a id="a-stage-is-a-platform"></a>**A Stage is a platform** (the owner, 2026-11-27: "stage looks wrong, the floor
  isn't at the right depth"): its whole box is a deck of honey boards (its own fill when it has one) at the deck's
  height (20 px as the walls rise, `STAGE_DECK`), on solid dark wooden sides, a nosing along its front lip, the front
  edge's stained skirt with its footlights either side of the name plate, which carries "Stage" or the stage's own name
  in dark ink. A stage 150 px wide or more has two steps up at its front left. A character on the deck stands on it,
  and on each step at the step's height (the same raised tops as an Avatar Pad's); a piece placed on it (a Podium, the
  Curtains) stands on the deck. Its flat drawing and spotlight hide under the model; the On Stage badge still shows.

## Characters

The owner (2026-11-25): "The character model is also awful, needs to be way higher quality".
The owner (2026-11-27): "improve the avatar character models, they look rubbish at the moment, please make them more
detailed, more realistic and way better looking", then "they still look really goofy and rubbish, not like the
quality of a video game character which I want": game-artist models, in a stylised game look.

Every character (you, peers, the Receptionist) is an artist-made, rigged game character: Quaternius' Ultimate Modular
Men and Women packs (CC0, credited on the third-party licences page), one model file per pack, loaded the first time
3D draws a character of it (about 0.75 MB compressed each, cached). Each pack is one skeleton with swappable heads,
bodies, legs and feet, so a look (gender, clothes, hair, hair colour, skin, shirt colour) puts together:

**Smooth, not faceted** (the owner, 2026-11-27: "Make it cleaner, like I see so many polygons all over it ... make it
smoother", and "without breaking the character model ... or changing it a lot"): the packs' models, colours, materials
and animations are drawn as shipped; only their shading changes. Each corner's normal is the average of the faces
meeting at its point within 60° of its own, so a round arm or face shades smoothly while a sole or a cuff stays crisp,
and the ink pass draws a character's outline against the scene but no ink across its facets and no occlusion speckle
on it (its pixels carry a mark in their alpha).

**Solid from every side** (the owner, 2026-11-27: "I can see through the back of the character models head into the
eyes, its scary"): a character and everything it holds or wears as a prop are drawn on both sides, as every Real 3D
material is, each face lit by its own normal. The Space's projection mirrors the screen, so a one-sided material
showed only its inner faces there (the inside of the far side of the head, and from behind the face through it); the
depth test now keeps the near, outer surface under the Space's projection and a plain camera (the model sheet, the
portraits) alike. Shadows are cast as before.

- the pack by gender;
- the body, legs and shoes nearest its outfit (a T-shirt and jeans, a hoodie, a suit, a vest and board shorts, a
  punk jacket, overalls, a hi-vis vest; a dress, a crop top), the shirt colour painting the garment (a suit takes
  its darker shade, a lab coat is white, a dress is one colour to its hem);
- the head nearest its hairstyle, the hair in its hair colour.
- its skin ([avatar-mode.md "Skin"](avatar-mode.md#skin)): none (or Tone 3) wears the packs' own `Skin` materials as
  shipped; any other tone multiplies every worn part's `Skin` and `Skin_Darker` materials by the tone over Tone 3,
  channel by channel (`skin` on the game look, `skinFactor`), so the face, neck, arms, hands, bare legs and anything
  painted over them (a garment's sleeves and neckline, the nose, a buzz cut's stubble) take it. The modelled stand-in
  draws its skin in the tone itself, and its own skin colours for none or Tone 3.

Every Clothes option and every Hair option the menu offers looks different in the scene (the owner, 2026-11-27: the
tiles must not repeat), without changing the packs' models:

- **Clothes**: all sixteen kept for both genders, each drawn as its name says and no two alike in either pack (the
  owner, 2026-11-28: "some of the clothes aren't working": eleven options had silently worn another option's look; the
  bar is the hair round's "the hair should actually be what it says"). An outfit the pack has a body for wears it as
  shipped (both packs' T-shirt and Suit; a man's Hoodie, Vest and Overalls; a woman's Dress and Vest crop top). Every
  other option wears the pack's T-shirt body made into that garment in code (`game-garment.ts`), with its own legs
  and shoes, the shirt colour always painting the top:
  - **painted on the body** in one shared, lit figure material per look: long sleeves down to the wrists (the
    T-shirt's bare arms recoloured, the hands left bare), cuffs, a hem and a collar band, a pattern over the top and
    sleeves, and panels on its front or back (a pocket, a placket, a bib and straps, a letter). Painted from each
    vertex's place on the unposed body, so a pattern moves with the cloth and costs nothing per frame;
  - **modelled** where a shape is the garment: a hood lying round the back of the neck, a skirt or coat tails from the
    waist. Each is skinned to the figure's own skeleton (a skirt's hem follows the thighs), built once per body and
    shared by everyone wearing it;
  - **a high neck** painted up the neck to the jaw.

  | Option     | What makes it read as its name                                                        | Man's legs and shoes         | Woman's legs and shoes       |
  | ---------- | ------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------- |
  | T-shirt    | the pack's T-shirt, short sleeves                                                     | jeans, trainers              | jeans, shoes                 |
  | Stripes    | long sleeves; bold horizontal stripes over the body and round the sleeves             | dark-blue jeans, trainers    | dark-blue jeans, shoes       |
  | Jumper     | long sleeves; a deep ribbed hem, ribbed cuffs and a crew collar a shade deeper        | brown trousers, shoes        | brown trousers, shoes        |
  | Hoodie     | man: the pack's hoodie; woman: long sleeves, a hood round the neck, a kangaroo pocket | jeans, sneakers              | ripped jeans, shoes          |
  | Vest       | the pack's sleeveless top (a man's vest, a woman's crop top)                          | board shorts, flip-flops     | ripped jeans, boots          |
  | Suit       | the pack's suit, in a deep shade of the shirt colour                                  | suit trousers, shoes         | suit trousers, heels         |
  | Dress      | man: the top and a skirt to the knee in one colour, a belt; woman: the pack's dress   | (under the skirt), shoes     | the pack's dress, flats      |
  | Skirt      | a short navy skirt from the waist                                                     | (under the skirt), shoes     | the pack's navy skirt, flats |
  | Polo       | a contrasting collar with points, a buttoned placket, tipped sleeves                  | tan shorts, shoes            | tan shorts, shoes            |
  | Flannel    | long sleeves; a check over the body and sleeves; a collar                             | cargo trousers, work boots   | jeans, brown boots           |
  | Overalls   | man: the pack's overalls; woman: a denim bib and straps with buckles over the top     | the pack's own, work boots   | denim jeans, brown boots     |
  | Lab coat   | the pack's suit jacket in white, with white tails to mid-thigh, open at the front     | suit trousers, shoes         | suit trousers, heels         |
  | Hawaiian   | a bold print of blooms and leaves (white on a dark shirt, pink on a light one)        | sand shorts, flip-flops      | sand shorts, flats           |
  | Varsity    | long white sleeves, a block letter on the chest, a striped hem, collar and cuffs      | jeans, trainers              | jeans, shoes                 |
  | Turtleneck | long sleeves; a ribbed high neck up to the jaw                                        | grey trousers, shoes         | grey trousers, boots         |
  | Apron      | a long white apron on a neck strap from the chest to the knees, ties at the waist     | cargo trousers, safety boots | cargo trousers, safety boots |

- **Hair** (the owner, 2026-11-28: "Make some of the hair styles more distinct please, and bald isn't bald", "the
  hair should actually be what it says"): all fourteen kept for both genders (`gameHairStyles`), each drawn as its
  name says and no two alike. A style the pack has hair of that name for wears that head as shipped: a man's Short
  (the neat cut), Ponytail (the casual head's swept-back tail) and Mohawk; a woman's Short, Ponytail (the hair drawn
  back to a tail), Bob (the long head's jaw-length cut) and Mohawk. Every other style takes the head's own hair off
  and is made in code, fitted to that head (measured from its skin and eyes) and carried by its Head bone, in the hair
  colour and the characters' own lit material (`game-hair.ts`, `hair-shapes.ts`):
  - **Bald**: no hair at all, the bare scalp in the skin's colour, brows kept;
  - **Buzz**: a close crop that follows the scalp, barely proud of it, its colour a third of the way to the skin
    (stubble), with a forehead, temple and nape hairline;
  - **Curly**: a full mop of curls round the head; **Afro**: a big round head of hair standing well out past it, the
    face left open;
  - **Long**: hair down past the shoulders to the shoulder blades; **Bob**: cut at the jaw with a fringe;
  - **Bun**: drawn back to a round bun high on the back of the head; **Top Knot**: drawn up to a knot on the crown;
  - **Pigtails**: a tail hanging at each side; **Braid**: one plait down the back; **Spiky**: short spikes standing
    up from the crown.

  A woman's head ends under its hair (the packs model only the face there), so her Bald and every style made in code
  get a skull in her skin's own material, its front brought level with her forehead, and the flat forehead top that
  stood up through the hair is taken off. The men's heads are whole and wear their own scalp. Each style's hair is
  under the packs' own hair in triangles (about 250 for a Buzz to 2,200 for a woman's Long, the skull 900 more),
  built once per head and style the first time it is worn (under 10 ms) and shared by everyone wearing it. Nothing
  else of a look changes with its hair: the face, the skin, the outfit and its colours stay exactly as they are.

The packs' figures are made fuller than they come (the owner, 2026-11-27: "make them a bit fatter, too thin and
wiry"): torso, arms and legs thicker about their bones, head, hands and feet as they were. Their faces are drawn over
(the owner: "characters face detail needs to be higher"): eyes with a white, an iris (blue or green with fair or red
hair, grey-blue with grey or white, else brown), a pupil, a catchlight and a lash line; brows a shade deeper than the
hair; a nose; a smiling mouth with a lower lip. Each feature sits on the head's own surface and moves with it.

Until a pack has loaded, and if it fails to, a character is drawn as a modelled character
built in code from its look, in the sprite's colours: rounded head with a face and its own hairstyle, the outfit's
sleeves, collar, legs or skirt, and shoes.

It moves with the pack's own animations, blended by how fast it really moves:

- it faces the way it is really moving, any angle (a diagonal walk faces the diagonal), turning smoothly and leaning
  into the turn; stopped, it keeps the way it last faced until its facing changes;
- standing, it breathes and shifts its weight (the idle); moving, it plays the walk, and the run only when it runs,
  each at the rate that keeps its feet planted: a foot on the ground stays where it landed while the body passes over
  it. Each clip's own ground speed is measured from it when its pack loads (how fast its planted foot travels back,
  in place), and the clip plays at the character's real speed over that, its build's longer or shorter stride
  included, so the cadence follows from the ground covered at every size: about 2 steps a second at Regular's walk,
  quicker for Small and slower, longer strides for Tall (the owner, 2026-11-28: "pacing doesn't feel right": the
  clips had been played as if they covered three times the ground they do, so the feet skated about two thirds of
  the way). Every size's walk is the walk alone and every run the run alone (the owner, 2026-11-27: "the walking
  doesn't feel very natural": a walk half blended with the run made the legs shuffle); only a brisk walk past about
  4 steps a second hands over to the run, and while the two blend the run keeps the walk's place in its stride;
- starting and stopping step in and out: moving, the stride fades in over about a tenth of a second from where it
  last stopped; stopping, the stride holds where it is (the planted foot stays put) and fades back to the idle over
  about a fifth of a second, the trailing foot coming up beside it. A pause under a quarter of a second (a peer's
  packets arriving unevenly) barely dips the stride, so other people's characters walk as smoothly as your own;
- a wave plays the pack's own wave; sitting puts its hips on the seat's real height with thighs forward and shins
  down; cheering raises both arms, jumping jacks sweep them up overhead and spread the legs (each arm and leg easing
  there over about 0.1 s, never snapping into a T: the owner, 2026-11-27, saw the Receptionist flash one), a raised flag lifts the right arm with the flag upright
  in its hand, and a drink in hand is carried at the waist, the forearm bent up and the fingers closed round it (the owner, 2026-11-27: "do you think thats right for cofee?": not a pint pot through an open hand), life-sized and its own (a coffee mug with its handle, a water cup, a juice glass, a soda can), each posed over the animation in the
  character's own space.

The newer Behaviours are posed the same way, over the animation, each arm easing in and out over about 0.1 s:
**Raise Hand** lifts the right arm straight up beside the head, the hand open; **Clap** brings both forearms in front
of the chest, the hands meeting and parting on the beat; **Thumbs Up** raises the right forearm in front, the fingers
closed in a fist; **Point** holds the right arm straight out ahead, the index finger out and the others closed.

**Status signatures** ([Status](avatar-mode.md#status)) are props added to the character, built in code like the
drinks (small, life-sized, low-poly, lit by the scene) and made the first time a character wears them: head props on
an anchor at the head bone, kept in the character's own axes as the head was when dressed and scaled to sprite px, so
they turn and bob with the head; hand props in the hand like a drink, the arm carrying them at the waist (the
sandwich, the bottle) or raised to the ear (the phone). A drink, a Behaviour or a raised hand takes the hand first.
Their motion (twinkle, bob, steam, confetti, thought dots, a bite) is worked from the frame's clock and holds still
under reduced motion. They change nothing of the model itself (its parts, materials, colours, face or clips): a
character with no status is drawn exactly as it was.

The modelled stand-in moves the same way from code: planted feet (hip and knee solved from where each foot is), a
gait that quickens and lengthens with speed from a walk to a run, the body dipping and swaying with the stride.

A size choice scales the whole character. A [build](avatar-mode.md#build) (Skinny 0.82, Slim 0.91, Regular 1, Broad
1.1, Large 1.22) scales only its width and depth (the owner, 2026-11-27: "to make my character model more like me"):
the model's two horizontal axes, never its height, with the head bone scaled back by the inverse across its own
width and depth so the head keeps its proportions, and the prop in the hand scaled back the same way so a drink is
never stretched. The feet stay on the floor (the scale is about the feet, and height is untouched). Regular applies
no scale at all, so a Regular character is exactly the one drawn before the choice existed. The modelled stand-in
(before a pack loads) draws every build alike. Each look's tinted materials (and the stand-in's parts) are made once and
shared by everyone who wears it; each character has its own skeleton and animation mixer.

### Chips over heads

The name chip over a peer (and the Receptionist), and your own status chip, stand **clear above the head the scene
drew**, for every hairstyle and every status: measured from the figure, never a constant height. When a character is
dressed the scene measures how high its head reaches over its feet (its hair's top, from the dressed model), and when
it wears a status the top of each head prop worn (a party hat, a "?", the thought bubble) counts too (`StatusProps.reach`,
`status-props.ts`). Each frame, for a standing character, that height is projected through the camera, and the gap
between the feet and the head's top on the screen (in the chip card's own px, so less the zoom and the card's flat
scale, plus 3 px of air) is handed to the overlay as `--avatar-head-rise` (`lib/real-3d/head-rise.ts`; written only
when it moves half a pixel). The chip stands its usual rise above that, in place of the sprite's height and its status
headroom (`app/space-3d.css`). A sitter's chip keeps its own place over the seat. Before (QA 2026-11-27), a tall
hairstyle, or any status without a head prop (Available, Out to Lunch), put the chip over the face.

**A chip never grows past its size at the view's middle.** The overlay card a chip rides is scaled up as its feet come
nearer the camera; the chip itself is scaled back by the same amount (`scale: min(1, 1 / --space-flat-scale)`, about
its foot, so it stays over the head), so the Receptionist's chip at the foot of a small window is the size of everyone
else's at every zoom, and a far one still shrinks.

### Palette portraits

The owner (2026-11-27): "in walk mode in the palette, the previews of the items and character do not match reality".
Every picture of a character on the [avatar palette](avatar-mode.md#the-avatar-palette) (the Gender flyout's portrait
and its two tiles, the Clothes, Hair and Build tiles, the Actions cards and the preview card beside a flyout) is the game
character the scene draws, rendered from the same model:

- **Big enough to see.** The owner (2026-11-27): "make the previews bigger so I can actually see them better". A
  figure fills its tile: Gender and Clothes tiles 84 x 112 px pictures (132 px tiles), Build tiles 64 x 104 (128 px tiles,
  five across), Hair tiles a 76 x 72 head (104 px tiles).
  The preview card beside the palette shows the whole character large (the owner, 2026-11-28: "Make the preview
  bigger when editing character so I can see him/her better"): a 256 x 336 px picture on a 384 px stage, the card 18rem
  wide.

- **The same character**: the look's pack, parts and tints (`gameLook`), lit by the scene's own sky and sun
  (`createLook`, without its shadows), in the scene's colours (unmanaged sRGB) and with its grade (a touch more
  saturation and contrast). Two looks share a picture only when the scene draws them the same (same parts and
  tints), so every Clothes tile of a gender shows its own outfit.
- **Framed for a portrait**, not the Space's camera: the character faces you, turned a little (15 degrees) so it has
  depth, seen from a little above (12 degrees), on a transparent ground. A whole-figure tile fits the figure's full
  height (and an Actions card the raised arms too); a Hair tile frames the head and shoulders so the hair is the
  picture; the preview card leaves room for a hop too.
- **An Actions card** shows the move's telling moment (`behaviourStill`): a Cheer's arms up, a Jumping Jack's arms
  out and legs apart, a Wave's hand up, a Spin turned side on, a Dance's raised arm.
- **The preview card** shows the look tried on as a large still, and a Behaviour played on a loop, posed each frame
  from the same `reactionPose` the canvas plays (its still under reduced motion). A status keeps its chip and Away its
  fade and Zz; nothing is drawn on the figure the scene does not draw (no headphones).
- **One renderer for all of them**: a single offscreen WebGL context, made on first use and released after 15 s with
  nothing to draw, never one per tile. A picture is rendered once per look, pose, crop and pixel size, kept as an
  image (160 kept, oldest out), and reused by every tile and every later opening. A character is dressed once per
  look and kept (24 looks), so its next picture only poses. The rendering is spread across frames (about 6 ms of
  work a frame, measured 2026-11-27 at a median of 3.4 to 3.7 ms a picture and 4.3 to 5.4 ms a frame) so opening a
  flyout never stalls the walk.
- **While the pack loads** (the first time, before the scene has drawn a character of that gender) a tile shows a
  quiet placeholder of its own size, never the old sprite; if the pack or WebGL fails, the tile falls back to the
  sprite, so there is always a picture.

## Grass

A lawn grows real grass (the owner, 2026-11-27: "make the grass look realistic, not just ugly green dots spread
apart"; later the same day: "make the grass look even better and more realistic"), replacing the old view's stood-up
rows of blades:

- blades scattered in clumps over the whole lawn, never in rows, inside its rounded edge with its soft rim showing;
  the same blades every time a lawn is drawn;
- each blade a thin tapered strip, its own height (5 to 8 canvas px, varying only a little across the lawn), its own
  bend (some nearly upright, some bowed well over) and a slight twist toward its tip, so no two blades share a shape;
- coloured from the lawn's colour as the floor under it is drawn on the tab's paper (light or dark), so blades and the
  ground between them are one lawn on either paper; dark at the root, where it melts into the ground, lighter and a
  touch warmer at the tip; each blade its own shade close to the lawn's colour (the owner, 2026-11-27: "the grass also
  still looks rubbish, its all patchy": an even, full lawn, never lighter and darker blotches or bare ground between
  clumps; now and then a dry blade), with broad, faint drifts of warmer and cooler green across a big lawn (hundreds
  of px across, never blotches) and now and then (about one clump in 30) a darker, taller tuft; no mown stripes;
- lit as the ground is and in the sun's shadows;
- swaying in a slow wind that rolls across the lawn in gusts, the tips moving, the roots still, each blade on its
  own beat and a taller blade further; all in the vertex shader, no work a frame but one number;
- the grass thins softly where the lawn ends: within 10 canvas px of its rim or of anything that covers it, blades
  grow shorter (down to about half), so it meets a path, a room or the stage as a mown edge, never a cut-off wall;
- a few wild flowers (small white daisies and yellow buttercups) in sparse drifts here and there, at most 4,000 in a
  scene, on the same wind;
- no blade or flower grows through what lies over the lawn (a room's floor, a corridor, an office pod, a path, a rug,
  the stage, water, the car park, stairs, the Avatar Pad) nor over what is read from above (a picture, a table); a
  round cover clears only its own outline, so the lawn grows right up to it rather than leaving a bare square round
  it: a Pond its oval, a round plaza (a square-ish Garden Path) its oval, the Avatar Pad its circle, and a Garden
  Path its rounded ends;
- the ink outline passes blades and flowers by, so a lawn is never a field of inked dots;
- as many blades as fill the lawn (one per 7 canvas px²), at most 160,000 in a scene: past that every lawn grows
  sparser alike, its blades a little wider (up to a third) so a big lawn still reads full at the same cost. Blades are
  one draw and flowers one more; a lawn regrows only when it, what covers it or the paper changes, once the change
  settles. Measured 2026-11-27 on the Festival Field (one 5.4 million px² lawn, Apple laptop GPU): see the blueprint.

## Moments

Using or walking past a piece plays its moment ([piece moments](3d-view.md)) in the scene: the
owner (2026-11-25): "remember to retain the effects all the elements had too ... like walking past a tree causes leaves
to fall off". **Each kind plays its own** (the owner, 2026-11-28: "animations on elements I walk up to should be
distinct to each type, like for the pool table instead of the generic sparkle, it should have the white ball move
towards the other balls and knock them"): there is no shared sparkle any more.

How a moment plays:

- **The piece itself** either stays where it is, or is lifted out of the pieces' one geometry for the moment and moved
  as one about its base (it rocks away from you, shivers or shudders), or is lifted and **held still** while the
  moment's own parts stand in for some of its parts (the Pool Table's balls), which its lifted copy leaves out. When
  the moment ends the piece goes back into the geometry as it was.
- **Its bits** are a few small meshes (a ball, a box, a ring, a leaf, a wing) made from shapes built once for the
  page's life, with materials made when the moment starts and freed when it ends. Each bit's place is worked out from
  time alone, so a moment plays the same way every time and makes nothing per frame.
- **A wall piece** (the Dartboard, the boards, the Clock, the Team Photo Wall) plays on the wall it hangs on, in the
  frame it is hung in.
- **From your side**, as in 2D: what comes in comes from you, what leaves goes away from you, and what moves at one end
  is the end nearest you.
- **Short**: each kind's moment lasts its 2D moment's time (`MOMENT_MS`, under three seconds).
- **Reduced motion**: no moment plays, in 3D as in 2D ([piece moments](../009-elements/piece-moments.md#reduced-motion)).

| Kind                                                        | The piece                  | Its moment in 3D                                                                                                                                                                    |
| ----------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tree`                                                      | rocks                      | five leaves (one yellow) flutter down from the side facing you                                                                                                                      |
| `plant`                                                     | shivers                    | a leaf drifts down by its pot                                                                                                                                                       |
| `outdoor-plant`                                             | shivers                    | a pink and a yellow butterfly flutter up and away                                                                                                                                   |
| `pond`                                                      | stays                      | a pebble arcs in from your side, two rings spread on the water                                                                                                                      |
| `fountain`                                                  | stays                      | a coin flips in from your side, two rings in the basin                                                                                                                              |
| `fireplace`, `campfire`                                     | stays                      | the flames flare up and settle, sparks rise                                                                                                                                         |
| `kettle`                                                    | shivers                    | three puffs of steam rise                                                                                                                                                           |
| `fridge`                                                    | stays                      | a cold puff spills down                                                                                                                                                             |
| `hand-dryer`                                                | shivers                    | warm puffs blow out                                                                                                                                                                 |
| `floor-lamp`                                                | rocks                      | its halo flickers off and on twice                                                                                                                                                  |
| `table-lamp`, `desk-lamp`                                   | stays                      | its halo flickers off and on twice                                                                                                                                                  |
| `car-park`                                                  | stays                      | the car nearest you flashes its headlamps twice                                                                                                                                     |
| `pool-table`                                                | held still                 | **a break**: the cue ball rolls into the rack, the balls scatter a little and settle, then roll back to their spots                                                                 |
| `foosball-table`                                            | shivers (the rods)         | the ball shoots into the goal away from you and the goal flashes                                                                                                                    |
| `dartboard`                                                 | shudders as the dart lands | a dart flies in from your side and sticks near the bull, then fades                                                                                                                 |
| `bar`                                                       | stays                      | a glint hops over each of the three glasses in turn, from your end                                                                                                                  |
| `bike-rack`                                                 | stays                      | the front wheel nearest you spins and slows, its bell glints                                                                                                                        |
| `swimming-pool`                                             | stays                      | a rubber duck bobs up on your side, rides two ripples and dips away                                                                                                                 |
| `column`                                                    | stays                      | a sparrow drops onto the capital, hops twice and flies off away from you                                                                                                            |
| `bookshelf`                                                 | stays                      | a book at your end of the middle shelf tips out toward you and drops back                                                                                                           |
| `vending-machine`                                           | shivers                    | a red can drops to the pickup flap, the display blinks                                                                                                                              |
| `printer`                                                   | stays                      | a page slides out of the top toward you, the ready light blinks                                                                                                                     |
| `copier`                                                    | stays                      | a light bar sweeps under the lid from your end, then a copy slides onto the tray                                                                                                    |
| `lockers`                                                   | shivers                    | a folded note slips out of the locker nearest you and flutters down                                                                                                                 |
| `umbrella-stand`                                            | rocks                      | a raindrop drips onto the floor with a ring                                                                                                                                         |
| `kitchen-sink`                                              | stays                      | the tap drips three drops into the sink, each with a ring                                                                                                                           |
| `washbasin`                                                 | stays                      | the tap drips twice into the basin                                                                                                                                                  |
| `kitchen-counter`                                           | stays                      | the cupboard door nearest you swings open and shuts with a bounce                                                                                                                   |
| `microwave`                                                 | stays                      | its window glows warm, then a sparkle pings over its corner                                                                                                                         |
| `toilet-cubicle`                                            | stays                      | the water in the bowl swirls and settles                                                                                                                                            |
| `suggestion-box`                                            | stays                      | the note in the slot rises and sinks back, the lightbulb glows                                                                                                                      |
| `podium`                                                    | stays                      | rings of sound go out from the mic, its red light blinks                                                                                                                            |
| `photo-wall`                                                | stays                      | a camera flash goes off across the wall, a glint crosses its plate                                                                                                                  |
| `pillar`                                                    | stays                      | a soft band of light slides down its shaft                                                                                                                                          |
| `notice-board`                                              | stays                      | a note on your side swings on its pin and settles                                                                                                                                   |
| `world-clock`                                               | stays                      | a bright tick runs once round its face from twelve                                                                                                                                  |
| `calendar-wall`                                             | stays                      | the page's bottom corner away from you lifts out and falls back                                                                                                                     |
| `window`                                                    | stays                      | a glint crosses the pane from your end, the floor's light on your side brightens                                                                                                    |
| `jukebox`                                                   | stays                      | its arch and side tubes pulse with light three times, three notes rise from its top and drift toward you                                                                            |
| `arcade-machine`                                            | held still (the stick)     | the screen flashes white, cyan and pink, and the joystick wiggles side to side and settles                                                                                          |
| `coffee-machine`                                            | shivers                    | four puffs of steam rise from the cup under the spout and spread                                                                                                                    |
| `ping-pong-table`                                           | stays                      | a ball bounces from your end across the net, off the far half, and back over to bounce on yours                                                                                     |
| `balloons`                                                  | held still (the balloons)  | never on a walk up: a burst ([gathering pieces](../009-elements/gathering-pieces.md)) pops each balloon in a flash and about sixty flakes of confetti flutter down round the weight |
| `garden-bed`                                                | stays                      | never on a walk up: a watering drops sparkling water onto each plant, a wink of light where each lands                                                                              |
| `stage-curtains`, `hammock`, `coat-rack`, `garden-umbrella` | rocks                      | the sway is the moment                                                                                                                                                              |

The Jukebox, the Arcade Machine, the Coffee Machine and the Ping-Pong Table play a walk-up moment **in 3D only** (the
owner, 2026-11-28): their 2D faces already answer you (lights and notes, Insert Coin, a drink, a game), and the scene
had nothing. The other interactive pieces have no walk-up moment: their own answer is the feedback
([piece moments](../009-elements/piece-moments.md#which-pieces-have-a-moment)).

`/document/real-3d-sheet?moment=<kind>` replays one kind's moment for review. Code: `moment-fx.ts` plays them,
`moment-acts-*.ts` hold each kind's, `moment-fx-kit.ts` their shared shapes; `moment-acts.test.ts` checks every kind
starts, ends clean, is the same every time and is listed here.

## Wildlife

Out of doors a Space has life of its own: birds flying from tree to tree, a flock high overhead, pigeons on the paths
that scatter as characters come near, butterflies over the lawns and ducks on the ponds, and a Fish Tank's fish
indoors. Nothing is placed, stored or sent; each kind is one instanced draw. See [Wildlife](wildlife.md).

## The office dog

A Pet Bed's dog ([Workday pieces](../009-elements/workday-pieces.md) "Pet Bed and its dog") is a model of its own in
the scene (the owner, 2026-11-27: "the dog doesn't seem to exist anymore nothing comes out of the bed"): a small,
round, low-poly sandy dog in the art's style, smooth and lit like the characters, with a darker head patch and floppy
ears, a cream snout and chest, a dark nose and eyes, a red collar with a gold tag, four legs and a tail.

- **Where it is and what it does are the dog's own**, unchanged: the same walk for everyone from the clock, its route
  round the pieces, its rests and naps, a pat that is yours alone. The scene reads them from the dog's hidden drawing
  each frame (where its feet are, mid-trot included; asleep or awake; trotting; a pat), as it reads the characters
  from their walkers, so nothing about the dog is worked out twice.
- **Asleep in its bed** it lies curled on the cushion, head down on its paws, eyes shut and tail round it, breathing
  slowly under a small "z". **Out of its bed** it trots on the floor, facing the way it goes and turning smoothly,
  legs stepping in diagonal pairs, body bobbing once a step and tail wagging; arrived, it lies down where it got to
  and rests. It lies down and gets up over a moment, never in a jump, and settles into its bed from wherever it
  arrives at it.
- **Patting it**: a press on the dog's model pats it, in Edit and in Walk, and never walks you, selects or drags. A
  heart rises over it and its tail wags fast for the pat's second and a half. Under the pointer it glows softly and the
  cursor is a hand, as any piece you can use.
- **Under reduced motion** it lies asleep in its bed and stays still; a pat shows the heart without its rise.
- It casts a shadow and is inked like the characters. Its few parts are made once per dog and freed with the scene.

## The camera

- A perspective camera at the 3D view's tilt (52 degrees from straight down), quarter or free turns, zoom about your character,
  as today.
- **The light** (the owner, 2026-11-27, of the flat, washed-out first look: "not achieving the level of polish,
  quality, finish and fidelity I wanted"): a warm sun from the front left and a cooler sky light, the sun clearly the
  stronger so every model is modelled by light and shade; every surface lit by its normal, so a curve shades smoothly.
  The sun casts soft shadows onto the floor and onto other models, following the middle of the view, crisp enough to
  read a chair's legs. Outlines are drawn in the art's outline colour. That is the Day look: the light follows each
  viewer's clock through morning, golden evening, dusk and night, with shared weather and a view out of every Window
  ([Sky, light and weather](sky-and-weather.md)).
- **Grounding**: every piece and character sits in a soft contact shadow under its footprint, darkest where it meets
  the floor, so nothing floats; creases where models meet (a chair under a desk, a cushion against a sofa's back) are
  shaded by a screen-space ambient occlusion pass.
- **Colour**: a gentle filmic grade over the drawn scene (a little more contrast and saturation, highlights rolled off
  rather than clipped), so the scene reads rich rather than washed out; the floor keeps its colours.
- **Click or tap to walk** casts a ray from the press to the ground; **a press on a piece** (to use it, to sit) picks
  the model under it: the nearest model box the ray enters, and the point where it meets it, kept inside the piece's
  box (so a press on a bench's left end picks its left seat).
- **The ink**: the scene is outlined in the art's outline colour, one pixel wide, wherever a piece or figure stands
  against what is behind it; a face seen at a slant is never inked across.
- **Cut-away**: walls between the camera and your character are cut down to a low capped wall (3d-view.md "Walls in
  front of you are cut away"), and the roof over you is lifted
  off. Any other wall or roof a sight line from your head to the camera passes through goes too, so a turn never leaves
  you behind a building. A piece never needs to.

## First load

The owner, 2026-11-30: "when I first load in, the space is empty and stuff slowly adds ... keep the loading screen
until the space is rendered". The opening screen ([The opening screen](../007-editor/new-document-route.md#the-opening-screen))
stays up over the editor until the Space's first whole frame is ready, then fades out once, so the first thing you see
is the Space as it stands, never a floor that fills in.

- **Why it came in stages**: the opening screen went as soon as the document arrived, and only then did the 3D code
  start to load (three.js and the scene, fetched as the canvas mounted), then the tab's content (a lazy tab's own
  fetch), then the scene's first frame (held while its shader programs compiled in parallel), and then the characters'
  game models (two packs of about 1.1 MB and 0.96 MB, fetched the first time a character drew), each character
  showing its modelled stand-in until its pack arrived. Five steps, each visible.
- **What it waits for** (`lib/real-3d/scene-ready.ts`, the `sceneReady` gate): the scene's code in and mounted; the
  board built from the tab's loaded content (walls, roofs, pieces and grass, all built at once from it); a frame drawn
  with every program it needs compiled; and every character it shows dressed in its game model (or its pack having
  failed, when the stand-in stays). Then it waits for a quiet moment (`SCENE_SETTLE_MS`, 200 ms) in which nothing new
  joins the scene and no frame is held, so a character arriving a beat later is in the first frame too.
- **Never stuck**: whatever is still out after `SCENE_READY_TIMEOUT_MS` (8 s from the editor mounting), the screen goes
  anyway and the rest comes in as before. A Poster's picture and a live wall screen fill in after it, as they do on
  any change.
- **Never slower**: the 3D code (the scene, the GPU floor, the walls layer) and both character packs are fetched as the
  editor mounts, in parallel with the document's own fetch, rather than after it. The packs follow the code, so the
  code is first in line.
- **The fade**: a 240 ms crossfade (`CURTAIN_FADE_MS`) from the opening screen to the Space, taking no press while it
  fades; with reduced motion it goes at once. The arrival's overview ([3D view](3d-view.md#arriving)) waits under
  the screen and starts its hold as the screen goes, so it is never half played behind it.
- **Once a page**: only the first open of a page waits. A change of tab, travel, a password retried or a reconnect
  shows what it shows today.
- **The test suite's switch**: with the scene's drawing off (below, "Performance") the screen goes as soon as the
  document is in, as it did before, so the end-to-end suite never waits on it. Nor does it fetch the character packs
  as the editor mounts: with nothing to wait for they would only spend the page's main thread on every open (decoding
  and smoothing both packs, measured 2026-11-30 at about 120 ms of the 520 ms a blank Space's open takes in headless
  Chromium, several times that on CI's shared cores, which pushed the two-person and drawn specs past their budget).
  A character still loads its pack the first time it is drawn, as it did before the prefetch.

## Rollout

1. **Prototype** behind `real3D` (now removed): floor, walls, doors, fences, roofs, characters, and the Phone Booth, Office Pod, Bench, Reception Desk and Fence as models, beside the current view
   for the owner to compare.
2. **Every kind** modelled (done 2026-11-25), and a test page that renders every kind x facing x camera turn, empty and sat in, as one
   contact sheet, kept as screenshot tests.
3. **Switch over**: done 2026-11-27, `real3D` and the 2D view removed, and the CSS view's walls, roofs and their
   rules deleted the same day; next the rest of the CSS 3D code (`space-3d-pieces.ts` lifts and slices,
   `space-3d-rows.ts`, the pod layer, `useFlatBillboards`).

## Performance

The 3D view's budget holds: 60 fps on a mid laptop on Virtual Office, 30 fps on a phone.

- **Loaded on first use**: the renderer (three.js) and the models load the first time a Space opens in a
  session; nothing of them is in the editor's first load. Their size is measured in the prototype and
  reported before the switch.
- **One draw per material per kind**: each kind's model is built once and drawn instanced for every piece of that kind;
  characters share one set of parts per look.
- **Measured** (2026-11-25, Company Campus, ego lite on an M-series laptop): about 613,000 triangles in the scene; the
  frame time is the same in 2D and 3D (the browser's frame cap), so the scene is not the limit there. A mid laptop and a
  phone are not measured yet.
- **Only near things are drawn**, chosen as the walls are today; the floor layer is one texture redrawn only when the
  board changes.
- **No work per step but the camera and the moving figures.**
- **Frame pacing** (the owner, 2026-11-27: "I want top notch performance"): at most 60 frames a second whatever the
  screen's rate, and 30 once the scene is calm (nobody moving, the camera still, no wall or roof easing, no moment
  playing, no pointer or key for 0.6 s), so idle breathing, grass and pets go on at half the cost. Measured on Team Pod
  in Brave on a 144 Hz screen, idle: page scripts 9.0% of a core before, 3.9% after.
- **Software WebGL draws the cheap scene**: on a machine whose WebGL draws on the CPU (SwiftShader, llvmpipe: no
  usable GPU, a virtual machine, a remote desktop, a blocklisted driver, CI's runners), every pixel and every frame is
  time the page needs for everything else. There the scene keeps its models, light and ink but casts no sun shadow (the
  pieces' contact shadows and the figures' own still ground them), drops the ink pass's multisampling and its
  occlusion, and draws at a pixel ratio of 1. It paces itself at 30 frames a second while busy and 10 once calm, and
  its endless motion (breathing, grass, pets, cars, idle Screens) rests once nothing has stirred it for 0.6 s, so a
  still scene sleeps even with people in it; anything that stirs it (a pointer, a key, a figure walking, a change to
  the board) draws again at once, and a door or a moment plays to its end. On every device the screen's canvas itself
  is not multisampled: it only ever gets the ink pass's one screen quad, so its smoothing did nothing but cost a
  resolve each frame. Measured 2026-11-28 in headless Chromium (SwiftShader) at 1440 x 860 on a Space of 20 pieces
  with you walking: a pointer move took 153 ms before and 34 ms after with one page open, 437 ms and 35 ms with two;
  the page's own frames went from 19 to 60 a second with one page and from 7 to 59 with two, and the still scene's
  GPU process from about 5 busy cores to under 1. Before, two pages on CI's four cores starved each other until the
  two-person specs timed out.
- **The test suite's switch**: with `livehuddle:e2e:scene-draw` set to `off` in localStorage the scene is built,
  picked and paced as always but sends no frame to the GPU, and shows as ready at once. Only the end-to-end suite sets
  it ([End-to-end tests](../003-system-architecture/e2e-smoke.md#the-stack-under-test)): software compositing reads
  every drawn frame back on the page's main thread, which CI's shared cores cannot afford for every spec. The tab's
  floor drawn on the GPU ([3D view](3d-view.md)) stays off with it, so the page floor shows.
- **A whole board lifted leaves nothing behind**: a piece a drag carries is lifted out of the scene's one geometry and
  drawn on its own; once every piece is lifted (a whole board dragged, by you or a collaborator) the geometry they left
  is not drawn at all, where before every vertex of it was still drawn, collapsed. Measured 2026-11-28 on a 15-move
  drag of 250 desks: 32.8 million vertices drawn before, 19.5 million after.
- **A still scene draws nothing** ([Canvas performance](canvas-performance.md#a-still-space-does-nothing)): once
  nothing in it moves (no character, so no breathing; no grass, dog, car, idle Screen, moment, or door open or
  swinging), the view is still and nothing has stirred it for 0.6 s, the scene asks for no frame at all. A pointer, a
  wheel or a key wakes it, and so does any change under it: the page changing (a piece added, moved or restyled, the
  view panned or zoomed, a selection, a character arriving), a model added to the scene (a Clock's minute) or a
  Poster's picture arriving. Measured 2026-11-28 on a still board of 56 desks with one selected: frames asked for over
  a still second, every frame before, none after.
- **The camera is never paced, and never a frame late** (the owner, 2026-11-28: "when I zoom in the screen flickers a
  lot, same with zoom out and panning"): a frame in which the view moved (a pan, a zoom, a turn, the camera following
  you) is always drawn, whatever the pace, and the scene is drawn after every other frame callback has moved the page
  (a pan's, a pinch's, the dial's glide, the camera follow, a walk's step), so the scene and the floor, chips and
  bubbles drawn with it move together in the same frame. Before, the floor moved first and the scene a frame later on
  every pan step (measured in ego lite on Virtual Office: 60 of 60 wheel-pan steps), and on a screen faster than 60 Hz
  every other zoom or pan frame showed the scene where the floor had been.
- **Shaders compile off the main thread** (the owner, 2026-11-27: the page "freezes on load"): the GPU programs every
  material needs are compiled in parallel before the scene first draws, and the floor shows meanwhile, the scene
  fading in once its first frame is ready. The materials the scene only makes later (a moment's parts, a poster's
  picture, a desk's lit screen, a selection's marks) are compiled with them, and anything new later (a character's
  model arriving) holds the scene at most 0.4 s while its programs compile, never the page. Only the newcomers are
  compiled, never the whole scene again, and the scene is searched for them only when its top level changes, when a
  wall first fades or at most four times a second, never every frame (a turning camera paid a whole-scene walk and
  compile per move, 40 to 50 ms, measured 2026-11-28). A wall fades in twelve steps, each step one faded copy of a
  material that every fading wall shares, made once and keeping the lit look's shader: a wall no longer copies its
  materials the first time it fades, so panning, zooming and turning past walls makes no new materials (a zoom per
  wheel step 29.6 to 19.9 ms, measured 2026-11-28).
- **No hidden copies**: walls and roofs are the scene's alone; the old CSS view's walls and roofs are no longer built
  under it, and a modelled piece's hidden box is never stood up, raised or hung on its wall in the page (only an
  Office Pod's box still is).
- **A modelled piece's box stays in the page, drawing nothing and taking no press**: what the box draws is hidden
  under the model, but the box itself is kept with its role and name, so a screen reader still walks and names every
  piece ([Canvas accessibility](../004-interface-design/canvas-accessibility.md#names-on-elements)). A press passes
  through it to the floor, where the scene hands it to the model it meets ([3D view](3d-view.md#editing-in-3d)), so a
  box never claims a press its model does not show. An Arcade Machine's Play button draws nothing of its own, so it
  stays in the page too, for the keyboard and a screen reader; a pointer reaches it through its Insert Coin bubble.
  A label being edited (a double-click on a desk) shows over the model while it is typed, so it can take the
  keyboard.
- **No layout read per pointer move or frame**: the canvas's box (and the box every tilted pointer is traced to the
  floor through, and the box the frame loop sizes the scene by) is measured when it moves or resizes, not on every
  move or frame (it forced a layout of the whole page each time, the largest single cost while walking and turning).

## Share roles

It only changes the viewer's own view, so every role has it, as the 3D view ([3D view](3d-view.md#share-roles)).

## Out of scope

- Tilting by hand (turns only), first-person, shadows cast by lights, 3D in exports.
