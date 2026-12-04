'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Folder } from '@liveworkspace/index-client';
import { useFolderPreviews } from '../data/useFolderPreviews';
import { useItemList } from '../data/useItemList';
import { viewList, type SharedMeta } from '../data/viewLists';
import { useExplorer } from '../explorer/context';
import { emptyCopy } from '../explorer/EmptyPane';
import { OtherAppsHere } from '../explorer/OtherAppsHere';
import { useOtherApps } from '../data/useOtherApps';
import { BackBar } from '@liveworkspace/ui';
import type { ExplorerView } from '../views';
import { PaneEmpty, PaneFailed, PaneGrid, PaneList, PaneMore, PaneSkeleton } from './pane-parts';
import type { PanelSection } from './sections';
import { paneView } from './panel-view';
import { FolderCard, ItemRow } from './pane-items';
import { useRevealArrived } from '../explorer/arrived-item';

// ---- A place: Shared With Me, My Work, a team -------------------------------------------------------------

export function PlaceSection({
  section,
  folderId,
  onOpenFolder,
  currentId,
  rootLabel,
  pendingRename: pendingRenameRef,
}: {
  section: Exclude<PanelSection, { kind: 'home' } | { kind: 'inbox' } | { kind: 'offline' }>;
  folderId: string | null;
  onOpenFolder: (id: string | null) => void;
  currentId: string | null;
  rootLabel: string;
  pendingRename: React.MutableRefObject<((id: string) => void) | null>;
}) {
  const {
    client,
    app,
    filter,
    overlay,
    epoch,
    placedEpoch,
    folders,
    words,
    setRenamingId,
    returns,
  } = useExplorer();
  // What the shared list learns of each item as it loads: one map for the section's life.
  const [sharedMeta] = useState(() => new Map<string, SharedMeta>());
  const view = useMemo(() => paneView(section, folderId), [section, folderId]);
  const list = useMemo(
    () => viewList(client, view, app, filter, sharedMeta),
    [client, view, app, filter, sharedMeta],
  );
  const state = useItemList({
    key: list?.key ?? 'none',
    load: list?.load ?? (async () => ({ items: [], nextCursor: null })),
    overlay,
    belongs: list?.belongs,
    cap: list?.cap,
    epoch,
    fresh: returns,
    enabled: Boolean(list?.enabled),
  });
  // Open Containing Folder's item: further pages load until it is listed (the pane draws every row it has).
  useRevealArrived({
    items: state.items,
    offset: 0,
    hasMore: state.hasMore,
    loadingMore: state.loadingMore,
    onLoadMore: state.loadMore,
    reveal: () => false,
  });
  // A folder just made opens renaming.
  useEffect(() => {
    pendingRenameRef.current = (id) => setRenamingId(id);
    return () => {
      pendingRenameRef.current = null;
    };
  }, [pendingRenameRef, setRenamingId]);

  const teamId = section.kind === 'team' ? section.id : null;
  const space = section.kind === 'mine' || section.kind === 'team';
  const folderRows = space ? folders.childrenOf(folderId, teamId) : [];
  // What is inside each folder card, for its count: one request for the cards shown.
  const previews = useFolderPreviews({
    client,
    folderIds: folderRows.map((f) => f.id),
    app: filter === 'all' ? null : app,
    epoch,
    placedEpoch,
  });
  const trail: Folder[] = [];
  for (
    let f = folderId ? folders.byId.get(folderId) : undefined;
    f;
    f = f.parentId ? folders.byId.get(f.parentId) : undefined
  )
    trail.unshift(f);
  const here = trail.at(-1)?.name ?? rootLabel;

  // Empty in this app, a folder may still hold other apps' items: the pane says so (useOtherApps).
  const emptyView: ExplorerView = folderId ? { kind: 'folder', id: folderId } : view;
  const others = useOtherApps({
    client,
    view: emptyView,
    app,
    enabled:
      space &&
      filter === 'app' &&
      !state.loading &&
      !state.error &&
      !folders.loading &&
      folderRows.length + state.items.length === 0,
    epoch,
  });

  let content: ReactNode;
  if (state.error) {
    content = <PaneFailed message="This list could not load." onRetry={state.retry} />;
  } else if (state.loading || (space && folders.loading)) {
    content = <PaneSkeleton />;
  } else if (folderRows.length + state.items.length === 0 && others) {
    content = <OtherAppsHere view={emptyView} others={others} compact />;
  } else if (folderRows.length + state.items.length === 0) {
    const copy = emptyCopy(emptyView, words);
    content = <PaneEmpty icon={copy.icon} title={copy.title} description={copy.description} />;
  } else {
    content = (
      // Keyed by the folder open, so opening one slides its contents in.
      <div key={folderId ?? 'root'} className="flex animate-view-forward flex-col gap-3">
        {folderRows.length ? (
          <PaneGrid label={`Folders in ${here}`}>
            {folderRows.map((f) => (
              <FolderCard
                key={f.id}
                folder={f}
                itemCount={previews.get(f.id)?.itemCount}
                elsewhere={previews.get(f.id)?.elsewhere?.itemCount}
                preview={previews.get(f.id)}
                onOpen={() => onOpenFolder(f.id)}
              />
            ))}
          </PaneGrid>
        ) : null}
        {state.items.length ? (
          <PaneList label={here}>
            {state.items.map((item) => (
              <ItemRow key={item.id} item={item} current={item.id === currentId} />
            ))}
          </PaneList>
        ) : null}
        {state.hasMore ? (
          <PaneMore
            loading={state.loadingMore}
            failed={state.moreFailed}
            onMore={state.loadMore}
            onRetry={state.retryMore}
          />
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      {trail.length ? (
        <BackBar
          gap="tight"
          label={trail.at(-2)?.name ?? rootLabel}
          current={trail.at(-1)!.name}
          onClick={() => onOpenFolder(trail.at(-2)?.id ?? null)}
        />
      ) : null}
      {content}
    </div>
  );
}
