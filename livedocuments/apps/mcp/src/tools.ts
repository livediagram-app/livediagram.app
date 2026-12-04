// The MCP tools (docs/specs/015-api/mcp-server.md §4). Each is a thin wrapper over the api worker
// plus the shared document helpers (validate / auto-layout / renderElementsToSvg)
// — no business logic the editor doesn't already own. The calling LLM produces
// the elements; these tools validate, lay out, persist, and render. The
// shared result / auth / tab-building plumbing lives in tool-helpers.ts.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DocumentResponse, ShareLinkResponse } from '@livedocuments/api-schema';
import {
  buildTab,
  isValidTab,
  normaliseElements,
  withTabPageDesign,
  type Tab,
  FONTS,
  STYLE_RECIPES,
  pickStyleRecipe,
  withArticlesInFont,
  withRecipeSlides,
  type StyleRecipe,
} from '@livedocuments/document';
import { readTabDesign, tabDesignFor } from '@livedocuments/edit-operations';
import {
  buildTemplateTabs,
  templateTabName,
  resolveTemplate,
  templateCatalogue,
  validTemplateKinds,
  closestTemplatesHint,
} from '@livedocuments/templates';
import {
  DEFAULT_MCP_SHARE_LEVEL,
  restorableDaysOf,
  CREATION_INTENT,
  type LiveDoc,
  type TrashedDocument,
} from '@livedocuments/api-schema';
import { createdFolderLabel } from '@liveworkspace/mcp-kit/created-folder';
import { createdTabRev } from '@liveworkspace/mcp-kit/app-view-step';
import { ApiError, apiFetch, apiJson, clientFor, reportApiFailure } from './api';
import { readDocument } from './read-document';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { refuseUnknownTab } from '@liveworkspace/mcp-kit/tab-named';
import {
  deleteRefusal,
  savedDesigns,
  searchDocuments,
  withSavedDesigns,
} from '@livedocuments/agent-verbs';
import {
  deepLink,
  errorResult,
  requireToken,
  shareUrl,
  textResult,
  type Extra,
} from './tool-helpers';
import { lintLineOf, lintReportsOf, lintTextOf } from './lint-summary';
import { idsOf, resolveArrowEnds } from './arrow-ends';
import { elementsIssue, tabElementsIssue } from './element-values';
import { packFreehandPoints } from './freehand-points';
import { searchIcons } from '@liveworkspace/icons/search';
import { imageResult } from './image-result';
import { addOperationsFor, addToTemplateTab, getTab } from './template-elements';
import { imageIdIssue, registerImageTools } from './image-tools';
import { changesetErrorText, isChangesetRefusal } from './changeset-client';
import { registerTool } from './tool-annotations';
import { registerTabFolderTools } from './tab-folder-tools';
import { registerArchiveTools } from './archive-tools';
import { registerThreadTools } from './thread-tools';
import { registerRuleTools } from './rule-tools';
import { registerVersionTools } from './version-tools';
import { registerPagesTools } from './pages-tools';
import {
  createDocumentTab,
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
} from '@livedocuments/agent-verbs/mcp';
import { registerTabTools } from './tab-tools';
import { registerViewTool, VIEW_TOOL_META } from './view-tab';

