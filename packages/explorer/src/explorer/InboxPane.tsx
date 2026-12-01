'use client';

// The Inbox (one-explorer-contracts.md "Inbox"): what is outstanding for the person, across every app whatever the
// Explorer's app filter (which the Inbox's header leaves out), each row with the logo of the app it opens, as a list
// and a reading pane. The list holds every row newest first under Today, Earlier
// This Week and Older, with a filter dropdown over it (All, My Actions, Assigned by Me, Comments, Form Responses, each
// with its count, the choice kept per viewer on this device). Choosing a row shows it in the pane beside the list;
// on a phone, and in the editor's narrow panel, the pane takes the list's place with Back (the browser's Back and
// Escape too).
//
// The list is a listbox: focus stays on it while j/k or the arrows move the choice, Enter opens the row (its app, or
// the pane where the pane stands in for the list), r replies and e resolves or marks done where the page can.
// Rows are in ./inbox/InboxRows, the pane in ./inbox/InboxReader, the model in ./inbox/sections.
//
// Each row is read or unread, kept by the index for every app (inbox-reading.md "Read and unread"): a row shown in
// the pane for READ_AFTER_MS, or acted on, is read; u marks the chosen row unread (or read), and the header's Mark All
// Read reads every row.
//
// Arriving from an editor's notice (`?at=<row key>`, inbox-notices.md) chooses that row once it is listed, and while
// the list is on screen its rows count as read for the notices (./inbox/useInboxArrival).

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Select, useMediaQuery } from '@liveworkspace/ui';
import { readStored, writeStored } from '../ui/storage';
import { EMPTY_CTA, EmptyPane } from './EmptyPane';
import { useExplorer } from './context';
import { InboxRow, InboxSkeleton, type InboxDensity } from './inbox/InboxRows';
import { InboxReader, type ReaderHandle } from './inbox/InboxReader';
import {
  bucketEdges,
  bucketOf,
  filterEntries,
  inboxEntries,
  inboxFilterCounts,
  inboxSections,
  INBOX_BUCKET_LABEL,
  INBOX_FILTER_LABEL,
  INBOX_FILTER_TELEMETRY,
  isInboxFilter,
  shownFilters,
  type InboxBucket,
  type InboxEntry,
  type InboxFilter,
} from './inbox/sections';
import { useInboxAt, useListedSeen } from './inbox/useInboxArrival';
import { PaneHeader } from './PaneHeader';
import { HeaderIconButton } from '../ui/HeaderIconButton';
import { CheckAllIcon } from '../ui/icons';
import { isInboxRowUnread, type InboxReadState } from '@liveworkspace/index-client';
import { readOf } from './inbox/inbox-keys';
import { useNow } from '../time';

export const INBOX_FILTER_KEY = 'liveworkspace:explorer-inbox-filter';
const filterKey = (viewerId: string | null) => `${INBOX_FILTER_KEY}:${viewerId ?? 'guest'}`;

/** Below this the page shows the list alone and the pane in its place (Tailwind's `md`). */
const INBOX_STACKED_QUERY = '(max-width: 767px)';

/** How long a row is shown in the pane before it reads as read (inbox-reading.md): a glance on the way past isn't. */
export const READ_AFTER_MS = 1_000;

const isUnread = (e: InboxEntry, read: InboxReadState | undefined, viewerId: string | null) => {
  // A thread whose latest comment is the reader's own (a reply sent from here or from its app) has nothing new for them.
  if (
    (e.kind === 'Thread' || e.kind === 'CardThread') &&
    viewerId &&
    e.row.latestAuthorId === viewerId &&
    !e.row.latestAgent
  )
    return false;
  const { key, at } = readOf(e);
  return isInboxRowUnread(key, at, read);
};

function readFilter(viewerId: string | null): InboxFilter {
  const saved = readStored(filterKey(viewerId));
  return isInboxFilter(saved) ? saved : 'all';
}

// The pane's entry in the browser's history while it stands in for the list, so Back (Android's, iOS's swipe, the
// browser's) returns to the list. The history state is kept as it was (a router's own fields with it).
const PANE_STATE = 'liveworkspaceInboxPane';
const isPaneState = (state: unknown) =>
  Boolean(state && typeof state === 'object' && (state as Record<string, unknown>)[PANE_STATE]);

