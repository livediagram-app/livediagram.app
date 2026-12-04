'use client';

// Ask Knowledge on Home's dashboard (one-explorer.md "Widgets you add"): a search over one knowledgebase, through
// liveknowledge's own search (knowledge-host.ts), a quarter second after the last key, the earlier request cancelled.
// Each result: the page's title with the words marked, its trust, and its passage; it opens the page. Ask (Enter)
// opens the knowledgebase's Ask with the question asked. Before typing, a few of its pages, verified first. A
// knowledgebase gone or out of reach says so, with Change Knowledgebase and Remove. Loaded on its own, only once added.

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { APP_KINDS, type Item } from '@liveworkspace/index-client';
import { FOCUS_RING, MUTED, SECTION_LINK, SKELETON } from '../../ui/classes';
import { useExplorer } from '../context';
import { DashEmpty } from './DashEmpty';
import { DashPanel, PanelEmpty } from './DashPanel';
import {
  isKnowledgeGone,
  KNOWLEDGE_QUERY_MAX,
  knowledgeHost,
  markedRuns,
  onePerPage,
  startingPages,
  type KnowledgeHit,
  type KnowledgePage,
  type KnowledgeTrust,
} from './knowledge-host';
import type { Look } from './RecentWidget';
import { bodyHeight, rowsOf } from './rows';
import { useChanged } from '../../ui/useChanged';

const SEARCH_DELAY_MS = 250;

/** `href` with Ask's view and the question (`?view=ask&ask=`), its hash kept. */
export function askHref(href: string, question: string): string {
  const absolute = /^[a-z]+:\/\//i.test(href);
  const url = new URL(href, 'https://x.invalid');
  url.searchParams.set('view', 'ask');
  url.searchParams.set('ask', question);
  return absolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
}

