// import_document's text to a tab (docs/specs/024-agents/mcp-export-history-import.md "import_document"), pure: the
// format read from the text, then the editor's own importer. Mermaid goes the graph path create_document takes
// (graphInputOf, buildGraphTab); Excalidraw the reader and the board scene landing the editor's Import runs
// (@livediagram/board-scene), as a whiteboard tab at the origin, as importBoardsAsDocuments builds one.
import { buildGraphTab, type Tab } from '@livediagram/document';
import { IMPORT_DEFAULT_NAME, type ImportFormat } from '@livediagram/agent-verbs/mcp';
import { sceneFromExcalidrawText } from '@livediagram/board-scene/excalidraw/read-text';
import { landBoardScene } from '@livediagram/board-scene/land';
import { graphInputOf } from './graph-input-of';

export const DRAWIO_NOT_YET =
  'draw.io files are not read here yet. Open the file in the livediagram editor (Import, draw.io), or give the ' +
  'diagram as Mermaid text (format "mermaid").';
export const PLANTUML_NOT_YET =
  'PlantUML is not read here yet. Give the diagram as Mermaid text instead: a sequence diagram as ' +
  '"sequenceDiagram", a class or component diagram’s boxes and links as a "flowchart".';

const XML_PROLOGUE = /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*/;

/** The format a text is in, read from how it opens. */
export function sniffImportFormat(text: string): ImportFormat {
  const head = text.slice(0, 4096);
  if (/^\s*\{/.test(head)) return 'excalidraw';
  const body = head.replace(XML_PROLOGUE, '');
  if (/^<(?:mxfile|mxGraphModel)\b/i.test(body)) return 'drawio';
  if (/^\s*@start(?:uml|mindmap|wbs|gantt)\b/i.test(head)) return 'plantuml';
  return 'mermaid';
}

export type ImportedTab =
  { ok: true; tab: Tab; title: string | null; notes: string[] } | { ok: false; error: string };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function fromMermaid(text: string, tabId: string): ImportedTab {
  const input = graphInputOf({ mermaid: text });
  // A Mermaid read always answers a graph or an error.
  if (!input.graph) return { ok: false, error: input.error! };
  const tab = buildGraphTab(tabId, IMPORT_DEFAULT_NAME, input.graph, undefined);
  return { ok: true, tab, title: input.graph.title ?? null, notes: input.notes ?? [] };
}

function fromExcalidraw(text: string, tabId: string, mintId: () => string): ImportedTab {
  const read = sceneFromExcalidrawText(text);
  if (!read.ok) return { ok: false, error: `Could not read the Excalidraw file: ${read.error}` };
  const landed = landBoardScene(read.scene, {
    profile: 'whiteboard',
    placement: { kind: 'origin' },
    mintId,
  });
  if (!landed.ok) return { ok: false, error: landed.message };
  const { opensIn, backgroundPattern } = landed.tabPatch;
  const tab: Tab = {
    id: tabId,
    name: IMPORT_DEFAULT_NAME,
    ...(opensIn ? { opensIn } : {}),
    ...(backgroundPattern ? { backgroundPattern } : {}),
    elements: landed.elements,
    templateChosen: true,
  };
  const pictures = landed.imageRequests.length;
  const notes = [
    ...(pictures > 0
      ? [
          `${plural(pictures, 'picture lands', 'pictures land')} as an empty picture frame: upload the picture ` +
            'with upload_image, then set the frame’s imageId with update_document.',
        ]
      : []),
    ...landed.report.skipped.map((r) => `Left out (${r.count}): ${r.rule.replace(/\.$/, '')}.`),
    ...landed.report.degraded.map((r) => `Changed (${r.count}): ${r.rule.replace(/\.$/, '')}.`),
  ];
  return { ok: true, tab, title: read.scene.title?.trim() || null, notes };
}

/** The text read as one tab (named for now; the tool names it), or the words that say what to change. */
export function importedTab(
  text: string,
  format: ImportFormat,
  tabId: string,
  mintId: () => string = () => crypto.randomUUID(),
): ImportedTab {
  if (format === 'drawio') return { ok: false, error: DRAWIO_NOT_YET };
  if (format === 'plantuml') return { ok: false, error: PLANTUML_NOT_YET };
  return format === 'mermaid' ? fromMermaid(text, tabId) : fromExcalidraw(text, tabId, mintId);
}
