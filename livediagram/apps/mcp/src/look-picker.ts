// The look a call leaves out, picked from the diagram (docs/specs/011-theme/style-guide.md "The look an agent leaves
// out"): each signal in the tabs (the graph's style, the Mermaid type, the nodes and elements, the templates, the
// words) adds to one or more looks, the most points win (ties to the guide's order), and the reasons are said back in
// one short line. One look a document: every tab's signals count together.
import {
  diagramLookById,
  DIAGRAM_LOOK_IDS,
  DIAGRAM_LOOKS,
  type DiagramLook,
  type DiagramLookId,
  styleWords,
  type GraphInput,
} from '@livediagram/document';
import { TECH_ICON_CATALOG } from '@liveworkspace/icons/tech-icon-catalog';

/** What one tab of the call gives the picker. */
export type LookTab = {
  name?: string;
  graph?: GraphInput | null;
  mermaid?: string;
  elements?: readonly unknown[];
  template?: string | null;
};

export type PickedLook = { look: DiagramLook; reasons: string[] };

type Scores = Map<DiagramLookId, { points: number; reasons: string[] }>;

// How much each kind of signal counts: a layout or notation names the kind outright, a node or element points to it,
// a word only hints.
const DECISIVE = 6;
const STRONG = 3;
const SOME = 2;
const HINT = 1;

const TECH_ICONS: ReadonlySet<string> = new Set(TECH_ICON_CATALOG.map((i) => i.id));

// Line-art icons that read as a system's parts.
const SYSTEM_ICON = /^(database|server|cloud|cpu|hard-drive|network|router|globe|lock|shield|key)/;

const MERMAID_KINDS: readonly [RegExp, DiagramLookId, string][] = [
  [/^\s*sequenceDiagram/m, 'uml', 'a Mermaid sequence diagram'],
  [/^\s*stateDiagram/m, 'uml', 'a Mermaid state diagram'],
  [/^\s*classDiagram/m, 'uml', 'a Mermaid class diagram'],
  [/^\s*erDiagram/m, 'data-model', 'a Mermaid ER diagram'],
  [/^\s*(flowchart|graph)\b/m, 'process', 'a Mermaid flowchart'],
];

const GRAPH_STYLES: Readonly<Partial<Record<string, [DiagramLookId, string]>>> = {
  c4: ['architecture', 'the C4 style'],
  sequence: ['uml', 'the sequence style'],
  storm: ['workshop', 'the event-storming style'],
  mindmap: ['mind-map', 'the mind map style'],
  lanes: ['process', 'the swimlanes'],
  cycle: ['teaching', 'the cycle'],
};

// A template's kind, by the words in it, to the look its family suits.
const TEMPLATE_LOOKS: readonly [RegExp, DiagramLookId][] = [
  [/retro|brainstorm|workshop|storm|kickoff|whiteboard|affinity|dot-vote|lean-coffee/, 'workshop'],
  [/c4|architecture|aws|azure|gcp|network|cloud|kubernetes|deployment/, 'architecture'],
  [/^er|entity|schema|database/, 'data-model'],
  [/sequence|state|uml|class/, 'uml'],
  [/swot|org|roadmap|okr|gantt|strategy|timeline|business|canvas|matrix|raci/, 'business'],
  [/flow|process|swimlane|bpmn|pipeline/, 'process'],
  [/journey|persona|sitemap|user|empathy|wireframe/, 'product'],
  [/mind/, 'mind-map'],
  [/lesson|concept|kwl|venn|fishbone/, 'teaching'],
];

function add(scores: Scores, id: DiagramLookId, points: number, reason: string): void {
  const now = scores.get(id) ?? { points: 0, reasons: [] };
  now.points += points;
  if (!now.reasons.includes(reason)) now.reasons.push(reason);
  scores.set(id, now);
}

function graphSignals(scores: Scores, graph: GraphInput): void {
  const style = graph.style ? GRAPH_STYLES[graph.style] : undefined;
  if (style) add(scores, style[0], DECISIVE, style[1]);
  const nodes = graph.nodes;
  if (nodes.some((n) => n.c4Kind)) add(scores, 'architecture', STRONG, 'C4 kinds');
  if (nodes.some((n) => n.esKind)) add(scores, 'workshop', STRONG, 'event-storming notes');
  if (graph.style === 'tree' && nodes.some((n) => n.role))
    add(scores, 'business', DECISIVE, 'an org chart');
  else if (nodes.filter((n) => n.role).length >= 2)
    add(scores, 'business', STRONG, 'people’s roles');
  const tech = nodes.filter((n) => n.icon && (TECH_ICONS.has(n.icon) || SYSTEM_ICON.test(n.icon)));
  if (tech.length >= 2 || (tech.length === 1 && nodes.length <= 3))
    add(scores, 'architecture', STRONG + Math.min(tech.length, 3), 'technology icons');
  if (nodes.some((n) => n.shape === 'cylinder')) add(scores, 'architecture', SOME, 'data stores');
  if (nodes.some((n) => n.shape === 'entity')) add(scores, 'data-model', STRONG, 'entities');
  if (nodes.some((n) => n.shape === 'diamond')) add(scores, 'process', STRONG, 'decisions');
  if (nodes.some((n) => n.shape === 'actor' || n.shape === 'person'))
    add(scores, 'product', HINT, 'people');
  // A flow of plain boxes with nothing else to go on is a process.
  if (!graph.style || graph.style === 'flow')
    if (nodes.length >= 2 && graph.edges.length >= 1) add(scores, 'process', HINT, 'a flow');
}

