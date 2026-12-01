// `applyReplace` (docs/specs/024-agents/blueprints/edit-operations.md "Replace"): the other changeset
// body, a whole tab from a template or raw elements, built exactly as the MCP's
// `update_document` replace and `add_tab` build it, and answered with the same outcome as operations.
// An existing tab keeps every tab field and swaps its elements (no theme repaint, EO41), and a template also brings
// the fields it lands with, its pages and writing among them (templateOntoTab); a new tab is built whole.

import type { EditRejection } from '@liveknowledge/api-schema';
import {
  buildTab,
  newKnowledgebasePageContent,
  chipLabelIssue,
  coerceShapeKind,
  contentOrigin,
  diffToElementOps,
  elementValidationIssue,
  getBuiltInTheme,
  invertElementOps,
  isValidTab,
  normaliseElements,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import {
  buildTemplateTab,
  closestTemplatesHint,
  resolveTemplate,
  templateOntoTab,
  validTemplateKinds,
} from '@liveknowledge/templates';
import { tabRejection } from './finalise';
import { invalidResult, tabLocked } from './rejections';
import { addedLine, lineNaming, removedLine } from './results';
import type { ApplyOutcome, EditLog, ReplaceBody, ReplaceOptions } from './types';

type Source = 'template' | 'elements';
const SOURCES: readonly Source[] = ['template', 'elements'];

// What one source builds: the existing tab it lands on, as it leaves it, and for a tab that does not exist yet, the
// whole tab.
type Built = { onto: (tab: Tab) => Tab; tab: (tabId: string, name: string) => Tab } | EditRejection;

const invalidBody = (detail: string, hint?: string): EditRejection => ({
  code: 'invalid_value',
  details: [detail],
  ...(hint ? { hint } : {}),
});

function fromElements(
  raw: unknown,
  layout: 'auto' | 'preserve' | undefined,
  themeId: string | undefined,
  kept: ReadonlySet<string>,
): Built {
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
  }
  const valid = normalised as Element[];
  const coerced = valid.map((el) =>
    el.type === 'shape' ? { ...el, shape: coerceShapeKind(el.shape) } : el,
  );
  return {
    onto: (tab) => ({
      ...tab,
      elements: buildTab('elements', 'elements', coerced, layout, themeId).elements,
    }),
    // A new tab is a knowledgebase page (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The continuous
    // page"): the elements sit on its one page of writing, never on a free canvas of an unchosen kind.
    tab: (tabId, name) => ({
      ...buildTab(tabId, name, valid, layout, themeId),
      templateChosen: true,
      ...newKnowledgebasePageContent(),
    }),
  };
}

function build(
  body: ReplaceBody,
  source: Source,
  themeId: string | undefined,
  // The ids the tab already holds.
  kept: ReadonlySet<string> = new Set(),
): Built {
  switch (source) {
    // The elements a replace writes onto an existing tab are built exactly as a new tab's are, themed included: a
    // template's presets are colour presets the theme resolves, and an existing tab took them unresolved.
    case 'template': {
      const { template } = body as { template: unknown };
      const kind = typeof template === 'string' ? resolveTemplate(template) : null;
      // liveknowledge hides no template from an agent, so a kind it cannot resolve is simply not a template.
      if (!kind)
        return invalidBody(
          `template=${JSON.stringify(template)}: not a template`,
          `${typeof template === 'string' ? closestTemplatesHint(template) : ''}templates: ${validTemplateKinds()}`,
        );
      return {
        onto: (tab) => templateOntoTab(tab, kind, themeId),
        tab: (tabId, name) => buildTemplateTab(tabId, name, kind, themeId),
      };
    }
    case 'elements': {
      const { elements, layout } = body as { elements: unknown; layout?: 'auto' | 'preserve' };
      return fromElements(elements, layout, themeId, kept);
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
    return options.finish ? { ...made, finish: options.finish } : made;
  }
  return built.onto(tab);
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
  const built = build(body, source, themeId, new Set(tab?.elements.map((el) => el.id) ?? []));
  if ('code' in built) return refuse(built);
  const next = nextTab(tab, built, options);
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
  };
}
