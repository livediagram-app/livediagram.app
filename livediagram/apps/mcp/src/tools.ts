// The MCP tools (docs/specs/015-api/mcp-server.md §4). Each is a thin wrapper over the api worker
// plus the shared document helpers (validate / auto-layout / renderElementsToSvg)
// — no business logic the editor doesn't already own. The calling LLM produces
// the elements; these tools validate, lay out, persist, and render. The
// shared result / auth / tab-building plumbing lives in tool-helpers.ts.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type {
  ChangesetRequest,
  DocumentResponse,
  ShareLinkResponse,
  TabResponse,
} from '@livediagram/api-schema';
import {
  buildGraphTab,
  buildTab,
  contentOrigin,
  isValidTab,
  normaliseElements,
  withNewButtonModes,
  type Element,
  type Slide,
  type Tab,
} from '@livediagram/document';
import {
  buildTemplateTab,
  withAppendedSlides,
  resolveTemplate,
  templateCatalogue,
  templateFamilyOf,
  templateTabName,
  validTemplateKinds,
  closestTemplatesHint,
  type TemplateKind,
} from '@livediagram/templates';
import {
  DEFAULT_MCP_SHARE_LEVEL,
  TRASH_RETENTION_DAYS,
  creationIntentOf,
  type LiveDoc,
  type TrashedDocument,
} from '@livediagram/api-schema';
import { createdFolderLabel } from '@liveworkspace/mcp-kit/created-folder';
import { createdTabRev } from '@liveworkspace/mcp-kit/app-view-step';
import { ApiError, apiFetch, apiJson, clientFor, reportApiFailure } from './api';
import { readDocument } from './read-document';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { refuseUnknownTab } from '@liveworkspace/mcp-kit/tab-named';
import { deleteRefusal, searchDocuments } from '@livediagram/agent-verbs';
import {
  deepLink,
  errorResult,
  loadTab,
  requireToken,
  shareUrl,
  textResult,
  type Extra,
} from './tool-helpers';
import { lintLineOf, lintReportsOf, lintTextOf } from './lint-summary';
import { carriedNote, carryGraphIcons, carryStyle } from './carry-style';
import {
  builtLint,
  nextCallNotes,
  tidiedLayout,
  tidiedNote,
  untangled,
  untangledNote,
  untangleStep,
  type UntangleStep,
} from './untangle-step';
import { withoutFindings } from '@livediagram/diagram-lint';
import { idsOf, resolveArrowEnds } from './arrow-ends';
import { elementsIssue, tabElementsIssue } from './element-values';
import { graphInputOf } from './graph-input-of';
import { packFreehandPoints } from './freehand-points';
import { searchIcons } from '@liveworkspace/icons/search';
import { imageResult } from './image-result';
import { imageIdIssue, registerImageTools } from './image-tools';
import { addOperationsFor, addToTemplateTab, getTab } from './template-elements';
import { isC4Template, linkC4LevelsOnAddTab } from './c4-level-links';
import {
  baseFor,
  changesetErrorText,
  editsBase,
  isChangesetRefusal,
  mcpOpsToEditOperations,
  mcpResultText,
  replaceBodyFrom,
  submitChangeset,
} from './changeset-client';
import { registerTool } from './tool-annotations';
import { fileAddedTab, registerTabFolderTools } from './tab-folder-tools';
import { appendTemplateDeck, deckNote, slidesForTemplateTab } from './template-deck';
import { registerArchiveTools } from './archive-tools';
import { registerStyleTool } from './style-tool';
import { registerThreadTools } from './thread-tools';
import { registerRuleTools } from './rule-tools';
import { registerViewTool, VIEW_TOOL_META } from './view-tab';
import { pickLook } from './look-picker';
import { lookIssue, resolveTabLook, type TabLook } from './tab-look';
import {
  createDocumentTab,
  mcpAddTab,
  mcpCreateDocument,
  mcpDeleteDocument,
  mcpFindDocuments,
  mcpListTemplates,
  mcpListTrash,
  mcpReadDocument,
  mcpRenameDocument,
  mcpRestoreDocument,
  mcpSearchIcons,
  mcpShareDocument,
  mcpUpdateDocument,
} from '@livediagram/agent-verbs/mcp';

// A template builds its own boxes and arrows, so a graph or Mermaid beside it has no place to go.
const TEMPLATE_OR_GRAPH =
  'Provide "template" or a "graph" / "mermaid", not both: a template builds its own boxes and arrows. Start ' +
  'from the template and change it with update_document, or give the graph alone.';

