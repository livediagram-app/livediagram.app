import { headlineCase, isUntitledName, titleCase } from '@livehuddle/api-schema';
import { UNTITLED_DOCUMENT_NAME, isUntitledDocumentName } from './legacy-untitled';

// The catalogue (docs/specs/007-editor/templates-by-mode.md "The catalogue"): Blank Space and the forty-one Spaces, every
// one opening on a meeting board. livehuddle is for meeting in Spaces; the retrospectives, workshops, planning and
// strategy boards and the quizzes and games are livediagram's (docs/specs/002-project-scope/not-in-livehuddle.md).
export type TemplateKind =
  // The blank (docs/specs/012-collaboration/workshop-mode.md "Templates").
  | 'blank-session'
  // The Spaces to walk round in Avatar mode (docs/specs/012-collaboration/virtual-office-template.md).
  | 'virtual-office'
  | 'coworking-space'
  | 'team-pod'
  | 'focus-library'
  | 'all-hands-hall'
  | 'training-room'
  | 'rooftop-bar'
  | 'cafe'
  | 'garden-retreat'
  | 'city-park'
  // The Campus Spaces: whole sites of rooms joined by a garden (virtual-office-template.md "Campus Spaces").
  | 'company-campus'
  | 'conference-venue'
  | 'startup-hq'
  | 'school-quad'
  // Buildings with floors, one tab each (virtual-office-template.md "Spaces with floors").
  | 'hotel-and-suites'
  | 'coworking-tower'
  // More Spaces (virtual-office-template.md "More Spaces").
  | 'expo-hall'
  | 'beach-offsite'
  // The Games Rooms, the Homes (houses with floors joined by Stairs), and the Music Hall and the Festival Field, the
  // Venues (virtual-office-template.md "Games Rooms", "Homes", "Venues").
  | 'arcade-lounge'
  | 'games-night-den'
  | 'sports-bar'
  | 'family-house'
  | 'city-townhouse'
  | 'country-cottage'
  | 'music-hall'
  | 'festival-field'
  // The Spaces Work Tracker 1076 added: two for meeting people from outside the team (Office), and two for learning
  // and making together (Events) (virtual-office-template.md "Interview Suite and Client Lounge", "Classroom and
  // Hackathon Hall").
  | 'interview-suite'
  | 'client-lounge'
  | 'classroom'
  | 'hackathon-hall'
  // Two unlike the rest (the owner, 2026-11-18): a show to walk round, and time out together
  // (virtual-office-template.md "Art Gallery and Wellness Studio").
  | 'art-gallery'
  | 'wellness-studio'
  // The room for meeting round one file, and the room a call about a file opens in (Work Tracker 1427,
  // virtual-office-template.md "Document Room").
  | 'document-room'
  // The seven the immersive pass added (docs/specs/012-collaboration/new-space-templates.md): a team's rituals, a new
  // hire's first day, a meetup, a party, a town, an offsite in the woods and a careers day.
  | 'sprint-studio'
  | 'onboarding-centre'
  | 'networking-mixer'
  | 'celebration-hall'
  | 'riverside-town'
  | 'mountain-lodge'
  | 'career-fair'
  // A hospital ward a clinical team meets in (the owner, 2026-11-30; new-space-templates.md "Hospital").
  | 'hospital';

export type TemplateDescriptor = {
  kind: TemplateKind;
  title: string;
  description: string;
  // Catalogue metadata only: it marks the starters that shipped first,
  // and nothing gates on it. The picker used to hide extras behind a "Show
  // more" toggle; it browses by category now (docs/specs/008-canvas/canvas-and-palette.md), so every template is
  // reachable and this flag decides nothing about what a user sees.
  extra?: boolean;
  // True for templates that never appear in listings (the picker's browse
  // grids + search, the api's GET /api/templates) but stay buildable via
  // buildTemplate, for a dedicated entry point that names the kind directly.
  //
  // NO template sets it today. Its one user was the guided-tour
  // sample, retired by docs/specs/007-editor/editor-tour.md's in-editor tour; the flag stays because the
  // listing paths already filter on it, so the next such entry point is a
  // one-word change rather than a new concept. `templates.test.ts` asserts
  // the set is empty, so this stays honest.
  hidden?: boolean;
};

