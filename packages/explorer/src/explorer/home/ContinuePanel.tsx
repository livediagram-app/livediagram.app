'use client';

// Continue (one-explorer.md "Continue"): the one thing the person was last on, opened or made, whichever is later.
// Its real preview fills the panel's height beside its words: kind and app, its name, where it lives, when, and who is
// in it now (its call) or who edited it last (Live Now's read). Continue opens it. Under it, on a roomy pane, Before
// That: the next three by the same rule. On a phone it is compact: the preview over the words, no runner-ups.

import type { ReactNode } from 'react';
import { Tooltip } from '@liveworkspace/ui';
import type { ShownItem } from '../../data/overlay';
import type { ThisBrowserItem } from '../../this-browser';
import { relativeSince } from '../../time';
import { useNow } from '../../time';
import { FOCUS_RING, MUTED } from '../../ui/classes';
import { SIDEBAR_LABELS } from '../../views';
import { kindWords, siteOf } from '../../words';
import { AppMark } from '../badges';
import { useThisBrowserDrag } from '../../drag/drag';
import { useExplorer } from '../context';
import { LocalPreview } from '../LocalPreview';
import { useThisBrowserItems } from '../ThisBrowser';
import { activityKind, type Activity } from './dashboard';
import { DashPanel } from './DashPanel';
import {
  AiMark,
  Faces,
  HomeItemMenu,
  HomeItemName,
  HomePreview,
  LiveMark,
  callWords,
  minutesAgo,
  useHomeItem,
  type LiveInfo,
} from './HomeItem';
import { ArrowRightIcon } from './home-icons';

type Candidate = ShownItem | ThisBrowserItem;
const isIndexItem = (item: Candidate): item is ShownItem => 'app' in item;

/** When the person was last on it, in words: "Opened 12 min ago", "Made yesterday". */
function whenWords(a: Activity<Candidate>, now: number): string {
  return `${a.made ? 'Made' : 'Opened'} ${relativeSince(a.at, now)}`;
}

const CONTINUE_BUTTON = `inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white shadow-[0_8px_20px_-10px_color-mix(in_oklab,var(--color-brand-600)_80%,transparent)] transition duration-micro hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-600 ${FOCUS_RING}`;