type Read<T> =
  { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed'; gone: boolean };

export default function AskKnowledgeWidget({
  kbId,
  look,
  editBar,
  steady = false,
  onChange,
  onRemove,
  className = '',
}: {
  kbId: string;
  look: Look;
  editBar?: ReactNode;
  steady?: boolean;
  /** Change Knowledgebase: the picker, this widget's knowledgebase chosen. */
  onChange: () => void;
  onRemove: () => void;
  className?: string;
}) {
  const { client, inboxHost, itemHref, Link } = useExplorer();
  // A host's `api(app)` may make a new caller on each call: asked once per actions object, so the reads below run
  // once per knowledgebase, not once per render.
  const actions = inboxHost?.actions;
  const host = useMemo(() => {
    const api = actions?.api?.('liveknowledge') ?? null;
    return api ? knowledgeHost(api) : null;
  }, [actions]);
  const wide = look === 'wide';
  const max = rowsOf('knowledge', look);
  const fieldId = useId();

  // The knowledgebase itself (its name and address), from the index.
  const [kb, setKb] = useState<Read<Item>>({ state: 'loading' });
  if (useChanged(client, kbId)) setKb({ state: 'loading' });
  useEffect(() => {
    let live = true;
    client.getItem(kbId).then(
      (r) =>
        live &&
        setKb(
          r.item.trashedAt ? { state: 'failed', gone: true } : { state: 'ready', value: r.item },
        ),
      (e: unknown) => {
        const status = (e as { status?: number })?.status ?? 0;
        if (live) setKb({ state: 'failed', gone: [401, 403, 404, 410].includes(status) });
      },
    );
    return () => {
      live = false;
    };
  }, [client, kbId]);

  // Its pages, before a search.
  const [pages, setPages] = useState<Read<KnowledgePage[]>>({ state: 'loading' });
  const pagesAnew = useChanged(host, kbId);
  if (pagesAnew && host) setPages({ state: 'loading' });
  useEffect(() => {
    if (!host) return;
    const ctl = new AbortController();
    host.pages(kbId, ctl.signal).then(
      (value) => setPages({ state: 'ready', value }),
      (e: unknown) => {
        if (!ctl.signal.aborted) setPages({ state: 'failed', gone: isKnowledgeGone(e) });
      },
    );
    return () => ctl.abort();
  }, [host, kbId]);

  // The search: a quarter second after the last key, the one before cancelled.
  const [query, setQuery] = useState('');
  const [searched, setHits] = useState<Read<KnowledgeHit[]> | null>(null);
  const trimmed = query.trim();
  const searching = Boolean(host) && trimmed !== '';
  // A new query keeps the hits on show while it reads (Loading only before any); a cleared field (or no host) drops
  // them, so the next search starts from Loading.
  if (useChanged(host, kbId, trimmed)) {
    if (!searching) {
      if (searched) setHits(null);
    } else if (searched?.state !== 'ready') setHits({ state: 'loading' });
  }
  const hits = searching ? searched : null;
  useEffect(() => {
    if (!host || trimmed === '') return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      host.search(kbId, trimmed, ctl.signal).then(
        (value) => setHits({ state: 'ready', value: onePerPage(value) }),
        (e: unknown) => {
          if (!ctl.signal.aborted) setHits({ state: 'failed', gone: isKnowledgeGone(e) });
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [host, kbId, trimmed]);

  const item = kb.state === 'ready' ? kb.value : null;
  const gone =
    (kb.state === 'failed' && kb.gone) ||
    (pages.state === 'failed' && pages.gone) ||
    (hits?.state === 'failed' && hits.gone);
  const ref = item
    ? { id: item.id, app: item.app, kind: APP_KINDS[item.app], sharedVia: item.sharedVia }
    : null;
  const pageHref = (tab: string) => (ref ? itemHref(ref, { tabId: tab }) : '#');
  const ask = () => {
    if (!ref || trimmed === '') return;
    window.location.assign(askHref(itemHref(ref), trimmed));
  };
  const name = item?.title || 'Knowledgebase';

  let body: ReactNode;
  if (gone)
    body = (
      <DashEmpty
        kind="gone"
        title="This knowledgebase is gone"
        action={{ label: 'Change Knowledgebase', onSelect: onChange }}
        second={{ label: 'Remove', onSelect: onRemove }}
      >
        It was deleted, or you can no longer open it.
      </DashEmpty>
    );
  else if (!host) body = <PanelEmpty>Open liveknowledge to search this knowledgebase.</PanelEmpty>;
  else if (hits) {
    if (hits.state === 'loading') body = <ResultsSkeleton wide={wide} />;
    else if (hits.state === 'failed')
      body = <PanelEmpty>Couldn’t search. Try again in a moment.</PanelEmpty>;
    else if (hits.value.length === 0)
      body = <PanelEmpty>No pages match. Press Enter to ask it instead.</PanelEmpty>;
    else
      body = (
        <ul
          role="list"
          aria-label={`Results in ${name}`}
          className={`grid gap-x-2 gap-y-0.5 ${wide ? 'grid-cols-2' : ''}`}
        >
          {hits.value.slice(0, max).map((hit) => (
            <li key={hit.tab} className="min-w-0" data-knowledge-hit={hit.tab}>
              <Link href={pageHref(hit.tab)} className={RESULT}>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100">
                    <Marked text={hit.titleMarked || hit.title || 'Untitled page'} />
                  </span>
                  <Trust trust={hit.trust} />
                </span>
                {hit.snippet ? (
                  <span className={`line-clamp-1 text-xs leading-[18px] ${MUTED}`}>
                    <Marked text={hit.snippet} />
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      );
  } else if (pages.state === 'loading' || kb.state === 'loading')
    body = <ResultsSkeleton wide={wide} />;
  else if (pages.state === 'failed')
    body = <PanelEmpty>Couldn’t load its pages. Try a search instead.</PanelEmpty>;
  else {
    const start = startingPages(pages.value, Math.min(max, 5));
    body =
      start.length === 0 ? (
        <DashEmpty kind="knowledge" title="No pages yet">
          Pages written in {name} show up here to start from.
        </DashEmpty>
      ) : (
        <>
          <p
            className={`px-2 pb-1 text-[11.5px] font-semibold uppercase tracking-[0.04em] ${MUTED}`}
          >
            Start Here
          </p>
          <ul role="list" className={`grid gap-x-2 gap-y-0.5 ${wide ? 'grid-cols-2' : ''}`}>
            {start.map((p) => (
              <li key={p.tab} className="min-w-0" data-knowledge-page={p.tab}>
                <Link href={pageHref(p.tab)} className={RESULT}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100">
                      {p.title}
                    </span>
                    <Trust trust={p.trust} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      );
  }

  return (
    <DashPanel
      id={`knowledge-${kbId}`}
      title={name}
      busy={kb.state === 'loading'}
      editBar={editBar}
      minBody={steady ? bodyHeight('knowledge', look, 56) : undefined}
      className={className}
      icon={<BookGlyph />}
      aside={
        gone ? null : (
          <>
            <button
              type="button"
              onClick={onChange}
              className={`${SECTION_LINK} cursor-pointer ${FOCUS_RING}`}
            >
              Change Knowledgebase
            </button>
            {ref ? (
              <Link href={itemHref(ref)} className={`${SECTION_LINK} ${FOCUS_RING}`}>
                Open
              </Link>
            ) : null}
          </>
        )
      }
    >
      {gone || !host ? null : (
        <form
          role="search"
          className="px-2 pb-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <label htmlFor={fieldId} className="sr-only">
            {`Search ${name} or ask a question`}
          </label>
          <span className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-1 focus-within:border-brand-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-200 dark:border-slate-600 dark:bg-slate-900/60 dark:focus-within:bg-slate-900 dark:focus-within:ring-brand-400/30">
            <SearchGlyph />
            <input
              id={fieldId}
              type="search"
              value={query}
              maxLength={KNOWLEDGE_QUERY_MAX}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${name} or ask a question`}
              autoComplete="off"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={trimmed === '' || !ref}
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-[13px] font-semibold text-white transition duration-micro hover:bg-brand-700 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-brand-600 ${FOCUS_RING}`}
            >
              Ask
            </button>
          </span>
        </form>
      )}
      {body}
    </DashPanel>
  );
}

const RESULT = `flex min-h-12 min-w-0 flex-col justify-center gap-0.5 rounded-[14px] px-2 py-1.5 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`;

function Marked({ text }: { text: string }) {
  return (
    <>
      {markedRuns(text).map((run, i) =>
        run.marked ? (
          <mark
            key={i}
            className="rounded-[3px] bg-amber-100 px-0.5 text-inherit dark:bg-amber-400/25"
          >
            {run.text}
          </mark>
        ) : (
          <span key={i}>{run.text}</span>
        ),
      )}
    </>
  );
}

function Trust({ trust }: { trust: KnowledgeTrust }) {
  if (trust === 'verified')
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
        <svg
          viewBox="0 0 12 12"
          className="size-3"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d="m2.5 6.2 2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-optical-centre">Verified</span>
      </span>
    );
  if (trust === 'review-due')
    return (
      <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
        <span className="text-optical-centre">Needs Review</span>
      </span>
    );
  return null;
}

function ResultsSkeleton({ wide }: { wide: boolean }) {
  return (
    <div aria-hidden className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
      {Array.from({ length: wide ? 4 : 3 }, (_, i) => (
        <div key={i} className="flex min-h-12 flex-col justify-center gap-1.5 px-2">
          <div className={`h-3.5 w-2/3 ${SKELETON}`} />
          <div className={`h-2.5 w-5/6 ${SKELETON}`} />
        </div>
      ))}
    </div>
  );
}

function SearchGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4 shrink-0 text-slate-500 dark:text-slate-400"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" strokeLinecap="round" />
    </svg>
  );
}

function BookGlyph() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-[18px] shrink-0 text-brand-600 dark:text-brand-300"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <path
        d="M10 5.2C8.3 4 5.8 3.7 3.5 4.2v11c2.3-.5 4.8-.2 6.5 1 1.7-1.2 4.2-1.5 6.5-1v-11c-2.3-.5-4.8-.2-6.5 1Z"
        strokeLinejoin="round"
      />
      <path d="M10 5.2v11" />
    </svg>
  );
}
