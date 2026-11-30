// Every valid ShapeKind, as a runtime set. A LEAF module (no runtime imports), so the kind predicates
// (./collab-shapes, ./retired-kinds) can read it without joining the index <-> factories module cycle; re-exported
// through ./validate.
//
// The editor renders only these. A new element of any other kind from an agent is refused (DEFAULTS.md D30 in
// docs/specs/002-project-scope/blueprints); a stored one is a retired element (./retired-kinds), kept as stored and
// drawn as a placeholder. Keep in sync with the ShapeKind union in shape-kind.ts.
export const SHAPE_KINDS = new Set<string>([
  // Mode button (docs/specs/009-elements/mode-button.md): a pressable pill that switches whoever clicks it
  // into a selection mode.
  'mode-button',
  // Portal (docs/specs/009-elements/portal-element.md): a portal to the portal it is paired with.
  'portal',
  // Chair (docs/specs/009-elements/chair.md): an Avatar-mode character sits down in one.
  'chair',
  // Fence (docs/specs/009-elements/fence.md): Avatar-mode characters cannot walk through one.
  'fence',
  // Avatar Pad (docs/specs/009-elements/avatar-pad.md): where Avatar-mode characters start.
  'avatar-pad',
  // Desk and sofa (docs/specs/009-elements/chair.md "Desk and sofa").
  'desk',
  'sofa',
  // The virtual office (docs/specs/009-elements/office.md).
  'room',
  // The Corridor (docs/specs/009-elements/corridor.md).
  'corridor',
  'meeting-table',
  'plant',
  'bookshelf',
  'water-cooler',
  'coffee-machine',
  'rug',
  'stage',
  // The Office Pod, the bar and the garden (docs/specs/009-elements/office.md "Office Pod" to "Garden Fence").
  'office-pod',
  'bar',
  'bar-stool',
  'drinks-cabinet',
  'drinks-fridge',
  'outdoor-plant',
  'tree',
  'garden-path',
  'road',
  'grass',
  'garden-fence',
  // The social pieces (docs/specs/009-elements/social-pieces.md).
  'notice-board',
  'world-clock',
  'jukebox',
  'ping-pong-table',
  'arcade-machine',
  'fireplace',
  'campfire',
  'bench',
  'picnic-table',
  'hammock',
  'garden-umbrella',
  'fountain',
  'pond',
  'river',
  'bridge',
  'train-line',
  'bus-stop',
  'food-truck',
  // The social pieces' second set (docs/specs/009-elements/social-pieces.md).
  'pool-table',
  'foosball-table',
  'dartboard',
  'vending-machine',
  'bean-bag',
  'lounge-sofa',
  'reading-nook',
  // The office amenities (docs/specs/009-elements/office-amenities.md).
  'printer',
  'copier',
  'lockers',
  'coat-rack',
  'umbrella-stand',
  'fish-tank',
  'kitchen-counter',
  'kitchen-sink',
  'fridge',
  'microwave',
  'kettle',
  'toilet-cubicle',
  'washbasin',
  'hand-dryer',
  // The lamps (docs/specs/009-elements/office-amenities.md "Lamps").
  'floor-lamp',
  'table-lamp',
  'desk-lamp',
  'street-lamp',
  // The outdoor lights (docs/specs/009-elements/outdoor-lights.md).
  'lamppost',
  'festoon-lights',
  'bollard-light',
  'lantern',
  'garden-torch',
  // The Cubicle Divider (docs/specs/009-elements/cubicle-divider.md).
  'cubicle-divider',
  // The venue pieces (docs/specs/009-elements/venue-pieces.md).
  'pillar',
  'column',
  'car-park',
  'bike-rack',
  'swimming-pool',
  'stage-curtains',
  'podium',
  // The workday pieces (docs/specs/009-elements/workday-pieces.md).
  'nap-pod',
  'treadmill',
  'weight-bench',
  'phone-booth',
  'standing-desk',
  'hot-desk',
  'pet-bed',
  'reception-desk',
  // The Bed (docs/specs/009-elements/bed.md).
  'bed',
  // The care pieces (care-pieces.md): CARE_KINDS, kept here as literals (this module is a LEAF).
  'bedside-cabinet',
  'privacy-curtain',
  'drip-stand',
  'wheelchair',
  // The team pieces (docs/specs/009-elements/team-pieces.md).
  'calendar-wall',
  'suggestion-box',
  'signpost',
  'photo-wall',
  // The team utility pieces (team-pieces.md): TEAM_UTILITY_KINDS, kept here as literals (this module is a LEAF).
  'focus-light',
  'diagram-board',
  'plan-board',
  'docs-board',
  'design-board',
  'knowledge-board',
  // The gathering pieces (docs/specs/009-elements/gathering-pieces.md): GATHERING_KINDS, kept here as literals so
  // this LEAF module keeps no runtime imports.
  'chess-table',
  'balloons',
  'karaoke-mic',
  'garden-bed',
  // The Whiteboards (docs/specs/009-elements/whiteboard.md): WHITEBOARD_KINDS, kept here as literals.
  'whiteboard',
  'whiteboard-easel',
  'poster',
  // Door (docs/specs/009-elements/room-builder.md "Door").
  'door',
  // Window (docs/specs/009-elements/room-builder.md "Window").
  'window',
  // Wall (docs/specs/009-elements/room-builder.md "Wall").
  'wall',
  // Wayfinding (docs/specs/009-elements/directory.md, elevator.md).
  'directory',
  'elevator',
  // Stairs (docs/specs/009-elements/stairs.md).
  'stairs',
  // The meeting pieces (docs/specs/009-elements/screen-and-room-sign.md).
  'screen',
  'room-sign',
  // The Timer and Stopwatch (docs/specs/009-elements/timer-and-stopwatch.md).
  'timer',
  'stopwatch',
  'focus-button',
  'icon',
  'sticker',
]);
