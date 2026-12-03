import { isUntitledName, titleCase } from '@livedocuments/api-schema';
import { UNTITLED_DOCUMENT_NAME, isUntitledDocumentName } from './untitled';

// The Pages templates (docs/specs/008-canvas/canvas-and-palette.md "Templates"): every template opens in Pages,
// on pages of its own.
export type TemplateKind =
  // Blank Tab: an empty tab, made by name (an agent's add_tab, a `/new?blank` link); in no category.
  | 'blank'
  // Blank Illustration (docs/specs/008-canvas/canvas-and-palette.md "Templates"): one empty page, which asks what
  // it is for. A quick-pick, never inside a category grid.
  | 'blank-illustration'
  // The blanks of a page kind (docs/specs/007-editor/start-diagramming.md "Groups"): one empty
  // page whose kind is already chosen (blank-page-templates.ts), so it never asks what it is for.
  | 'blank-slide-deck'
  | 'blank-article'
  | 'blank-infographic'
  | 'blank-flashcards'
  // A six-slide pitch on 16:9 slide pages.
  | 'slide-deck'
  // Group card: a greeting card the whole team signs (cover + message wall). The kind id predates the name.
  | 'live-card'
  // Design templates (template-design-pages.ts): a storyboard's numbered shots, and a floor plan drawn to a real
  // metric scale (80px = 1m), each on an A3 page.
  | 'storyboard'
  | 'floor-plan'
  // Articles (docs/specs/007-editor/article-pages.md): a project brief, and Amazon's Working Backwards PR/FAQ.
  | 'working-backwards'
  | 'article'
  // Documents of pages (template-pages.ts).
  | 'event-poster'
  | 'year-in-review'
  | 'resume'
  | 'recipe-card'
  | 'data-story'
  | 'how-it-works'
  | 'versus'
  | 'social-carousel'
  // Slide decks built from the slide layouts (template-builders-layout-decks.ts).
  | 'launch-keynote'
  | 'quarterly-review'
  | 'team-welcome'
  | 'workshop-kickoff'
  // Flashcards to speak from (docs/specs/007-editor/flashcards.md "Making flashcards"; flashcard-templates.ts).
  | 'talk-flashcards'
  | 'wedding-toast'
  | 'pitch-flashcards'
  | 'class-presentation'
  // Written documents (article-templates.ts): articles that use tables, contents, headers and footers as a real
  // document of their kind would.
  | 'meeting-notes'
  | 'lesson-plan'
  | 'business-proposal'
  | 'design-doc'
  | 'status-report'
  | 'cover-letter'
  // A lesson deck built from the slide layouts, like the decks above.
  | 'class-lesson'
  // More written documents (article-templates-2.ts).
  | 'product-one-pager'
  | 'research-report'
  | 'newsletter'
  | 'case-study'
  | 'onboarding-handbook'
  // A board update deck built from the slide layouts (template-board-update.ts).
  | 'board-update'
  // Print templates (docs/specs/008-canvas/canvas-and-palette.md "Print templates"): one designed page each, on paper
  // of its own, to print or send as they are.
  | 'certificate'
  | 'invitation'
  | 'restaurant-menu';

export type TemplateDescriptor = {
  kind: TemplateKind;
  title: string;
  description: string;
  // Catalogue metadata only: nothing gates on it. The picker browses by category
  // (docs/specs/008-canvas/canvas-and-palette.md), so every template is reachable and this flag decides nothing about
  // what a user sees.
  extra?: boolean;
  // True for templates that never appear in listings (the picker's browse grids + search, the MCP list_templates
  // catalogue) but stay buildable via buildTemplate, for a dedicated entry point that names the kind directly.
  // NO template sets it today; the listing paths still filter on it, so the next such entry point is a one-word
  // change rather than a new concept.
  hidden?: boolean;
};

