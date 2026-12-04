'use client';

// The details layout (liveplanner's Details view): a table of the folders, then the loaded items, with the columns
// the index knows (type, comments, access, size, created, updated). A header press sorts by a column (folders
// stay first, dashes last) and the choice is kept on the device. Folder rows carry the folder menu, inline rename,
// what they hold and their dates; item rows preview their snapshot after a 600 ms rest and ask the host to load it
// ahead as they come near. Sorting is over what is loaded; the rows are windowed like the list's.
//
// To assistive technology it is a table (the WAI-ARIA sortable table pattern): a header row of column headers, each
// holding its sort button and the sorted one carrying aria-sort, then a row group of rows whose first cell (the
// name) is the row's header. Windowed, each row says where it stands (aria-rowindex, the header row being 1) and the
// table how many there are (aria-rowcount, -1 while more are still to load).

import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { FOLDER_PREVIEW_IDS_MAX, type Folder } from '@liveworkspace/index-client';
import type { ShownItem } from '../data/overlay';
import { useFolderPreviews, type ShownFolderPreview } from '../data/useFolderPreviews';
import { elsewhereLabel } from './FolderMosaic';
import { FolderAppBadges, FolderGlyph, useFolderInside } from './FolderInside';
import { DefaultFolderMarker } from '../defaults/DefaultFolderMarker';
import { DROP_ROW, useDropTarget, useFolderDrag, useItemDrag } from '../drag/drag';
import { LIST_CARD, RENAME_INPUT, WIDE_LIST } from '../ui/classes';
import { InlineRenameInput } from '../ui/InlineRenameInput';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { ItemIcon } from '../ui/icons';
import { useCascade } from '../ui/useCascade';
import { rowKeys, useFocusAfterRemoval } from '../ui/useFocusAfterRemoval';
import { kindWords, siteOf } from '../words';
import { AppMark, ArchivedBadge, MadeByAiBadge } from './badges';
import { useExplorer } from './context';
import {
  ALIGN_CLASS,
  AccessCell,
  CommentsCell,
  DateCell,
  FolderTypeCell,
  NOT_COUNTED,
  NoValue,
  SHOWN_FROM_CLASS,
  SizeCell,
  TypeCell,
} from './details/details-cells';
import {
  DETAILS_COLUMNS,
  sortDetailsEntries,
  summaryCount,
  typeLabel,
  type DetailsColumnId,
} from './details/details-columns';
import { formatHeld } from './details/details-format';
import { HoverPreviewCard, useHoverPreview } from './details/HoverPreview';
import { useDetailsSort } from './details/useDetailsSort';
import { useExtras } from './extras';
import { FolderMenu, ItemMenu } from './menus';
import { ROW_HEIGHT, useFolderBits, useItemBits, type RowOptions } from './rows';
import { useWindowedRange } from './useWindow';
import { revealAt, useRevealArrived } from './arrived-item';

// Name, Type, Comments, Access, Size, Created, Updated, the menu: each column shows from the list's width up (a
// container query: the pane, not the window, is what they share), the name taking what is left. Type is wide enough
// for its chip (the app's mark and a word like "Document") without cutting the word. From 72rem (a 1680 px window
// and up) every data column widens, so the longest words ("Knowledgebase", a full date) show whole while the name
// still has the most room (Work Tracker 1568).
const GRID =
  'grid items-center gap-3 grid-cols-[minmax(0,1fr)_6rem_2rem] @xl:grid-cols-[minmax(0,1fr)_6.5rem_5.5rem_6rem_2rem] @3xl:grid-cols-[minmax(0,1fr)_6.5rem_6rem_6.5rem_5.5rem_6rem_2rem] @5xl:grid-cols-[minmax(0,1fr)_6.5rem_6rem_6.5rem_5.5rem_6.5rem_6rem_2rem] @6xl:grid-cols-[minmax(0,1fr)_8.5rem_7rem_8rem_7rem_8.5rem_8rem_2rem]';

const CELL = 'min-w-0 items-center';
const cellClass = (id: DetailsColumnId) => {
  const c = DETAILS_COLUMNS.find((x) => x.id === id)!;
  return `${CELL} ${SHOWN_FROM_CLASS[c.shownFrom]} ${ALIGN_CLASS[c.align]}`;
};

