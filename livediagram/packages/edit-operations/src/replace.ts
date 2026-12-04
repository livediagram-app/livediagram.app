// `applyReplace` (docs/specs/024-agents/blueprints/edit-operations.md "Replace"): the other changeset
// body, a whole tab from a graph, Mermaid, a template or raw elements, built exactly as the MCP's
// `update_document` replace and `add_tab` build it, and answered with the same outcome as operations.
// An existing tab keeps every tab field and swaps its elements (no theme repaint, EO41); a new tab is
// built whole.

import type { EditRejection } from '@livediagram/api-schema';
import {
  buildGraphTab,
  buildTab,
  coerceShapeKind,
  contentOrigin,
  diffToElementOps,
  chipLabelIssue,
  elementValidationIssue,
  getBuiltInTheme,
  graphOverviewNote,
  graphTurnNote,
  invertElementOps,
  isValidTab,
  landWorkshopArrivals,
  normaliseElements,
  resolveGraphInput,
  retiredCreateRefusal,
  tabFontOf,
  seeThroughOverlaps,
  anchorsClearOfBoxes,
  labelsOffLines,
  widenToLabels,
  withNewButtonModes,
  type Element,
  type GraphInput,
  type Tab,
} from '@livediagram/document';
import {
  buildTemplateTab,
  closestTemplatesHint,
  resolveTemplate,
  validTemplateKinds,
} from '@livediagram/templates';
import { tabRejection } from './finalise';
import { graphBodyIssue } from './graph-body';
import { replaceSourcesOf } from './replace-sources';
import { invalidResult, retiredRefusal, tabLocked } from './rejections';
import { addedLine, lineNaming, removedLine } from './results';
import type { ApplyOutcome, EditLog, ReplaceBody, ReplaceOptions } from './types';

type Source = 'graph' | 'mermaid' | 'template' | 'elements';
const SOURCES: readonly Source[] = ['graph', 'mermaid', 'template', 'elements'];

// What one source builds: the new elements, and for a tab that does not exist yet, the whole tab.
// `notes`: what the drawing did other than as asked (a direction turned), said back on the answer.
type Built =
  | { elements: Element[]; tab: (tabId: string, name: string) => Tab; notes?: string[] }
  | EditRejection;

const invalidBody = (detail: string, hint?: string): EditRejection => ({
  code: 'invalid_value',
  details: [detail],
  ...(hint ? { hint } : {}),
});

// The elements a replace writes onto an existing tab are built exactly as a new tab's are, themed included: a
// graph's tones and a template's presets are colour presets the theme resolves, and an existing tab took them
// unresolved, so a replace drew every toned node plain.
function fromGraph(graph: GraphInput, themeId: string | undefined): Built {
  const tab = (tabId: string, name: string) => buildGraphTab(tabId, name, graph, themeId);
  const { elements } = tab('graph', 'graph');
  // Drawn the other way because that crosses clearly fewer lines (graph-turn.ts): known once laid out, never again.
  const turned = graphTurnNote(graph);
  // Too dense to read at its opening zoom: says so, and how to split it (graph-overview-hint.ts).
  const notes = [turned, graphOverviewNote(graph, elements)].filter((n): n is string => n !== null);
  return { elements, tab, ...(notes.length ? { notes } : {}) };
}