export const TEMPLATES: TemplateDescriptor[] = [
  {
    kind: 'blank',
    title: 'Blank Tab',
    description: 'An empty tab: one page that asks what it is for.',
  },
  {
    kind: 'blank-illustration',
    title: 'Blank Illustration',
    description: 'An empty page for an infographic, an article or a slide.',
    extra: true,
  },
  {
    kind: 'blank-slide-deck',
    title: 'Blank Slide Deck',
    description: 'One empty 16:9 slide, ready for your first idea.',
    extra: true,
  },
  {
    kind: 'blank-article',
    title: 'Blank Article',
    description: 'One empty article page: a title and a first paragraph to write.',
    extra: true,
  },
  {
    kind: 'blank-infographic',
    title: 'Blank Infographic',
    description: 'One empty A4 infographic page: lay it out yourself or start from a layout.',
    extra: true,
  },
  {
    kind: 'blank-flashcards',
    title: 'Blank Flashcards',
    description: 'One empty flashcard: a title and a few lines to say, flipped one card at a time.',
    extra: true,
  },
  {
    kind: 'slide-deck',
    title: 'Slide Deck',
    description:
      'A six-slide pitch (title, problem, solution, traction, team, the ask) on 16:9 slide pages.',
    extra: true,
  },
  {
    kind: 'live-card',
    title: 'Group Card',
    description:
      'A greeting card the whole team signs, opened like a real one: a cover with a photo, then an inside of signed notes with a slot for yours.',
    extra: true,
  },
  {
    kind: 'storyboard',
    title: 'Storyboard',
    description:
      'A 30-second ad in six shots: shot and timing chips, sketches, action and sound lines.',
    extra: true,
  },
  {
    kind: 'floor-plan',
    title: 'Floor Plan',
    description:
      'A two-bed flat with study drawn to scale: furniture, colour zones, dimensions and a key.',
    extra: true,
  },
  {
    kind: 'working-backwards',
    title: 'Working Backwards',
    description:
      'Amazon’s PR/FAQ: the launch press release written before anything is built, then the customer and internal FAQs.',
    extra: true,
  },
  {
    kind: 'article',
    title: 'Project Brief',
    description:
      'A project brief for a real change: the summary, why now, the goals in a table, the plan and the open questions, with a header and page numbers.',
    extra: true,
  },
  {
    kind: 'event-poster',
    title: 'Event Poster',
    description:
      'An A3 poster for a community night market: a bold title, the date, time and place, a photo and three highlights.',
    extra: true,
  },
  {
    kind: 'year-in-review',
    title: 'Year in Review',
    description:
      "A four-page team report: a cover, the year's headline numbers, a timeline of its moments and a thank-you.",
    extra: true,
  },
  {
    kind: 'resume',
    title: 'Résumé',
    description:
      'A one-page A4 résumé: name and role, a short profile, an experience timeline, skills and education.',
    extra: true,
  },
  {
    kind: 'recipe-card',
    title: 'Recipe Card',
    description:
      'A recipe to share in two pages: the dish with serves and timings, then the ingredients and the method in steps.',
    extra: true,
  },
  {
    kind: 'data-story',
    title: 'Data Story',
    description:
      'An A4 infographic that tells one story in numbers: a headline stat, pictograms, a then-and-now comparison and a source line.',
    extra: true,
  },
  {
    kind: 'how-it-works',
    title: 'How It Works',
    description:
      'A tall explainer for a story or a phone screen: five illustrated steps down a winding path, from first tap to done.',
    extra: true,
  },
  {
    kind: 'versus',
    title: 'Versus',
    description:
      'Two options side by side on a social post: a split page, matched rows of pros and cons, and a verdict at the foot.',
    extra: true,
  },
  {
    kind: 'social-carousel',
    title: 'Social Carousel',
    description:
      'Five square slides for a LinkedIn or Instagram carousel, stacked to flip through: a hook, three tips and a call to action.',
    extra: true,
  },
  {
    kind: 'launch-keynote',
    title: 'Launch Keynote',
    description:
      'A six-slide launch keynote on an animated aurora: the hook, what is new, the beta in three numbers, the launch plan and the ask, its points building one at a time.',
    extra: true,
  },
  {
    kind: 'quarterly-review',
    title: 'Quarterly Review',
    description:
      'A six-slide quarterly business review on a moving mesh: the agenda, the quarter in a chart, goals as progress rings and the roadmap.',
    extra: true,
  },
  {
    kind: 'team-welcome',
    title: 'Team Welcome',
    description:
      'A six-slide welcome for a new joiner on floating bokeh: their manager, their first week, how the team works and who to ask.',
    extra: true,
  },
  {
    kind: 'workshop-kickoff',
    title: 'Workshop Kickoff',
    description:
      'A six-slide workshop opener on rolling waves: the outcomes, the agenda, how each round runs, the one rule and the close.',
    extra: true,
  },
  {
    kind: 'talk-flashcards',
    title: 'Conference Talk',
    description:
      "A conference talk on six cue cards, from the opening question to the close, with cues for where to pause and each card's speaking time.",
    extra: true,
  },
  {
    kind: 'wedding-toast',
    title: 'Wedding Toast',
    description:
      'A warm best-person toast on five flashcards: a story from back then, meeting the partner, the wishes, the raised glass.',
    extra: true,
  },
  {
    kind: 'pitch-flashcards',
    title: 'Product Pitch',
    description:
      'A short investor pitch on five cue cards: the hook, the problem, the answer, the proof and the ask.',
    extra: true,
  },
  {
    kind: 'class-presentation',
    title: 'School Presentation',
    description:
      'A class talk on the water cycle, on five cue cards: the question, three stages and what to remember.',
    extra: true,
  },
  {
    kind: 'meeting-notes',
    title: 'Meeting Notes',
    description:
      'Notes from a weekly team meeting: who came, the agenda, the decisions in a table and the actions with their owners.',
    extra: true,
  },
  {
    kind: 'lesson-plan',
    title: 'Lesson Plan',
    description:
      'A one-hour science lesson: objectives, what to prepare, the timings in a table, differentiation and homework.',
    extra: true,
  },
  {
    kind: 'business-proposal',
    title: 'Business Proposal',
    description:
      'A proposal to win a client: a title page, contents, the problem and approach, a timeline and a pricing table.',
    extra: true,
  },
  {
    kind: 'design-doc',
    title: 'Design Doc',
    description:
      'A technical design doc: contents, context and goals, the proposed design with code, the options weighed and rollout.',
    extra: true,
  },
  {
    kind: 'status-report',
    title: 'Status Report',
    description:
      'A monthly project status report: the headline, each workstream in a status table, the budget with its source, risks and next steps.',
    extra: true,
  },
  {
    kind: 'cover-letter',
    title: 'Cover Letter',
    description:
      'A one-page cover letter in the Classic look: your details, the date, three short paragraphs and a sign-off.',
    extra: true,
  },
  {
    kind: 'class-lesson',
    title: 'Class Lesson',
    description:
      'A six-slide science lesson on drifting colour: what we will learn, a question, the steps, a check and the homework.',
    extra: true,
  },
  {
    kind: 'product-one-pager',
    title: 'Product One-Pager',
    description:
      'A new feature on one page: the problem, who it is for, what we build and how we measure it, each in a table, and what we will not do.',
    extra: true,
  },
  {
    kind: 'research-report',
    title: 'Research Report',
    description:
      'A study written up: a title page, contents, the method in a table, the findings and recommendations, and every source in a footnote.',
    extra: true,
  },
  {
    kind: 'newsletter',
    title: 'Newsletter',
    description:
      "A roastery's monthly newsletter: an In This Issue contents, a lead story, new coffees in a table, a quote and what is on.",
    extra: true,
  },
  {
    kind: 'case-study',
    title: 'Case Study',
    description:
      "A client success story: the project at a glance, the challenge, what was done, the results in a table, and the client's words.",
    extra: true,
  },
  {
    kind: 'onboarding-handbook',
    title: 'Onboarding Handbook',
    description:
      "A new joiner's first month: contents, the first week as a checklist, who to ask and the tools in tables, time off and pay.",
    extra: true,
  },
  {
    kind: 'board-update',
    title: 'Board Update',
    description:
      'A seven-slide quarterly update to a board: the quarter in three numbers, revenue against plan on a chart, goals as rings, the one risk and the decision.',
    extra: true,
  },
  {
    kind: 'certificate',
    title: 'Certificate',
    description:
      'A landscape certificate of achievement: a navy and gold frame, the name set large, what it is for, two signatures and a seal.',
    extra: true,
  },
  {
    kind: 'invitation',
    title: 'Invitation',
    description:
      'A 30th birthday dinner invitation: a green arch with gold confetti, the date, time and place, the dress code and an RSVP line.',
    extra: true,
  },
  {
    kind: 'restaurant-menu',
    title: 'Restaurant Menu',
    description:
      "A bistro's one-page dinner menu: starters to drinks in two columns, prices in a column of their own, dietary marks with a key.",
    extra: true,
  },
];

