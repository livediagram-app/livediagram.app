// The style guide (docs/specs/011-theme/style-guide.md): when to use each part of a tab's style (theme, finish,
// typeface) and whole looks by the kind of diagram, so an agent dresses a diagram for its content and tone as a person
// does in Tab Style. Pure data; the catalogues it describes stay the source of their ids, and the tests hold it to them
// (every id described, none unknown). The note shapes and the picking by words are shared with livedocuments
// (@liveworkspace/element-model/style-notes).
import type { Finish } from '@liveworkspace/element-model/finish';
import {
  pickByKeywords,
  styleNote as n,
  styleNoteLine,
  type StyleNote,
} from '@liveworkspace/element-model/style-notes';

export type { StyleNote, StyleTone } from '@liveworkspace/element-model/style-notes';
export { styleWords } from '@liveworkspace/element-model/style-notes';

/** Each theme: when its colours suit a diagram. */
export const DIAGRAM_THEME_GUIDE: Readonly<Record<string, StyleNote>> = {
  brand: n(
    ['neutral', 'formal'],
    'The plain default: no theme colours, follows each reader’s light or dark setting.',
  ),
  mono: n('formal', 'Data models, schemas and print: crisp black, white and grey.'),
  steel: n('formal', 'System, cloud and software architecture, infrastructure: cool steel greys.'),
  indigo: n(['formal', 'neutral'], 'Strategy, org charts, roadmaps and plans for leadership.'),
  uml: n('formal', 'Sequence, state and class diagrams: standard UML notation colours per shape.'),
  teal: n('neutral', 'Flowcharts, workflows and processes: clean teal.'),
  ocean: n('neutral', 'Explainers, lessons and general diagrams: fresh blues and teals.'),
  sky: n(['neutral', 'friendly'], 'Product, UX and user journeys: light, airy blue.'),
  slate: n(['friendly', 'neutral'], 'Marketing and brand maps that want warmth: soft pink.'),
  forest: n('neutral', 'Sustainability, environment and outdoors: natural greens.'),
  pine: n(['neutral', 'formal'], 'Long-lived reference maps and nature topics: deep green.'),
  olive: n(['neutral', 'friendly'], 'Field notes, food and craft: muted olive.'),
  evergreen: n('neutral', 'Annual plans and evergreen guides: rich green.'),
  sand: n(['friendly', 'neutral'], 'Workshops, retros and planning sessions: warm sand.'),
  cream: n(['neutral', 'friendly'], 'Editorial and story maps: soft paper cream.'),
  mocha: n(['friendly', 'neutral'], 'Drafts, notebooks and personal plans: warm browns.'),
  espresso: n(['bold', 'formal'], 'Premium showcases on a dark canvas: dark roast browns.'),
  sunset: n(['friendly', 'bold'], 'Launches, events and creative pitches: warm orange to pink.'),
  rose: n('friendly', 'Sketchbooks, personal and gentle pieces: rose.'),
  lavender: n('friendly', 'Wellbeing, education and gentle guides: lavender.'),
  plum: n(['bold', 'neutral'], 'Murals, arts and premium brands: rich plum.'),
  midnight: n('bold', 'Tech talks and dark-canvas diagrams: deep night blue.'),
  abyss: n('bold', 'Dramatic dark diagrams, gaming and film: near-black depths.'),
  rainbow: n('playful', 'Mind maps and brainstorms: each branch its own hue.'),
  pastel: n(
    ['playful', 'friendly'],
    'Kids, classrooms and soft playful maps: each branch a pastel.',
  ),
  tropical: n('playful', 'Summer, travel and parties: bright tropical hues.'),
  sparkle: n('playful', 'Celebrations and announcements: festive sparkle.'),
  spring: n('friendly', 'Fresh starts and spring campaigns: blossoms and greens.'),
  pumpkin: n('playful', 'Autumn and Halloween: pumpkin orange.'),
  yuletide: n('playful', 'Christmas and winter holidays: festive red and green.'),
  frost: n(['friendly', 'neutral'], 'Winter and cool calm pieces: icy blues.'),
};

/** Each finish: how shapes and lines are drawn, and when that suits. */
export const DIAGRAM_FINISH_GUIDE: Readonly<Record<Finish, StyleNote>> = {
  professional: n(
    'formal',
    'System, data and business diagrams, anything for clients: square corners, fine lines.',
  ),
  flexible: n(
    ['neutral', 'friendly'],
    'Everyday flowcharts, explainers and product maps: soft rounded corners.',
  ),
  sketch: n(
    ['friendly', 'playful'],
    'Drafts, rough ideas and teaching: pencil lines drawn by hand, a handwriting font.',
  ),
  marker: n(
    ['playful', 'bold'],
    'Workshops, brainstorms, retros and mind maps: bold felt-tip, coloured-in fills.',
  ),
};

