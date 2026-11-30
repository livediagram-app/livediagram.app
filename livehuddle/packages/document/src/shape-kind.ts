// The shape vocabulary: every kind a shape element can be, the Space pieces and the meeting palette's kinds. The
// diagram shapes (square, circle, the flowchart and UML symbols) left with the element engine's part 5
// (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine"): a stored one is a retired element.
//
// Split out of index.ts the same way element-types.ts and arrow-types.ts were,
// and it is the easiest of the three to justify: one union, ~100 members, and
// it references nothing else in the package and nothing else references it by
// anything other than name. A closed vocabulary that only ever grows is
// exactly the kind of thing that should not sit in the middle of the file
// holding the package's public surface.
//
// Pure types; re-exported through index.ts so the public
// `@livehuddle/document` surface is unchanged.

export type ShapeKind =
  // Mode button (docs/specs/009-elements/mode-button.md): a pressable pill that switches whoever clicks it
  // into a selection mode — Avatar by default. Which mode lives in the
  // element's `mode` field.
  | 'mode-button'
  // Portal (docs/specs/009-elements/portal-element.md): a portal. Clicking one — or walking an Avatar-mode
  // character into it — takes you to the portal it is paired with, in
  // `portalTarget`.
  | 'portal'
  // Chair (docs/specs/009-elements/chair.md): furniture an Avatar-mode character sits down in when it
  // walks into one. Which way the seat points lives in `chairFacing`.
  | 'chair'
  // Fence (docs/specs/009-elements/fence.md): one straight run of posts and rails an Avatar-mode
  // character cannot walk through. The run lies along the longer side; no fields of its own.
  | 'fence'
  // Avatar Pad (docs/specs/009-elements/avatar-pad.md): where Avatar-mode characters start. A pixel teleport platform
  // drawn in the sprite's palette; no fields of its own.
  | 'avatar-pad'
  // Desk and sofa (docs/specs/009-elements/chair.md "Desk and sofa"): seating like the chair, with
  // the chair's `chairFacing`. A desk seats one at a computer; a sofa seats two side by side.
  | 'desk'
  | 'sofa'
  // The virtual office (docs/specs/009-elements/office.md): a room (walls, a doorway, `roomDoor`), a meeting table
  // with six seats, scenery that blocks (plant, bookshelf), machines that give a character a drink (water
  // cooler, coffee machine), a rug on the floor, and a stage whoever stands on is heard by the whole tab
  // (docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage").
  | 'room'
  // A Corridor (docs/specs/009-elements/corridor.md): a passage between rooms, its type in `variant`.
  | 'corridor'
  | 'meeting-table'
  | 'plant'
  | 'bookshelf'
  | 'water-cooler'
  | 'coffee-machine'
  | 'rug'
  | 'stage'
  // The Office Pod, the bar and the garden (docs/specs/009-elements/office.md "Office Pod" to "Garden Fence").
  | 'office-pod'
  | 'bar'
  | 'bar-stool'
  | 'drinks-cabinet'
  | 'drinks-fridge'
  | 'outdoor-plant'
  | 'tree'
  | 'garden-path'
  // The Road (docs/specs/009-elements/road.md).
  | 'road'
  | 'grass'
  | 'garden-fence'
  // The social pieces (docs/specs/009-elements/social-pieces.md).
  | 'notice-board'
  | 'world-clock'
  | 'jukebox'
  | 'ping-pong-table'
  | 'arcade-machine'
  | 'fireplace'
  | 'campfire'
  | 'bench'
  | 'picnic-table'
  | 'hammock'
  | 'garden-umbrella'
  | 'fountain'
  | 'pond'
  // Water and transport (docs/specs/009-elements/water-and-transport.md).
  | 'river'
  | 'bridge'
  | 'train-line'
  | 'bus-stop'
  | 'food-truck'
  // The social pieces' second set (docs/specs/009-elements/social-pieces.md).
  | 'pool-table'
  | 'foosball-table'
  | 'dartboard'
  | 'vending-machine'
  | 'bean-bag'
  // The Lounge Sofa (docs/specs/009-elements/chair.md "Lounge Sofa"): Home's comfier three-seater.
  | 'lounge-sofa'
  | 'reading-nook'
  // The office amenities (docs/specs/009-elements/office-amenities.md).
  | 'printer'
  | 'copier'
  | 'lockers'
  | 'coat-rack'
  | 'umbrella-stand'
  | 'fish-tank'
  | 'kitchen-counter'
  | 'kitchen-sink'
  | 'fridge'
  | 'microwave'
  | 'kettle'
  | 'toilet-cubicle'
  | 'washbasin'
  | 'hand-dryer'
  // The lamps (docs/specs/009-elements/office-amenities.md "Lamps").
  | 'floor-lamp'
  | 'table-lamp'
  | 'desk-lamp'
  | 'street-lamp'
  // The outdoor lights (docs/specs/009-elements/outdoor-lights.md).
  | 'lamppost'
  | 'festoon-lights'
  | 'bollard-light'
  | 'lantern'
  | 'garden-torch'
  // The Cubicle Divider (docs/specs/009-elements/cubicle-divider.md).
  | 'cubicle-divider'
  // The venue pieces (docs/specs/009-elements/venue-pieces.md).
  | 'pillar'
  | 'column'
  | 'car-park'
  | 'bike-rack'
  | 'swimming-pool'
  | 'stage-curtains'
  | 'podium'
  // The workday pieces (docs/specs/009-elements/workday-pieces.md).
  | 'nap-pod'
  | 'treadmill'
  | 'weight-bench'
  | 'phone-booth'
  | 'standing-desk'
  | 'hot-desk'
  | 'pet-bed'
  | 'reception-desk'
  // The Bed (docs/specs/009-elements/bed.md).
  | 'bed'
  // The care pieces (docs/specs/009-elements/care-pieces.md), CareKind's members.
  | 'bedside-cabinet'
  | 'privacy-curtain'
  | 'drip-stand'
  | 'wheelchair'
  // The team pieces (docs/specs/009-elements/team-pieces.md).
  | 'calendar-wall'
  | 'suggestion-box'
  | 'signpost'
  | 'photo-wall'
  // The gathering pieces (docs/specs/009-elements/gathering-pieces.md), GatheringKind's members.
  | 'chess-table'
  | 'balloons'
  | 'karaoke-mic'
  | 'garden-bed'
  // The team utility pieces (docs/specs/009-elements/team-pieces.md "Focus Light", "Plan Board") and the other app
  // boards (docs/specs/009-elements/app-boards.md).
  | 'focus-light'
  | 'diagram-board'
  | 'plan-board'
  | 'docs-board'
  | 'design-board'
  | 'knowledge-board'
  // The Whiteboard and Easel Whiteboard (docs/specs/009-elements/whiteboard.md).
  | 'whiteboard'
  | 'whiteboard-easel'
  | 'poster'
  // A Door (docs/specs/009-elements/room-builder.md "Door"): a doorway that snaps onto any room wall and cuts it.
  | 'door'
  // A Window (docs/specs/009-elements/room-builder.md "Window"): snaps onto a wall like a Door, never cuts it.
  | 'window'
  // A Wall (docs/specs/009-elements/room-builder.md "Wall"): one straight interior wall drawn from an existing wall,
  // its two ends in `wallEnds`.
  | 'wall'
  // Wayfinding (docs/specs/009-elements/directory.md, elevator.md): a stand listing the space's rooms and who is in
  // each, and a lift between the space's tabs (its floors); and Stairs (docs/specs/009-elements/stairs.md), a flight
  // to the floor above or below.
  | 'directory'
  | 'elevator'
  | 'stairs'
  // The meeting pieces (docs/specs/009-elements/screen-and-room-sign.md): a wall screen showing a share from someone in
  // its room, and a sign by a room's door saying whether it is free.
  | 'screen'
  | 'room-sign'
  // The Timer and Stopwatch (docs/specs/009-elements/timer-and-stopwatch.md): a meeting room's clock, counting down or up.
  | 'timer'
  | 'stopwatch'
  // Bring Focus (docs/specs/012-collaboration/bring-focus.md): press it and everyone else in the room is offered
  // a jump to it, on your tab.
  | 'focus-button'
  // Curated single-colour glyph from the icon catalogue. Which glyph
  // is carried by `iconId` (a registry key resolved in the editor app's
  // icon catalogue, NOT a closed enum here, so adding icons is a
  // one-file change with no model migration). Tinted by `strokeColor`
  // like a line drawing; keeps aspect ratio when resized. See docs/specs/008-canvas/canvas-and-palette.md
  // "Icons" accordion.
  | 'icon'
  // Sticker (docs/specs/010-palette/stickers.md): a die-cut colour sticker you slap on the canvas — a
  // colour emoji, or a word badge like APPROVED / BLOCKED. Which one is
  // carried by `stickerId` (a catalogue key, not a closed enum here, same as
  // `iconId`). Deliberately NOT an icon: it paints its own plate + shadow,
  // is never tinted by the theme, carries no caption, and never folds into
  // another shape as an inline glyph.
  | 'sticker';
