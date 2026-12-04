# Poster

Status: **approved** (owner, 2026-11-27: "I want the ability to add posters to walls, a frame which I can then in edit
mode choose a photo from gallery, upload, search etc"; then "we don't have 2d mode anymore, don't support 2d").

A picture frame that hangs on a wall of the Space: a thin dark frame round a white mat, and in it a picture an Editor
chooses. A team hangs its photos, its product shots, a map or a poster for the next offsite, and everyone walking by
sees them. It is a [wall piece](wall-pieces.md) and an [Office](office.md) piece in every way not said here, seen in
the 3D Space (the flat plan is gone, so the piece draws only what Edit needs to select, move and resize it).

## Where it lives

The **Meet** category, after the Team Photo Wall ([Team pieces](team-pieces.md#where-they-live)): the tile **Poster**,
"A picture for the wall". Shape kind `poster`. The tile opens its [sizes](#sizes) as the Screen tile opens its own.

## The piece

- **Default size** 56 × 76, portrait (the Medium Portrait, [Sizes](#sizes)). **Resizable** by its handles to any size, its
  proportions free (not aspect locked); its menu has no Size section, its Type section's [sizes](#sizes) setting it
  ([Element size](../008-canvas/element-size.md#scope)): the box's width is the frame's width along the wall and its height the frame's
  height, so a wide poster is a landscape one.
- **On a wall**: placed, dropped, pasted or moved, it lands on the nearest wall face and hangs flat on it, as every
  [wall piece](wall-pieces.md) does; it keeps the room's facing (it does not turn).
- **In 3D** ([3D engine](../008-canvas/3d-engine.md#wall-pieces-sit-on-their-wall)) it hangs flat on its wall, its
  middle at eye height (a character's eyes), never below the floor's skirting nor above the wall: a dark frame 3 px
  wide, a white mat inside it, and the picture filling the mat's opening, cropped to fill it (cover), never stretched.
- **Empty**, the opening shows a soft grey placeholder: a pale mount with a small landscape mark (a sun over two hills)
  in a quiet ink, so an empty frame reads as "Add a picture" rather than broken.
- **A picture that cannot load** (removed from the gallery, offline) shows the empty placeholder.
- No words of its own (no label), no walking behaviour: it never blocks and is never a destination.

## Sizes

<a id="sizes"></a>The owner, 2026-11-28: "I want to be able to choose different sizes of poster (and orientations like
landscape) via sub options on poster". Three sizes in three orientations, each a box in canvas px (its width along
the wall, its height up it), stored in `variant` as a [Screen's size](screen-and-room-sign.md#sizes) is; absent is
the Medium Portrait, the Poster as it always was, so every poster placed before keeps its box and its look:

| Orientation | Small                     | Medium                      | Large                      |
| ----------- | ------------------------- | --------------------------- | -------------------------- |
| Portrait    | 40 × 54 `small-portrait`  | 56 × 76 (none, the default) | 96 × 130 `large-portrait`  |
| Landscape   | 54 × 40 `small-landscape` | 76 × 56 `landscape`         | 130 × 96 `large-landscape` |
| Square      | 44 × 44 `small-square`    | 64 × 64 `square`            | 108 × 108 `large-square`   |

A landscape size is its portrait one turned (about 3 by 4), a square one about as much wall as its portrait. The
Large Portrait's frame, risen in 3D, still hangs between the skirting and the wall's top with its middle at eye height.

- **In the palette**: the Poster tile opens the nine as sub-options, a row per orientation, smallest first (Small
  Portrait, Medium Portrait, Large Portrait; Small Landscape, Medium Landscape, Large Landscape; Small Square, Medium
  Square, Large Square), its hint "Pick a size and a shape to hang.". Each card's glyph is a frame of that shape and
  size, and places a Poster at that size as the Poster tile does (tap, drag or drop, hung on the nearest wall). Search
  and Meet's tile count keep the one Poster.
- **On a placed poster**: the element menu's [Type](office.md#a-pieces-type) section offers the same nine cards, three
  to a row, the poster's own pressed. A pick changes the box to that size in place, in one undoable step
  (`Element · Changed · Poster`): its middle stays where it was along the wall, its back stays flush on the same wall
  face (on a room's back wall, its top stays where it hung), and its picture, credit, name, layer, lock and group stay.
  The picture is fitted again to the new opening, cropped to fill it (cover), never stretched.
- **Resizing by hand** keeps its `variant` (the name of the size it was placed at), as a Screen's does; picking the
  size it already has changes nothing.

## Choosing its picture

The picture is chosen with the same **image picker** the Image element uses ([Images](images.md), [Image
search](image-search.md)): its **Upload**, **Gallery** and **Search** tabs exactly as they are, and **Remove Image**
when it has one. The picture is stored on the piece as an Image element's is: `imageId` (the gallery id) and, from a
search pick, its `credit`. So it reaches every peer through the room, survives a reload, and is in the image reference
index (`image_refs` counts a `shape` element's `imageId`), so a share-link visitor is served it and the unused-image
sweep keeps it.

The picker opens from:

- a **double click** on the poster in Edit;
- **Choose Picture** on its selection toolbar (a picture button between More and Duplicate);
- the element menu's **Picture** section: **Choose Picture** while empty, **Change Picture** and **Remove Picture**
  once it has one, and the picture's credit when it came from Search.

Choosing replaces the picture (and its credit) in one undoable step; Remove clears `imageId` and `credit` in one
undoable step and keeps the frame's size.

## In the templates

After [The immersive pass](../012-collaboration/immersive-templates.md) (planned), each an empty frame for an Editor to fill: the office Spaces' values and team posters (the
Virtual Office, the Coworking Space, the Team Pod, the All-Hands Hall, the Focus Library, the Interview Suite, the
Client Lounge, the Startup HQ, the Co-working Tower), the classrooms' (the School Quad, the Classroom), the homes'
(the Family House's Playroom and Kids' Room, the Country Cottage's Attic Studio), the Hotel's Lobby, the Cafe's menu,
the Wellness Studio's Gym, the Training Room and the Hackathon Hall, the Conference Venue's poster session (six), the
Art Gallery's art (twelve), the Expo Hall's sponsors (eight), the Arcade Lounge's high scores (six), the Games Night
Den's Hall, the Sports Bar's pennants (six) and the Music Hall's gig posters (six); the Sprint Studio, the Networking
Mixer's Sponsor Wall and the Career Fair's booths ([New Space templates](../012-collaboration/new-space-templates.md)).

## Share roles

| Who             | Poster                                                                                              |
| --------------- | --------------------------------------------------------------------------------------------------- |
| **Editor**      | Places, moves, resizes it; picks its size and orientation; chooses, changes and removes its picture |
| **Participant** | Sees it at its size and its picture                                                                 |
| **Viewer**      | Sees it at its size and its picture                                                                 |

Only an Editor's palette holds the size cards and only an Editor's menu its Type section (a Participant's and a
Viewer's short menu has none, and the participant content rule keeps a poster's box and `variant` as stored). Only an
Editor's double click, toolbar and menu open the picker for a poster (a Participant may swap an Image
element's picture, [Share roles](../013-workspace/share-roles.md), but a poster is part of the Space's build).

## Performance

- The frame is part of the pieces' one geometry; the picture is a textured quad of its own on the frame's face, so a
  picture loading or changing never rebuilds the pieces' geometry.
- Each picture is drawn to a texture at most 1024 px on its longer side, one texture per poster, released when its
  picture changes, the poster goes or the 3D view closes.

## Telemetry

- Placing one: `Element · Added · Poster`.
- Choosing its picture: `Element · Changed · Poster`; from Search also `Element · Used · ImageSearch`.

## Not in scope

- Sizes beyond the nine (a hand resize gives any other), and a size that follows its picture's own shape.
- A frame colour or mat choice, a caption, several pictures in one frame, or a slideshow.
- Pictures from a URL that is not in the gallery (Search copies its pick into the gallery).
- The flat plan's drawing beyond the plain frame Edit selects and resizes.
