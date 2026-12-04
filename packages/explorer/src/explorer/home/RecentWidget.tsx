'use client';

// Recent on Home's dashboard (one-explorer.md "The movable widgets"): what the person opened or made lately and no
// section above shows, newest first. Wide, app filter chips (each app's prism and logotype, with how many) over a grid
// of preview cards; narrow, rows. Recent is the dashboard's elastic widget: beside a taller column it shows the whole
// rows of cards that fit the height it is given (never a cut card), at least two (four rows narrow); alone, three rows
// of cards (eight rows narrow). The chosen chip is kept in this browser.

import { memo, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { BRAND_APPS, BrandMark } from '@liveworkspace/brand';
import { CountBadge, Tooltip } from '@liveworkspace/ui';
import type { App } from '@liveworkspace/index-client';
import type { ShownItem } from '../../data/overlay';
import type { ThisBrowserItem } from '../../this-browser';
import { relativeSince, useNow } from '../../time';
import { FOCUS_RING, SKELETON } from '../../ui/classes';
import { useRowMenu, EllipsisTriggerButton } from '../../ui/RowMenu';
import { readStored, writeStored } from '../../ui/storage';
import { SIDEBAR_LABELS } from '../../views';
import { siteOf } from '../../words';
import { useThisBrowserDrag } from '../../drag/drag';
import { useExplorer } from '../context';
import { LocalPreview } from '../LocalPreview';
import { ThisBrowserItemMenu, useThisBrowserItems } from '../ThisBrowser';
import { activityKind, type Activity } from './dashboard';
import { DashEmpty } from './DashEmpty';
import { DashPanel, PanelLink } from './DashPanel';
import {
  AiMark,
  HomeItemMenu,
  HomeItemName,
  HomePreview,
  ItemLine,
  NameLead,
  LiveMark,
  PinButton,
  useHomeItem,
  type LiveInfo,
} from './HomeItem';
import { useBrowserValue } from '../../ui/useChanged';

type Candidate = ShownItem | ThisBrowserItem;
const isIndexItem = (item: Candidate): item is ShownItem => 'app' in item;

/** The room a short Recent needs left under its cards before it fills it with a note. */
const TAIL_MIN = 200;

export const RECENT_APP_KEY = 'liveworkspace:explorer-home-recent-app';
const readRecentApp = () => readStored(RECENT_APP_KEY);
// A card's height and the gaps, for whole rows: the grid's rows are this tall.
const CARD_H = 184;
const CARD_MIN_W = 188;
const ROW_H = 60;
const GAP = 12;

export type Look = 'wide' | 'narrow';

/** How many whole rows of `size` (with `gap` between) fit in `height`, at least `min`. */
export function rowsThatFit(height: number, size: number, gap: number, min: number): number {
  return Math.max(min, Math.floor((height + gap) / (size + gap)));
}

/** How many columns of at least `min` wide fit in `width`, between 1 and `max`. */
export function columnsThatFit(width: number, min: number, gap: number, max: number): number {
  return Math.max(1, Math.min(max, Math.floor((width + gap) / (min + gap))));
}

function useBox<T extends HTMLElement>() {
  // A callback ref: the area mounts after the loading placeholders, so the observer starts with it.
  const [el, ref] = useState<T | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setBox((b) =>
        Math.round(b.width) === Math.round(r.width) && Math.round(b.height) === Math.round(r.height)
          ? b
          : { width: r.width, height: r.height },
      );
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return { ref, box };
}

const appOfCandidate = (item: Candidate, hostApp: App): App =>
  isIndexItem(item) ? item.app : hostApp;

export function RecentWidget({
  recent,
  look,
  elastic,
  showApp,
  editBar,
  loading = false,
  liveOf,
  onFit,
  onPick,
  className = '',
}: {
  recent: readonly Activity<Candidate>[];
  look: Look;
  /** Beside a taller column: fill the height given, in whole rows. */
  elastic: boolean;
  showApp: boolean;
  editBar?: ReactNode;
  loading?: boolean;
  /** Its live call, or someone else's edit just now: the red Live mark on the card. */
  liveOf?: (id: string) => LiveInfo | null;
  /** How many cards fit now, so the dashboard leaves the rest to the widgets after Recent. */
  onFit?: (n: number) => void;
  onPick?: (seeLink: boolean) => void;
  className?: string;
}) {
  const { app: hostApp, navigate } = useExplorer();
  // The chip this browser chose last, read once the page is in the browser; one picked here wins.
  const saved = useBrowserValue(readRecentApp, null);
  const [picked, setChosen] = useState<App | 'all' | null>(null);
  const chosen = picked ?? (saved && saved in BRAND_APPS ? (saved as App) : 'all');
  const counts = useMemo(() => {
    const out = new Map<App, number>();
    for (const a of recent) {
      const app = appOfCandidate(a.item, hostApp);
      out.set(app, (out.get(app) ?? 0) + 1);
    }
    return out;
  }, [recent, hostApp]);
  // A chip whose app has nothing here any more falls back to All.
  const filter = showApp && chosen !== 'all' && counts.has(chosen) ? chosen : 'all';
  const shown = useMemo(
    () =>
      filter === 'all' ? recent : recent.filter((a) => appOfCandidate(a.item, hostApp) === filter),
    [recent, filter, hostApp],
  );
  const choose = (next: App | 'all') => {
    setChosen(next);
    writeStored(RECENT_APP_KEY, next);
  };
  const { ref, box } = useBox<HTMLDivElement>();
  const wide = look === 'wide';
  const cols = wide ? columnsThatFit(box.width, CARD_MIN_W, GAP, 6) : 1;
  const minRows = wide ? 2 : 4;
  const rows = elastic
    ? rowsThatFit(box.height, wide ? CARD_H : ROW_H, wide ? GAP : 4, minRows)
    : wide
      ? 3
      : 8;
  const fits = shown.slice(0, cols * rows);
  const measured = box.width > 0;
  const stretch = elastic && wide && fits.length === cols * rows;
  const capacity = cols * rows;
  useEffect(() => {
    if (measured) onFit?.(capacity);
  }, [measured, capacity, onFit]);
  const minHeight = minRows * (wide ? CARD_H + GAP : ROW_H + 4);
  // A short list in a tall panel: the room under its last row says what gathers there, rather than stand blank.
  const usedHeight =
    Math.ceil(fits.length / cols) * (wide ? CARD_H + GAP : ROW_H + 4) + (wide ? 16 : 0);
  const tail = elastic && !stretch && measured && box.height - usedHeight >= TAIL_MIN;
  const chips =
    showApp && counts.size > 1 ? (
      <AppChips
        counts={counts}
        total={recent.length}
        value={filter}
        onChange={choose}
        compact={!wide}
      />
    ) : null;
  return (
    <DashPanel
      id="recent"
      title="Recent"
      editBar={editBar}
      busy={loading}
      onPick={onPick}
      className={className}
      aside={<PanelLink view={{ kind: 'recent' }} label="See All" />}
    >
      {chips && !loading ? <div className="px-2 pb-2">{chips}</div> : null}
      {loading ? (
        <div aria-hidden className={`grid gap-3 p-2 ${wide ? 'grid-cols-3' : ''}`}>
          {Array.from({ length: wide ? 6 : 4 }, (_, i) => (
            <div key={i} className={`${wide ? 'h-44' : 'h-12'} rounded-2xl ${SKELETON}`} />
          ))}
        </div>
      ) : recent.length === 0 ? (
        <DashEmpty
          kind="recent"
          title="Nothing more to show"
          action={{ label: 'See All Recent', onSelect: () => navigate({ kind: 'recent' }) }}
        >
          What you opened lately is already above. Recent lists every one.
        </DashEmpty>
      ) : (
        <div
          ref={ref}
          data-recent-look={look}
          data-recent-fit={elastic ? 'elastic' : 'natural'}
          className={elastic ? 'relative flex-1' : 'relative'}
          style={elastic ? { minHeight } : undefined}
        >
          <ul
            className={`${stretch ? 'absolute inset-0' : elastic ? 'absolute inset-x-0 top-0' : ''} grid ${wide ? 'gap-3 p-2' : 'gap-1'}`}
            style={
              wide
                ? {
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    // Full rows share the height they are given, so no strip is left under the last.
                    gridAutoRows: stretch ? 'minmax(0, 1fr)' : `${CARD_H}px`,
                  }
                : undefined
            }
          >
            {fits.map((a) => (
              <li key={a.item.id} className="min-w-0" data-activity={activityKind(a)}>
                {isIndexItem(a.item) ? (
                  <RecentCard
                    item={a.item}
                    activity={a}
                    wide={wide}
                    showApp={showApp}
                    live={liveOf?.(a.item.id) ?? null}
                  />
                ) : (
                  <LocalRecentCard item={a.item} activity={a} wide={wide} />
                )}
              </li>
            ))}
          </ul>
          {tail ? (
            <div className="absolute inset-x-0 bottom-0 flex" style={{ top: usedHeight }}>
              <DashEmpty kind="recent" title="More lands here as you work">
                Everything you open or make shows here, newest first.
              </DashEmpty>
            </div>
          ) : null}
        </div>
      )}
    </DashPanel>
  );
}

/** The app filter: All, then a chip per app with items here (its prism and logotype, and how many). */
function AppChips({
  counts,
  total,
  value,
  onChange,
  compact,
}: {
  counts: ReadonlyMap<App, number>;
  total: number;
  value: App | 'all';
  onChange: (next: App | 'all') => void;
  compact: boolean;
}) {
  const apps = (Object.keys(BRAND_APPS) as App[]).filter((a) => counts.has(a));
  const chip = (on: boolean) =>
    `inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] font-bold transition duration-micro ${
      on
        ? 'border-brand-300 bg-brand-50 text-[#17153a] ring-2 ring-brand-500/20 dark:border-brand-400/60 dark:bg-brand-500/15 dark:text-slate-50'
        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/60'
    } ${FOCUS_RING}`;
  return (
    <div role="group" aria-label="Filter Recent by app" className="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={value === 'all'}
        onClick={() => onChange('all')}
        className={chip(value === 'all')}
      >
        All
        <Count n={total} on={value === 'all'} />
      </button>
      {apps.map((app) => {
        const name = siteOf(app).name;
        const n = counts.get(app)!;
        return (
          <Tooltip label={compact ? name : ''}>
            <button
              key={app}
              type="button"
              aria-pressed={value === app}
              aria-label={`${name}, ${n}`}
              onClick={() => onChange(app)}
              className={chip(value === app)}
            >
              <BrandMark app={app} className="size-4" />
              {compact ? null : <Logotype app={app} />}
              <Count n={n} on={value === app} />
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** An app's logotype: "live" in the app's colour, then its word. */
export function Logotype({ app }: { app: App }) {
  const { word, lockup } = BRAND_APPS[app];
  return (
    <span aria-hidden className="tracking-[-0.02em]">
      <span
        className="text-[var(--lt-light)] dark:text-[var(--lt-dark)]"
        style={
          {
            '--lt-light': lockup.light.accent,
            '--lt-dark': lockup.dark.accent,
          } as React.CSSProperties
        }
      >
        live
      </span>
      {word}
    </span>
  );
}

/** A chip's count: the shared count pill, neutral, or brand on the chosen chip. */
function Count({ n, on }: { n: number; on: boolean }) {
  return <CountBadge count={n} size="md" tone={on ? 'brand' : 'neutral'} />;
}

function placeLine(
  activity: Activity<Candidate>,
  place: string | null,
  now: number | null,
): string {
  if (!now) return place ?? '';
  const when = `${activity.made ? 'Made' : 'Opened'} ${relativeSince(activity.at, now)}`;
  return place ? `${when} · ${place}` : when;
}

const RecentCard = memo(function RecentCard({
  item,
  activity,
  wide,
  showApp,
  live,
}: {
  item: ShownItem;
  activity: Activity<Candidate>;
  wide: boolean;
  showApp: boolean;
  live: LiveInfo | null;
}) {
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  const now = useNow();
  const line = placeLine(activity, bits.place?.label ?? null, now);
  if (!wide)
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
          className={`flex min-h-14 min-w-0 items-center gap-3 rounded-[14px] p-2 pr-20 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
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
            <ItemLine>{line}</ItemLine>
          </span>
        </Link>
        <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          <PinButton item={item} />
          <HomeItemMenu handle={handle} item={item} />
        </span>
      </div>
    );
  return (
    <div
      data-item-card={item.id}
      className="group relative min-w-0"
      style={{ height: '100%', minHeight: CARD_H }}
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-micro hover:border-brand-300 hover:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-brand-300)_25%,transparent),0_18px_36px_-16px_color-mix(in_oklab,var(--color-brand-600)_45%,transparent)] motion-safe:hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand-400/60 ${FOCUS_RING}`}
      >
        <span className="relative block flex-1 border-b border-slate-100 dark:border-slate-700">
          <HomePreview item={item} className="absolute inset-0 [&>*]:h-full [&>*]:w-full" />
          {live && now ? (
            <span className="pointer-events-none absolute left-2 top-2">
              <LiveMark live={live} now={now} />
            </span>
          ) : null}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <NameLead item={item} showApp={showApp} />
            <HomeItemName
              handle={handle}
              item={item}
              className="text-[13.5px] font-semibold leading-5 text-[#17153a] dark:text-slate-100"
            />
            <AiMark item={item} />
          </span>
          <ItemLine>{line}</ItemLine>
        </span>
      </Link>
      <span className="absolute right-2 top-2 flex items-center gap-1">
        <PinButton item={item} />
        <HomeItemMenu handle={handle} item={item} />
      </span>
    </div>
  );
});

/** An Offline item among Recent's: its picture is the browser it lives in, Offline's own menu. */
const LocalRecentCard = memo(function LocalRecentCard({
  item,
  activity,
  wide,
}: {
  item: ThisBrowserItem;
  activity: Activity<Candidate>;
  wide: boolean;
}) {
  const { app } = useExplorer();
  const { host } = useThisBrowserItems();
  const menu = useRowMenu();
  const drag = useThisBrowserDrag(item);
  const now = useNow();
  const title = item.title || 'Untitled';
  const line = placeLine(activity, SIDEBAR_LABELS.thisBrowser, now);
  const href = host?.itemHref(item);
  const trigger = (
    <>
      <EllipsisTriggerButton
        {...menu.triggerProps}
        reveal
        size="md"
        label={`Menu for ${title}`}
        className={`bg-white/90 shadow-sm ring-1 ring-slate-200 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100 dark:bg-slate-900/90 dark:ring-slate-700 ${FOCUS_RING}`}
      />
      {menu.open ? (
        <ThisBrowserItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </>
  );
  return (
    <div
      data-item-card={item.id}
      data-this-browser-card=""
      className="group relative min-w-0"
      style={wide ? { height: '100%', minHeight: CARD_H } : undefined}
      onContextMenu={menu.onContextMenu}
      {...drag}
    >
      <a
        href={href}
        aria-label={title}
        className={
          wide
            ? `flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-micro hover:border-brand-300 dark:border-slate-700 dark:bg-slate-800 ${FOCUS_RING}`
            : `flex min-h-14 min-w-0 items-center gap-3 rounded-[14px] p-2 pr-12 transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`
        }
      >
        <span
          className={
            wide
              ? 'relative block flex-1 border-b border-slate-100 dark:border-slate-700'
              : 'h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-100 dark:border-slate-700'
          }
        >
          <LocalPreview
            app={app}
            iconSize={wide ? 28 : 16}
            className={wide ? 'absolute inset-0' : 'h-full w-full'}
          />
          <span className="sr-only" data-this-browser="">
            {SIDEBAR_LABELS.thisBrowser}
          </span>
        </span>
        <span className={`flex min-w-0 flex-col gap-0.5 ${wide ? 'px-3 py-2.5' : 'flex-1'}`}>
          <span className="truncate text-[13.5px] font-semibold leading-5 text-[#17153a] dark:text-slate-100">
            {title}
          </span>
          <ItemLine>{line}</ItemLine>
        </span>
      </a>
      <span className={`absolute right-2 ${wide ? 'top-2' : 'top-1/2 -translate-y-1/2'}`}>
        {trigger}
      </span>
    </div>
  );
});