/** A header's sort arrow: up or down on the sorted column, a faint pair on the others while pointed at. */
function SortArrow({ direction }: { direction: 'asc' | 'desc' | null }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={`size-3 shrink-0 ${direction ? 'text-brand-600 dark:text-brand-300' : 'text-slate-300 opacity-0 group-hover/sort:opacity-100 dark:text-slate-600'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {direction === 'asc' ? <path d="M8 13V3M4 7l4-4 4 4" /> : null}
      {direction === 'desc' ? <path d="M8 3v10M4 9l4 4 4-4" /> : null}
      {direction === null ? <path d="M5 6l3-3 3 3M5 10l3 3 3-3" /> : null}
    </svg>
  );
}
const CELLS = Object.fromEntries(DETAILS_COLUMNS.map((c) => [c.id, cellClass(c.id)])) as Record<
  DetailsColumnId,
  string
>;

const LOAD_AHEAD = 40;
// The header row is the table's first (aria-rowindex 1); body row i is i + 2.
const FIRST_BODY_ROW = 2;

export function DetailsView({
  folders,
  items,
  options,
  hasMore,
  loadingMore,
  onLoadMore,
  resetKey = '',
}: {
  folders: Folder[];
  items: ShownItem[];
  options: RowOptions;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  // The list's identity: a new one cascades in.
  resetKey?: string;
}) {
  const { renamingId, client, app, filter, epoch, placedEpoch, words } = useExplorer();
  const [sort, sortBy] = useDetailsSort();
  const cascade = useCascade(resetKey);
  // What each folder holds, for its Size cell and a sort by size (one batched request for this level's folders).
  const folderIds = useMemo(
    () => folders.slice(0, FOLDER_PREVIEW_IDS_MAX).map((f) => f.id),
    [folders],
  );
  const previews = useFolderPreviews({
    client,
    folderIds,
    app: filter === 'all' ? null : app,
    epoch,
    placedEpoch,
  });
  const sorted = useMemo(
    () =>
      sortDetailsEntries({
        folders,
        items,
        sort,
        itemCount: (id) => previews.get(id)?.itemCount,
        kindOne: (item) => kindWords(item.app).one,
      }),
    [folders, items, sort, previews],
  );
  const body = useRef<HTMLDivElement>(null);
  const count = sorted.folders.length + sorted.items.length;
  const range = useWindowedRange(body, count, ROW_HEIGHT);
  useFocusAfterRemoval(
    body,
    useMemo(() => rowKeys(sorted.folders, sorted.items), [sorted]),
  );
  // The range trails a shrinking list by one render (an item trashed): clamp it to what is there.
  const end = Math.min(range.end, count);
  const start = Math.min(range.start, end);
  useEffect(() => {
    if (hasMore && !loadingMore && end >= count - LOAD_AHEAD) onLoadMore();
  }, [end, count, hasMore, loadingMore, onLoadMore]);

  // The item an editor's door came from: loaded and brought into the window, so it is drawn and marked.
  useRevealArrived({
    items: sorted.items,
    offset: sorted.folders.length,
    hasMore,
    loadingMore,
    onLoadMore,
    reveal: (index) => {
      if (!body.current) return false;
      revealAt(body.current, index * ROW_HEIGHT, ROW_HEIGHT);
      return true;
    },
  });

  const rows = [];
  for (let i = start; i < end; i++) {
    if (i < sorted.folders.length) {
      const f = sorted.folders[i]!;
      rows.push(
        <DetailsFolderRow
          key={`f:${f.id}`}
          rowIndex={i + FIRST_BODY_ROW}
          folder={f}
          renaming={renamingId === f.id}
          itemCount={previews.get(f.id)?.itemCount}
          elsewhere={previews.get(f.id)?.elsewhere?.itemCount}
          preview={previews.get(f.id)}
          one={words.lowerOne}
          many={words.lowerMany}
        />,
      );
    } else {
      const item = sorted.items[i - sorted.folders.length]!;
      rows.push(
        <DetailsRow
          key={item.id}
          rowIndex={i + FIRST_BODY_ROW}
          item={item}
          renaming={renamingId === item.id}
          options={options}
        />,
      );
    }
  }

  return (
    <div
      role="table"
      aria-label={`Folders and ${words.lowerMany}`}
      aria-rowcount={hasMore ? -1 : count + 1}
      className={`@container ${LIST_CARD} ${WIDE_LIST}`}
    >
      <div
        role="row"
        aria-rowindex={1}
        className={`${GRID} border-b border-slate-200 bg-slate-50/95 px-4 py-2.5 text-xs font-medium text-slate-500 backdrop-blur dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-400`}
      >
        {DETAILS_COLUMNS.map((c) => {
          const on = sort.column === c.id;
          return (
            <span
              key={c.id}
              role="columnheader"
              aria-sort={on ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
              className={CELLS[c.id]}
            >
              <button
                type="button"
                data-sort-column={c.id}
                onClick={() => sortBy(c.id)}
                className={`group/sort -mx-1.5 inline-flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 transition hover:bg-slate-200/60 hover:text-slate-900 dark:hover:bg-slate-700/60 dark:hover:text-white ${
                  c.align === 'end' ? 'flex-row-reverse' : ''
                } ${on ? 'text-slate-900 dark:text-white' : ''}`}
              >
                <span className="truncate">{c.label}</span>
                <SortArrow direction={on ? sort.direction : null} />
              </button>
            </span>
          );
        })}
        {/* The ⋯ column: named for a screen reader, blank on screen as before. */}
        <span role="columnheader" className="flex">
          <span className="sr-only">Actions</span>
        </span>
      </div>
      <div
        ref={body}
        role="rowgroup"
        className={`relative divide-y divide-slate-100 dark:divide-slate-700/60 ${cascade ? 'lw-cascade' : ''}`}
      >
        {start > 0 ? <div aria-hidden style={{ height: start * ROW_HEIGHT }} /> : null}
        {rows}
        {end < count ? <div aria-hidden style={{ height: (count - end) * ROW_HEIGHT }} /> : null}
      </div>
      {loadingMore ? (
        <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-700/60 dark:text-slate-400">
          Loading more…
        </p>
      ) : null}
    </div>
  );
}

const DetailsFolderRow = memo(function DetailsFolderRow({
  rowIndex,
  folder: f,
  renaming,
  itemCount,
  elsewhere,
  preview,
  one,
  many,
}: {
  rowIndex: number;
  folder: Folder;
  renaming: boolean;
  itemCount: number | undefined;
  // With none of this app's, how many other apps' items it holds.
  elsewhere?: number;
  // What is inside, for its glyph and app badges (one-explorer.md "What a folder holds, at a glance").
  preview?: ShownFolderPreview;
  one: string;
  many: string;
}) {
  const bits = useFolderBits(f);
  const inside = useFolderInside(f, preview);
  const menu = useRowMenu({ disabled: renaming });
  const drop = useDropTarget({ teamId: f.teamId, folderId: f.id });
  const drag = useFolderDrag(f, renaming);
  return (
    <div
      role="row"
      aria-rowindex={rowIndex}
      data-folder-row={f.id}
      data-drop-over={drop.over || undefined}
      className={`${GRID} group px-4 hover:bg-slate-50 dark:hover:bg-slate-700 ${drop.over ? DROP_ROW : ''}`}
      style={{ height: ROW_HEIGHT }}
      onContextMenu={menu.onContextMenu}
      {...drop.handlers}
      {...drag}
    >
      <span role="rowheader" className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="inline-flex shrink-0 [&_svg]:size-4">
          <FolderGlyph inside={inside} />
        </span>
        {renaming ? (
          <InlineRenameInput
            initial={f.name}
            ariaLabel={`Rename ${f.name}`}
            onCommit={bits.commitRename}
            onCancel={bits.cancelRename}
            className={`min-w-0 flex-1 ${RENAME_INPUT}`}
          />
        ) : (
          <button
            type="button"
            onClick={bits.open}
            onDoubleClick={bits.open}
            className="truncate text-left text-sm font-medium text-slate-900 transition hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300"
          >
            {f.name}
          </button>
        )}
        {renaming ? null : <DefaultFolderMarker folderId={f.id} />}
        <FolderAppBadges inside={inside} size="row" className="ml-1 shrink-0" />
      </span>
      <span role="cell" className={CELLS.type}>
        <FolderTypeCell />
      </span>
      <span role="cell" className={CELLS.comments} />
      <span role="cell" className={CELLS.access} />
      <span
        role="cell"
        className={`${CELLS.size} truncate whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-300`}
      >
        {itemCount === undefined ? (
          <NoValue label={NOT_COUNTED} />
        ) : itemCount === 0 && elsewhere ? (
          <span data-folder-elsewhere={elsewhere}>{elsewhereLabel(elsewhere)}</span>
        ) : (
          <span data-folder-held="">{formatHeld(itemCount, one, many)}</span>
        )}
      </span>
      <span role="cell" className={CELLS.created}>
        <DateCell at={f.createdAt} />
      </span>
      <span role="cell" className={CELLS.updated}>
        <DateCell at={f.updatedAt} ago />
      </span>
      <span role="cell" className="flex">
        {renaming ? null : (
          <EllipsisTriggerButton {...menu.triggerProps} label={`Menu for folder ${f.name}`} />
        )}
      </span>
      {menu.open ? (
        <FolderMenu folder={f} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
    </div>
  );
});

const DetailsRow = memo(function DetailsRow({
  rowIndex,
  item,
  renaming,
  options,
}: {
  rowIndex: number;
  item: ShownItem;
  renaming: boolean;
  options: RowOptions;
}) {
  const { Link, renderThumbnail, renderItemMark } = useExplorer();
  const { leaving, prefetchThumbnail } = useExtras();
  const bits = useItemBits(item);
  const menu = useRowMenu({ disabled: renaming });
  const drag = useItemDrag(item, renaming);
  const preview = useHoverPreview(Boolean(renderThumbnail) && !renaming && !menu.open);
  const title = item.title || 'Untitled';
  // The snapshot loads ahead as the row comes near the screen (rows mount only then).
  const prefetched = useRef(false);
  useEffect(() => {
    if (prefetched.current || !prefetchThumbnail) return;
    prefetched.current = true;
    prefetchThumbnail(item);
    // Once per row: `prefetched` holds it to the first item seen.
  }, [prefetchThumbnail, item]);
  const card = preview.spot ? renderThumbnail?.(item, 'card') : null;
  const kind = typeLabel(item, kindWords(item.app).one);
  const onContextMenu = useCallback(
    (e: React.MouseEvent) => {
      preview.handlers.onPointerLeave();
      menu.onContextMenu?.(e);
    },
    [preview.handlers, menu],
  );
  return (
    <div
      role="row"
      aria-rowindex={rowIndex}
      data-item-row={item.id}
      className={`${GRID} group px-4 transition hover:bg-slate-50 dark:hover:bg-slate-700 ${
        leaving.has(item.id) ? 'lw-row-out' : ''
      }`}
      style={{ height: ROW_HEIGHT }}
      onContextMenu={onContextMenu}
      {...preview.handlers}
      {...drag}
    >
      <span role="rowheader" className="flex min-w-0 items-center gap-2">
        {/* Its kind's glyph in its app's colour, so a row reads at a glance, as a folder's does. */}
        <span
          aria-hidden
          className="inline-flex shrink-0 [&_svg]:size-4"
          style={{ color: siteOf(item.app).accent }}
        >
          <ItemIcon />
        </span>
        {options.showApp ? <AppMark app={item.app} /> : null}
        {renderItemMark?.(item, 'title')}
        {renaming ? (
          <InlineRenameInput
            initial={item.title}
            ariaLabel={`Rename ${title}`}
            onCommit={bits.commitRename}
            onCancel={bits.cancelRename}
            className={`min-w-0 flex-1 ${RENAME_INPUT}`}
          />
        ) : (
          <Link
            href={bits.href}
            className="truncate text-sm font-medium text-slate-900 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300"
          >
            {title}
          </Link>
        )}
        <MadeByAiBadge item={item} />
        <ArchivedBadge item={item} />
      </span>
      <span role="cell" className={CELLS.type}>
        <TypeCell app={item.app} label={kind} />
      </span>
      <span role="cell" className={CELLS.comments}>
        <CommentsCell count={summaryCount(item, 'comments')} />
      </span>
      <span role="cell" className={CELLS.access}>
        <AccessCell level={item.access} />
      </span>
      <span role="cell" className={CELLS.size}>
        <SizeCell item={item} />
      </span>
      <span role="cell" className={CELLS.created}>
        <DateCell at={item.createdAt} />
      </span>
      <span role="cell" className={`${CELLS.updated} justify-between gap-1.5`}>
        <DateCell at={item.updatedAt} ago />
        {renderItemMark?.(item, 'time')}
      </span>
      <span role="cell" className="flex">
        {renaming ? null : (
          <EllipsisTriggerButton {...menu.triggerProps} label={`Menu for ${title}`} />
        )}
      </span>
      {menu.open ? (
        <ItemMenu item={item} anchor={menu.triggerRef.current} onClose={menu.close} />
      ) : null}
      {preview.spot && card ? (
        <HoverPreviewCard spot={preview.spot}>{card}</HoverPreviewCard>
      ) : null}
    </div>
  );
});
