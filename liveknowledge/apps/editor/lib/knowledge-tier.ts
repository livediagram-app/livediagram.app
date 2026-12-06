// What the knowledgebase's tier sets, as its last read said (docs/specs/030-knowledgebase/tiers.md): the most pages,
// the days of history kept and who an upgrade is for. One small store per page, fed by the document's load, so the
// tree, the import panel and AI Knowledge read the same figures. Nothing is held with Pro off.
import type { KnowledgeTierInfo } from '@liveknowledge/api-schema';
import { MAX_KNOWLEDGEBASE_PAGES } from '@liveknowledge/document';

const tiers = new Map<string, KnowledgeTierInfo>();
const listeners = new Set<() => void>();
// The knowledgebase the editor opened last: the page has one open, and every page-add check reads its limit.
let open: string | null = null;

export function setKnowledgeTier(documentId: string, info: KnowledgeTierInfo | null): void {
  const before = tiers.get(documentId);
  open = documentId;
  if (info) tiers.set(documentId, info);
  else tiers.delete(documentId);
  if (JSON.stringify(before) !== JSON.stringify(info ?? undefined))
    for (const tell of listeners) tell();
}

/** Hears every change to the store; the hooks' `subscribe`. */
export const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

export function knowledgeTierOf(documentId: string | null | undefined): KnowledgeTierInfo | null {
  return (documentId && tiers.get(documentId)) || null;
}

/** The most pages the knowledgebase holds: its tier's, or 500 with Pro off. */
export const pagesMaxOf = (documentId: string | null | undefined): number =>
  knowledgeTierOf(documentId)?.pagesMax ?? MAX_KNOWLEDGEBASE_PAGES;

/** The most pages the open knowledgebase holds: its fixed bound. */
export const openPagesMax = (): number => pagesMaxOf(open);

/** The knowledgebase open on this page. */
export const openKnowledgebase = (): string | null => open;

/** Tests only. */
export function forgetKnowledgeTiersForTests(): void {
  tiers.clear();
  open = null;
}
