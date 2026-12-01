'use client';

// Most Used on Home's dashboard (one-explorer.md "The movable widgets"): the items opened most over the last 14 days and
// not shown above, ranked, each with its day chart (DayChart) and how often. Narrow, five rows with the chart beside
// the name; wide, eight in two columns with larger charts. The charts measure every day against the busiest day across
// the list, so rows compare at a glance.

import { memo, useMemo, type ReactNode } from 'react';
import type { ShownItem } from '../../data/overlay';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { DayChart } from '../DayChart';
import { DashEmpty } from './DashEmpty';
import { DashPanel } from './DashPanel';
import { AiMark, HomeItemMenu, HomeItemName, NameLead, useHomeItem } from './HomeItem';
import type { Look } from './RecentWidget';
import { bodyHeight, rowsOf } from './rows';

export function MostUsedWidget({
  used,
  loading,
  look,
  showApp,
  editBar,
  steady = false,
  onPick,
  className = '',
}: {
  used: readonly ShownItem[];
  loading: boolean;
  look: Look;
  showApp: boolean;
  editBar?: ReactNode;
  /** Beside Recent: keep the full list's height whatever is left (rows.ts). */
  steady?: boolean;
  onPick?: (seeLink: boolean) => void;
  className?: string;
}) {
  const wide = look === 'wide';
  const rows = used.slice(0, rowsOf('used', look));
  const peak = useMemo(
    () => rows.reduce((top, i) => Math.max(top, ...(i.useHistory ?? [0])), 0),
    [rows],
  );
  return (
    <DashPanel
      id="most-used"
      title="Most Used"
      busy={loading}
      editBar={editBar}
      minBody={steady ? bodyHeight('used', look, 40) : undefined}
      onPick={onPick}
      className={className}
      aside={<span className={`text-[12.5px] font-semibold ${MUTED}`}>Last 14 Days</span>}
    >
      {loading ? (
        <div aria-hidden className="flex flex-col">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex min-h-14 items-center gap-3 p-2">
              <div className={`h-4 w-4 ${SKELETON}`} />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className={`h-3.5 w-3/4 ${SKELETON}`} />
                <div className={`h-2.5 w-1/2 ${SKELETON}`} />
              </div>
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <DashEmpty kind="used" title="Your favourites gather here">
          What you open most over two weeks rises to the top, with a chart of each day.
        </DashEmpty>
      ) : (
        <>
          <ol className={`grid gap-x-3 ${wide ? 'grid-cols-2' : ''}`}>
            {rows.map((item, i) => (
              <li key={item.id} className="min-w-0">
                <UsedRow item={item} rank={i + 1} peak={peak} showApp={showApp} wide={wide} />
              </li>
            ))}
          </ol>
          {peak > 0 ? (
            <p className={`mt-auto px-2 pb-1 pt-2 text-[11.5px] leading-4 ${MUTED}`}>
              Each square is a day: 14 days ago on the left, today on the right.
            </p>
          ) : null}
        </>
      )}
    </DashPanel>
  );
}

const UsedRow = memo(function UsedRow({
  item,
  rank,
  peak,
  showApp,
  wide,
}: {
  item: ShownItem;
  rank: number;
  peak: number;
  showApp: boolean;
  wide: boolean;
}) {
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  const opens = item.useOpens ?? item.useDays ?? 0;
  return (
    <div
      data-item-card={item.id}
      className="group relative min-w-0"
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`flex min-h-14 min-w-0 items-center gap-3 rounded-[14px] p-2 pr-11 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
      >
        <span
          aria-hidden
          className="w-5 shrink-0 text-center text-[13px] font-extrabold tabular-nums text-slate-400 dark:text-slate-500"
        >
          {rank}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <NameLead item={item} showApp={showApp} />
            <HomeItemName
              handle={handle}
              item={item}
              className="text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100"
            />
            <AiMark item={item} />
          </span>
          <span className={`flex min-w-0 items-center gap-2 text-xs leading-[18px] ${MUTED}`}>
            {item.useHistory ? (
              <span className={wide ? '[&_[data-day-level]]:h-3 [&_[data-day-level]]:w-2' : ''}>
                <DayChart history={item.useHistory} peak={peak} app={item.app} />
              </span>
            ) : null}
            <span className="truncate tabular-nums">
              {opens === 1 ? '1 open' : `${opens} opens`}
            </span>
          </span>
        </span>
      </Link>
      <span className="absolute right-2 top-1/2 -translate-y-1/2">
        <HomeItemMenu handle={handle} item={item} />
      </span>
    </div>
  );
});
