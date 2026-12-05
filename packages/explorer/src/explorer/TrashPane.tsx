'use client';

// One space's Trash (one-explorer.md "The Trash", Work Tracker 1492 and 1551): the band saying how long things wait
// here and what the Trash holds now (ShelfIntro), then the loaded items as one card under the space's header (its
// disc, its name, how many, Empty Trash), each row the item's picture, its name and when it was deleted, a meter of
// the days it has left (amber near its end), Restore, and Delete Forever. How long is its space's owner's tier's
// (Work Tracker 1582): 7 days on Free, with the quiet Pro line under the band, 30 on Pro. The list is the Trash view's own paged
// list, so nothing more is fetched. Offline's Trash lists what this browser keeps in the app's Trash.

import { memo, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import type { ShownItem } from '../data/overlay';
import { Button, Tooltip } from '@liveworkspace/ui';
import { ConfirmDialog } from './lazy-dialogs';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import { LIST_CARD, MUTED, WIDE_TRASH } from '../ui/classes';
import { ItemIcon, MyWorkIcon, RestoreIcon, TeamIcon, TrashIcon } from '../ui/icons';
import type { Words } from '../words';
import { useExplorer } from './context';
import { EmptyPane } from './EmptyPane';
import { LocalRow, localTrashed } from './ThisBrowser';
import { BrowserIcon, useHostExtras } from './host';
import { BROWSER_STORAGE_COPY } from '../this-browser';
import { PaneHeader } from './PaneHeader';
import { quoted } from '../quoted';
import { AppMark } from './badges';
import { THUMB_EDGE } from './HomeSection';
import { ShelfIntro, type ShelfStat } from './ShelfIntro';
import { ProNote } from '@liveworkspace/subscription-ui';
import {
  daysLeft,
  daysLeftLabel,
  keptForLabel,
  leavingSoon,
  staySpan,
  TRASH_DAYS,
  trashedOnLabel,
  trashKeepDays,
  trashLine,
  trashProNoteWords,
  trashSpace,
  trashStats,
} from './trash-days';
import { useTrashTier, type TrashTier } from './trash-tier';

function TrashIntro({ words, stats, days }: { words: Words; stats?: ShelfStat[]; days: number }) {
  return (
    <ShelfIntro
      data-trash-intro=""
      data-trash-days={days}
      icon={<TrashIcon />}
      tone="slate"
      title={keptForLabel(days)}
      description={trashLine(words.lowerMany, days)}
      stats={stats}
    />
  );
}

/** On Free, the quiet line every Free limit has (the shared ProNote, Work Tracker 1582): what Free and Pro keep, with
 *  See Pro for the account's own space and Ask an Admin for a team's member. Nothing with Pro off or past Free. */
function TrashProNote({ words, trash }: { words: Words; trash: TrashTier }) {
  if (trash.tier !== 'free') return null;
  return (
    <ProNote owner={trash.owner} limitKey="trashDays" layout="box">
      {trashProNoteWords(words.lowerMany)}
    </ProNote>
  );
}

/** A group's header: the space's disc (yours, or the team's), its name, how many, and an action at its right. */
function TrashGroupHeader({
  id,
  title,
  icon,
  tone,
  count,
  action,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  tone: 'sky' | 'indigo' | 'teal';
  count?: number;
  action?: ReactNode;
}) {
  const TONES = {
    sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/25',
    indigo:
      'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/25',
    teal: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/25',
  } as const;
  return (
    <header className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 dark:border-slate-700/60 dark:bg-slate-900/30">
      <span
        aria-hidden
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 [&_svg]:size-3.5 ${TONES[tone]}`}
      >
        {icon}
      </span>
      <h2
        id={id}
        className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100"
      >
        {title}
      </h2>
      {count !== undefined ? (
        <span className="rounded-full bg-slate-200/70 px-1.5 py-px text-[11px] font-medium tabular-nums text-slate-600 dark:bg-slate-700 dark:text-slate-300">
          <span className="text-optical-line">{count.toLocaleString()}</span>
        </span>
      ) : null}
      <span className="ml-auto flex shrink-0 items-center">{action}</span>
    </header>
  );
}

/** The days an item has left, as a short bar and its words: slate while it has time, amber in the last part of its stay (soonWindow: the last 2 of Free's 7 days, the last 7 of Pro's 30). */
function DaysLeftMeter({
  trashedAt,
  purgeAt,
  now,
}: {
  trashedAt: number;
  purgeAt?: number | null;
  now: number;
}) {
  const days = daysLeft(trashedAt, now, purgeAt);
  const soon = leavingSoon({ trashedAt, purgeAt }, now);
  // Filled against the stay this item was given (7 days on Free, 30 on Pro), so a full week reads as full.
  const fill = Math.max(4, Math.round((days / staySpan({ trashedAt, purgeAt }, now)) * 100));
  return (
    <span
      data-days-left={days}
      data-days-soon={soon ? '' : undefined}
      className={`inline-flex items-center gap-2 text-xs font-medium tabular-nums ${
        soon ? 'text-amber-800 dark:text-amber-200' : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <span
        aria-hidden
        className="relative h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${soon ? 'bg-amber-500' : 'bg-slate-400 dark:bg-slate-500'}`}
          style={{ width: `${fill}%` }}
        />
      </span>
      {daysLeftLabel(trashedAt, now, purgeAt)}
    </span>
  );
}

const QUIET_ACTION =
  'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300';

const TrashRow = memo(function TrashRow({
  item,
  now,
  showApp,
  onRestore,
  onPurge,
}: {
  item: ShownItem;
  now: number;
  showApp: boolean;
  onRestore: (item: ShownItem) => void;
  onPurge: (item: ShownItem) => void;
}) {
  const { renderThumbnail } = useExplorer();
  const name = item.title || 'Untitled';
  const picture = renderThumbnail?.(item, 'row') ?? (
    <span className="text-slate-300 dark:text-slate-600">
      <ItemIcon size={16} />
    </span>
  );
  return (
    <li
      data-trash-row={item.id}
      className="group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition hover:bg-slate-50/80 dark:hover:bg-slate-700/30"
    >
      {/* A deleted item's picture, dimmed: it is out of the way until restored. */}
      <span
        aria-hidden
        className={`h-10 w-14 shrink-0 rounded-lg opacity-70 grayscale-[35%] transition group-hover:opacity-100 group-hover:grayscale-0 ${THUMB_EDGE}`}
      >
        {picture}
      </span>
      <div className="min-w-[10rem] flex-1">
        <p className="flex min-w-0 items-center gap-1.5">
          {showApp ? <AppMark app={item.app} size={14} /> : null}
          <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
            {name}
          </span>
        </p>
        <p className={`mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${MUTED}`}>
          <span>{trashedOnLabel(item)}</span>
          <DaysLeftMeter trashedAt={item.trashedAt ?? now} purgeAt={item.purgeAt} now={now} />
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 max-sm:ml-[4.25rem]">
        <Button
          variant="secondary"
          size="xs"
          aria-label={`Restore ${name}`}
          onClick={() => onRestore(item)}
        >
          <RestoreIcon />
          Restore
        </Button>
        <Tooltip label={`Delete Forever: ${name}`}>
          <button
            type="button"
            // The menu's and the editors' panel's words; the name after them, so a voice command
            // saying what the button shows still finds it.
            aria-label={`Delete Forever: ${name}`}
            onClick={() => onPurge(item)}
            className={QUIET_ACTION}
          >
            <TrashIcon />
            <span className="max-sm:sr-only">Delete Forever</span>
          </button>
        </Tooltip>
      </div>
    </li>
  );
});

/** One space's Trash (one-explorer.md "A space's tabs"): My Work's (`team` null) or a team's, as one card under the
 *  space's header with its Empty Trash. */
export function TrashPane({
  team,
  items,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  team: string | null;
  items: ShownItem[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { actions, teamName, words, openDialog, filter } = useExplorer();
  const [now] = useState(() => Date.now());
  const [purging, setPurging] = useState<ShownItem | null>(null);
  const space = trashSpace(team, teamName);
  const stats = useMemo(() => trashStats(items, now, hasMore, words), [items, now, hasMore, words]);
  const trash = useTrashTier(items);
  const days = trashKeepDays(trash.tier, items, now);
  const showApp = filter === 'all';
  const restore = useCallback((item: ShownItem) => void actions.restore(item), [actions]);

  const list = useRef<HTMLDivElement>(null);
  useFocusAfterRemoval(
    list,
    useMemo(() => rowKeys([], items), [items]),
  );

  if (items.length === 0) return <EmptyPane view={{ kind: 'trash' }} words={words} />;
  return (
    <div ref={list} className={`flex flex-col gap-5 ${WIDE_TRASH}`}>
      <TrashIntro words={words} stats={stats} days={days} />
      <TrashProNote words={words} trash={trash} />
      <section
        aria-labelledby={`trash-${space.key}`}
        data-trash-group={space.key}
        className={LIST_CARD}
      >
        <TrashGroupHeader
          id={`trash-${space.key}`}
          title={space.title}
          icon={team ? <TeamIcon /> : <MyWorkIcon />}
          tone={team ? 'indigo' : 'sky'}
          count={hasMore ? undefined : items.length}
          action={
            <button
              type="button"
              aria-label={`Empty Trash: ${space.title}`}
              onClick={() => openDialog({ kind: 'empty-trash', teamId: team, title: space.title })}
              className={QUIET_ACTION}
            >
              Empty Trash
            </button>
          }
        />
        <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {items.map((item) => (
            <TrashRow
              key={item.id}
              item={item}
              now={now}
              showApp={showApp}
              onRestore={restore}
              onPurge={setPurging}
            />
          ))}
        </ul>
      </section>
      {hasMore ? (
        <div className="flex justify-center">
          <Button variant="secondary" size="sm" onClick={onLoadMore} busy={loadingMore}>
            {loadingMore ? 'Loading…' : 'Show more'}
          </Button>
        </div>
      ) : null}
      {purging ? (
        <ConfirmDialog
          open
          title={`Delete ${quoted(purging.title || 'Untitled')} for good?`}
          message="This cannot be undone."
          confirmLabel="Delete permanently"
          onCancel={() => setPurging(null)}
          onConfirm={() => {
            const item = purging;
            setPurging(null);
            void actions.purge(item);
          }}
        />
      ) : null}
    </div>
  );
}

/** Offline's Trash (`/explorer/trash?space=offline`): what the app's own Trash holds in this browser. Each opens in
 *  its app, whose own Trash restores or deletes it. */
export function OfflineTrashPane() {
  const { words } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const [now] = useState(() => Date.now());
  const trashed = useMemo(() => thisBrowser?.items.filter(localTrashed) ?? [], [thisBrowser]);
  return (
    <div data-explorer-view="trash" data-space="offline">
      {/* Offline's Trash tab: the space's page around it names Offline (one-explorer.md "A space's tabs"). */}
      <PaneHeader />
      {trashed.length === 0 ? (
        <EmptyPane view={{ kind: 'trash' }} words={words} />
      ) : (
        <div className="flex flex-col gap-5">
          <TrashIntro words={words} days={TRASH_DAYS} />
          <section
            aria-labelledby="trash-this-browser"
            data-trash-group="this-browser"
            className={LIST_CARD}
          >
            <TrashGroupHeader
              id="trash-this-browser"
              title={BROWSER_STORAGE_COPY.label}
              icon={<BrowserIcon />}
              tone="teal"
              count={trashed.length}
              action={
                <span className={`text-xs ${MUTED} max-sm:hidden`}>
                  Open one to restore or delete it.
                </span>
              }
            />
            <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {trashed.map((item) => (
                <LocalRow
                  key={item.id}
                  item={item}
                  detail={`Deleted ${DAY_MONTH.format(item.trashedAt!)} · ${daysLeftLabel(item.trashedAt!, now)}`}
                />
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