export const TEMPLATES: TemplateDescriptor[] = [
  {
    kind: 'blank-session',
    title: 'Blank Space',
    description:
      'An empty space with an Avatar Pad to arrive on: build a room, leave a note, or run a timer.',
    extra: true,
  },
  {
    kind: 'virtual-office',
    title: 'Virtual Office',
    description:
      'Rooms to walk round: a reception, desks, a meeting room, a kitchen with coffee, a lounge and a focus room.',
    extra: true,
  },
  {
    kind: 'coworking-space',
    title: 'Coworking Space',
    description:
      'An open floor to walk round: hot desks, two phone booths, a coffee bar and a lounge.',
    extra: true,
  },
  {
    kind: 'team-pod',
    title: 'Team Pod',
    description:
      'A small team’s corner: four desks together, a table for the stand-up and a timer to keep it short.',
    extra: true,
  },
  {
    kind: 'all-hands-hall',
    title: 'All-Hands Hall',
    description: 'A hall for town halls and demos: a stage, rows of seats facing it.',
    extra: true,
  },
  {
    kind: 'focus-library',
    title: 'Focus Library',
    description:
      'A quiet room to work: bookshelves, study desks, two Office Pods for calls and a reading nook.',
    extra: true,
  },
  {
    kind: 'training-room',
    title: 'Training Room',
    description: 'A room for training and group work: a small stage, four tables to work round.',
    extra: true,
  },
  {
    kind: 'rooftop-bar',
    title: 'Rooftop Bar',
    description:
      'A terrace for after-work drinks: a long bar with stools, a drinks cabinet and fridge, and two lounges.',
    extra: true,
  },
  {
    kind: 'cafe',
    title: 'Cafe',
    description:
      'A corner cafe for a catch-up: a counter with stools and coffee, tables to share and a sofa nook.',
    extra: true,
  },
  {
    kind: 'garden-retreat',
    title: 'Garden Retreat',
    description:
      'A fenced garden: a lawn, paths and trees, a summer house to meet in and places to sit outside.',
    extra: true,
  },
  {
    kind: 'city-park',
    title: 'City Park',
    description:
      'A park to stroll round: paths across a lawn, benches, a picnic table, a fountain and a bandstand.',
    extra: true,
  },
  {
    kind: 'company-campus',
    title: 'Company Campus',
    description:
      'A whole company to walk round: offices, an auditorium with a stage, a bar and a games room, joined by a garden.',
    extra: true,
  },
  {
    kind: 'conference-venue',
    title: 'Conference Venue',
    description:
      'A venue for a day of talks: a main hall with a stage, breakout rooms, a foyer bar and a courtyard garden.',
    extra: true,
  },
  {
    kind: 'startup-hq',
    title: 'Startup HQ',
    description:
      'A small company’s home: a studio of desks, a town hall, a kitchen bar, a games room and a garden with pods.',
    extra: true,
  },
  {
    kind: 'school-quad',
    title: 'School Quad',
    description:
      'A school to learn in together: a lecture hall, two classrooms, a library and a canteen round a grassy quad.',
    extra: true,
  },
  {
    kind: 'hotel-and-suites',
    title: 'Hotel and Suites',
    description:
      'A hotel on three floors: a lobby with a bar and a ballroom, a floor of suites and a rooftop terrace, joined by lifts.',
    extra: true,
  },
  {
    kind: 'coworking-tower',
    title: 'Co-working Tower',
    description:
      'A co-working building on three floors: hot desks and a cafe, phone booths, and an event floor, joined by lifts.',
    extra: true,
  },
  {
    kind: 'expo-hall',
    title: 'Expo Hall',
    description:
      'A trade show: rows of sponsor booths round a keynote stage, a food court, a speaker lounge and a meeting room.',
    extra: true,
  },
  {
    kind: 'beach-offsite',
    title: 'Beach Offsite',
    description:
      'A team offsite on the sand: a beach hut to meet in, a tiki bar, a campfire circle, hammocks and a lagoon.',
    extra: true,
  },
  {
    kind: 'arcade-lounge',
    title: 'Arcade Lounge',
    description:
      'An arcade to play in together: twenty Arcade Machines, a snack bar, a glass party room and a chill lounge.',
    extra: true,
  },
  {
    kind: 'games-night-den',
    title: 'Games Night Den',
    description:
      'A cosy den for games night: a fire with the dog beside it, games tables, pool, foosball and darts.',
    extra: true,
  },
  {
    kind: 'sports-bar',
    title: 'Sports Bar',
    description:
      'A bar for the big game: a long bar, a glass screen lounge, two ping-pong tables, pool and foosball.',
    extra: true,
  },
  {
    kind: 'family-house',
    title: 'Family House',
    description:
      'A family home on two floors: a living room by the fire, a kitchen and a playroom, a study upstairs.',
    extra: true,
  },
  {
    kind: 'city-townhouse',
    title: 'City Townhouse',
    description:
      'A townhouse on three floors: a kitchen-diner, a glass home office upstairs and a roof terrace.',
    extra: true,
  },
  {
    kind: 'country-cottage',
    title: 'Country Cottage',
    description:
      'A cottage on two floors: a farmhouse kitchen, a snug, a garden with a pond and an attic studio.',
    extra: true,
  },
  {
    kind: 'music-hall',
    title: 'Music Hall',
    description:
      'A venue for a gig: a main hall with a stage and a standing floor, a foyer bar, a green room and a cloakroom.',
    extra: true,
  },
  {
    kind: 'festival-field',
    title: 'Festival Field',
    description:
      'An open-air festival: a main stage and a crowd field, three food stalls, a bar tent and a campfire area.',
    extra: true,
  },
  {
    kind: 'interview-suite',
    title: 'Interview Suite',
    description:
      'Interviews: a waiting area with a front desk, two closed interview rooms with signs to knock at, and a debrief room.',
    extra: true,
  },
  {
    kind: 'client-lounge',
    title: 'Client Lounge',
    description:
      'A place to host clients: a front desk, a lounge with a coffee bar, a glass pitch room, a boardroom and a quiet room.',
    extra: true,
  },
  {
    kind: 'document-room',
    title: 'Document Room',
    description:
      'A room to meet round one file in Avatar mode: a big wall screen showing it live, and two rows of chairs facing it.',
    extra: true,
  },
  {
    kind: 'classroom',
    title: 'Classroom',
    description:
      'A class: a classroom of desks facing a Screen, and three breakout rooms with a Timer each.',
    extra: true,
  },
  {
    kind: 'hackathon-hall',
    title: 'Hackathon Hall',
    description:
      'A hackathon: team tables on the floor, a demo stage, a mentor room, a nap room and a snack bar.',
    extra: true,
  },
  {
    kind: 'art-gallery',
    title: 'Art Gallery',
    description:
      'A show: a main gallery of Photo Walls, a sculpture hall, a talk room with a podium and a foyer café.',
    extra: true,
  },
  {
    kind: 'wellness-studio',
    title: 'Wellness Studio',
    description:
      'Time out together: a yoga studio, a meditation room, a gym, a nap room and a juice bar.',
    extra: true,
  },
  {
    kind: 'sprint-studio',
    title: 'Sprint Studio',
    description:
      'A product team’s home: desk islands, a stand-up corner by the sprint board, a retro room and a glass planning room.',
    extra: true,
  },
  {
    kind: 'onboarding-centre',
    title: 'Onboarding Centre',
    description:
      'A new hire’s first day as a walk: a welcome lobby, four numbered stations on a signposted trail, and a garden.',
    extra: true,
  },
  {
    kind: 'networking-mixer',
    title: 'Networking Mixer',
    description:
      'A meetup evening: high tables round a host’s stage, a speed-networking row, a bar, a quiet corner and a coat room.',
    extra: true,
  },
  {
    kind: 'celebration-hall',
    title: 'Celebration Hall',
    description:
      'A party: a dance floor with a DJ stage and karaoke, a buffet, a photo booth, a games corner and a fire in the garden.',
    extra: true,
  },
  {
    kind: 'riverside-town',
    title: 'Riverside Town',
    description:
      'A town to meet in: a river with bridges, a train station, buses on a loop road, a town square, a pub and a park.',
    extra: true,
  },
  {
    kind: 'mountain-lodge',
    title: 'Mountain Lodge',
    description:
      'An offsite in the pines: a lodge hall by the fire, a planning room, a dining room and three cabins by a river.',
    extra: true,
  },
  {
    kind: 'career-fair',
    title: 'Career Fair',
    description:
      'A careers day: employer booths in rows, an info desk, a row of interview rooms and a waiting lounge.',
    extra: true,
  },
  {
    kind: 'hospital',
    title: 'Hospital',
    description:
      'A ward to meet on: a reception and waiting area, a nurses’ station, four patient rooms, a consultation room and a staff room.',
    extra: true,
  },
];

