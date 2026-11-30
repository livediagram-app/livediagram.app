// read_design (docs/specs/015-api/mcp-server.md §4.2; docs/specs/024-agents/design-views.md "Where
// views are made"): a tab read as a view, the outline by default and fitted to a token budget, instead
// of its element JSON. The elements on request (`format: "json"`), a PNG only with `image: true`.
import { tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import {
  isRefErrorBody,
  type DesignResponse,
  type TabResponse,
  type TabViewName,
} from '@livedesign/api-schema';
import { ApiError, apiJson, apiText } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { tabPreview } from './image-result';
import { laidOutPagesOf, type LaidOutPage, type Tab } from '@livedesign/design';
import { resolvePage } from '@livedesign/edit-operations';
import { READ_DESIGN_DEFAULT_BUDGET, listedTabsOf } from '@livedesign/agent-verbs/mcp';
import { deepLink, errorResult, textResult, viewResult, type ToolResult } from './tool-helpers';

type ReadDesignArgs = {
  designId: string;
  tabId?: string;
  view?: TabViewName | 'components';
  budget?: number;
  only?: string;
  ref?: string;
  q?: string;
  coarse?: boolean;
  all?: boolean;
  style?: boolean;
  format?: 'view' | 'json';
  image?: boolean;
  // With image, one page of a Pages tab (an id, a place or a name).
  page?: string | number;
};

// `W/"41"` → 41.
export function revFromEtag(etag: string | null): number | null {
  const match = etag === null ? null : /^W\/"(\d+)"$/.exec(etag);
  return match ? Number(match[1]) : null;
}

function viewQuery(args: ReadDesignArgs, view: TabViewName, budget: number): string {
  const query = new URLSearchParams({ view, door: 'mcp', budget: String(budget) });
  for (const key of ['only', 'ref', 'q'] as const) {
    const value = args[key];
    if (value !== undefined) query.set(key, value);
  }
  for (const key of ['coarse', 'all', 'style'] as const) if (args[key]) query.set(key, '1');
  return query.toString();
}

// A view the api refused (a ref that names nothing or several, a parameter its view does not take):
// model-correctable, so a result naming the candidates rather than a thrown error.
function refusedView(err: unknown): ToolResult | null {
  if (!(err instanceof ApiError) || (err.status !== 400 && err.status !== 404)) return null;
  let body: unknown;
  try {
    body = JSON.parse(err.body);
  } catch {
    return null;
  }
  if (isRefErrorBody(body)) {
    const candidates = body.candidates.map(
      (c) => `${c.kind} ${c.ref}${c.label === null ? '' : ` ${JSON.stringify(c.label)}`}`,
    );
    return errorResult(
      candidates.length === 0
        ? body.message
        : `${body.message}. Candidates: ${candidates.join('; ')}`,
    );
  }
  const message: unknown =
    typeof body === 'object' && body !== null ? Reflect.get(body, 'message') : null;
  return typeof message === 'string' ? errorResult(message) : null;
}

export async function readDesign(
  env: Env,
  token: string,
  args: ReadDesignArgs,
): Promise<ToolResult> {
  const view = args.view ?? 'outline';
  const budget = args.budget ?? READ_DESIGN_DEFAULT_BUDGET;
  const asJson = args.format === 'json';
  console.info('[mcp] read_design', {
    view: asJson ? 'json' : view,
    image: args.image === true,
    budget,
  });

  const { design } = await apiJson<DesignResponse>(
    env,
    token,
    `/designs/${encodeURIComponent(args.designId)}`,
  );
  const summary =
    args.tabId === undefined
      ? // The first tab the caller may reach: a tab-scoped grant's other tabs are listed, out of scope.
        design.tabs.find((t) => !t.outOfScope)
      : design.tabs.find((t) => t.id === tabIdNamed(design.tabs, args.tabId!));
  // An id, or a name one tab alone has; an unknown one is named back in the refusal below.
  const tabId = summary?.id ?? args.tabId;
  if (tabId === undefined) return errorResult('That design has no tabs.');
  // Every tab, in order, so a caller can read the others.
  const tabs = listedTabsOf(design.tabs);
  if (!summary)
    return errorResult(
      `No tab "${tabId}" in this design. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
    );
  if (view === 'components') return componentsResult(env, token, design, tabs, budget);
  const tabPath = `/designs/${encodeURIComponent(design.id)}/tabs/${encodeURIComponent(tabId)}`;
  const auth = { env, token, designId: design.id };

  if (asJson) {
    const { tab } = await apiJson<TabResponse>(env, token, tabPath);
    const result = textResult({
      id: design.id,
      name: design.name,
      tab: { id: tab.id, name: tab.name, rev: tab.rev, elements: tab.elements },
      tabs,
      url: deepLink(env, design.id),
    });
    if (!args.image) return result;
    const page = pageAsked(tab, args.page);
    if (typeof page === 'string') return errorResult(page);
    return { ...result, content: [...result.content, ...(await tabPreview(tab, auth, page))] };
  }

  let read: { text: string; etag: string | null };
  let plain: TabResponse | null;
  try {
    // The view and, for the preview, the plain tab, in parallel (VW48).
    [read, plain] = await Promise.all([
      apiText(env, token, `${tabPath}?${viewQuery(args, view, budget)}`),
      args.image ? apiJson<TabResponse>(env, token, tabPath) : null,
    ]);
  } catch (err) {
    const refused = refusedView(err);
    if (refused) return refused;
    throw err;
  }
  const rev = revFromEtag(read.etag);
  if (rev === null) throw new Error('read_design: the view came back without its tab revision');
  const result = viewResult(read.text, {
    id: design.id,
    name: design.name,
    tab: { id: tabId, name: summary.name, rev, view },
    tabs,
    url: deepLink(env, design.id),
  });
  if (plain === null) return result;
  const page = pageAsked(plain.tab, args.page);
  if (typeof page === 'string') return errorResult(page);
  return { ...result, content: [...result.content, ...(await tabPreview(plain.tab, auth, page))] };
}

// The components view (docs/specs/024-agents/design-views.md): the design's mains, not one tab, so the answer names
// the design and its tabs and carries the view's text as `components`.
async function componentsResult(
  env: Env,
  token: string,
  design: { id: string; name: string },
  tabs: { id: string; name: string }[],
  budget: number,
): Promise<ToolResult> {
  const query = new URLSearchParams({ view: 'components', door: 'mcp', budget: String(budget) });
  let text: string;
  try {
    ({ text } = await apiText(
      env,
      token,
      `/designs/${encodeURIComponent(design.id)}?${query.toString()}`,
    ));
  } catch (err) {
    const refused = refusedView(err);
    if (refused) return refused;
    throw err;
  }
  const meta = { id: design.id, name: design.name, tabs, url: deepLink(env, design.id) };
  return {
    content: [{ type: 'text', text: `${text}\n${JSON.stringify(meta)}` }],
    structuredContent: { ...meta, components: text },
  };
}

// The page `page` names on the tab, laid out; undefined when none is asked for; a refusal in words when the
// tab has none by that name, naming the pages there are.
export function pageAsked(
  tab: Tab,
  ref: string | number | undefined,
): LaidOutPage | undefined | string {
  if (ref === undefined) return undefined;
  const pages = laidOutPagesOf(tab);
  const found = resolvePage(pages, ref);
  if (found) return pages.find((p) => p.id === found.id);
  const named = pages
    .map((p) => `${p.index + 1} ${p.id}${p.name ? ` "${p.name}"` : ''}`)
    .join(', ');
  return `No page "${ref}" on that tab. Pages: ${named}.`;
}
