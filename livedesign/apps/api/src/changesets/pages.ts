// An agent's Pages edit (docs/specs/024-agents/pages-for-agents.md "The route"; blueprint
// "Data and persistence"): read the tab at its revision, apply the page changes,
// and write the tab at that revision. Elements that changed (a layout, a deleted page's content, a
// moved page's content) go through the changeset write, so they are recorded, merged into later
// saves and relayed; the pages and mode ride the same batch. Then the room hears what an
// editor's own edit sends. A lost race repeats once from the read.
import { type PagesAnswer, type PagesRefusal, type PagesRequest } from '@livedesign/api-schema';
import { diffToElementOps } from '@livedesign/design';
import { applyPageChanges, pageSummaries, pagesTextsLeftOut } from '@livedesign/edit-operations';
import { lastChangesetRev } from '../db';
import { relayPages } from '../room-client';
import type { DesignDTO, DesignEnv } from '../types';
import { readStoredTab } from './stored-tab';
import { pagesRoomOps, writeTabAtRev } from './tab-fields';
import { SUBMIT_ATTEMPTS, withServerRules } from './submit';
import { writeChangeset, type Author } from './write';

type PagesArgs = {
  env: DesignEnv;
  design: DesignDTO;
  tabId: string;
  request: PagesRequest;
  author: Author;
  tokenId: string | null;
  // The token's name, for a rule's Who Did It (docs/specs/013-workspace/automations.md "Agent Made Changes").
  tokenName?: string | null;
};

type PagesResult = {
  status: number;
  body: PagesAnswer | ({ error: string } & Omit<PagesRefusal, 'code'>);
};

const refused = (status: number, refusal: PagesRefusal): PagesResult => {
  const { code, ...rest } = refusal;
  return { status, body: { error: code, ...rest } };
};

export async function submitPages(args: PagesArgs): Promise<PagesResult> {
  const { env, design, tabId, request } = args;
  const where = { designId: design.id, tabId };
  for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
    const [stored, prevRev] = await Promise.all([
      readStoredTab(env, design.id, tabId),
      lastChangesetRev(env, tabId),
    ]);
    if (!stored) return { status: 404, body: { error: 'not_found', message: 'No such tab.' } };
    const out = applyPageChanges(stored.tab, request.pages);
    if ('refusal' in out) {
      console.info('[pages-agent] refused', {
        ...where,
        code: out.refusal.code,
        change: out.refusal.change ?? null,
      });
      return refused(400, out.refusal);
    }
    const next = withServerRules(out.tab, stored, args.author);
    const elementsChanged = diffToElementOps(stored.tab.elements, next.elements).length > 0;
    let rev: number;
    let changesetId: string | null = null;
    if (elementsChanged) {
      const written = await writeChangeset(env, {
        designId: design.id,
        tabId,
        stored,
        next,
        orderIndex: stored.orderIndex,
        author: args.author,
        tokenId: args.tokenId,
        tokenName: args.tokenName ?? null,
        summary: null,
        baseRev: null,
        rebasedOver: 0,
        prevRev,
        results: [],
        textFor: () => out.lines.join('\n'),
        revertOf: null,
      });
      if (written.kind === 'stale') {
        console.warn('[pages-agent] stale-retry', { ...where, attempt });
        continue;
      }
      if (written.kind === 'too_large') return tooLarge();
      // 'unchanged' cannot happen with element changes; read the stored revision if it ever does.
      rev = written.kind === 'written' ? written.written.rev : stored.rev;
      changesetId = written.kind === 'written' ? written.written.id : null;
    } else {
      const w = await writeTabAtRev(env, {
        designId: design.id,
        tabId,
        stored,
        next,
        author: args.author,
        tokenId: args.tokenId,
        tokenName: args.tokenName ?? null,
      });
      if (w.kind === 'too_large') return tooLarge();
      if (w.kind === 'stale') {
        console.warn('[pages-agent] stale-retry', { ...where, attempt });
        continue;
      }
      rev = w.rev;
    }
    const ops = pagesRoomOps(stored.tab, next);
    // Awaited, bounded per op by ROOM_RELAY_TIMEOUT_MS; a room that misses one is logged and never
    // fails the write.
    await relayPages(env, design.id, ops);
    console.info('[pages-agent] applied', {
      ...where,
      changes: request.pages.length,
      rev,
    });
    // The texts of each page the changes laid out (spec "A laid-out page's texts"), within their budget.
    const pages = pageSummaries(next, out.laid);
    const leftOut = pagesTextsLeftOut(pages, out.laid);
    return {
      status: 200,
      body: {
        tab: { id: tabId, rev },
        lines: leftOut ? [...out.lines, leftOut] : out.lines,
        pages,
        changesetId,
      },
    };
  }
  console.warn('[pages-agent] busy', where);
  return {
    status: 409,
    body: { error: 'tab_busy', message: 'The tab kept changing; read it again and resubmit.' },
  };
}

const tooLarge = (): PagesResult => ({
  status: 413,
  body: {
    error: 'tab_too_large',
    message:
      'That would make the tab larger than a tab holds: write less, or split it across tabs.',
  },
});
