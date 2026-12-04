'use client';

// Inbox on Home's dashboard (one-explorer.md "The movable widgets"): the newest of the person's Inbox at a glance, the
// same rows the Inbox lists (the Explorer's one Inbox read, nothing more asked). Narrow, the newest four on one line
// each: who (their disc), what, an unread dot and when. Wide, the newest eight in two columns with the comment's text.
// A row opens the Inbox scrolled to that message with it chosen; Open Inbox opens it at the top. Loaded on its own so
// the Inbox's row code stays off Home's first load.

import { memo, useMemo, type ReactNode } from 'react';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { useNow } from '../../time';
import { useExplorer } from '../context';
import { entryFacts, Lead, leadGlyph, shortAgo } from '../inbox/InboxRows';
import { inboxEntries, inboxSections, isEntryUnread, type InboxEntry } from '../inbox/sections';
import { requestInboxAt } from '../inbox/useInboxArrival';
import { DashEmpty } from './DashEmpty';
import { DashPanel, PanelEmpty, PanelLink } from './DashPanel';
import type { Look } from './RecentWidget';
import { bodyHeight, rowsOf } from './rows';
import { HoverCard } from '@liveworkspace/ui';

export default function InboxWidget({
  look,
  editBar,
  steady = false,
  className = '',
}: {
  look: Look;
  editBar?: ReactNode;
  /** Beside Recent: keep the full list's height whatever is left (rows.ts). */
  steady?: boolean;
  className?: string;
}) {
  const { inbox, viewerId } = useExplorer();
  const wide = look === 'wide';
  const entries = useMemo(
    () => inboxEntries(inboxSections(inbox.data, viewerId)),
    [inbox.data, viewerId],
  );
  const read = inbox.data?.read;
  const unread = useMemo(
    () => entries.filter((e) => isEntryUnread(e, read, viewerId)).length,
    [entries, read, viewerId],
  );
  const shown = entries.slice(0, rowsOf('inbox', look));
  const loading = inbox.loading && !inbox.data;
  return (
    <DashPanel
      id="inbox"
      title="Inbox"
      count={unread > 0 ? `${unread} new` : null}
      busy={loading}
      editBar={editBar}
      minBody={steady ? bodyHeight('inbox', look) : undefined}
      className={className}
      aside={<PanelLink view={{ kind: 'inbox' }} label="Open Inbox" />}
    >
      {loading ? (
        <div aria-hidden className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
          {Array.from({ length: wide ? 4 : 3 }, (_, i) => (
            <div key={i} className="flex min-h-12 items-center gap-3 p-2">
              <div className={`size-8 shrink-0 rounded-full ${SKELETON}`} />
              <div className={`h-3.5 flex-1 ${SKELETON}`} />
            </div>
          ))}
        </div>
      ) : inbox.error && !inbox.data ? (
        <PanelEmpty>Couldn’t load your Inbox. Open it to try again.</PanelEmpty>
      ) : shown.length === 0 ? (
        <DashEmpty kind="inbox" title="You’re all caught up">
          Mentions, replies and anything assigned to you land here.
        </DashEmpty>
      ) : (
        <ul className={`grid gap-x-2 gap-y-0.5 ${wide ? 'grid-cols-2' : ''}`}>
          {shown.map((e) => (
            <li key={e.key} className="min-w-0">
              <InboxGlance entry={e} wide={wide} unread={isEntryUnread(e, read, viewerId)} />
            </li>
          ))}
        </ul>
      )}
    </DashPanel>
  );
}

const InboxGlance = memo(function InboxGlance({
  entry,
  wide,
  unread,
}: {
  entry: InboxEntry;
  wide: boolean;
  unread: boolean;
}) {
  const { viewerId, viewHref, navigate } = useExplorer();
  const now = useNow();
  const f = entryFacts(entry, viewerId);
  const snippet =
    wide && (entry.kind === 'Thread' || entry.kind === 'CardThread')
      ? entry.row.latestText.replace(/\s+/g, ' ').trim()
      : '';
  const what = f.reason ? `${f.reason.label}: ${f.title}` : f.title;
  const view = { kind: 'inbox' } as const;
  return (
    <a
      href={viewHref(view)}
      data-inbox-glance={entry.key}
      data-inbox-unread={unread ? '' : undefined}
      aria-label={`${unread ? 'Unread. ' : ''}${f.who}: ${what}. In ${f.item}.`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        requestInboxAt(entry.key);
        navigate(view);
      }}
      className={`relative flex min-w-0 gap-2.5 rounded-[14px] py-2 pl-5 pr-2 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${wide ? 'items-start' : 'items-center'} ${FOCUS_RING}`}
    >
      {unread ? (
        <HoverCard title="Unread">
          <span
            aria-hidden
            data-unread-dot=""
            className={`absolute left-1.5 size-2 rounded-full bg-brand-600 dark:bg-brand-400 ${wide ? 'top-[1.125rem]' : 'top-1/2 -translate-y-1/2'}`}
          />
        </HoverCard>
      ) : null}
      <Lead person={f.person} compact glyph={leadGlyph(entry)} agent={f.agent} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span
            className={`min-w-0 flex-1 truncate text-[13px] leading-5 ${
              unread
                ? 'font-semibold text-slate-900 dark:text-slate-50'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            <span className={unread ? '' : 'font-medium'}>{f.who}</span>
            <span className={`font-normal ${MUTED}`}>{` · ${what}`}</span>
          </span>
          <span className={`shrink-0 text-[11.5px] tabular-nums ${MUTED}`}>
            {now ? shortAgo(entry.at, now) : ''}
          </span>
        </span>
        {wide ? (
          <span className={`block min-w-0 truncate text-xs leading-5 ${MUTED}`}>
            {snippet || f.item}
          </span>
        ) : null}
      </span>
    </a>
  );
});
