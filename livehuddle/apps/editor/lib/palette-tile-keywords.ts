// The words a palette tile is found by, beyond its name: shared by the global Search panel's "Add to
// canvas" results (lib/palette-search.ts) and the Toolbar strip's Search
// (docs/specs/007-editor/toolbar-layout.md "Search: every element type"), so both find an element by
// the same words. Kept apart from palette-search, which also enumerates the icon catalogues, so the
// strip pulls in only this.

import type { ShapeKind } from '@livehuddle/document';

import type { PaletteTileDef } from '@/components/palette/palette-tile-defs';

// Search synonyms per shape: the words somebody types when they don't know
// what we called it ("database" for the cylinder, "swimlane" for the lane).
// Only the extra vocabulary lives here — the NAME and the description come
// from the shared tile catalogue, so a new element type shows up in search the
// moment its tile exists, with or without an entry below.
//
// This used to be a hand-written list of the shapes themselves, and it had
// silently fallen 22 kinds behind the palette: every Devices, Data, Media and
// Behaviour element was unfindable from the search panel.
export const SHAPE_KEYWORDS: Partial<Record<ShapeKind, string>> = {
  'mode-button': 'mode switch button press avatar',
  portal: 'teleport jump link warp travel',
  chair: 'seat sit stool furniture',
  desk: 'computer office workstation monitor screen sit seat furniture',
  sofa: 'couch settee loveseat two seater sit seat furniture lounge',
  'lounge-sofa':
    'lounge sofa couch settee three seater comfy cosy plush cushions sit seat furniture home living room',
  fence: 'barrier wall block boundary enclosure keep out avatar walk',
  'avatar-pad': 'spawn start entrance arrive arrival teleport beam lobby avatar walk pad',
  directory:
    'directory kiosk map wayfinding rooms who is where people find go walk there sign lobby',
  elevator: 'elevator lift floor floors tab tabs stairs up down travel go building level',
  stairs:
    'stairs staircase stairway steps flight floor floors upstairs downstairs up down climb tab tabs travel building level',
  room: 'office room walls door doorway meeting kitchen lounge area space zone floor virtual office boardroom open plan l-shaped octagon preset glass booth meeting booth see through',
  corridor:
    'corridor hallway hall passage walkway junction corner crossroads tee walls open ends join rooms',
  window:
    'window glass pane light sunlight daylight moonlight wall view outside see through frame sill',
  door: 'door doorway entrance exit way in opening wall gap room builder double sliding revolving glass',
  'meeting-table': 'meeting table conference boardroom seats chairs sit together team office',
  plant: 'plant pot potted green leaves foliage decoration office scenery',
  bookshelf: 'bookshelf books shelves library bookcase office scenery',
  'water-cooler': 'water cooler drink cup kitchen break chat office',
  'coffee-machine': 'coffee machine espresso drink cup mug kitchen break office',
  'office-pod': 'office pod booth phone booth focus private call meeting two seats door quiet',
  bar: 'bar counter pub drinks bottles social after work',
  'bar-stool': 'bar stool seat sit high chair',
  'drinks-cabinet': 'drinks cabinet juice bottles drink cup bar',
  'drinks-fridge': 'drinks fridge soda cans cold drink cup bar cooler',
  'outdoor-plant': 'outdoor plant shrub bush flowers planter garden scenery',
  tree: 'tree garden park outdoor shade scenery',
  'garden-path': 'garden path stepping stones gravel walkway outdoor floor',
  road: 'road street traffic cars lanes asphalt tarmac highway drive outdoor',
  river: 'river stream water flow canal creek bank leaves outdoor',
  bridge: 'bridge footbridge cross crossing span river road walkway planks',
  'train-line':
    'train line railway rail tracks sleepers trains crossing level platform station outdoor',
  'bus-stop': 'bus stop shelter sign transit commute street road',
  'food-truck': 'food truck van lunch snack drink street food hatch menu',
  grass: 'grass lawn turf green garden park field outdoor floor',
  'notice-board': 'notice board cork board pin pinned notes announcements wall bulletin message',
  'world-clock': 'clock wall clock world clock time local time hours minutes watch analogue analog',
  timer:
    'timer countdown count down timebox time box minutes clock alarm chime meeting stand-up standup pomodoro',
  stopwatch: 'stopwatch stop watch count up elapsed time clock lap meeting how long',
  jukebox: 'jukebox music radio stream song background audio play lounge',
  'ping-pong-table': 'ping pong table tennis game play recreation two players',
  'arcade-machine': 'arcade machine game cabinet retro video game play recreation insert coin',
  fireplace: 'fireplace fire hearth cosy lounge warm gather flames',
  campfire: 'campfire fire camp stones logs gather garden outdoor flames',
  bench: 'bench garden park seat sit outdoor two seats',
  'picnic-table': 'picnic table garden park outdoor lunch seats sit six',
  hammock: 'hammock relax rest garden outdoor sit lie',
  'garden-umbrella': 'garden umbrella parasol shade sun patio outdoor',
  fountain: 'fountain water stone basin garden park outdoor',
  pond: 'pond water lily pads lake garden park outdoor',
  'pool-table': 'pool table snooker billiards cue balls pockets game play recreation games room',
  'foosball-table':
    'foosball table football soccer table football rods game play recreation games room',
  dartboard: 'dartboard darts board wall game pub play recreation games room',
  'chess-table': 'chess draughts checkers board game table play two players games room',
  'karaoke-mic': 'karaoke microphone mic sing song lyrics stage party lounge',
  balloons: 'balloons celebrate celebration party birthday confetti message lounge',
  'garden-bed': 'team garden planter bed plants grow flowers water presence garden',
  'vending-machine': 'vending machine snacks drinks cans soda break room kitchen lit glow',
  'bean-bag': 'bean bag beanbag seat sit lounge relax breakout chill',
  'reading-nook': 'reading nook armchair lamp books quiet corner seat sit lounge library breakout',
  printer: 'printer print laser paper office copy page tray',
  copier: 'copier photocopier copy machine printer scanner paper trays office',
  lockers: 'lockers locker bank storage gym changing room entrance hot desk',
  'coat-rack': 'coat rack stand hat stand hooks coats jacket scarf entrance hallway',
  'floor-lamp': 'floor lamp standing lamp lampshade shade light lighting reading corner warm glow',
  'table-lamp': 'table lamp bedside lamp side table lampshade shade light lighting warm glow',
  'desk-lamp': 'desk lamp task lamp angled anglepoise reading light lighting study',
  'street-lamp':
    'street lamp lamp post lamppost streetlight lantern outdoor night light path road car park',
  lamppost:
    'lamppost lamp post heritage victorian globe street light park outdoor night lighting path',
  'festoon-lights':
    'festoon lights string lights bulbs party lights fairy lights outdoor terrace garden night lighting',
  'bollard-light': 'bollard light path light driveway low light outdoor night lighting garden',
  lantern: 'lantern candle hurricane lamp outdoor garden step table night light flicker',
  'garden-torch': 'garden torch tiki torch bamboo flame fire beach party outdoor night light',
  'umbrella-stand': 'umbrella stand umbrellas rain entrance hallway',
  'fish-tank': 'fish tank aquarium fish water bubbles reception lobby calm pets',
  'kitchen-counter': 'kitchen counter worktop cupboard unit cabinet kitchenette',
  'kitchen-sink': 'kitchen sink tap wash up washing up worktop unit kitchenette',
  fridge: 'fridge refrigerator freezer kitchen kitchenette',
  microwave: 'microwave oven kitchen kitchenette worktop',
  kettle: 'kettle tea hot water kitchen kitchenette worktop',
  'toilet-cubicle': 'toilet cubicle stall wc loo lavatory bathroom restroom washroom',
  washbasin: 'washbasin basin sink mirror wash hands bathroom restroom washroom',
  'hand-dryer': 'hand dryer drier wall bathroom restroom washroom',
  pillar: 'pillar post support structure hall lobby atrium square concrete',
  column: 'column pillar classical greek roman ionic stone hall lobby grand structure',
  'car-park': 'car park parking lot garage cars bays arrivals campus drive',
  'bike-rack': 'bike rack bicycle cycle stand parking arrivals campus commute',
  'swimming-pool': 'swimming pool swim water lanes hotel rooftop beach resort spa lido',
  'stage-curtains': 'stage curtains drapes theatre theater proscenium velvet backdrop show event',
  podium: 'podium lectern speaker microphone mic talk keynote stage presentation event',
  'nap-pod': 'nap pod sleep rest quiet focus lounger cocoon recharge wellbeing heads down',
  'cubicle-divider':
    'cubicle divider partition screen separator privacy panel office open plan desk',
  bed: 'bed single double hospital bed ward patient sleep lie down rest bedroom suite hotel cabin lodge home duvet pillow',
  // The care pieces (docs/specs/009-elements/care-pieces.md).
  'bedside-cabinet':
    'bedside cabinet locker table nightstand bedside table hospital ward patient care home drawer',
  'privacy-curtain':
    'privacy curtain screen cubicle curtain ward hospital patient bed clinic divider drape',
  'drip-stand':
    'drip stand iv pole infusion drip bag saline pump hospital ward patient nurse clinic',
  wheelchair: 'wheelchair wheel chair hospital ward patient care accessible mobility nurse clinic',
  treadmill: 'treadmill running machine gym fitness exercise run walk break wellbeing',
  'weight-bench':
    'weight bench weights barbell dumbbells gym fitness lift exercise break wellbeing',
  'phone-booth': 'phone booth call private quiet pod one person busy telephone',
  'standing-desk': 'standing desk stand up sit stand adjustable desk work monitor',
  'hot-desk': 'hot desk hot-desking hotdesk desk claim name card flexible seat work',
  'pet-bed': 'pet bed dog cat office dog pet corner puppy animal pat',
  'reception-desk': 'reception desk front desk welcome lobby arrival bell service bell concierge',
  'calendar-wall': 'calendar wall planner month dates days schedule events notes year diary',
  // The app boards (docs/specs/009-elements/app-boards.md): the Diagram Board is where a whiteboard is looked for now.
  'diagram-board':
    'diagram board livediagram canvas flowchart diagram whiteboard white board sketch brainstorm draw live',
  'plan-board': 'plan board liveplanner kanban columns cards tasks roadmap sprint whiteboard live',
  'docs-board': 'docs board livedocuments document slides deck article infographic live',
  'design-board': 'design board livedesign design mockup page artboard live',
  'knowledge-board': 'knowledge board liveknowledge knowledgebase wiki page how-to live',
  'focus-light': 'focus light status lamp busy do not disturb dnd available desk signal red green',
  'suggestion-box': 'suggestion box ideas feedback anonymous idea box comments survey drop note',
  signpost: 'signpost sign post arrows directions wayfinding finger post way walk rooms nearest',
  'photo-wall': 'team photo wall photos portraits pictures frames people faces who is here gallery',
  poster: 'poster picture frame photo image print art painting wall hang gallery upload',
  screen:
    'screen tv television monitor display wall screen share presentation video youtube meeting room',
  'room-sign':
    'room sign door sign plaque free busy in use occupied do not disturb knock meeting room',
  'garden-fence': 'garden fence picket low fence barrier outdoor',
  rug: 'rug carpet mat floor lounge reception office round bordered runner striped persian kilim doormat pattern',
  stage:
    'stage platform podium all-hands all hands town hall keynote presenter speaker speak broadcast audience',
  'focus-button':
    'look here attention bring everyone jump navigate spotlight point show gather focus',
};

/** A tile's search keywords: for a shape, its kind's synonyms; for any other tile, its label and
 *  blurb. Either way the tile's own description joins them, so the sentence the palette already
 *  writes about an element is searchable without being written twice. */
export function tileKeywords(tile: PaletteTileDef): string {
  const a = tile.action;
  if (a.type === 'shape') return `shape ${SHAPE_KEYWORDS[a.kind] ?? ''} ${tile.description}`;
  return `${tile.label} ${tile.blurb ?? ''} ${tile.description}`;
}