// The titles of the templates that left livehuddle (Work Tracker #423): a space made from one was named
// "Untitled <title>" and, until someone names it, still counts as untitled (isDefaultDocumentName).
const RETIRED_TEMPLATE_TITLES: readonly string[] = [
  'Retrospective',
  'SWOT',
  'User Journey',
  'Prioritization Matrix',
  'Roadmap',
  'RACI Matrix',
  'User Story Map',
  'Affinity Map',
  'Lean Coffee',
  'Brainstorm Board',
  'Workshop Board',
  'Town Hall Q&A',
  'Pub Quiz',
  'Icebreaker Questions',
  'Two Truths and a Lie',
  'Would You Rather',
  'Find Someone Who Bingo',
  'Business Model Canvas',
  'Empathy Map',
  'Start, Stop, Continue',
  'Mad, Sad, Glad',
  '4Ls Retrospective',
  'Sailboat Retrospective',
  'Incident Postmortem',
  'Opportunity Solution Tree',
  'Crazy 8s',
  'Stakeholder Map',
  'Risk Matrix',
  'Value Proposition Canvas',
  'User Persona',
  'Meeting Agenda',
  'Objectives Planner',
  'PESTLE Analysis',
  'KWL Chart',
];

// True when `value` names a template in the catalogue. The guard for a kind
// that arrives as a plain string from outside the type system: an API
// create's `template`, the `/new?template=<kind>` query (docs/specs/007-editor/new-document-route.md).
export function isTemplateKind(value: unknown): value is TemplateKind {
  return typeof value === 'string' && TEMPLATES.some((t) => t.kind === value);
}