// True when `value` names a template in the catalogue. The guard for a kind
// that arrives as a plain string from outside the type system: the MCP
// `template` argument, the `/new?template=<kind>` query (docs/specs/007-editor/new-document-route.md).
export function isTemplateKind(value: unknown): value is TemplateKind {
  return typeof value === 'string' && TEMPLATES.some((t) => t.kind === value);
}

/** The template a kind names, else null. For a kind that arrives as a plain string from outside
 *  (a link, an agent, a seed). */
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
// title case so a templated document is recognisable in the Explorer (e.g.
// "Untitled Event Poster"), while a blank one (or no template) keeps the plain
// "Untitled document" (UNTITLED_DOCUMENT_NAME, untitled.ts).

export function untitledNameForTemplate(kind: TemplateKind | null): string {
  if (!kind || kind === 'blank') return UNTITLED_DOCUMENT_NAME;
  // A blank names what it makes ("Untitled Slide Deck"), not the card ("Blank Slide Deck").
  const title = TEMPLATES.find((t) => t.kind === kind)?.title.replace(/^Blank /, '');
  return title ? `Untitled ${titleCase(title)}` : UNTITLED_DOCUMENT_NAME;
}

// Every name a document is given before anyone names it: each template's untitled name, plus "Untitled document" and
// its legacy spelling. Built once, at first use.
let DEFAULT_NAMES: ReadonlySet<string> | null = null;

/**
 * Whether a document still has a default name (docs/specs/007-editor/new-document-route.md "What `/new` makes"), so a
 * template picked on its first tab may name it after itself. A name someone gave it is never default.
 */
export function isDefaultDocumentName(name: string): boolean {
  DEFAULT_NAMES ??= new Set(TEMPLATES.map((t) => untitledNameForTemplate(t.kind)));
  return isUntitledDocumentName(name) || isUntitledName(name) || DEFAULT_NAMES.has(name);
}
