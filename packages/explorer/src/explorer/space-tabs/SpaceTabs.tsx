'use client';

// A space's tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): one tablist over every space's
// page, Files, Assets and Trash, and a team's People, Usage and Audit Log after them. The arrow keys move between them
// (the WAI-ARIA tabs pattern, activating as they move). The Trash tab is also the space's Trash target: while something
// of the space drags it wakes (dashed, "Drop to Trash"), fills while the drag is over it and takes the drop, as the
// sidebar's Trash row did before the tabs. Its own chunk (lazy-panes.ts SpaceTabs): a placeholder of its height stands
// in while it lands, so the open tab's content never moves.

import { useEffect, useRef, useState } from 'react';
import {
  TRASH_BIN,
  TRASH_OVER,
  TRASH_WAITING,
  useTrashTarget,
  type TrashSpace,
} from '../../drag/drag';
import { TrashIcon } from '../../ui/icons';
import { SPACE_TAB_LABELS, type SpaceTab } from './space';

const TAB =
  '-mb-px inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 text-sm max-sm:gap-1.5 max-sm:px-2 font-semibold transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500';
const TAB_ON = 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white';
const TAB_OFF =
  'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100';

export function SpaceTabs({
  space,
  label,
  tabs,
  current,
  counts = {},
  onTab,
}: {
  space: TrashSpace;
  /** The tablist's name: the space's ("My Work", the team's name). */
  label: string;
  tabs: readonly SpaceTab[];
  current: SpaceTab;
  counts?: Partial<Record<SpaceTab, number | null>>;
  onTab: (tab: SpaceTab) => void;
}) {
  const refs = useRef<Partial<Record<SpaceTab, HTMLButtonElement | null>>>({});
  const list = useRef<HTMLDivElement>(null);
  const trash = useTrashTarget(space);
  // A narrow screen scrolls the bar: the open tab is kept in view, and the far edge fades while tabs lie past it.
  const [more, setMore] = useState(false);
  const measure = () => {
    const el = list.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [tabs.length]);
  useEffect(() => {
    const el = list.current;
    const on = refs.current[current];
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = Math.max(0, on.offsetLeft + on.offsetWidth - el.clientWidth + 24);
  }, [current]);
  const step = (from: SpaceTab, by: number) => {
    const next = tabs[(tabs.indexOf(from) + by + tabs.length) % tabs.length]!;
    onTab(next);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      data-space-tabs=""
      data-more={more ? '' : undefined}
      ref={list}
      onScroll={measure}
      className="relative -mx-1 flex gap-1 overflow-x-auto max-sm:gap-0 data-[more]:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] border-b border-slate-200 px-1 pt-1 [scrollbar-width:none] dark:border-slate-700"
    >
      {tabs.map((t) => {
        const on = t === current;
        const count = counts[t];
        const target = t === 'trash' && trash.state !== 'rest';
        return (
          <button
            key={t}
            ref={(el) => void (refs.current[t] = el)}
            type="button"
            role="tab"
            id={`space-tab-${t}`}
            aria-selected={on}
            aria-controls={`space-panel-${t}`}
            tabIndex={on ? 0 : -1}
            data-space-tab={t}
            // The team page's tests and styles still find its tabs by their old name.
            data-team-tab={t}
            onClick={() => onTab(t)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') step(t, 1);
              else if (e.key === 'ArrowLeft') step(t, -1);
              else if (e.key === 'Home') step(tabs[tabs.length - 1]!, 1);
              else if (e.key === 'End') step(tabs[0]!, -1);
              else return;
              e.preventDefault();
            }}
            {...(t === 'trash' ? trash.handlers : {})}
            data-trash-bin={t === 'trash' ? trash.state : undefined}
            // Mid-drag the Trash tab shows what it takes; its name stays Trash.
            aria-label={target ? SPACE_TAB_LABELS[t] : undefined}
            className={`${TAB} ${
              target
                ? `rounded-t-lg border border-b-2 ${
                    trash.state === 'over'
                      ? `${TRASH_OVER} text-white`
                      : `${TRASH_WAITING} text-brand-800 dark:text-brand-200`
                  }`
                : on
                  ? TAB_ON
                  : TAB_OFF
            }`}
          >
            {t === 'trash' ? (
              <span
                aria-hidden
                // On a phone the icon shows only while the tab is a drop target, so every tab fits the width.
                className={`flex transition-transform duration-short ease-out [&_svg]:size-4 ${target ? '' : 'max-sm:hidden'} ${TRASH_BIN[trash.state]}`}
              >
                <TrashIcon />
              </span>
            ) : null}
            {target ? (trash.words ?? SPACE_TAB_LABELS[t]) : SPACE_TAB_LABELS[t]}
            {t === 'trash' ? (
              // The target's words for assistive technology, as they change; the tab keeps its name, Trash.
              <span role="status" aria-live="polite" className="sr-only">
                {trash.words ?? ''}
              </span>
            ) : null}
            {typeof count === 'number' && !target ? (
              <span
                className={`rounded-full px-1.5 py-px text-[11px] tabular-nums ${
                  on
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="text-optical-line">{count.toLocaleString()}</span>
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
