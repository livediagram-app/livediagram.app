// Shapes that can only mean one thing, taken (docs/specs/015-api/mcp-server.md §4.3): a create_document, add_tab or
// update_document call whose meaning is plain is put right before any check, rather than refused for a round trip.
// What cannot be read one way only is left as sent, for the named mistakes (input-mistakes.ts) and the schema.
import { createDocumentShape, createDocumentTab } from '@livediagram/agent-verbs/mcp';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// JSON text that reads as the type a field takes, as that value; anything else as sent.
function parsed(value: unknown, want: 'object' | 'array'): unknown {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!(want === 'object' ? text.startsWith('{') : text.startsWith('['))) return value;
  try {
    const v: unknown = JSON.parse(text);
    return (want === 'object' ? isRecord(v) : Array.isArray(v)) ? v : value;
  } catch {
    return value;
  }
}

// One tab's (or add_tab's, update_document's) drawing fields read as their types, and loose nodes and edges put in
// the graph they belong to.
function repairDrawing(value: Record<string, unknown>): Record<string, unknown> {
  const out = { ...value };
  if (out.graph !== undefined) out.graph = parsed(out.graph, 'object');
  if (out.elements !== undefined) out.elements = parsed(out.elements, 'array');
  const nodes = parsed(out.nodes, 'array');
  const edges = parsed(out.edges, 'array');
  if (
    Array.isArray(nodes) &&
    out.graph === undefined &&
    out.mermaid === undefined &&
    out.elements === undefined
  ) {
    out.graph = { nodes, edges: Array.isArray(edges) ? edges : [] };
    delete out.nodes;
    delete out.edges;
  }
  return out;
}

const DRAWING = ['graph', 'mermaid', 'elements', 'template'] as const;
// The fields only a tab takes, which go with a top-level drawing into its tab.
const CREATE_KEYS = new Set(Object.keys(createDocumentShape));
const TAB_ONLY = Object.keys(createDocumentTab.shape).filter((k) => !CREATE_KEYS.has(k));

function repairCreate(args: Record<string, unknown>): Record<string, unknown> {
  const out = { ...args };
  if (out.tabs !== undefined) {
    const tabs = parsed(parsed(out.tabs, 'array'), 'object');
    out.tabs = isRecord(tabs) ? [tabs] : tabs;
  }
  if (out.tab !== undefined) out.tab = parsed(out.tab, 'object');
  const loose = [...DRAWING, 'nodes'].some((k) => out[k] !== undefined);
  if (loose && out.tabs === undefined && out.tab === undefined) {
    const tab: Record<string, unknown> = {
      name: typeof out.name === 'string' && out.name ? out.name : 'Diagram',
    };
    for (const k of [...TAB_ONLY, 'nodes', 'edges']) {
      if (out[k] === undefined) continue;
      tab[k] = out[k];
      delete out[k];
    }
    out.tabs = [tab];
  }
  if (Array.isArray(out.tabs))
    out.tabs = (out.tabs as unknown[]).map((t) => (isRecord(t) ? repairDrawing(t) : t));
  if (isRecord(out.tab)) out.tab = repairDrawing(out.tab);
  return out;
}

/** The call's arguments with every plain mistake put right; any other tool's, or a non-object, as sent. */
export function repairInput(tool: string, args: unknown): unknown {
  if (!isRecord(args)) return args;
  if (tool === 'create_document') return repairCreate(args);
  if (tool === 'add_tab' || tool === 'update_document') return repairDrawing(args);
  return args;
}
