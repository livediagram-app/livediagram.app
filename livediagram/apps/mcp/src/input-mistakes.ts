// Wrong shapes, named (docs/specs/015-api/mcp-server.md §4.3 "Wrong shapes, named"): the common ways an agent gets
// create_document, add_tab or update_document's input wrong, caught before the schema's own check, whose message
// ("expected array, received string at tabs") names neither the fix nor the shape. Each says the field, the type it
// takes and a one-line example. Misspelt keys are otherwise dropped without a word (the schema strips unknown keys),
// so a close one is named too; a key far from any is left alone, as before.
import {
  addTabShape,
  createDocumentShape,
  createDocumentTab,
  updateDocumentShape,
} from '@livediagram/agent-verbs/mcp';

const GRAPH_EXAMPLE =
  '"graph": { "nodes": [{ "id": "a", "label": "Web" }, { "id": "b", "label": "API" }], "edges": [{ "from": "a", "to": "b" }] }';
const ELEMENTS_EXAMPLE =
  '"elements": [{ "id": "a", "type": "shape", "shape": "square", "x": 0, "y": 0, "width": 160, "height": 80, "label": "Web" }]';
const MERMAID_EXAMPLE = '"mermaid": "flowchart LR\\n  a[Web] --> b[API]"';
const TABS_EXAMPLE =
  '"tabs": [{ "name": "Overview", "graph": { "nodes": [{ "id": "a", "label": "Web" }], "edges": [] } }]';

// What each drawing field takes, and its example.
const FIELDS = {
  graph: { type: 'an object { nodes, edges }', example: GRAPH_EXAMPLE },
  elements: { type: 'an array of element objects', example: ELEMENTS_EXAMPLE },
  mermaid: { type: 'a string of Mermaid text', example: MERMAID_EXAMPLE },
} as const;

const GRAPH_KEYS = [
  'nodes',
  'edges',
  'groups',
  'direction',
  'style',
  'lines',
  'title',
  'subtitle',
  'key',
] as const;

// Words agents use for a field under another name.
const ALIASES: Readonly<Record<string, string>> = {
  links: 'edges',
  connections: 'edges',
  arrows: 'edges',
  vertices: 'nodes',
  boxes: 'nodes',
  shapes: 'elements',
  title: 'name',
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const kindOf = (v: unknown): string =>
  v === null
    ? 'null'
    : Array.isArray(v)
      ? 'an array'
      : typeof v === 'object'
        ? 'an object'
        : `a ${typeof v}`;

// Edit distance, for a misspelt key: at most two edits away from a key it is next to.
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length]!;
}

// The known key a given one most likely meant, or null when it is known or near none.
function meant(key: string, known: readonly string[]): string | null {
  if (known.includes(key)) return null;
  const alias = ALIASES[key.toLowerCase()];
  if (alias && known.includes(alias)) return alias;
  const lower = key.toLowerCase();
  let best: string | null = null;
  let least = 3;
  for (const k of known) {
    const d = distance(lower, k.toLowerCase());
    if (d < least && d < Math.max(2, k.length / 2)) {
      least = d;
      best = k;
    }
  }
  return best;
}

function misspelt(at: string, value: Record<string, unknown>, known: readonly string[]) {
  for (const key of Object.keys(value)) {
    const fix = meant(key, known);
    if (fix)
      return `${at}"${key}" is not a field; did you mean "${fix}"? Fields here: ${known.join(', ')}.`;
  }
  return null;
}

