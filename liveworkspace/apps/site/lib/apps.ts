// The page's own words for each app (liveworkspace/docs/specs/010-site/site.md "The apps"): what the card
// says beyond the shared name and pitch in @liveworkspace/sites. Keyed by site, and a test requires a
// row for every app, so a new app can't ship with an empty card.

import { APP_SITES, type Site, type SiteId } from '@liveworkspace/sites';

// The drawing of each app's work on the home page (components/landing/AppWindow.tsx).
export type AppArt = 'diagram' | 'board' | 'document' | 'design' | 'huddle' | 'knowledgebase';

export type AppCopy = {
  // One sentence for the card, longer than the pitch.
  summary: string;
  // Three things the app does, each a few words.
  highlights: [string, string, string];
  // Which drawing the card shows.
  art: AppArt;
  // The accent's deep shade (its brand-700), for filled buttons and text: white on it, and it on
  // white, pass WCAG AA, which the brand-500 accent does not.
  deep: string;
  // A line naming what the app is for, the heading of its section on the page.
  tagline: string;
  // The card's button, a verb for the work the app is for ("Start Planning").
  action: string;
};

export const APP_COPY: Partial<Record<SiteId, AppCopy>> = {
  'livediagram.app': {
    summary:
      'A real-time canvas for diagrams, whiteboards and workshops, for teams who think visually.',
    highlights: [
      'Diagrams, flowcharts and mind maps',
      'Whiteboards you draw on',
      'Workshops with timers and votes',
    ],
    art: 'diagram',
    deep: '#0369a1',
    tagline: 'Think it through, together.',
    action: 'Start Diagramming',
  },
  'liveplanner.app': {
    summary:
      'Boards of cards, spreadsheets, dashboards and forms in one plan, with rules that do the routine steps for you, planned together and shared with one link.',
    highlights: [
      'Boards, sheets and dashboards',
      'Forms that fill the plan',
      'Automations that move the work',
    ],
    art: 'board',
    deep: '#6d28d9',
    tagline: 'Turn it into a plan.',
    action: 'Start Planning',
  },
  'livedocuments.app': {
    summary:
      'Articles, slides and infographics that lay themselves out on real pages, written together and presented from the same link.',
    highlights: ['Articles and reports', 'Slides you can present', 'Infographics and Markdown'],
    art: 'document',
    deep: '#b45309',
    tagline: 'Write it up, beautifully.',
    action: 'Start Writing',
  },
  'livedesign.app': {
    summary:
      'Logos, wireframes, photo editing and 3D models to print, designed together, clicked through and exported when they are ready.',
    highlights: [
      'Logos and brand marks',
      'Wireframes you can click through',
      'Photo editing in layers',
    ],
    art: 'design',
    deep: '#be123c',
    tagline: 'Make it look right.',
    action: 'Start Designing',
  },
  'livehuddle.app': {
    summary:
      'A Space your team meets in, in real 3D: walk in as your own character, find everyone round the table, and talk with whoever is near you.',
    highlights: [
      'Real 3D rooms you walk round together',
      'Voice, cameras and screens nearby',
      'Offices, towns, venues and campuses',
    ],
    art: 'huddle',
    deep: '#047857',
    tagline: 'Get everyone in the room.',
    action: 'Start Huddling',
  },
  'liveknowledge.app': {
    summary:
      'A team knowledgebase, for people and for AI: pages your team writes together, kept in one tree, and read by the AI tools you connect.',
    highlights: [
      'Pages in one tree',
      'Written and reviewed together',
      'Answers your AI tools read',
    ],
    art: 'knowledgebase',
    deep: '#3f6212',
    tagline: 'Keep what the team knows.',
    action: 'Start a Knowledgebase',
  },
};

export type ListedApp = Site & AppCopy;

// Every app the page lists, in the shared order, with its copy.
export function listedApps(): ListedApp[] {
  return APP_SITES.flatMap((site) => {
    const copy = APP_COPY[site.id];
    return copy ? [{ ...site, ...copy }] : [];
  });
}
