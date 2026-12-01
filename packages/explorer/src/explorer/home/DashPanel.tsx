'use client';

// One panel of Home's dashboard (one-explorer.md "Home's dashboard"): a bordered surface, labelled by its heading,
// with a count beside the heading and the panel's own controls at its right (See All, Open Inbox, Live Now's window,
// Reorder). It fills the height its place gives it, so panels side by side end level. While the layout is edited, a
// movable widget's panel wears its move bar over the heading (`editBar`).

import type { MouseEvent, ReactNode } from 'react';
import { FOCUS_RING, SECTION_LINK } from '../../ui/classes';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';

export const DASH_SURFACE =
  'rounded-[20px] border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700 dark:bg-slate-800';

const HEADING = 'text-base font-extrabold tracking-[-0.02em] text-[#17153a] dark:text-slate-100';

export function DashPanel({
  id,
  title,
  icon,
  count,
  aside,
  busy = false,
  editBar,
  onPick,
  minBody,
  className = '',
  bodyClassName = '',
  children,
}: {
  id: string;
  title: string;
  /** Before the heading (Live Now's pulse). */
  icon?: ReactNode;
  /** A quiet count after the heading ("4 of 6", "3 new"). */
  count?: string | null;
  /** At the heading's right. */
  aside?: ReactNode;
  busy?: boolean;
  /** Edit Layout's bar for a movable widget, over the heading while editing. */
  editBar?: ReactNode;
  /** A link followed in the panel: an item (false) or its heading's link (true), for Home's telemetry. */
  onPick?: (seeLink: boolean) => void;
  /** The body's height whatever it holds (a widget's full list), so a column's height never depends on what the
   *  widgets above took: Recent's fit beside it stays put. */
  minBody?: number;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const headingId = `home-${id}`;
  return (
    <section
      aria-labelledby={headingId}
      aria-busy={busy}
      data-home-section={id}
      onClickCapture={
        onPick
          ? (e) => {
              const link = (e.target as Element).closest?.('a[href]');
              if (link) onPick(link.hasAttribute('data-see-link'));
            }
          : undefined
      }
      className={`flex min-w-0 flex-col ${DASH_SURFACE} ${className}`}
    >
      {editBar}
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pb-2 pt-3.5">
        <h2 id={headingId} className={`flex min-w-0 items-center gap-2 ${HEADING}`}>
          {icon}
          <span className="truncate">{title}</span>
          {count ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11.5px] font-bold tabular-nums tracking-normal text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              <span className="text-optical-centre">{count}</span>
            </span>
          ) : null}
        </h2>
        {aside ? <div className="flex shrink-0 items-center gap-2">{aside}</div> : null}
      </div>
      <div
        className={`flex min-h-0 flex-1 flex-col px-2 pb-2 ${bodyClassName}`}
        style={minBody ? { minHeight: minBody } : undefined}
      >
        {children}
      </div>
    </section>
  );
}

/** A link at a panel's heading (See All, Open Inbox): the Explorer's own navigation, a new tab on a modified click. */
export function PanelLink({
  view,
  label,
  onFollow,
}: {
  view: ExplorerView;
  label: string;
  onFollow?: () => void;
}) {
  const { viewHref, navigate } = useExplorer();
  return (
    <a
      href={viewHref(view)}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onFollow?.();
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(view);
      }}
      className={`${SECTION_LINK} ${FOCUS_RING}`}
      data-see-link=""
    >
      {label}
    </a>
  );
}

/** A panel's quiet line when it has nothing to show. */
export function PanelEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="flex flex-1 items-center justify-center px-4 py-6 text-center text-[13px] leading-5 text-slate-500 dark:text-slate-400">
      {children}
    </p>
  );
}