export function ContinuePanel({
  continueWith,
  before,
  liveOf,
  compact,
  onPick,
  className = '',
}: {
  continueWith: Activity<Candidate>;
  before: readonly Activity<Candidate>[];
  liveOf: (id: string) => LiveInfo | null;
  compact: boolean;
  onPick?: (seeLink: boolean) => void;
  className?: string;
}) {
  const now = useNow();
  const item = continueWith.item;
  return (
    <DashPanel
      id="continue"
      title="Continue"
      aside={
        now ? (
          <span className={`text-[12.5px] font-medium ${MUTED}`}>
            {whenWords(continueWith, now)}
          </span>
        ) : null
      }
      onPick={onPick}
      className={className}
    >
      {isIndexItem(item) ? (
        <ContinueCard
          item={item}
          activity={activityKind(continueWith)}
          live={liveOf(item.id)}
          compact={compact}
          now={now}
        />
      ) : (
        <LocalContinueCard item={item} activity={activityKind(continueWith)} compact={compact} />
      )}
      {before.length > 0 && !compact ? (
        <div className="mt-2 flex min-w-0 items-center gap-2 border-t border-slate-100 px-2 pt-2 dark:border-slate-700/70">
          <ul aria-label="Before That" className="grid min-w-0 flex-1 grid-cols-3 gap-2">
            {before.map((a) => (
              <li key={a.item.id} className="min-w-0" data-activity={activityKind(a)}>
                <BeforeRow activity={a} now={now} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </DashPanel>
  );
}

function ContinueCard({
  item,
  activity,
  live,
  compact,
  now,
}: {
  item: ShownItem;
  activity: 'made' | 'opened';
  live: LiveInfo | null;
  compact: boolean;
  now: number | null;
}) {
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  const site = siteOf(item.app);
  const presence =
    live?.kind === 'call' ? (
      <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 py-1 pl-1 pr-3 text-[12px] font-semibold text-white shadow-lg backdrop-blur-sm">
        <Faces names={live.names.slice(0, live.people)} size={22} ring="ring-slate-900/80" />
        <span className="text-optical-line">{`${callWords(live)} ${live.people === 1 ? 'is' : 'are'} here`}</span>
      </span>
    ) : null;
  return (
    <div
      data-item-card={item.id}
      data-continue=""
      data-activity={activity}
      className={`group relative grid min-h-0 flex-1 gap-4 p-2 ${compact ? 'grid-cols-1' : 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'}`}
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`relative block ${compact ? 'h-32' : 'min-h-44'} overflow-hidden rounded-2xl border border-slate-200 transition duration-micro hover:border-brand-300 dark:border-slate-700 ${FOCUS_RING}`}
      >
        <HomePreview item={item} className="absolute inset-0 [&>*]:h-full [&>*]:w-full" />
        {presence ? <span className="absolute bottom-3 left-3">{presence}</span> : null}
        {live?.kind === 'edited' && now ? (
          <span className="absolute left-3 top-3">
            <LiveMark live={live} now={now} />
          </span>
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-col justify-center gap-1.5 py-1">
        <span className={`flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold ${MUTED}`}>
          <AppMark app={item.app} size={14} />
          <span className="truncate">{`${kindWords(item.app).one} · ${site.name}`}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <HomeItemName
            handle={handle}
            item={item}
            className="text-[22px] font-extrabold leading-7 tracking-[-0.02em] text-[#17153a] dark:text-slate-100"
          />
          <AiMark item={item} />
        </span>
        <ContinueFacts item={item} live={live} place={bits.place?.label ?? null} now={now} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Link href={bits.href} aria-label={`Continue ${title}`} className={CONTINUE_BUTTON}>
            Continue
            <ArrowRightIcon size={15} />
          </Link>
          <span className="ml-auto">
            <HomeItemMenu handle={handle} item={item} reveal={false} />
          </span>
        </div>
      </div>
    </div>
  );
}

/** Where it lives, and who else is on it: "Design Team", "Edited by Priya 5 min ago". */
function ContinueFacts({
  item,
  live,
  place,
  now,
}: {
  item: ShownItem;
  live: LiveInfo | null;
  place: string | null;
  now: number | null;
}) {
  const lines: ReactNode[] = [];
  if (place) lines.push(<span key="place">{place}</span>);
  if (live?.kind === 'edited' && now)
    lines.push(
      <span key="edit" className="inline-flex items-center gap-1.5">
        {live.name ? <Faces names={[live.name]} size={18} /> : null}
        {`Edited by ${live.name ?? 'someone'} ${minutesAgo(live.at, now)}`}
      </span>,
    );
  else if (item.updatedAt > (item.lastOpenedAt ?? 0) && now)
    lines.push(<span key="changed">{`Changed ${relativeSince(item.updatedAt, now)}`}</span>);
  return <div className={`flex flex-col gap-1 text-[13px] leading-5 ${MUTED}`}>{lines}</div>;
}

function LocalContinueCard({
  item,
  activity,
  compact,
}: {
  item: ThisBrowserItem;
  activity: 'made' | 'opened';
  compact: boolean;
}) {
  const { app } = useExplorer();
  const { host } = useThisBrowserItems();
  const title = item.title || 'Untitled';
  const href = host?.itemHref(item);
  const drag = useThisBrowserDrag(item);
  return (
    <div
      {...drag}
      data-item-card={item.id}
      data-continue=""
      data-activity={activity}
      data-this-browser-card=""
      className={`relative grid min-h-0 flex-1 gap-4 p-2 ${compact ? 'grid-cols-1' : 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'}`}
    >
      <a
        href={href}
        aria-label={title}
        className={`relative block ${compact ? 'h-32' : 'min-h-44'} overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 ${FOCUS_RING}`}
      >
        <LocalPreview app={app} iconSize={36} className="absolute inset-0" />
      </a>
      <div className="flex min-w-0 flex-col justify-center gap-1.5 py-1">
        <span className={`flex items-center gap-1.5 text-[12.5px] font-semibold ${MUTED}`}>
          <AppMark app={app} size={14} />
          {`${kindWords(app).one} · ${SIDEBAR_LABELS.thisBrowser}`}
        </span>
        <span className="truncate text-[22px] font-extrabold leading-7 tracking-[-0.02em] text-[#17153a] dark:text-slate-100">
          {title}
        </span>
        <div className="mt-2">
          <a href={href} aria-label={`Continue ${title}`} className={CONTINUE_BUTTON}>
            Continue
            <ArrowRightIcon size={15} />
          </a>
        </div>
      </div>
    </div>
  );
}

/** One of Before That's runner-ups: a small thumbnail, the name and when. */
function BeforeRow({ activity, now }: { activity: Activity<Candidate>; now: number | null }) {
  const { Link, itemHref } = useExplorer();
  const { host } = useThisBrowserItems();
  const { app } = useExplorer();
  const item = activity.item;
  const title = item.title || 'Untitled';
  const index = isIndexItem(item);
  const body = (
    <>
      <span className="flex h-9 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-100 dark:border-slate-700">
        {index ? (
          <HomePreview item={item} className="h-full w-full" />
        ) : (
          <LocalPreview app={app} iconSize={14} className="h-full w-full" />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-semibold leading-5 text-[#17153a] dark:text-slate-100">
          {title}
        </span>
        <span className={`truncate text-[11.5px] leading-4 ${MUTED}`}>
          {now ? relativeSince(activity.at, now) : ''}
        </span>
      </span>
    </>
  );
  const cls = `flex min-h-12 min-w-0 items-center gap-2 rounded-xl p-1.5 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`;
  return (
    <Tooltip label={title}>
      {index ? (
        <Link href={itemHref(item)} aria-label={title} className={cls}>
          {body}
        </Link>
      ) : (
        <a href={host?.itemHref(item)} aria-label={title} className={cls}>
          {body}
        </a>
      )}
    </Tooltip>
  );
}
