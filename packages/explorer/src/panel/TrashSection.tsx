'use client';

// The editor panel's Trash: one space's (one-explorer.md "A space's tabs"), the last tab of that space's Library in
// the pane. My Work's and a team's are the index's lists; Offline's is what the app's own Trash holds in this browser.

import { useMemo, useState } from 'react';
import { useItemList } from '../data/useItemList';
import { viewList } from '../data/viewLists';
import type { ShownItem } from '../data/overlay';
import { useExplorer } from '../explorer/context';
import { emptyCopy } from '../explorer/EmptyPane';
import { ConfirmDialog } from '@liveworkspace/ui';
import { ProNote } from '@liveworkspace/subscription-ui';
import {
  daysLeftLabel,
  TRASH_DAYS,
  trashedOnLabel,
  trashKeepDays,
  trashProNoteWords,
} from '../explorer/trash-days';
import { useTrashTier } from '../explorer/trash-tier';
import {
  LocalPreview,
  localTrashed,
  openThisBrowserItem,
  useThisBrowserItems,
} from '../explorer/ThisBrowser';
import { ItemIcon, RestoreIcon, TrashIcon } from '../ui/icons';
import { useClock } from '../time';
import { quoted } from '../quoted';
import type { ExplorerView } from '../views';
import {
  PaneEmpty,
  PaneFailed,
  PaneIconButton,
  PaneMore,
  PaneList,
  PaneRow,
  PaneSkeleton,
  PaneTile,
} from './pane-parts';

// How long is the space's owner's tier's (Work Tracker 1582): 7 days on Free, 30 on Pro; 30 for Offline's.
const TRASH_LINE = (many: string, days: number) =>
  `Deleted ${many} wait here for ${days === 1 ? '1 day' : `${days} days`}. Restoring one puts it back where it was.`;

/** My Work's Trash (`team` null) or a team's. */
export function TrashSection({ team }: { team: string | null }) {
  const { client, app, filter, overlay, epoch, actions, words, kind, returns } = useExplorer();
  const view = useMemo<ExplorerView>(
    () => (team ? { kind: 'trash', team } : { kind: 'trash' }),
    [team],
  );
  const list = useMemo(() => viewList(client, view, app, filter), [client, view, app, filter]);
  const state = useItemList({
    key: list?.key ?? 'trash',
    load: list!.load,
    overlay,
    belongs: list?.belongs,
    epoch,
    fresh: returns,
  });
  const now = useClock();
  const [confirming, setConfirming] = useState<ShownItem | null>(null);
  const trash = useTrashTier(state.items);
  if (state.error) return <PaneFailed message="The Trash could not load." onRetry={state.retry} />;
  if (state.loading) return <PaneSkeleton rows={4} />;
  if (!state.items.length) {
    const copy = emptyCopy({ kind: 'trash' }, words);
    return <PaneEmpty icon={copy.icon} title={copy.title} description={copy.description} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="px-2 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
        {TRASH_LINE(words.lowerMany, trashKeepDays(trash.tier, state.items, now))}
      </p>
      {trash.tier === 'free' ? (
        <ProNote owner={trash.owner} limitKey="trashDays" layout="box">
          {trashProNoteWords(words.lowerMany)}
        </ProNote>
      ) : null}
      <PaneList label="Trash">
        {state.items.map((row) => (
          <PaneRow
            key={row.id}
            leading={
              <PaneTile tone="rose">
                <ItemIcon />
              </PaneTile>
            }
            title={row.title || `Untitled ${kind.lowerOne}`}
            meta={`${trashedOnLabel(row)} · ${daysLeftLabel(row.trashedAt ?? 0, now, row.purgeAt)}`}
            trailing={
              <>
                <PaneIconButton label="Restore" onClick={() => void actions.restore(row)}>
                  <RestoreIcon />
                </PaneIconButton>
                <PaneIconButton
                  label="Delete Forever"
                  tone="danger"
                  onClick={() => setConfirming(row)}
                >
                  <TrashIcon />
                </PaneIconButton>
              </>
            }
          />
        ))}
      </PaneList>
      {state.hasMore ? (
        <PaneMore
          loading={state.loadingMore}
          failed={state.moreFailed}
          onMore={state.loadMore}
          onRetry={state.retryMore}
        />
      ) : null}
      {confirming ? (
        <ConfirmDialog
          open
          // The Explorer page's own confirmation (TrashPane), word for word.
          title={`Delete ${quoted(confirming.title || 'Untitled')} for good?`}
          message="This cannot be undone."
          confirmLabel="Delete permanently"
          onConfirm={() => {
            void actions.purge(confirming);
            setConfirming(null);
          }}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </div>
  );
}

/** Offline's Trash: what the app's own Trash holds in this browser. Each opens in the editor, whose own Trash
 *  restores or deletes it. */
export function OfflineTrashSection() {
  const { app, words, kind } = useExplorer();
  const { host } = useThisBrowserItems();
  const now = useClock();
  const trashed = useMemo(() => host?.items.filter(localTrashed) ?? [], [host]);
  if (!host || trashed.length === 0) {
    const copy = emptyCopy({ kind: 'trash' }, words);
    return <PaneEmpty icon={copy.icon} title={copy.title} description={copy.description} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="px-2 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
        {TRASH_LINE(words.lowerMany, TRASH_DAYS)} Open one to restore or delete it.
      </p>
      <PaneList label="Trash">
        {trashed.map((item) => {
          const name = item.title || `Untitled ${kind.lowerOne}`;
          return (
            <PaneRow
              key={item.id}
              leading={
                <LocalPreview app={app} iconSize={16} className="size-8 shrink-0 rounded-lg" />
              }
              title={name}
              label={name}
              meta={daysLeftLabel(item.trashedAt ?? 0, now)}
              onActivate={() => openThisBrowserItem(host, item)}
              rowProps={
                { 'data-this-browser-trash-row': item.id } as React.HTMLAttributes<HTMLLIElement>
              }
            />
          );
        })}
      </PaneList>
    </div>
  );
}