function elementSignals(scores: Scores, elements: readonly unknown[]): void {
  let stickies = 0;
  let freehand = 0;
  for (const raw of elements) {
    if (!raw || typeof raw !== 'object') continue;
    const el = raw as Record<string, unknown>;
    if (el.type === 'sticky') stickies++;
    else if (el.type === 'freehand') freehand++;
    else if (el.type === 'shape') {
      const shape = el.shape;
      if (shape === 'entity') add(scores, 'data-model', DECISIVE, 'entities');
      else if (shape === 'sequence') add(scores, 'uml', DECISIVE, 'a sequence diagram');
      else if (shape === 'lane') add(scores, 'process', STRONG, 'swimlanes');
      else if (shape === 'boundary') add(scores, 'architecture', STRONG, 'boundaries');
      else if (shape === 'diamond') add(scores, 'process', SOME, 'decisions');
      else if (shape === 'cylinder') add(scores, 'architecture', SOME, 'data stores');
      else if (
        shape === 'bar-chart' ||
        shape === 'pie-chart' ||
        shape === 'line-chart' ||
        shape === 'pyramid'
      )
        add(scores, 'business', SOME, 'charts');
      if (typeof el.bpmn === 'string') add(scores, 'process', STRONG, 'BPMN');
      if (typeof el.iconId === 'string' && TECH_ICONS.has(el.iconId))
        add(scores, 'architecture', SOME, 'technology icons');
    }
  }
  if (stickies >= 3) add(scores, 'workshop', STRONG, 'stickies');
  if (freehand >= 1) add(scores, 'draft', STRONG, 'hand-drawn strokes');
}

// The words a tab carries: its name, the graph's title, subtitle, labels and groups, or its elements' labels.
function wordsOf(tab: LookTab): string[] {
  const words = [tab.name ?? ''];
  if (tab.graph) {
    words.push(tab.graph.title ?? '', tab.graph.subtitle ?? '');
    for (const n of tab.graph.nodes) words.push(n.label ?? '', n.icon ?? '', n.tech ?? '');
    for (const g of tab.graph.groups ?? []) words.push(g.label ?? '');
  }
  for (const raw of tab.elements ?? []) {
    const el = raw as Record<string, unknown> | null;
    if (el && typeof el.label === 'string') words.push(el.label);
  }
  if (tab.template) words.push(tab.template);
  return words;
}

// Each look's keyword hits in the words, a point each (at most three a look: the words hint, the drawing decides).
function wordSignals(scores: Scores, text: string): void {
  const have = styleWords(text);
  for (const look of DIAGRAM_LOOKS) {
    const hits = look.keywords.filter((k) => have.has(k));
    if (hits.length) add(scores, look.id, Math.min(hits.length, 3), `the words ${quoted(hits)}`);
  }
}

const quoted = (words: readonly string[]) =>
  words
    .slice(0, 2)
    .map((w) => `"${w}"`)
    .join(', ');

/** The look for a document's tabs, and why; `everyday` with no reasons when nothing points anywhere. */
export function pickLook(documentName: string | undefined, tabs: readonly LookTab[]): PickedLook {
  const scores: Scores = new Map();
  for (const tab of tabs) {
    if (tab.graph) graphSignals(scores, tab.graph);
    if (tab.mermaid) {
      const kind = MERMAID_KINDS.find(([re]) => re.test(tab.mermaid!));
      if (kind) add(scores, kind[1], DECISIVE, kind[2]);
    }
    if (tab.elements?.length) elementSignals(scores, tab.elements);
    if (tab.template) {
      const family = TEMPLATE_LOOKS.find(([re]) => re.test(tab.template!.toLowerCase()));
      if (family) add(scores, family[1], STRONG, `the ${tab.template} template`);
    }
  }
  wordSignals(scores, [documentName ?? '', ...tabs.flatMap(wordsOf)].join(' '));
  let best: DiagramLookId = 'everyday';
  let most = 0;
  for (const id of DIAGRAM_LOOK_IDS) {
    const points = scores.get(id)?.points ?? 0;
    if (points > most) {
      most = points;
      best = id;
    }
  }
  return { look: diagramLookById(best)!, reasons: scores.get(best)?.reasons.slice(0, 3) ?? [] };
}

// What a tab with no font of its own is lettered in, by finish.
const FINISH_FACE: Readonly<Record<string, string>> = {
  sketch: 'its handwriting',
  marker: 'its marker lettering',
};

/** `architecture (steel, professional, Inter): the C4 style, technology icons. Change it with style_document.` */
export function lookLine(
  picked: { look: DiagramLook; reasons: readonly string[] },
  given: { theme?: string; finish?: string; font?: string },
  fontLabel: (id: string) => string,
): string {
  const { look } = picked;
  const theme = given.theme ?? look.theme;
  const finish = given.finish ?? look.finish;
  const font = given.font === 'default' ? undefined : (given.font ?? look.font);
  const parts = `${theme}, ${finish}, ${font ? fontLabel(font) : (FINISH_FACE[finish] ?? 'the default font')}`;
  const why = picked.reasons.length
    ? `: ${picked.reasons.join(', ')}`
    : ': nothing in it points to another look';
  return `${look.id} (${parts})${why}. Change it with style_document (theme, finish, font or style).`;
}