// A new tab in the finish and font of its look (docs/specs/008-canvas/finish.md); its theme is painted as it is built.
function dressed(tab: Tab, look: TabLook): Tab {
  return {
    ...tab,
    ...(look.finish ? { finish: look.finish } : {}),
    ...(look.font ? { font: look.font } : {}),
  };
}

export function registerTools(server: McpServer, env: Env): void {
  // The user's image gallery, for image elements (docs/specs/015-api/mcp-server.md §4.5b).
  registerImageTools(server, env);
  registerTool(server, env, mcpFindDocuments, async (args, extra) => {
    const token = requireToken(extra);
    // Personal + team shared libraries (docs/specs/013-workspace/team-shared-documents.md): a document filed into a
    // team leaves the personal list, so both are searched, at the index in one
    // request (@liveworkspace/agent-verbs/find `searchFiles`).
    const found = await searchDocuments(clientFor(env, token), args.query, args.limit ?? 20, {
      archived: args.archived,
    });
    const matched = found.map((d) => ({ ...d, url: deepLink(env, d.id) }));
    return textResult({ count: matched.length, documents: matched });
  });

  // The drawing tools link the interactive view (docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)").
  registerTool(
    server,
    env,
    mcpReadDocument,
    async (args, extra) => readDocument(env, requireToken(extra as Extra), args),
    VIEW_TOOL_META,
  );

  registerTool(server, env, mcpListTemplates, async (_args, extra) => {
    requireToken(extra);
    return textResult(templateCatalogue());
  });

  // The icon catalogue is bundled, so a search needs no api call (docs/specs/015-api/mcp-server.md §4.5a).
  registerTool(server, env, mcpSearchIcons, async (args, extra) => {
    requireToken(extra);
    return textResult(searchIcons(args.query, args.limit ?? 20));
  });

  registerTool(
    server,
    env,
    mcpCreateDocument,
    async (args, extra) => {
      const token = requireToken(extra);
      // An imageId names a picture in the caller's gallery (docs/specs/009-elements/images.md "Agents").
      const imageIssue = await imageIdIssue(env, token, args);
      if (imageIssue) return errorResult(imageIssue);
      // Accept either `tabs` (preferred) or a single `tab` alias, checked here against the tab shape.
      const single =
        args.tabs || args.tab === undefined ? null : createDocumentTab.safeParse(args.tab);
      if (single && !single.success)
        return errorResult(
          `"tab": ${single.error.issues.map((i) => `${i.path.join('.') || 'tab'}: ${i.message}`).join('; ')}. ` +
            'Pass "tabs": [{ name, graph | mermaid | elements | template }].',
        );
      const inputTabs = args.tabs ?? (single ? [single.data] : undefined);
      if (!inputTabs || inputTabs.length === 0) {
        return errorResult(
          'Provide "tabs": an array of tabs, each { name, graph | mermaid | elements | template }. Example: ' +
            '"tabs": [{ "name": "Overview", "graph": { "nodes": [{ "id": "a", "label": "Web" }], "edges": [] } }].',
        );
      }
      // The look (docs/specs/011-theme/style-guide.md): what the call names, else the server's pick from every tab.
      const asked = {
        ...(args.style !== undefined ? { style: args.style } : {}),
        ...(args.theme !== undefined ? { theme: args.theme } : {}),
        ...(args.finish !== undefined ? { finish: args.finish } : {}),
        ...(args.font !== undefined ? { font: args.font } : {}),
      };
      const lookProblem = lookIssue(asked);
      if (lookProblem) return errorResult(lookProblem);
      // Each tab's graph or Mermaid, resolved once: read by the picker, then built.
      const graphInputs = inputTabs.map((t) => (t.template ? null : graphInputOf(t)));
      const drawnTabs = inputTabs.filter((t) => !t.template);
      // A theme every drawn tab names is the call's own.
      const tabThemes = drawnTabs.every((t) => t.theme) ? drawnTabs[0]?.theme : undefined;
      const look = resolveTabLook(
        tabThemes && asked.theme === undefined ? { ...asked, theme: tabThemes } : asked,
        drawnTabs.length
          ? () =>
              pickLook(
                args.name,
                inputTabs.map((t, i) => ({
                  ...(t.name ? { name: t.name } : {}),
                  graph: graphInputs[i]?.graph ?? null,
                  ...(t.mermaid ? { mermaid: t.mermaid } : {}),
                  ...(t.elements ? { elements: t.elements } : {}),
                  template: t.template ?? null,
                })),
              )
          : null,
      );
      // A template keeps its own design unless the call names a look (docs/specs/011-theme/style-guide.md).
      const templateLook = resolveTabLook(asked, null);
      const tabs: Tab[] = [];
      // What a graph tab could not keep of what it asked (a Mermaid subgraph nested in another), said back.
      const graphNotes: string[] = [];
      // The template the first tab is made from, for the creation intent.
      let firstTemplate: TemplateKind | null = null;
      // The tabs a template made, whose colours are its own.
      const templateTabIds = new Set<string>();
      // Elements given beside a template, added to its tab once the document exists.
      const withTemplate: { tab: Tab; operations: unknown[] }[] = [];
      // A presented template's slides, in tab order: the new document's deck (presentation-mode.md "Decks a
      // template seeds").
      const slides: Slide[] = [];
      // Graph tabs, and whether their layout was already untangled or tidied, for the next-call notes.
      const graphTabs = new Map<string, boolean>();
      for (const [index, given] of inputTabs.entries()) {
        const tabId = crypto.randomUUID();
        // An unnamed tab is named after its template, as the editor names one (templateTabName), else "Tab n".
        const templateKind = given.template ? resolveTemplate(given.template) : null;
        const t = {
          ...given,
          name: given.name ?? (templateKind && templateTabName(templateKind)) ?? `Tab ${index + 1}`,
        };
        // Template tab (docs/specs/015-api/mcp-server.md §4.5): materialise the curated scaffold
        // instead of expecting elements.
        if (t.template) {
          const kind = resolveTemplate(t.template);
          if (!kind) {
            return errorResult(
              `Unknown template "${t.template}" in tab "${t.name}". ${closestTemplatesHint(t.template)}` +
                `Valid kinds: ${validTemplateKinds()}.`,
            );
          }
          // A template builds its own boxes and arrows: a graph beside it was dropped without a word.
          if (t.graph || t.mermaid) return errorResult(`Tab "${t.name}": ${TEMPLATE_OR_GRAPH}`);
          if (tabs.length === 0) firstTemplate = kind;
          const built = dressed(
            buildTemplateTab(tabId, t.name, kind, t.theme ?? templateLook.theme),
            templateLook,
          );
          if (t.elements?.length) {
            const added = addOperationsFor(t.elements, built);
            if ('error' in added) return errorResult(`Tab "${t.name}": ${added.error}`);
            withTemplate.push({ tab: built, operations: added.operations });
          }
          tabs.push(built);
          templateTabIds.add(tabId);
          const seeded = slidesForTemplateTab(kind, built);
          if (seeded.length) graphNotes.push(deckNote(seeded.length, built.name));
          slides.push(...seeded);
          continue;
        }
        // Graph-first (docs/specs/015-api/mcp-server.md §4.7): the server builds + lays out the boxes
        // and arrows from a node/edge graph, or the same graph as Mermaid.
        const input = graphInputs[index]!;
        if (input.error) return errorResult(`Tab "${t.name}": ${input.error}`);
        for (const note of input.notes ?? []) graphNotes.push(`Tab "${t.name}": ${note}`);
        if (input.graph) {
          const theme = t.theme ?? look.theme;
          let built = buildGraphTab(tabId, t.name, input.graph, theme);
          // Crossings over the limit: the clearly better layout instead (mcp-server.md §4.3).
          const better = untangled(input.graph, args.tidy, () => builtLint(built));
          if (better) {
            built = buildGraphTab(tabId, t.name, better.input, theme);
            graphNotes.push(untangledNote(t.name, better));
          }
          graphTabs.set(tabId, better !== null || args.tidy === true);
          tabs.push(dressed(built, look));
          continue;
        }
        const drawn = packFreehandPoints(t.elements ?? []);
        if ('error' in drawn) return errorResult(`Tab "${t.name}": ${drawn.error}`);
        const valueIssue = elementsIssue(drawn.elements);
        if (valueIssue) return errorResult(`Tab "${t.name}": ${valueIssue}`);
        const ended = resolveArrowEnds(drawn.elements, idsOf(drawn.elements));
        if ('error' in ended) return errorResult(`Tab "${t.name}": ${ended.error}`);
        const finished = withNewButtonModes(normaliseElements(ended.elements) as Element[]);
        const candidate: unknown = { id: tabId, name: t.name, elements: finished };
        // What is wrong, named, before the general shape of an element.
        const shapeIssue = t.elements ? tabElementsIssue(finished) : null;
        if (shapeIssue) return errorResult(`Tab "${t.name}": ${shapeIssue}`);
        if (!t.elements || !isValidTab(candidate)) {
          return errorResult(
            `Invalid elements in tab "${t.name}". Provide "elements" (or a "template" kind ` +
              'from list_templates). Check the livediagram://schema/elements resource: every ' +
              'element needs id/type/x/y/width/height (arrows need from/to), and arrays must ' +
              'be well-formed.',
          );
        }
        let layout = args.layout;
        if (args.tidy) {
          const tidied = tidiedLayout(candidate.elements, layout);
          if (tidied.layout !== layout)
            graphNotes.push(tidiedNote(t.name, tidied.before, tidied.after));
          layout = tidied.layout;
        }
        tabs.push(
          dressed(buildTab(tabId, t.name, candidate.elements, layout, t.theme ?? look.theme), look),
        );
      }
      const id = crypto.randomUUID();
      // Tag the document as made by AI (docs/specs/013-workspace/folders.md): the Explorer's Made by AI
      // filter and badge read source != null, wherever the document is filed.
      // The creation intent (docs/specs/013-workspace/default-folders.md): with no folder named, the
      // server files the document in the user's default folder for it, when they have one.
      const intent = creationIntentOf(tabs[0], templateFamilyOf(firstTemplate));
      const { document: created } = await apiJson<{ document?: LiveDoc }>(
        env,
        token,
        '/documents',
        {
          method: 'POST',
          // markUsed only when the model gave one: absent, the making counts (the api's default).
          body: JSON.stringify({
            id,
            name: args.name,
            tabs,
            source: 'mcp',
            intent,
            ...(slides.length ? { presentation: withAppendedSlides(null, slides) } : {}),
            ...(args.markUsed !== undefined ? { markUsed: args.markUsed } : {}),
          }),
        },
      );
      // The elements given beside a template go onto its tab as update_document's add ops would
      // (docs/specs/015-api/mcp-server.md §4.3), so they land beside the scaffold rather than being dropped.
      let shown: Tab = tabs[0]!;
      for (const { tab, operations } of withTemplate) {
        const stored = await getTab(env, token, id, tab.id);
        try {
          await addToTemplateTab(env, token, id, tab.id, stored, operations);
        } catch (err) {
          if (isChangesetRefusal(err))
            return errorResult(
              `The document was made (${id}), but its elements for tab "${tab.name}" were refused: ${changesetErrorText(err)}`,
            );
          throw err;
        }
        if (tab.id === shown.id) shown = await getTab(env, token, id, tab.id);
      }
      const tabIds = tabs.map((t) => t.id);
      // A template's colours are its design, not the agent's doing (diagram-lint.md "Where it runs"): its tabs' lint
      // names none.
      const reports = (await lintReportsOf(env, token, id, tabIds)).map((r, i) =>
        r && templateTabIds.has(tabIds[i]!) ? withoutFindings(r, 'colour-on-themed') : r,
      );
      const lint = reports.map(lintLineOf);
      tabs.forEach((tab, i) => {
        if (templateTabIds.has(tab.id)) return;
        graphNotes.push(
          ...nextCallNotes(reports[i] ?? null, {
            documentId: id,
            tabId: tab.id,
            tabName: tab.name,
            graph: graphTabs.has(tab.id),
            tidied: graphTabs.get(tab.id) === true,
          }),
        );
      });
      return imageResult(
        {
          id,
          documentId: id,
          name: args.name,
          tabCount: tabs.length,
          tabIds,
          ...(await createdTabRev(shown, () => getTab(env, token, id, shown.id))),
          folder: await createdFolderLabel(clientFor(env, token), created, 'create_document'),
          url: deepLink(env, id),
          lint,
          ...(look.line ? { look: look.line } : {}),
          ...(graphNotes.length ? { notes: graphNotes } : {}),
        },
        shown,
        { env, token },
        reports.map(lintTextOf),
      );
    },
    VIEW_TOOL_META,
  );

  registerTool(
    server,
    env,
    mcpAddTab,
    async (args, extra) => {
      const token = requireToken(extra);
      // An imageId names a picture in the caller's gallery (docs/specs/009-elements/images.md "Agents").
      const imageIssue = await imageIdIssue(env, token, args);
      if (imageIssue) return errorResult(imageIssue);
      const tabId = crypto.randomUUID();
      // Template tab (docs/specs/015-api/mcp-server.md §4.5): resolved up front so an unknown kind
      // fails before any network round trip.
      if (args.template && !resolveTemplate(args.template)) {
        return errorResult(
          `Unknown template "${args.template}". ${closestTemplatesHint(args.template)}Valid kinds: ${validTemplateKinds()}.`,
        );
      }
      const asked = {
        ...(args.style !== undefined ? { style: args.style } : {}),
        ...(args.theme !== undefined ? { theme: args.theme } : {}),
        ...(args.finish !== undefined ? { finish: args.finish } : {}),
        ...(args.font !== undefined ? { font: args.font } : {}),
      };
      const lookProblem = lookIssue(asked);
      if (lookProblem) return errorResult(lookProblem);
      const input = graphInputOf(args);
      if (input.error) return errorResult(input.error);
      if (args.template && input.graph) return errorResult(TEMPLATE_OR_GRAPH);
      if (!args.template && !input.graph && !args.elements) {
        return errorResult(
          'Invalid input. Provide a "graph" (nodes + edges), "mermaid", "elements", or a "template" kind ' +
            'from list_templates. Check the livediagram://schema/elements resource.',
        );
      }
      const drawn = args.elements ? packFreehandPoints(args.elements) : null;
      if (drawn && 'error' in drawn) return errorResult(drawn.error);
      const given = drawn?.elements;
      const valueIssue = given ? elementsIssue(given) : null;
      if (valueIssue) return errorResult(valueIssue);
      // Beside a template, an arrow may pin to one of its elements: the ends are checked against the tab it built.
      const ended = given && !args.template ? resolveArrowEnds(given, idsOf(given)) : null;
      if (ended && 'error' in ended) return errorResult(ended.error);
      // Crossings over the limit, or `tidy`: the clearly better layout instead (mcp-server.md §4.3).
      const tangle = untangleStep(input.graph, ended ? ended.elements : null, args, args.name);
      // The document's look (docs/specs/011-theme/style-guide.md): the theme, finish and font its first tab has set,
      // so the new tab matches the others; only a document with none of them set has the look picked from the new tab.
      let existing: Pick<Tab, 'theme' | 'finish' | 'font'> | undefined;
      try {
        existing = (await loadTab(env, token, args.documentId))?.tab;
      } catch {
        /* the api keeps its default */
      }
      const inherited = {
        ...(existing?.theme ? { theme: existing.theme } : {}),
        ...(existing?.finish ? { finish: existing.finish } : {}),
        ...(existing?.font ? { font: existing.font } : {}),
      };
      const named = asked.style !== undefined && asked.style !== 'auto';
      const look = resolveTabLook(
        named || Object.keys(inherited).length === 0 ? asked : { ...inherited, ...asked },
        args.template || (!named && Object.keys(inherited).length > 0)
          ? null
          : () =>
              pickLook(undefined, [
                {
                  name: args.name,
                  graph: input.graph ?? null,
                  ...(args.mermaid ? { mermaid: args.mermaid } : {}),
                  ...(args.elements ? { elements: args.elements } : {}),
                },
              ]),
      );
      // One changeset that creates the tab, so anyone with the document open sees it arrive
      // (docs/specs/015-api/mcp-server.md §4.3a).
      let answer;
      try {
        answer = await submitChangeset(env, token, args.documentId, tabId, {
          replace: replaceBodyFrom({
            ...(tangle.graph ? { graph: tangle.graph } : {}),
            ...(args.template ? { template: args.template } : {}),
            ...(ended ? { elements: ended.elements } : {}),
            ...(tangle.layout ? { layout: tangle.layout } : {}),
            ...(look.theme ? { theme: look.theme } : {}),
            ...(look.finish ? { finish: look.finish } : {}),
            ...(look.font ? { font: look.font } : {}),
            name: args.name,
          }),
        });
      } catch (err) {
        if (isChangesetRefusal(err)) return errorResult(changesetErrorText(err));
        throw err;
      }
      // Elements given beside a template are added to the tab it built, as update_document's add ops would.
      if (args.template && args.elements?.length) {
        const built = await getTab(env, token, args.documentId, tabId);
        const added = addOperationsFor(args.elements, built);
        if ('error' in added)
          return errorResult(`The tab was made, but its elements: ${added.error}`);
        try {
          answer = await addToTemplateTab(
            env,
            token,
            args.documentId,
            tabId,
            built,
            added.operations,
          );
        } catch (err) {
          if (isChangesetRefusal(err))
            return errorResult(
              `The tab was made, but its elements were refused: ${changesetErrorText(err)}`,
            );
          throw err;
        }
      }
      // A C4 level links to the levels already in the document, as the editor's template flow does
      // (docs/specs/008-canvas/canvas-and-palette.md "Templates"), before the tab is read for the result.
      const kind = args.template ? resolveTemplate(args.template) : null;
      const linkedNote = isC4Template(kind)
        ? await linkC4LevelsOnAddTab(env, token, args.documentId, tabId)
        : null;
      // The result PNG: the tab as stored, read once more (CS36).
      const { tab } = await apiJson<TabResponse>(
        env,
        token,
        `/documents/${encodeURIComponent(args.documentId)}/tabs/${encodeURIComponent(tabId)}`,
      );
      // A presented template's slides go on after the deck's own (docs/specs/015-api/mcp-server.md §4.3a).
      const deck = kind ? await appendTemplateDeck(env, token, args.documentId, kind, tab) : null;
      const notes = [
        ...(input.notes ?? []),
        ...tangle.notes,
        ...(linkedNote ? [linkedNote] : []),
        ...(deck ? [deck] : []),
        ...(args.template
          ? []
          : nextCallNotes(answer.lint, {
              documentId: args.documentId,
              tabId,
              tabName: tab.name,
              graph: tangle.graph !== undefined,
              tidied: tangle.tidied,
            })),
      ];
      // A tab folder files the new tab (docs/specs/006-document/tab-folders.md "Agents").
      const filed = await fileAddedTab(env, token, args.documentId, tabId, args.folder);
      return imageResult(
        {
          documentId: args.documentId,
          tabId,
          name: tab.name,
          ...(filed.folder ? { folder: filed.folder } : {}),
          url: deepLink(env, args.documentId),
          changesetId: answer.changeset?.id ?? null,
          rev: tab.rev,
          text: [mcpResultText(answer.text), filed.refused].filter(Boolean).join('\n'),
          lint: lintLineOf(answer.lint),
          ...(look.line ? { look: look.line } : {}),
          ...(notes.length ? { notes } : {}),
        },
        tab,
        { env, token },
        [lintTextOf(answer.lint)],
      );
    },
    VIEW_TOOL_META,
  );

  registerTool(
    server,
    env,
    mcpUpdateDocument,
    async (args, extra) => {
      const token = requireToken(extra);
      // An imageId names a picture in the caller's gallery (docs/specs/009-elements/images.md "Agents").
      const imageIssue = await imageIdIssue(env, token, args);
      if (imageIssue) return errorResult(imageIssue);
      const loaded = await loadTab(env, token, args.documentId, args.tabId);
      if (!loaded) return errorResult('That document has no tabs.');
      const { tab } = loaded;
      const tabId = tab.id;
      // Both modes are one changeset (docs/specs/015-api/mcp-server.md §4.4): applied, laid out and
      // relayed by the api, kept through anyone's next save. ops mode is based on what the model
      // read, so nothing a person saved in between is overwritten.
      let body: ChangesetRequest;
      let graphNotes: string[] | undefined;
      let tangle: UntangleStep | null = null;
      if (args.mode === 'replace') {
        const input = graphInputOf(args);
        if (input.error) return errorResult(input.error);
        graphNotes = input.notes;
        if (!input.graph && !args.elements) {
          return errorResult('replace mode requires "graph", "mermaid" or "elements".');
        } else {
          const drawn = args.elements ? packFreehandPoints(args.elements) : null;
          if (drawn && 'error' in drawn) return errorResult(drawn.error);
          const given = drawn?.elements;
          const valueIssue = given ? elementsIssue(given) : null;
          if (valueIssue) return errorResult(valueIssue);
          // The new elements are the whole tab, so an arrow end may name only them.
          const ended = given ? resolveArrowEnds(given, idsOf(given)) : null;
          if (ended && 'error' in ended) return errorResult(ended.error);
          // A rebuild keeps the styling a person gave the old elements (mcp-server.md §4.4).
          const kept = input.graph
            ? carryGraphIcons(input.graph, tab.elements)
            : ended
              ? carryStyle(ended.elements, tab.elements)
              : null;
          const graph = kept && 'graph' in kept ? kept.graph : input.graph;
          const elements = kept && 'elements' in kept ? kept.elements : ended?.elements;
          tangle = untangleStep(graph, !graph && elements ? elements : null, args, tab.name);
          graphNotes = [
            ...(graphNotes ?? []),
            ...(kept?.carried ? [carriedNote(kept.carried)] : []),
            ...tangle.notes,
          ];
          body = {
            replace: replaceBodyFrom({
              ...(tangle.graph ? { graph: tangle.graph } : {}),
              ...(!graph && elements ? { elements } : {}),
              ...(!input.graph && tangle.layout ? { layout: tangle.layout } : {}),
            }),
          };
        }
      } else if (args.edits !== undefined) {
        if (args.ops) return errorResult('ops mode takes "ops" or "edits", not both.');
        // Edit operations as text, parsed and applied by the api (docs/specs/015-api/mcp-server.md §4.4 "Edits").
        body = { operations: args.edits, base: editsBase(tab, args.rev) };
      } else {
        if (!args.ops) return errorResult('ops mode requires "ops" or "edits".');
        const operations = mcpOpsToEditOperations(args.ops, tab);
        if (typeof operations === 'string') return errorResult(operations);
        body = { operations, base: baseFor(args.ops, tab, args.rev) };
      }
      let answer;
      try {
        answer = await submitChangeset(env, token, args.documentId, tabId, body);
      } catch (err) {
        if (isChangesetRefusal(err)) return errorResult(changesetErrorText(err));
        throw err;
      }
      const { tab: next } = await apiJson<TabResponse>(
        env,
        token,
        `/documents/${encodeURIComponent(args.documentId)}/tabs/${encodeURIComponent(tabId)}`,
      );
      // An edit that changed nothing records no changeset and so carries no lint: the tab's own lint is read instead, so
      // the answer still says what is wrong with it rather than "lint unavailable".
      const lint =
        answer.lint ??
        (answer.changeset ? null : (await lintReportsOf(env, token, args.documentId, [tabId]))[0]!);
      const nextCalls = nextCallNotes(lint, {
        documentId: args.documentId,
        tabId,
        tabName: next.name,
        graph: tangle?.graph !== undefined,
        tidied: tangle?.tidied ?? false,
      });
      if (nextCalls.length) graphNotes = [...(graphNotes ?? []), ...nextCalls];
      return imageResult(
        {
          id: args.documentId,
          documentId: args.documentId,
          tabId,
          url: deepLink(env, args.documentId),
          changesetId: answer.changeset?.id ?? null,
          rev: next.rev,
          text: mcpResultText(answer.text, contentOrigin(tab.elements)),
          lint: lintLineOf(lint),
          ...(graphNotes?.length ? { notes: graphNotes } : {}),
        },
        next,
        { env, token },
        [lintTextOf(lint)],
      );
    },
    VIEW_TOOL_META,
  );

  // Restyle an existing tab (docs/specs/015-api/mcp-server.md §4.9f).
  registerStyleTool(server, env);

  registerTool(server, env, mcpShareDocument, async (args, extra) => {
    const token = requireToken(extra);
    // Default to Participant (docs/specs/013-workspace/share-roles.md): people take part without reshaping the
    // board, and an automated share never silently grants edit. The api's own default is edit, so the role is
    // always sent.
    const role = args.role ?? DEFAULT_MCP_SHARE_LEVEL;
    const { link, signIn } = await apiJson<
      ShareLinkResponse & { signIn?: { requireAccount: boolean; domains: string[] } }
    >(env, token, `/documents/${encodeURIComponent(args.documentId)}/share`, {
      method: 'POST',
      body: JSON.stringify({
        role,
        expiry: args.expiry ?? 'never',
        // The item's sign-in rule, set before the link (only when asked: omitted leaves it as it is).
        ...(args.requireSignIn !== undefined ? { requireSignIn: args.requireSignIn } : {}),
        ...(args.domains !== undefined ? { domains: args.domains } : {}),
      }),
    });
    return textResult({
      url: shareUrl(env, link.code),
      role: link.role,
      expiresAt: link.expiresAt,
      ...(signIn ? { signIn } : {}),
      documentUrl: deepLink(env, args.documentId),
    });
  });

  registerTool(server, env, mcpRenameDocument, async (args, extra) => {
    const token = requireToken(extra);
    if (args.tabId) {
      // The tab name route: the name only, relayed to anyone with the document open
      // (docs/specs/024-agents/agent-changesets.md "Whole-tab saves and tab renames").
      let renamed: { tab: { name: string } };
      try {
        renamed = await apiJson<{ tab: { name: string } }>(
          env,
          token,
          `/documents/${encodeURIComponent(args.documentId)}/tabs/${encodeURIComponent(args.tabId)}/name`,
          { method: 'PUT', body: JSON.stringify({ name: args.name }) },
        );
      } catch (err) {
        // The route answers a bare 404 for a tab the document does not hold, which read as "no such document".
        if (err instanceof ApiError && err.status === 404)
          await refuseUnknownTab(
            async () =>
              (
                await apiJson<DocumentResponse>(
                  env,
                  token,
                  `/documents/${encodeURIComponent(args.documentId)}`,
                )
              ).document.tabs,
            args.tabId,
            'document',
          );
        throw err;
      }
      return textResult({ renamed: 'tab', tabId: args.tabId, name: renamed.tab.name });
    }
    const { document: liveDoc } = await apiJson<DocumentResponse>(
      env,
      token,
      `/documents/${encodeURIComponent(args.documentId)}`,
      { method: 'PUT', body: JSON.stringify({ name: args.name }) },
    );
    return textResult({
      renamed: 'document',
      id: liveDoc.id,
      name: liveDoc.name,
      url: deepLink(env, liveDoc.id),
    });
  });

  registerTabFolderTools(server, env);

  registerTool(server, env, mcpDeleteDocument, async (args, extra) => {
    const token = requireToken(extra);
    // A whole document only ever goes to the Trash (docs/specs/013-workspace/trash.md):
    // a permanent delete is the REST API's, never an AI tool's. A tab has no Trash.
    const path = args.tabId
      ? `/documents/${encodeURIComponent(args.documentId)}/tabs/${encodeURIComponent(args.tabId)}`
      : `/documents/${encodeURIComponent(args.documentId)}`;
    // DELETE returns 204 with no body, so use apiFetch (apiJson would choke
    // parsing an empty response) and surface a clear message on failure.
    const res = await apiFetch(env, token, path, { method: 'DELETE' });
    if (!res.ok) {
      // A 5xx is a real failure worth surfacing on the Exceptions dashboard;
      // a 4xx (bad id, last tab) is model-correctable and not reported.
      if (res.status >= 500) reportApiFailure(env, `Http${res.status}`);
      return errorResult(
        `Could not delete (${res.status}). ${deleteRefusal(res.status, Boolean(args.tabId))}`,
      );
    }
    return textResult(
      args.tabId
        ? { deleted: 'tab', documentId: args.documentId, tabId: args.tabId }
        : {
            deleted: 'document',
            documentId: args.documentId,
            trashed: true,
            restorableForDays: TRASH_RETENTION_DAYS,
          },
    );
  });

  // The Trash (docs/specs/013-workspace/trash.md, docs/specs/015-api/mcp-server.md §4.9):
  // what delete_document put there, and the way back. Same authorisation as
  // GET /api/trash and POST /api/trash/<id>/restore: the user's personal Trash
  // and every team Trash they have joined.
  registerTool(server, env, mcpListTrash, async (_args, extra) => {
    const token = requireToken(extra);
    const { trash } = await apiJson<{ trash?: TrashedDocument[] }>(env, token, '/trash');
    return textResult({
      trash: (trash ?? []).map((t) => ({
        id: t.id,
        name: t.name,
        library: t.teamName ?? (t.teamId ? 'team' : 'personal'),
        reason: t.reason,
        deletedAt: new Date(t.trashedAt).toISOString(),
        purgeAt: new Date(t.purgeAt).toISOString(),
      })),
    });
  });

  // Archived (docs/specs/015-api/mcp-server.md "Archived"): archive_document and unarchive_document.
  registerArchiveTools(server, env);

  registerTool(server, env, mcpRestoreDocument, async (args, extra) => {
    const token = requireToken(extra);
    try {
      const { document: liveDoc } = await apiJson<{
        document?: { id: string; name: string } | null;
      }>(env, token, `/trash/${encodeURIComponent(args.documentId)}/restore`, { method: 'POST' });
      return textResult({
        restored: 'document',
        id: liveDoc?.id ?? args.documentId,
        name: liveDoc?.name ?? null,
        url: deepLink(env, liveDoc?.id ?? args.documentId),
      });
    } catch (err) {
      // Live, not in the Trash: nothing was restored, and the model hears so rather than "restored".
      if (err instanceof ApiError && err.status === 409) {
        return errorResult(
          'That document is not in the Trash, so nothing was restored: it is already live.',
        );
      }
      // Not in the Trash, or not the user's to restore: model-correctable.
      if (err instanceof ApiError && err.status === 404) {
        return errorResult(
          'That document is not in the Trash, or is not yours to restore. Check the id with list_trash.',
        );
      }
      throw err;
    }
  });

  // Comment threads (docs/specs/015-api/mcp-server.md "Comment threads"): list_threads and change_threads.
  registerThreadTools(server, env);

  // Automations rules (docs/specs/013-workspace/automations.md "Agents"): list_rules and change_rules.
  registerRuleTools(server, env);

  // The interactive view's own call.
  registerViewTool(server, env);
}