function fromElements(
  raw: unknown,
  layout: 'auto' | 'preserve' | undefined,
  themeId: string | undefined,
  before: ReadonlyMap<string, Element>,
): Built {
  const kept = new Set(before.keys());
  if (!Array.isArray(raw)) return invalidBody('elements: expected an array of elements');
  // Elements the tab already holds keep their own look; only new ones take a raw element's defaults.
  const normalised = normaliseElements(raw, { kept }) as unknown[];
  for (const el of normalised) {
    // A chip's label cap holds for agent writes (docs/specs/009-elements/badge.md "The cap holds for agents").
    const issue = elementValidationIssue(el) ?? chipLabelIssue(el);
    if (issue) {
      const subject = el as { id?: unknown; type?: unknown; shape?: unknown };
      const ref = typeof subject.id === 'string' && subject.id !== '' ? subject.id : 'an element';
      return invalidResult(ref, typeof subject.type === 'string' ? subject.type : undefined, issue);
    }
    // A piece that moved to livehuddle may stay where the tab already has it, never arrive new
    // (docs/specs/009-elements/retired-elements.md "Nothing new").
    // Validated above, so the element has its id.
    const { id } = el as Element;
    const retired = kept.has(id) ? null : retiredCreateRefusal(el as Element);
    if (retired) return retiredRefusal(id, retired);
  }
  // A new Selection Mode button with no mode hands out the new default, never the retired Avatar one an absent
  // mode once meant (docs/specs/009-elements/mode-button.md).
  const valid = withNewButtonModes(normalised as Element[], kept);
  // A box narrower than its longest word or its heading is widened, the room made beside it, so no word breaks and no
  // heading wraps out of its tab (docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole").
  // An element the tab held is left at its size only as it was left: one this replace resized, relabelled or restyled
  // is fitted as a new one is (run 13's "Public subnets" boundary, sent 260 wide where its carried `md` heading needed
  // more, drew as "Public subnets (2").
  const byId = new Map(valid.map((el) => [el.id, el]));
  // A new circle crossing another is drawn see-through, as a Venn's sets are (run b02).
  const asLeft = new Set([...kept].filter((id) => leftAsItWas(byId, before, id)));
  // A new or changed angled line behind a box takes the sides that keep it clear, and its label, where another line
  // strikes it, slides along its line to a clear spot (§4.7 "A label keeps off
  // other lines", run b06); a line the tab held as it was keeps its label where it was.
  const lines = new Set(
    valid.filter((el) => el.type === 'arrow' && !asLeft.has(el.id)).map((el) => el.id),
  );
  const fitted = labelsOffLines(
    anchorsClearOfBoxes(
      seeThroughOverlaps(
        widenToLabels(valid, asLeft),
        new Set(valid.filter((el) => !kept.has(el.id)).map((el) => el.id)),
      ),
      lines,
    ),
    { only: lines },
  );
  const coerced = fitted.map((el) =>
    el.type === 'shape' ? { ...el, shape: coerceShapeKind(el.shape) } : el,
  );
  return {
    elements: buildTab('elements', 'elements', coerced, layout, themeId).elements,
    tab: (tabId, name) => buildTab(tabId, name, fitted, layout, themeId),
  };
}

const SIZING = [
  'width',
  'height',
  'label',
  'textSize',
  'textBold',
  'iconId',
  'shape',
  'padding',
] as const;
function leftAsItWas(
  elements: ReadonlyMap<string, Element>,
  before: ReadonlyMap<string, Element>,
  id: string,
): boolean {
  const now = elements.get(id) as Record<string, unknown> | undefined;
  const was = before.get(id) as Record<string, unknown> | undefined;
  return !!now && !!was && SIZING.every((k) => now[k] === was[k]);
}

function build(
  body: ReplaceBody,
  source: Source,
  themeId: string | undefined,
  // The elements the tab already holds, by id.
  before: ReadonlyMap<string, Element> = new Map(),
): Built {
  switch (source) {
    case 'graph': {
      const { graph } = body as { graph: unknown };
      const issue = graphBodyIssue(graph);
      return issue ? invalidBody(issue) : fromGraph(graph as GraphInput, themeId);
    }
    case 'mermaid': {
      const { mermaid } = body as { mermaid: unknown };
      if (typeof mermaid !== 'string') return invalidBody('mermaid: expected a string');
      const resolved = resolveGraphInput({ mermaid });
      return resolved.graph
        ? fromGraph(resolved.graph, themeId)
        : { code: 'parse_error', details: [resolved.error!] };
    }
    case 'template': {
      const { template } = body as { template: unknown };
      const kind = typeof template === 'string' ? resolveTemplate(template) : null;
      // Every catalogue template is an agent's to build since Plan mode's hidden ones left, so a kind it cannot
      // resolve is simply not a template.
      if (!kind)
        return invalidBody(
          `template=${JSON.stringify(template)}: not a template`,
          `${typeof template === 'string' ? closestTemplatesHint(template) : ''}templates: ${validTemplateKinds()}`,
        );
      const tabOf = (tabId: string, name: string) => buildTemplateTab(tabId, name, kind, themeId);
      return { elements: tabOf('template', 'template').elements, tab: tabOf };
    }
    case 'elements': {
      const { elements, layout } = body as { elements: unknown; layout?: 'auto' | 'preserve' };
      return fromElements(elements, layout, themeId, before);
    }
  }
}