/** The template a kind names: itself, else null. For a kind that arrives as a plain string from outside (a link, an
 *  agent, a seed). The Pages templates (slide decks, articles, wireframes, logos and the rest) moved out to
 *  livedocuments with Pages mode, and the old device wireframes they replaced went with them; the Plan templates (boards,
 *  spreadsheets and forms) moved out to liveplanner with Plan mode. A kind naming one is unknown, as any unknown kind
 *  is. */
export function templateKindOf(value: unknown): TemplateKind | null {
  return isTemplateKind(value) ? value : null;
}

// The editor URL that creates this template without the wizard and opens it
// (docs/specs/007-editor/new-document-route.md): what an outside surface links to, such as the marketing site's
// template gallery (docs/specs/019-marketing/marketing-site.md). The route is the editor's; the builder lives
// here so every caller spells the query the same way `isTemplateKind` reads.
export function templateCreateHref(kind: TemplateKind): string {
  return `/new?template=${encodeURIComponent(kind)}`;
}

// Default name for a freshly-created document: "Untitled <Template Title>" in
// Title Case, small words kept low ("Untitled Hotel and Suites"), so a templated document is recognisable in the Explorer (e.g.
// "Untitled Tree Mind Map"), while a blank one (or no template) keeps the plain
// "Untitled Space" (UNTITLED_DOCUMENT_NAME, legacy-untitled.ts).

export function untitledNameForTemplate(kind: TemplateKind | null): string {
  if (!kind) return UNTITLED_DOCUMENT_NAME;
  // A blank names what it makes ("Untitled Whiteboard"), not the card ("Blank Whiteboard").
  const title = TEMPLATES.find((t) => t.kind === kind)?.title.replace(/^Blank /, '');
  return title ? `Untitled ${headlineCase(title)}` : UNTITLED_DOCUMENT_NAME;
}

// Every name a document is given before anyone names it: each template's untitled name, plus "Untitled Space" and
// its legacy spellings. Built once, at first use.
let DEFAULT_NAMES: ReadonlySet<string> | null = null;

/**
 * Whether a document still has a default name (docs/specs/007-editor/templates-by-mode.md "The document's name"), so a
 * template picked on its first tab may name it after itself. A name someone gave it is never default.
 */
export function isDefaultDocumentName(name: string): boolean {
  DEFAULT_NAMES ??= new Set([
    ...TEMPLATES.map((t) => untitledNameForTemplate(t.kind)),
    // The spelling before small words stayed low ("Untitled Hotel And Suites"), on documents made with it.
    ...TEMPLATES.map((t) => `Untitled ${titleCase(t.title.replace(/^Blank /, ''))}`),
    ...RETIRED_TEMPLATE_TITLES.map((title) => `Untitled ${titleCase(title)}`),
  ]);
  return isUntitledDocumentName(name) || isUntitledName(name) || DEFAULT_NAMES.has(name);
}
