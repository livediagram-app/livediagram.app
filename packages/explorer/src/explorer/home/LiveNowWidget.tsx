'use client';

// Live Now on Home's dashboard (one-explorer.md "The movable widgets"): items in the person's spaces edited in the
// chosen window (10 min or 1 hour, kept in this browser), each with who is in its call now (Join opens the call) or
// who edited it last and when. Narrow, a list; wide, two columns. What a section above shows is left out, so the
// line says so when nothing else is live.

import { memo, type ReactNode } from 'react';
import { SegmentedToggle } from '@liveworkspace/ui';
import type { LiveNowWindow } from '@liveworkspace/index-client';
import { useNow } from '../../time';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { SIDEBAR_LABELS } from '../../views';
import { useExplorer } from '../context';
import { DashEmpty } from './DashEmpty';
import { DashPanel } from './DashPanel';
import {
  AiMark,
  Faces,
  HomeItemMenu,
  HomeItemName,
  HomePreview,
  ItemLine,
  LivePulse,
  NameLead,
  callWords,
  minutesAgo,
  useHomeItem,
} from './HomeItem';
import { JoinIcon } from './home-icons';
import type { Look } from './RecentWidget';
import { bodyHeight } from './rows';
import type { ShownLive } from './useHomeDash';

const WINDOWS = [
  { value: '10', label: '10 min', description: 'What was edited in the last 10 minutes.' },
  { value: '60', label: '1 hour', description: 'What was edited in the last hour.' },
] as const;

export function LiveNowWidget({
  live,
  loading,
  window,
  onWindow,
  look,
  showApp,
  viewerId,
  editBar,
  steady = false,
  className = '',
}: {
  live: readonly ShownLive[];
  loading: boolean;
  window: LiveNowWindow;
  onWindow: (next: LiveNowWindow) => void;
  look: Look;
  showApp: boolean;
  viewerId: string | null;
  editBar?: ReactNode;
  /** Beside Recent: keep the full list's height whatever is left (rows.ts). */
  steady?: boolean;
  className?: string;
}) {
  const { teams } = useExplorer();
  const wide = look === 'wide';
  const spaces = [SIDEBAR_LABELS.myWork, ...teams.map((t) => t.name)];
  return (
    <DashPanel
      id="live-now"
      title="Live Now"
      icon={<LivePulse className="!size-2 [&>span]:!size-2" />}
      count={loading || live.length === 0 ? null : String(live.length)}
      busy={loading}
      editBar={editBar}
      minBody={steady ? bodyHeight('live', look, 28) : undefined}
      className={className}
      aside={
        <SegmentedToggle
          label="Edited within"
          value={String(window) as '10' | '60'}
          onChange={(v) => onWindow(Number(v) as LiveNowWindow)}
          options={WINDOWS}
        />
      }
    >
      {loading ? (
        <div aria-hidden className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
          {Array.from({ length: wide ? 4 : 3 }, (_, i) => (
            <div key={i} className="flex min-h-14 items-center gap-3 p-2">
              <div className={`h-10 w-14 shrink-0 rounded-lg ${SKELETON}`} />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className={`h-3.5 w-3/4 ${SKELETON}`} />
                <div className={`h-2.5 w-1/2 ${SKELETON}`} />
              </div>
            </div>
          ))}
        </div>
      ) : live.length === 0 ? (
        <DashEmpty
          kind="live"
          title="All quiet right now"
          action={
            window === 10 ? { label: 'Show the Last Hour', onSelect: () => onWindow(60) } : null
          }
        >
          {`Nothing else was edited in your spaces in the last ${window === 10 ? '10 minutes' : 'hour'}.`}
        </DashEmpty>
      ) : (
        <ul className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
          {live.map((l) => (
            <li key={l.item.id} className="min-w-0">
              <LiveRow live={l} showApp={showApp} viewerId={viewerId} />
            </li>
          ))}
        </ul>
      )}
      <p className={`mt-auto truncate px-2 pb-1 pt-2 text-[11.5px] leading-4 ${MUTED}`}>
        {`Across ${joinSpaces(spaces)}`}
      </p>
    </DashPanel>
  );
}

function joinSpaces(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length > 4) return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const LiveRow = memo(function LiveRow({
  live,
  showApp,
  viewerId,
}: {
  live: ShownLive;
  showApp: boolean;
  viewerId: string | null;
}) {
  const { item, call, editor, editedAt } = live;
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  const now = useNow();
  const mine = editor?.id !== null && editor?.id === viewerId;
  const who = call
    ? `${callWords(call)} in the call`
    : editor
      ? `${mine ? 'You' : (editor.name ?? 'Someone')} edited ${now ? minutesAgo(editedAt, now) : ''}`
      : `Edited ${now ? minutesAgo(editedAt, now) : ''}`;
  const place = bits.place?.label;
  return (
    <div
      data-item-card={item.id}
      data-live-row=""
      className="group relative min-w-0"
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`flex min-h-14 min-w-0 items-center gap-3 rounded-[14px] p-2 ${call?.link ? 'pr-28' : 'pr-16'} transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
      >
        <span className="h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-100 dark:border-slate-700">
          <HomePreview item={item} className="h-full w-full" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <NameLead item={item} showApp={showApp} />
            <HomeItemName
              handle={handle}
              item={item}
              className="text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100"
            />
            <AiMark item={item} />
          </span>
          <ItemLine>
            {call ? <span className="font-semibold text-red-600 dark:text-red-400">● </span> : null}
            {place ? `${who} · ${place}` : who}
          </ItemLine>
        </span>
      </Link>
      <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        {call?.link ? (
          <a
            href={call.link}
            target="_blank"
            rel="noopener"
            aria-label={`Join the call about ${title}`}
            className={`inline-flex h-7 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-[12px] font-bold text-white shadow-sm transition duration-micro hover:bg-red-700 ${FOCUS_RING}`}
          >
            <JoinIcon size={13} />
            Join
          </a>
        ) : (
          <Faces names={call ? call.names : editor?.name && !mine ? [editor.name] : []} />
        )}
        <HomeItemMenu handle={handle} item={item} />
      </span>
    </div>
  );
});