// `compact`: inside the editor's Explorer panel, under the pane's own header, with the small empty state. The filter
// is a dropdown everywhere: in the panel drawn into `filterSlot`, a node in the panel's header row (null while it
// mounts: nothing yet; without a slot it sits in a row of its own above the list); on the page, in the pane header's
// row. Neither draws the app filter: the Inbox lists every app's rows.
export function InboxPane({
  compact = false,
  filterSlot,
}: {
  compact?: boolean;
  filterSlot?: HTMLElement | null;
}) {
  const { inbox, inboxHost, viewerId, words } = useExplorer();
  const settle = inbox.settle;
  const { markRead, markUnread, markAllRead } = inbox;
  const read = inbox.data?.read;
  const onTelemetry = inboxHost?.onTelemetry;
  // `Activity / Opened` once per visit, through the host's hook as it is when the Inbox opens: not per read
  // (returning to the tab re-reads, which is not a visit), nor when the filter or the host's props change.
  const telemetry = useRef(onTelemetry);
  telemetry.current = onTelemetry;
  useEffect(() => {
    telemetry.current?.('Opened');
  }, []);

  // On the page the filter dropdown is drawn into the header's row, as the panel's is (null while it mounts).
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const narrow = useMediaQuery(INBOX_STACKED_QUERY);
  const stacked = compact || narrow;
  const density: InboxDensity = compact ? 'compact' : 'comfortable';

  // The filter bar's choice, per viewer on this device.
  const [chosen, setChosen] = useState<{ viewer: string | null; filter: InboxFilter } | null>(null);
  const filter = chosen && chosen.viewer === viewerId ? chosen.filter : readFilter(viewerId);

  // Rows whose work was done from the pane leave the Inbox's data itself (`inbox.settle`), so the sidebar's badge
  // drops with the list, though the index may list them until the app's next push.
  const entries = useMemo(
    () => inboxEntries(inboxSections(inbox.data, viewerId)),
    [inbox.data, viewerId],
  );
  const counts = useMemo(() => inboxFilterCounts(entries), [entries]);
  const visible = useMemo(() => filterEntries(entries, filter), [entries, filter]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [paneOpen, setPaneOpen] = useState(false);
  const picked = selectedKey ? visible.find((e) => e.key === selectedKey) : undefined;
  // Side by side, the pane always shows something: the choice, else the first row.
  const selected = picked ?? (stacked ? undefined : visible[0]);
  const selectedIndex = selected ? visible.indexOf(selected) : -1;
  const showPane = stacked ? paneOpen && Boolean(picked) : Boolean(selected);
  const shownUnread = showPane && selected ? isUnread(selected, read, viewerId) : false;
  const anyUnread = useMemo(
    () => entries.some((e) => isUnread(e, read, viewerId)),
    [entries, read, viewerId],
  );

  const [message, setMessage] = useState('');
  const announce = useCallback((m: string) => setMessage(m), []);
  const listRef = useRef<HTMLUListElement>(null);
  const reader = useRef<ReaderHandle>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const rowId = (i: number) => `${baseId}-row-${i}`;
  const scrollTo = useRef<number | null>(null);

  const setFilter = (next: InboxFilter) => {
    if (next === filter) return;
    setChosen({ viewer: viewerId, filter: next });
    writeStored(filterKey(viewerId), next);
    setSelectedKey(null);
    onTelemetry?.('Changed', INBOX_FILTER_TELEMETRY[next]);
    const n = next === 'all' ? counts.all : counts[next];
    announce(`${INBOX_FILTER_LABEL[next]}: ${n} ${n === 1 ? 'row' : 'rows'}`);
  };

  // The pane stands in for the list: an entry in the browser's history, so Back returns to the list.
  const pushed = useRef(false);
  const openPane = useCallback((key: string) => {
    setSelectedKey(key);
    setPaneOpen(true);
  }, []);
  const closePane = useCallback(() => {
    setPaneOpen(false);
    if (pushed.current) {
      pushed.current = false;
      try {
        window.history.back();
      } catch {
        // No history to step back through.
      }
    }
    requestAnimationFrame(() => listRef.current?.focus());
  }, []);
  const paneStands = stacked && showPane;
  useEffect(() => {
    if (!paneStands) {
      // The open row went (its work done, or gone from the index) while its entry stood: step back off it, so
      // the next Back leaves the list instead of doing nothing.
      if (pushed.current) {
        pushed.current = false;
        try {
          if (isPaneState(window.history.state)) window.history.back();
        } catch {
          // No history to step back through.
        }
      }
      return;
    }
    try {
      const state: unknown = window.history.state;
      const next = { ...(state && typeof state === 'object' ? state : {}), [PANE_STATE]: true };
      // The pane's entry is already on top (a step back still on its way): take it over rather than stack another.
      if (isPaneState(state)) window.history.replaceState(next, '');
      else window.history.pushState(next, '');
      pushed.current = true;
    } catch {
      // A sandboxed frame: Back stays the page's.
    }
    const onPop = () => {
      pushed.current = false;
      setPaneOpen(false);
    };
    window.addEventListener('popstate', onPop);
    reader.current?.focusTitle();
    return () => window.removeEventListener('popstate', onPop);
  }, [paneStands]);

  // The row on show reads as read after a moment in the pane; moving on before then leaves it unread.
  const shownRead = showPane && picked ? readOf(picked) : null;
  // Only a row the person chose reads as read: the first row shown on its own as the page opens is not.
  const pickedUnread = showPane && picked ? isUnread(picked, read, viewerId) : false;
  const readKey = pickedUnread && shownRead ? `${shownRead.key}@${shownRead.at}` : null;
  // A row marked unread by hand stays unread while it is on show: the timer reads it only once it is chosen again.
  const [keptUnread, setKeptUnread] = useState<string | null>(null);
  const pickedKey = picked?.key ?? null;
  useEffect(() => setKeptUnread(null), [pickedKey]);
  const toRead = useRef(shownRead);
  toRead.current = shownRead;
  useEffect(() => {
    if (!readKey || readKey === keptUnread) return;
    const timer = setTimeout(() => {
      const row = toRead.current;
      if (row) markRead([row]);
    }, READ_AFTER_MS);
    return () => clearTimeout(timer);
  }, [readKey, keptUnread, markRead]);

  const toggleRead = useCallback(
    (entry: InboxEntry) => {
      const row = readOf(entry);
      if (isUnread(entry, read, viewerId)) {
        markRead([row]);
        onTelemetry?.('Changed', 'Read');
        announce('Marked read');
      } else {
        markUnread(row.key);
        setKeptUnread(`${row.key}@${row.at}`);
        onTelemetry?.('Changed', 'Unread');
        announce('Marked unread');
      }
    },
    [read, viewerId, markRead, markUnread, onTelemetry, announce],
  );
  const readAll = useCallback(() => {
    if (!anyUnread) return;
    markAllRead();
    onTelemetry?.('Changed', 'ReadAll');
    announce('Marked everything read');
  }, [anyUnread, markAllRead, onTelemetry, announce]);
  // A verb done on the row reads it, whatever the clock says.
  const onActed = useCallback(
    (entry: InboxEntry) => {
      if (isUnread(entry, read, viewerId)) markRead([readOf(entry)]);
    },
    [read, viewerId, markRead],
  );

  const onPick = useCallback(
    (key: string) => {
      if (stacked) openPane(key);
      else setSelectedKey(key);
    },
    [stacked, openPane],
  );
  // A notice's row: shown under All when the saved filter hides it, chosen, and brought into view.
  useInboxAt(entries, (entry) => {
    if (!visible.includes(entry)) setChosen({ viewer: viewerId, filter: 'all' });
    onPick(entry.key);
    const at = (visible.includes(entry) ? visible : entries).indexOf(entry);
    if (at >= 0) scrollTo.current = at;
  });
  useListedSeen(entries, viewerId);

  const move = (to: number) => {
    if (visible.length === 0) return;
    const i = Math.max(0, Math.min(visible.length - 1, to));
    setSelectedKey(visible[i]!.key);
    scrollTo.current = i;
  };
  useEffect(() => {
    const i = scrollTo.current;
    if (i === null) return;
    scrollTo.current = null;
    document.getElementById(rowId(i))?.scrollIntoView?.({ block: 'nearest' });
  });

  const onListKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const at = selectedIndex;
    switch (e.key) {
      case 'ArrowDown':
      case 'j':
        e.preventDefault();
        move(at < 0 ? 0 : at + 1);
        return;
      case 'ArrowUp':
      case 'k':
        e.preventDefault();
        move(at < 0 ? 0 : at - 1);
        return;
      case 'Home':
        e.preventDefault();
        move(0);
        return;
      case 'End':
        e.preventDefault();
        move(visible.length - 1);
        return;
      case 'Enter':
      case ' ':
        if (!selected) return;
        e.preventDefault();
        if (stacked) openPane(selected.key);
        else if (e.key === 'Enter') reader.current?.open();
        return;
    }
  };

  // r and e anywhere in the Inbox but a field; Escape returns from the pane to the list.
  const onRootKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'Escape' && paneStands) {
      e.preventDefault();
      closePane();
      return;
    }
    if (!showPane) return;
    if (e.key === 'u' && selected) {
      e.preventDefault();
      toggleRead(selected);
      return;
    }
    if (e.key === 'r' && reader.current?.reply()) e.preventDefault();
    else if (e.key === 'e' && reader.current?.primary()) e.preventDefault();
  };

  // A row done from the pane leaves, and the pane moves on to the row below it (the one above when it was the last),
  // never back to the first (one-explorer-contracts.md "Inbox"), so a run of resolves works down the list.
  const onGone = useCallback(
    (key: string) => {
      const at = visible.findIndex((e) => e.key === key);
      if (at >= 0) settle(visible[at]!);
      const next = at < 0 ? undefined : (visible[at + 1] ?? visible[at - 1]);
      if (next) {
        setSelectedKey(next.key);
        scrollTo.current = at + 1 < visible.length ? at : at - 1;
        if (!stacked) listRef.current?.focus();
      } else {
        setSelectedKey(null);
        if (stacked) closePane();
        else listRef.current?.focus();
      }
    },
    [visible, stacked, closePane, settle],
  );

  const retry = () => {
    onTelemetry?.('Loaded', 'Retry');
    inbox.reload();
  };
  const help = inboxHost?.actionsHelpHref;
  const listLabel = `Inbox, ${INBOX_FILTER_LABEL[filter]}`;

  let body: React.ReactNode;
  if (inbox.error) {
    body = (
      <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-slate-700">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Couldn’t load your Inbox
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Check your connection and try again.
        </p>
        <button type="button" onClick={retry} className={`mt-3 ${EMPTY_CTA}`}>
          Try again
        </button>
      </div>
    );
  } else if (inbox.loading) {
    body = <InboxSkeleton count={4} density={density} />;
  } else if (entries.length === 0) {
    body = (
      <EmptyPane view={{ kind: 'inbox' }} words={words} compact={compact}>
        {help ? (
          <a href={help} target="_blank" rel="noreferrer noopener" className={EMPTY_CTA}>
            How actions work
          </a>
        ) : null}
      </EmptyPane>
    );
  } else {
    const list = (
      <div className="flex min-h-0 min-w-0 flex-col" data-inbox-list="">
        <FilterDropdown
          filter={filter}
          counts={counts}
          onChange={setFilter}
          slot={compact ? filterSlot : headerSlot}
          markAll={<MarkAllRead disabled={!anyUnread} onClick={readAll} />}
        />
        {visible.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Nothing in {INBOX_FILTER_LABEL[filter]}
            </p>
            <button type="button" onClick={() => setFilter('all')} className={`mt-3 ${EMPTY_CTA}`}>
              Show all
            </button>
          </div>
        ) : null}
        <ul
          ref={listRef}
          role="listbox"
          tabIndex={0}
          aria-label={listLabel}
          aria-activedescendant={selectedIndex >= 0 ? rowId(selectedIndex) : undefined}
          onKeyDown={onListKey}
          hidden={visible.length === 0}
          className="group/list min-h-0 flex-1 overflow-y-auto outline-none"
        >
          <Rows
            visible={visible}
            selectedKey={selected?.key ?? null}
            rowId={rowId}
            density={density}
            viewerId={viewerId}
            read={read}
            onPick={onPick}
          />
        </ul>
      </div>
    );
    const pane = selected ? (
      <InboxReader
        ref={reader}
        // No key: one pane patched in place as the choice moves (it resets its draft itself), not remounted per row.
        entry={selected}
        onBack={stacked ? closePane : undefined}
        onGone={onGone}
        announce={announce}
        unread={shownUnread}
        onToggleRead={toggleRead}
        onActed={onActed}
      />
    ) : null;
    if (stacked) {
      body = paneStands ? (
        <div
          data-inbox-pane="standing"
          className={
            compact
              ? 'px-4 pb-6 pt-1'
              : 'fixed inset-0 z-40 overflow-y-auto bg-white px-4 pb-10 pt-3 dark:bg-slate-900'
          }
        >
          {pane}
        </div>
      ) : (
        <div
          className={
            compact
              ? ''
              : 'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'
          }
        >
          {list}
        </div>
      );
    } else {
      body = (
        <div className="grid h-[calc(100dvh-11rem)] min-h-[32rem] grid-cols-[22rem_minmax(0,1fr)] overflow-hidden @[90rem]:grid-cols-[26rem_minmax(0,1fr)] rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <div className="flex min-h-0 flex-col border-r border-slate-200 dark:border-slate-700">
            {list}
          </div>
          <div data-inbox-pane="beside" className="min-h-0 overflow-y-auto px-8 py-6">
            {/* A readable measure however wide the pane: the message's lines stop at about 80 characters. */}
            <div className="mx-auto w-full max-w-3xl">{pane}</div>
          </div>
        </div>
      );
    }
  }

  return (
    <div data-explorer-view="inbox" ref={rootRef} onKeyDown={onRootKey} className="min-w-0">
      {compact || paneStands ? null : (
        <PaneHeader
          title="Inbox"
          showFilter={false}
          actions={
            <span className="flex min-w-0 shrink-0 items-center gap-1">
              {inboxHost?.headerActions?.map((a) => (
                <HeaderIconButton key={a.id} label={a.label} onClick={a.onClick} dataId={a.id}>
                  {a.icon}
                </HeaderIconButton>
              ))}
              <span ref={setHeaderSlot} className="flex min-w-0 shrink-0" />
            </span>
          }
        />
      )}
      {body}
      <p className="sr-only" aria-live="polite" data-inbox-live="">
        {message}
      </p>
    </div>
  );
}

