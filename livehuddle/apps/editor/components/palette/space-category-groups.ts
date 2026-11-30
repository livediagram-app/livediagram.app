// The named groups inside a Space category's flyout (docs/specs/010-palette/palette-top-level-categories.md "Groups
// in a flyout"): a category that mixes kinds of piece lists its groups here, in order, each with its name and its
// tiles by id. The meeting layout (palette-layouts) lays the tiles out with a divider between two groups, and the
// flyout (category-flyout-groups' GROUP_NAMES) heads each group with its name, keyed by its first tile.
//
// A piece of the category no group lists joins the last group, so a new piece still lands by its tileGroup alone.
// Pure data, no imports, so both readers can take it without a cycle.

export type SpaceCategoryGroup = { name: string; tiles: readonly string[] };

// Rooms opens on Build (palette-top-level-categories.md "Rooms opens on Build"): what a room is made with first.
const ROOMS_BUILD = [
  'tools:room',
  'tools:room-builder',
  'tools:wall-line',
  'tools:corridor',
  'tools:wall-door',
  'tools:window',
] as const;

export const SPACE_CATEGORY_GROUPS: Readonly<Record<string, readonly SpaceCategoryGroup[]>> = {
  'collab-rooms': [
    { name: 'Build', tiles: ROOMS_BUILD },
    {
      name: 'Floor',
      tiles: ['tools:fence', 'tools:rug'],
    },
  ],
  // Where people sit and work first, then the rooms within the floor, the kit, and the breakout corner.
  'collab-office': [
    {
      name: 'Desks',
      tiles: [
        'tools:chair',
        'tools:desk',
        'tools:hot-desk',
        'tools:standing-desk',
        'tools:reception-desk',
        'tools:meeting-table',
        'tools:long-table',
      ],
    },
    // The workday pieces' rooms within the floor (docs/specs/009-elements/workday-pieces.md).
    // The Cubicle Divider (cubicle-divider.md) is a privacy piece, so it joins the pods.
    {
      name: 'Pods',
      tiles: ['tools:office-pod', 'tools:phone-booth', 'tools:nap-pod', 'tools:cubicle-divider'],
    },
    {
      name: 'Equipment',
      tiles: [
        'tools:printer',
        'tools:copier',
        'tools:lockers',
        'tools:coat-rack',
        'tools:umbrella-stand',
        'tools:bookshelf',
        'tools:plant',
        'tools:desk-lamp',
        'tools:focus-light',
      ],
    },
    // Somewhere to take a break: the Sofa (owner 2026-11-30: "The current sofa should move to office") and the drinks.
    {
      name: 'Breakout',
      tiles: ['tools:sofa', 'tools:water-cooler', 'tools:coffee-machine', 'tools:vending-machine'],
    },
  ],
  // The owner (2026-11-30): Home "including sub sections for Lounge, Kitchen, Bathroom".
  'collab-home': [
    {
      name: 'Lounge',
      tiles: [
        // The Lounge Sofa (chair.md "Lounge Sofa"): Home's comfier sofa, first.
        'tools:lounge-sofa',
        'tools:bean-bag',
        'tools:reading-nook',
        'tools:bed',
        'tools:fireplace',
        'tools:floor-lamp',
        'tools:table-lamp',
        'tools:fish-tank',
        'tools:pet-bed',
      ],
    },
    {
      name: 'Kitchen',
      tiles: [
        'tools:kitchen-counter',
        'tools:kitchen-sink',
        'tools:fridge',
        'tools:microwave',
        'tools:kettle',
      ],
    },
    {
      name: 'Bathroom',
      tiles: ['tools:restroom', 'tools:toilet-cubicle', 'tools:washbasin', 'tools:hand-dryer'],
    },
    // The owner (2026-11-30): "Combine Gym into Home as a sub category".
    { name: 'Gym', tiles: ['tools:treadmill', 'tools:weight-bench'] },
    // The care pieces (docs/specs/009-elements/care-pieces.md): a ward's or a care home's, after the Gym.
    {
      name: 'Care',
      tiles: [
        'tools:hospital-bed',
        'tools:bedside-cabinet',
        'tools:privacy-curtain',
        'tools:drip-stand',
        'tools:wheelchair',
      ],
    },
  ],
  // The street (owner, 2026-11-30: "split Street from Garden"): what moves along it, then where people park.
  'collab-street': [
    {
      name: 'Transport',
      tiles: [
        'tools:road',
        'tools:train-line',
        'tools:train-platform',
        'tools:bus-stop',
        'tools:food-truck',
      ],
    },
    // Where people leave what they came in (docs/specs/009-elements/venue-pieces.md).
    { name: 'Parking', tiles: ['tools:car-park', 'tools:bike-rack'] },
  ],
  // The owner (2026-11-30): "sub categorise the meet menu". What a meeting shows, what hangs on its walls, its time.
  'collab-meeting': [
    { name: 'Present', tiles: ['tools:screen'] },
    // One board per app (docs/specs/009-elements/app-boards.md), the drawing Whiteboards' place (owner, 2026-11-30:
    // "a different type of board for each of our apps, not just one whiteboard (so sub category)").
    {
      name: 'Boards',
      tiles: [
        'tools:diagram-board',
        'tools:plan-board',
        'tools:docs-board',
        'tools:design-board',
        'tools:knowledge-board',
      ],
    },
    {
      name: 'Walls',
      tiles: [
        'tools:room-sign',
        'tools:notice-board',
        'tools:calendar-wall',
        'tools:photo-wall',
        'tools:poster',
        'tools:suggestion-box',
      ],
    },
    { name: 'Time', tiles: ['tools:world-clock', 'tools:timer', 'tools:stopwatch'] },
  ],
  // The owner (2026-11-30): "sub categorise the travel menu". Where people arrive, how they go, how they find the way.
  'collab-travel': [
    { name: 'Arrive', tiles: ['tools:avatar-pad'] },
    { name: 'Move', tiles: ['tools:door', 'tools:elevator', 'tools:stairs'] },
    { name: 'Find', tiles: ['tools:directory', 'tools:signpost'] },
  ],
  // Ground up: what grows, what is walked on and round, what is sat at, the water and fire, then the parking.
  'collab-garden': [
    {
      name: 'Plants',
      tiles: ['tools:outdoor-plant', 'tools:tree', 'tools:garden-bed', 'tools:grass'],
    },
    {
      name: 'Paths',
      tiles: ['tools:garden-path', 'tools:bridge', 'tools:garden-fence'],
    },
    {
      // The outdoor lights (outdoor-lights.md), the Street Lamp first.
      name: 'Lights',
      tiles: [
        'tools:street-lamp',
        'tools:lamppost',
        'tools:festoon-lights',
        'tools:bollard-light',
        'tools:lantern',
        'tools:garden-torch',
      ],
    },
    {
      name: 'Furniture',
      tiles: ['tools:bench', 'tools:picnic-table', 'tools:hammock', 'tools:garden-umbrella'],
    },
    {
      name: 'Features',
      tiles: [
        'tools:fountain',
        'tools:pond',
        'tools:river',
        'tools:swimming-pool',
        'tools:campfire',
      ],
    },
  ],
};

/** Each group's name by its first tile, for the flyout's group headings. */
export const SPACE_GROUP_NAMES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.values(SPACE_CATEGORY_GROUPS).flatMap((groups) =>
    groups.flatMap((g) => (g.tiles[0] ? [[g.tiles[0], g.name] as const] : [])),
  ),
);

/** A category's tile ids in its groups' order, the groups split by `divide`; a piece no group lists joins the last
 *  group, and a listed id the category does not hold is skipped. Null for a category with no groups. */
export function groupedSpaceTiles(
  categoryId: string,
  own: readonly string[],
  divide: string,
): string[] | null {
  const groups = SPACE_CATEGORY_GROUPS[categoryId];
  if (!groups?.length) return null;
  const runs = groups.map((g) => g.tiles.filter((id) => own.includes(id)));
  const listed = new Set(runs.flat());
  runs.at(-1)!.push(...own.filter((id) => !listed.has(id)));
  return runs
    .filter((run) => run.length > 0)
    .flatMap((run, i, all) => (i < all.length - 1 ? [...run, divide] : run));
}