/** Each typeface (FONTS' ids): when its letters suit the labels. */
export const DIAGRAM_FONT_GUIDE: Readonly<Record<string, StyleNote>> = {
  inter: n(['formal', 'neutral'], 'Architecture, processes and business: clear, neutral sans.'),
  poppins: n(['friendly', 'neutral'], 'Product, UX and marketing maps: geometric and friendly.'),
  nunito: n(['friendly', 'playful'], 'Lessons, kids and gentle explainers: rounded and soft.'),
  oswald: n('bold', 'Posters and bold headings: tall condensed capitals.'),
  'space-grotesk': n(['neutral', 'bold'], 'Tech and product diagrams: a modern techy sans.'),
  lora: n(['formal', 'neutral'], 'Story maps, editorial and long notes: a warm serif.'),
  'abril-fatface': n(['bold', 'formal'], 'Premium and editorial titles: a display serif.'),
  'roboto-slab': n('neutral', 'Guides and handouts: a sturdy slab serif.'),
  'roboto-mono': n('neutral', 'Data models, schemas and code: monospace.'),
  caveat: n(['friendly', 'playful'], 'Workshops, notes and personal maps: handwriting.'),
  'permanent-marker': n('playful', 'Brainstorms, posters and fun: a felt-tip marker.'),
};

/** The look ids, in the guide's order (the picker's tie order). */
export const DIAGRAM_LOOK_IDS = [
  'architecture',
  'uml',
  'data-model',
  'business',
  'process',
  'product',
  'teaching',
  'mind-map',
  'workshop',
  'draft',
  'playful',
  'nature',
  'everyday',
] as const;

export type DiagramLookId = (typeof DIAGRAM_LOOK_IDS)[number];

/** A whole look by kind of diagram: a theme, finish and typeface that go together, and the words that point to it. */
export type DiagramLook = {
  id: DiagramLookId;
  occasion: string;
  keywords: readonly string[];
  theme: string;
  finish: Finish;
  // A FONTS id; undefined lets the finish letter it (a hand-drawn finish's own face, else the default).
  font: string | undefined;
};

export const DIAGRAM_LOOKS: readonly DiagramLook[] = [
  {
    id: 'architecture',
    occasion: 'System, cloud and software architecture, infrastructure, networks, C4',
    keywords: [
      'architecture',
      'system',
      'systems',
      'infrastructure',
      'cloud',
      'aws',
      'azure',
      'gcp',
      'kubernetes',
      'microservices',
      'service',
      'services',
      'api',
      'gateway',
      'server',
      'network',
      'deployment',
      'backend',
      'frontend',
      'database',
      'cache',
      'queue',
      'platform',
      'container',
      'containers',
      'tier',
      'lambda',
      'serverless',
    ],
    theme: 'steel',
    finish: 'professional',
    font: 'inter',
  },
  {
    id: 'uml',
    occasion: 'Sequence diagrams, state machines, class diagrams and other UML',
    keywords: ['uml', 'sequence', 'state', 'states', 'class', 'classes', 'lifecycle', 'protocol'],
    theme: 'uml',
    finish: 'professional',
    font: 'inter',
  },
  {
    id: 'data-model',
    occasion: 'ER diagrams, database schemas, data models',
    keywords: ['er', 'erd', 'entity', 'entities', 'schema', 'tables', 'relational', 'datamodel'],
    theme: 'mono',
    finish: 'professional',
    font: 'roboto-mono',
  },
  {
    id: 'business',
    occasion: 'Strategy, org charts, roadmaps, SWOT, OKRs, timelines, plans for leadership',
    keywords: [
      'strategy',
      'org',
      'organisation',
      'organization',
      'team',
      'teams',
      'roadmap',
      'swot',
      'okr',
      'okrs',
      'business',
      'stakeholders',
      'governance',
      'quarter',
      'budget',
      'revenue',
      'market',
      'timeline',
      'gantt',
      'executive',
      'board',
      'reporting',
    ],
    theme: 'indigo',
    finish: 'professional',
    font: 'inter',
  },
  {
    id: 'process',
    occasion: 'Flowcharts, workflows, approvals, swimlanes, pipelines',
    keywords: [
      'flowchart',
      'flow',
      'process',
      'workflow',
      'approval',
      'pipeline',
      'steps',
      'procedure',
      'onboarding',
      'checkout',
      'order',
      'orders',
      'request',
      'decision',
      'swimlane',
      'bpmn',
    ],
    theme: 'teal',
    finish: 'flexible',
    font: 'inter',
  },
  {
    id: 'product',
    occasion: 'User journeys, user flows, customer journeys, product and UX maps',
    keywords: [
      'journey',
      'user',
      'users',
      'customer',
      'ux',
      'product',
      'persona',
      'experience',
      'funnel',
      'sitemap',
      'signup',
      'feature',
    ],
    theme: 'sky',
    finish: 'flexible',
    font: 'poppins',
  },
  {
    id: 'teaching',
    occasion: 'Lessons, explainers, concept maps, how something works',
    keywords: [
      'lesson',
      'explainer',
      'learn',
      'learning',
      'students',
      'school',
      'course',
      'concept',
      'concepts',
      'works',
      'cycle',
      'photosynthesis',
      'science',
      'history',
      'biology',
    ],
    theme: 'ocean',
    finish: 'flexible',
    font: 'nunito',
  },
  {
    id: 'mind-map',
    occasion: 'Mind maps and ideas round one topic',
    keywords: ['mindmap', 'mind', 'map', 'topics', 'themes', 'branches'],
    theme: 'rainbow',
    finish: 'marker',
    font: undefined,
  },
  {
    id: 'workshop',
    occasion: 'Brainstorms, retros, kick-offs, event storming, planning sessions',
    keywords: [
      'brainstorm',
      'brainstorming',
      'ideas',
      'retro',
      'retrospective',
      'workshop',
      'kickoff',
      'sprint',
      'storming',
      'session',
      'jam',
      'offsite',
    ],
    theme: 'sand',
    finish: 'marker',
    font: undefined,
  },
  {
    id: 'draft',
    occasion: 'Rough sketches, drafts, personal notes, informal plans',
    keywords: [
      'draft',
      'rough',
      'sketch',
      'notes',
      'personal',
      'idea',
      'trip',
      'holiday',
      'weekend',
      'todo',
      'moving',
      'wedding',
    ],
    theme: 'mocha',
    finish: 'sketch',
    font: undefined,
  },
  {
    id: 'playful',
    occasion: 'Kids, games, parties, fun',
    keywords: ['kids', 'children', 'fun', 'game', 'games', 'party', 'birthday', 'quiz', 'family'],
    theme: 'pastel',
    finish: 'flexible',
    font: 'nunito',
  },
  {
    id: 'nature',
    occasion: 'Sustainability, gardens, the environment, wellbeing',
    keywords: [
      'sustainability',
      'climate',
      'environment',
      'nature',
      'garden',
      'gardening',
      'wellbeing',
      'green',
      'ecosystem',
      'esg',
      'energy',
    ],
    theme: 'forest',
    finish: 'flexible',
    font: 'poppins',
  },
  {
    id: 'everyday',
    occasion: 'The plain default: no theme colours, follows each reader’s light or dark',
    keywords: [],
    theme: 'brand',
    finish: 'flexible',
    font: undefined,
  },
];