/** The list's rows under their date dividers. Moving the choice re-renders the two rows it moved between. */
function Rows({
  visible,
  selectedKey,
  rowId,
  density,
  viewerId,
  read,
  onPick,
}: {
  visible: readonly InboxEntry[];
  selectedKey: string | null;
  rowId: (i: number) => string;
  density: InboxDensity;
  viewerId: string | null;
  read: InboxReadState | undefined;
  onPick: (key: string) => void;
}) {
  const now = useNow();
  const edges = bucketEdges(now || Date.now());
  const out: React.ReactNode[] = [];
  let last: InboxBucket | null = null;
  visible.forEach((e, i) => {
    const b = bucketOf(e.at, edges);
    if (b !== last) {
      last = b;
      out.push(
        <li
          key={`h:${b}`}
          role="presentation"
          data-inbox-bucket={b}
          className="px-4 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
        >
          {INBOX_BUCKET_LABEL[b]}
        </li>,
      );
    }
    out.push(
      <InboxRow
        key={e.key}
        entry={e}
        id={rowId(i)}
        selected={e.key === selectedKey}
        unread={isUnread(e, read, viewerId)}
        density={density}
        viewerId={viewerId}
        onPick={onPick}
      />,
    );
  });
  return <>{out}</>;
}

/** The filter: All, My Actions, Assigned by Me, Comments, Form Responses (and Access Requests while there is one),
 *  each with its count, as one
 *  quiet native select (keyboard, the phone's picker and a screen reader's name for free), drawn into the header row's
 *  slot (the panel's and the page's), or above the list without one. */