export function registerTools(server: McpServer, env: Env): void {
  registerPagesTools(server, env);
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

  registerTool(
    server,
    env,
    mcpReadDocument,
    async (args, extra) => readDocument(env, requireToken(extra as Extra), args),
    VIEW_TOOL_META,
  );

  registerTool(server, env, mcpListTemplates, async (_args, extra) => {
    const token = requireToken(extra);
    // The Page Designs saved to the caller's Library (docs/specs/011-theme/page-designs.md "Agents"); the
    // templates stand without them when the Library can't be read.
    const saved = await savedDesigns(clientFor(env, token)).catch(() => []);
    return textResult({
      ...templateCatalogue(),
      ...(saved.length
        ? {
            savedDesigns: saved.map((d) => ({
              id: d.id,
              title: d.title,
              whose: d.scope === 'personal' ? 'My Work' : (d.team ?? 'a team'),
            })),
          }
        : {}),
    });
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
            'Pass "tabs": [{ name, elements | template }].',
        );
      const inputTabs = args.tabs ?? (single ? [single.data] : undefined);
      if (!inputTabs || inputTabs.length === 0) {
        return errorResult('Provide "tabs": an array of { name, elements } (or a single "tab").');
      }
      // A whole look (docs/specs/011-theme/style-guide.md "Agents"): a recipe, or "auto" for the document's words;
      // what is named beside it wins.
      let recipe: StyleRecipe | undefined;
      if (args.style !== undefined) {
        recipe =
          args.style === 'auto'
            ? (pickStyleRecipe(`${args.name} ${JSON.stringify(inputTabs)}`) ?? STYLE_RECIPES[0])
            : STYLE_RECIPES.find((r) => r.id === args.style);
        if (!recipe)
          return errorResult(
            `"style": unknown "${args.style}". Use "auto" or one of: ${STYLE_RECIPES.map((r) => r.id).join(', ')}.`,
          );
      }
      if (args.font !== undefined && !FONTS.some((f) => f.id === args.font))
        return errorResult(
          `"font": unknown "${args.font}". One of: ${FONTS.map((f) => f.id).join(', ')}.`,
        );
      const docTheme = args.theme ?? recipe?.theme;
      const docFinish = args.finish ?? recipe?.finish;
      const docFont = args.font ?? recipe?.font;
      const docDesign =
        args.design !== undefined
          ? args.design
          : recipe && recipe.design !== 'none'
            ? recipe.design
            : undefined;
      const tabs: Tab[] = [];
      // Elements given beside a template, added to its first tab once the document exists.
      const withTemplate: { tab: Tab; operations: unknown[] }[] = [];
      for (const [index, given] of inputTabs.entries()) {
        const tabId = crypto.randomUUID();
        // A template tab's name follows the templates' rule; any other unnamed tab is "Tab n".
        const kindOf = given.template ? resolveTemplate(given.template) : null;
        const t = {
          ...given,
          name: kindOf ? templateTabName(given.name, kindOf) : (given.name ?? `Tab ${index + 1}`),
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
          const built = buildTemplateTabs(
            { id: tabId, name: t.name },
            kind,
            () => crypto.randomUUID(),
            t.theme ?? docTheme,
          );
          if (t.elements?.length && built[0]) {
            const added = addOperationsFor(t.elements, built[0]);
            if ('error' in added) return errorResult(`Tab "${t.name}": ${added.error}`);
            withTemplate.push({ tab: built[0], operations: added.operations });
          }
          tabs.push(...built);
          continue;
        }
        const drawn = packFreehandPoints(t.elements ?? []);
        if ('error' in drawn) return errorResult(`Tab "${t.name}": ${drawn.error}`);
        const valueIssue = elementsIssue(drawn.elements);
        if (valueIssue) return errorResult(`Tab "${t.name}": ${valueIssue}`);
        const ended = resolveArrowEnds(drawn.elements, idsOf(drawn.elements));
        if ('error' in ended) return errorResult(`Tab "${t.name}": ${ended.error}`);
        const finished = normaliseElements(ended.elements);
        const candidate: unknown = { id: tabId, name: t.name, elements: finished };
        // What is wrong, named, before the general shape of an element.
        const shapeIssue = t.elements ? tabElementsIssue(finished) : null;
        if (shapeIssue) return errorResult(`Tab "${t.name}": ${shapeIssue}`);
        if (!t.elements || !isValidTab(candidate)) {
          return errorResult(
            `Invalid elements in tab "${t.name}". Provide "elements" (or a "template" kind ` +
              'from list_templates). Check the livedocuments://schema/elements resource: every ' +
              'element needs id/type/x/y/width/height (arrows need from/to), and arrays must ' +
              'be well-formed.',
          );
        }
        tabs.push(buildTab(tabId, t.name, candidate.elements, args.layout, t.theme ?? docTheme));
      }
      // The finish asked for (docs/specs/008-canvas/finish.md) is every new tab's.
      if (docFinish) for (const t of tabs) t.finish = docFinish;
      // The typeface asked for, or the style's, is every new tab's, its articles' too (their headings, and their
      // paragraphs in a face long text reads in).
      if (docFont)
        for (const [i, t] of tabs.entries())
          tabs[i] = withArticlesInFont({ ...t, font: docFont }, docFont);
      // A stage recipe (keynote) puts its slides on the theme's night canvas.
      if (recipe?.darkSlides)
        for (const [i, t] of tabs.entries()) tabs[i] = withRecipeSlides(t, true);
      // The page design asked for (docs/specs/011-theme/page-designs.md "Agents") is every new tab's, "auto" picked
      // for each tab's own words.
      if (docDesign !== undefined) {
        // A saved design's "saved:<id>" is a design here too, read from the caller's Library with its tuning.
        const asked = await withSavedDesigns(clientFor(env, token), [
          { op: 'tab_design', design: docDesign as never },
        ]);
        if (!asked.ok) return errorResult(`"design": ${asked.message}`);
        const named = asked.changes[0];
        const choice = readTabDesign(named && 'design' in named ? named.design : docDesign);
        if (choice !== null && typeof choice === 'object' && 'refused' in choice)
          return errorResult(`"design": ${choice.refused.message}`);
        for (const [i, t] of tabs.entries())
          tabs[i] = withTabPageDesign(t, tabDesignFor(t, choice));
      }
      const id = crypto.randomUUID();
      // Tag the document as made by AI (docs/specs/013-workspace/folders.md): the Explorer's Made by AI
      // filter and badge read source != null, wherever the document is filed.
      // The creation intent (docs/specs/013-workspace/default-folders.md): with no folder named, the
      // server files the document in the user's default folder for it, when they have one.
      const intent = CREATION_INTENT;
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
            ...(args.markUsed !== undefined ? { markUsed: args.markUsed } : {}),
          }),
        },
      );
      // The elements given beside a template go onto its first tab as update_document's add ops would
      // (docs/specs/015-api/mcp-server.md §4.3), so a page template holds them rather than dropping them.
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
      const reports = await lintReportsOf(env, token, id, tabIds);
      const lint = reports.map(lintLineOf);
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
        },
        shown,
        { env, token },
        reports.map(lintTextOf),
      );
    },
    VIEW_TOOL_META,
  );

  registerTabTools(server, env);

  registerTool(server, env, mcpShareDocument, async (args, extra) => {
    const token = requireToken(extra);
    // Default to Participant (docs/specs/013-workspace/share-roles.md): people take part without reshaping the
    // document, and an automated share never silently grants edit. The api's own default is edit, so the role is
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
            // The days its space's tier gives it, from the delete door's X-Trash-Purge-At (Work Tracker 1582).
            restorableForDays: restorableDaysOf(res.headers),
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

  // Version history (docs/specs/015-api/mcp-server.md §4.9e): list_versions and restore_version.
  registerVersionTools(server, env);

  // The interactive view's own call (docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)").
  registerViewTool(server, env);
}
