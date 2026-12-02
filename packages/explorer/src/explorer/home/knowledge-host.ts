// Ask Knowledge's reads (liveworkspace/docs/specs/004-index/one-explorer.md "Widgets you add"): a knowledgebase's search
// and its pages, from liveknowledge's API as the person, through the same caller the Inbox's verbs use
// (`InboxActions.api('liveknowledge')`: on another app's address, the workspace token traded for liveknowledge's).
// Nothing is kept here but one host per caller.

import type { InboxApi } from '../../inbox-actions';

/** A page's trust as a reader is shown it (liveknowledge's KnowledgeTrustShown). */
export type KnowledgeTrust = 'verified' | 'review-due' | 'never-verified' | 'off';

/** One search result: a page's title, or a passage of it, the matched words between MATCH_START and MATCH_END. */
export type KnowledgeHit = {
  id: string;
  tab: string;
  isTitle: boolean;
  title: string;
  titleMarked: string;
  snippet: string;
  trust: KnowledgeTrust;
};

/** One page of the knowledgebase, as Ask Knowledge lists it before a search. */
export type KnowledgePage = {
  tab: string;
  title: string;
  trust: KnowledgeTrust;
  updatedAt: number | null;
};

export type KnowledgeHost = {
  search: (kb: string, query: string, signal?: AbortSignal) => Promise<KnowledgeHit[]>;
  pages: (kb: string, signal?: AbortSignal) => Promise<KnowledgePage[]>;
};

/** The marks liveknowledge puts around a matched word. */
export const MATCH_START = '\u0002';
export const MATCH_END = '\u0003';

/** A search longer than this is refused by liveknowledge; the field stops there. */
export const KNOWLEDGE_QUERY_MAX = 200;

/** Why a read failed: gone (404), out of reach (401, 403), or anything else. */
export class KnowledgeReadError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`knowledge: ${status}`);
    this.status = status;
  }
}

/** Whether a failed read means the knowledgebase is gone or out of reach (not a passing failure). */
export const isKnowledgeGone = (e: unknown): boolean =>
  e instanceof KnowledgeReadError && [401, 403, 404].includes(e.status);

const TRUSTS: ReadonlySet<string> = new Set(['verified', 'review-due', 'never-verified', 'off']);
const trustOf = (v: unknown): KnowledgeTrust =>
  typeof v === 'string' && TRUSTS.has(v) ? (v as KnowledgeTrust) : 'off';
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

function hitOf(raw: unknown): KnowledgeHit | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const tab = str(r.tab);
  if (!tab) return null;
  const trust =
    r.trust && typeof r.trust === 'object' ? (r.trust as { state?: unknown }).state : r.trust;
  return {
    id: str(r.id) || tab,
    tab,
    isTitle: r.isTitle === true,
    title: str(r.title),
    titleMarked: str(r.titleMarked) || str(r.title),
    snippet: str(r.snippet),
    trust: trustOf(trust),
  };
}

function pageOf(raw: unknown): KnowledgePage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  // A connected file of another app sits in the tree too: it is no page.
  if (r.kind === 'connected') return null;
  const tab = str(r.tab);
  if (!tab) return null;
  const trust =
    r.trust && typeof r.trust === 'object' ? (r.trust as { state?: unknown }).state : r.trust;
  return {
    tab,
    title: str(r.title),
    trust: trustOf(trust),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : null,
  };
}

const hosts = new WeakMap<InboxApi, KnowledgeHost>();

/** Ask Knowledge's host over `api` (liveknowledge's, as this page calls it). Stable per caller. */
export function knowledgeHost(api: InboxApi): KnowledgeHost {
  const had = hosts.get(api);
  if (had) return had;
  async function get(path: string, signal?: AbortSignal): Promise<unknown> {
    const res = await api(`/documents/${path}`, { method: 'GET', signal });
    if (!res.ok) throw new KnowledgeReadError(res.status);
    return res.json();
  }
  const host: KnowledgeHost = {
    search: async (kb, query, signal) => {
      const q = query.slice(0, KNOWLEDGE_QUERY_MAX);
      const body = (await get(
        `${encodeURIComponent(kb)}/search?q=${encodeURIComponent(q)}`,
        signal,
      )) as { results?: unknown };
      const list = Array.isArray(body?.results) ? body.results : [];
      return list.flatMap((r) => {
        const hit = hitOf(r);
        return hit ? [hit] : [];
      });
    },
    pages: async (kb, signal) => {
      const body = (await get(`${encodeURIComponent(kb)}/pages`, signal)) as { pages?: unknown };
      const list = Array.isArray(body?.pages) ? body.pages : [];
      return list.flatMap((r) => {
        const page = pageOf(r);
        return page ? [page] : [];
      });
    },
  };
  hosts.set(api, host);
  return host;
}

/** A marked string as runs: plain, then marked, in order. */
export function markedRuns(text: string): { text: string; marked: boolean }[] {
  const runs: { text: string; marked: boolean }[] = [];
  let marked = false;
  let buf = '';
  for (const ch of text) {
    if (ch === MATCH_START || ch === MATCH_END) {
      if (buf) runs.push({ text: buf, marked });
      buf = '';
      marked = ch === MATCH_START;
      continue;
    }
    buf += ch;
  }
  if (buf) runs.push({ text: buf, marked });
  return runs;
}

/** The pages to show before a search: verified first, then the latest changed, `max` of them. */
export function startingPages(pages: readonly KnowledgePage[], max: number): KnowledgePage[] {
  const rank = (p: KnowledgePage) => (p.trust === 'verified' ? 0 : 1);
  return [...pages]
    .filter((p) => p.title.trim() !== '')
    .sort((a, b) => rank(a) - rank(b) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, max);
}

/** One result a page: a title hit wins over its passages, else its first passage. In the search's order. */
export function onePerPage(hits: readonly KnowledgeHit[]): KnowledgeHit[] {
  const byTab = new Map<string, KnowledgeHit>();
  for (const hit of hits) {
    const had = byTab.get(hit.tab);
    if (!had) byTab.set(hit.tab, hit);
    else if (hit.isTitle && !had.isTitle) byTab.set(hit.tab, { ...hit, snippet: had.snippet });
    else if (had.isTitle && !had.snippet && hit.snippet)
      byTab.set(hit.tab, { ...had, snippet: hit.snippet });
  }
  return [...byTab.values()];
}