function FilterDropdown({
  filter,
  counts,
  onChange,
  slot,
  markAll,
}: {
  filter: InboxFilter;
  counts: Record<InboxFilter, number>;
  onChange: (f: InboxFilter) => void;
  slot: HTMLElement | null | undefined;
  /** Mark All Read, drawn before the filter wherever it goes. */
  markAll?: React.ReactNode;
}) {
  const select = (
    <Select
      aria-label="Inbox filter"
      data-inbox-filters=""
      size="sm"
      className="min-w-0"
      value={filter}
      onChange={(e) => {
        if (isInboxFilter(e.target.value)) onChange(e.target.value);
      }}
      selectClassName="max-sm:py-2"
    >
      {shownFilters(counts, filter).map((f) => (
        <option key={f} value={f}>
          {INBOX_FILTER_LABEL[f]} ({counts[f]})
        </option>
      ))}
    </Select>
  );
  const tools = (
    <span className="flex min-w-0 items-center gap-1">
      {markAll}
      {select}
    </span>
  );
  if (slot === undefined) {
    return <div className="flex justify-end px-3 pb-1 pt-2">{tools}</div>;
  }
  return slot ? createPortal(tools, slot) : null;
}

/** Mark All Read: every row read, in every app; dimmed with nothing unread. */
function MarkAllRead({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <HeaderIconButton
      label={disabled ? 'Everything is read' : 'Mark All Read'}
      onClick={onClick}
      dataId="inbox-mark-all-read"
      disabled={disabled}
    >
      <CheckAllIcon />
    </HeaderIconButton>
  );
}