const LOOKS_BY_ID = new Map(DIAGRAM_LOOKS.map((look) => [look.id, look]));

export function diagramLookById(id: string): DiagramLook | undefined {
  return LOOKS_BY_ID.get(id as DiagramLookId);
}

/** The look whose words the text holds most of; none when nothing matches. */
export function pickDiagramLookByWords(
  words: string | ReadonlySet<string>,
): DiagramLook | undefined {
  return pickByKeywords(DIAGRAM_LOOKS, words);
}

/** The guide as Markdown, for an agent (the MCP's style guide resource). Labels come from the catalogues. */
export function diagramStyleGuideMarkdown(labels: {
  theme: (id: string) => string;
  font: (id: string) => string;
}): string {
  const look = (l: DiagramLook) =>
    `- \`${l.id}\` **${l.occasion}**: theme \`${l.theme}\`, finish \`${l.finish}\`, font ${
      l.font ? `\`${l.font}\`` : 'the finish’s own'
    }`;
  return [
    '# livediagram style guide',
    '',
    'Dress a tab for its content and tone, as a person does in Tab Style. Pick a look that fits the kind of diagram, or',
    'build one from the lists: keep the tones together (formal with formal). System, data and business diagrams take',
    'the Professional finish and a neutral or technical theme; workshops, brainstorms and informal plans take Marker or',
    'Sketch with a handwritten face and a friendly theme; a multi-colour theme (rainbow, pastel, tropical) suits a mind',
    'map, each branch its own hue. Left out, the server picks the look from the diagram itself; anything named wins.',
    'A dense system (opening under 45%, with 20 or more boxes or lines crossing) reads better split than crammed:',
    'an overview tab with each group as one box, each box linked to a tab of its own detail (an element\u2019s "link":',
    '{"kind": "tab", "tabId": "<tab id>"}, set with update_document ops "update").',
    '',
    '## Looks (the id create_document, add_tab and style_document take as "style": theme, finish, font)',
    ...DIAGRAM_LOOKS.map(look),
    '',
    '## Finishes',
    ...Object.entries(DIAGRAM_FINISH_GUIDE).map(([id, note]) => styleNoteLine(id, id, note)),
    '',
    '## Typefaces',
    ...Object.entries(DIAGRAM_FONT_GUIDE).map(([id, note]) =>
      styleNoteLine(id, labels.font(id), note),
    ),
    '',
    '## Themes',
    ...Object.entries(DIAGRAM_THEME_GUIDE).map(([id, note]) =>
      styleNoteLine(id, labels.theme(id), note),
    ),
  ].join('\n');
}