function sourceOf(body: ReplaceBody): Source | EditRejection {
  const given = SOURCES.filter((source) => source in body);
  return given.length === 1
    ? given[0]!
    : invalidBody(`replace takes exactly one of ${SOURCES.join(', ')}`);
}

const isBuiltInTheme = (id: string) => getBuiltInTheme(id).id === id;

function nextTab(
  tab: Tab | null,
  built: Exclude<Built, EditRejection>,
  options: ReplaceOptions,
): Tab {
  if (!tab) {
    const made = built.tab(options.tabId, options.name);
    return {
      ...made,
      ...(options.finish ? { finish: options.finish } : {}),
      ...(options.font && tabFontOf(options.font) ? { font: options.font } : {}),
    };
  }
  return { ...tab, elements: landWorkshopArrivals(tab, built.elements, 'replace') };
}

export function applyReplace(
  tab: Tab | null,
  body: ReplaceBody,
  options: ReplaceOptions,
): ApplyOutcome {
  const log: EditLog = options.log ?? (() => {});
  const refuse = (rejection: EditRejection): ApplyOutcome => {
    log('[edit-ops] rejected', { code: rejection.code, operation: 0, op: 'replace' });
    return { errors: [rejection] };
  };
  if (tab?.locked) {
    log('[edit-ops] locked', { operation: 0, op: 'replace', scope: 'tab' });
    return refuse(tabLocked());
  }
  const source = sourceOf(body);
  if (typeof source !== 'string') return refuse(source);
  const themeId = options.themeId ?? options.theme?.id ?? tab?.theme;
  if (themeId !== undefined && !isBuiltInTheme(themeId)) log('[edit-ops] theme-fallback', {});
  const built = build(body, source, themeId, new Map(tab?.elements.map((el) => [el.id, el]) ?? []));
  if ('code' in built) return refuse(built);
  const drawn = nextTab(tab, built, options);
  // The record is the replace's alone: one it brings, or none (diagram-sources.md "Writing the record").
  const { sources: _previous, ...unsourced } = drawn;
  let next: Tab = unsourced;
  if (options.sources !== undefined) {
    const graph = source === 'graph' ? (body as { graph: GraphInput }).graph : undefined;
    const record = replaceSourcesOf(
      options.sources,
      { source, ...(graph ? { graph } : {}) },
      drawn.elements,
      options.now ?? Date.now(),
    );
    if ('code' in record) return refuse(record);
    next = { ...unsourced, sources: record };
  }
  if (!isValidTab(next)) return refuse(tabRejection(next));
  log('[edit-ops] replace', { source, elements: next.elements.length });
  const before = tab?.elements ?? [];
  const elementOps = diffToElementOps(before, next.elements);
  const kept = new Set(next.elements.map((el) => el.id));
  const had = new Set(before.map((el) => el.id));
  const createdIds = next.elements.filter((el) => !had.has(el.id)).map((el) => el.id);
  // Refs as the next tab prints them; the origin the reader of the old tab had, or the new one's.
  const naming = lineNaming(before, next.elements, contentOrigin(tab ? before : next.elements));
  return {
    tab: next,
    results: [
      ...next.elements.filter((el) => !had.has(el.id)).map((el) => addedLine(el, naming)),
      ...before.filter((el) => !kept.has(el.id)).map((el) => removedLine(el, naming)),
    ],
    elementOps,
    inverse: invertElementOps(before, elementOps),
    warnings: [],
    targets: [],
    createdIds,
    ...(built.notes ? { notes: built.notes } : {}),
  };
}