// A drawing field (graph, elements, mermaid) of the wrong type, by where it sits (`tabs[0].`, or nothing).
function drawingIssue(at: string, value: Record<string, unknown>): string | null {
  const { graph, elements, mermaid } = value;
  if (graph !== undefined) {
    if (typeof graph === 'string')
      return `${at}graph is a string; send it as an object, not JSON text or Mermaid (Mermaid goes in "mermaid"). Example: ${FIELDS.graph.example}`;
    if (!isRecord(graph))
      return `${at}graph is ${kindOf(graph)}; it takes ${FIELDS.graph.type}. Example: ${FIELDS.graph.example}`;
    if (!Array.isArray(graph.nodes)) {
      const wrong = misspelt(`${at}graph.`, graph, GRAPH_KEYS);
      if (wrong) return wrong;
      return `${at}graph.nodes is ${graph.nodes === undefined ? 'missing' : kindOf(graph.nodes)}; it takes an array of { id, label }. Example: ${FIELDS.graph.example}`;
    }
    if (graph.edges !== undefined && !Array.isArray(graph.edges))
      return `${at}graph.edges is ${kindOf(graph.edges)}; it takes an array of { from, to }. Example: ${FIELDS.graph.example}`;
    const wrong = misspelt(`${at}graph.`, graph, GRAPH_KEYS);
    if (wrong) return wrong;
  }
  if (elements !== undefined && !Array.isArray(elements))
    return typeof elements === 'string'
      ? `${at}elements is a string; send it as an array of objects, not JSON text. Example: ${FIELDS.elements.example}`
      : `${at}elements is ${kindOf(elements)}; it takes ${FIELDS.elements.type}. Example: ${FIELDS.elements.example}`;
  if (mermaid !== undefined && typeof mermaid !== 'string')
    return `${at}mermaid is ${kindOf(mermaid)}; it takes ${FIELDS.mermaid.type} (a node-and-edge object goes in "graph"). Example: ${FIELDS.mermaid.example}`;
  // Nodes and edges written straight onto the tab, not inside "graph".
  if (value.nodes !== undefined || value.edges !== undefined)
    return `${at}nodes and edges go inside "graph", not beside it. Example: ${FIELDS.graph.example}`;
  return null;
}

const CREATE_KEYS = Object.keys(createDocumentShape);
const TAB_KEYS = Object.keys(createDocumentTab.shape);
const ADD_TAB_KEYS = Object.keys(addTabShape);
const UPDATE_KEYS = Object.keys(updateDocumentShape);

function createIssue(args: Record<string, unknown>): string | null {
  // A drawing at the top level, where one tab's fields would be.
  const loose = (['graph', 'mermaid', 'elements', 'template', 'nodes', 'edges'] as const).find(
    (k) => args[k] !== undefined,
  );
  if (loose && args.tabs === undefined && args.tab === undefined)
    return `"${loose}" goes inside a tab, not at the top level of create_document: "tabs" is an array of tabs, each { name, graph | mermaid | elements | template }. Example: ${TABS_EXAMPLE}`;
  const { tabs } = args;
  if (tabs !== undefined && !Array.isArray(tabs)) {
    if (typeof tabs === 'string')
      return `tabs is a string; send it as an array of tab objects, not JSON text. Example: ${TABS_EXAMPLE}`;
    if (isRecord(tabs))
      return `tabs is one object; it takes an array, so wrap the tab in [ ]. Example: ${TABS_EXAMPLE}`;
    return `tabs is ${kindOf(tabs)}; it takes an array of tab objects. Example: ${TABS_EXAMPLE}`;
  }
  for (const [i, tab] of (tabs ?? []).entries()) {
    if (!isRecord(tab))
      return `tabs[${i}] is ${kindOf(tab)}; each tab is an object { name, graph | mermaid | elements | template }. Example: ${TABS_EXAMPLE}`;
    const issue = drawingIssue(`tabs[${i}].`, tab) ?? misspelt(`tabs[${i}].`, tab, TAB_KEYS);
    if (issue) return issue;
  }
  if (isRecord(args.tab)) {
    const issue = drawingIssue('tab.', args.tab) ?? misspelt('tab.', args.tab, TAB_KEYS);
    if (issue) return issue;
  }
  return misspelt('', args, CREATE_KEYS);
}

/**
 * What is wrong with a create_document, add_tab or update_document call's shape, in words with the fix; null when
 * nothing here is (the schema's own check still runs), or for any other tool.
 */
export function inputMistake(tool: string, args: unknown): string | null {
  if (!isRecord(args)) return null;
  if (tool === 'create_document') return createIssue(args);
  if (tool === 'add_tab') return drawingIssue('', args) ?? misspelt('', args, ADD_TAB_KEYS);
  if (tool === 'update_document') return drawingIssue('', args) ?? misspelt('', args, UPDATE_KEYS);
  return null;
}
