'use client';

// Offline's row in the sidebar's Spaces group (one-explorer.md "Offline, a Space"): after My Work and the
// teams, shown while this browser holds a live item, a local folder or something in its Trash (or while its view is
// open, so the highlight never vanishes), with the count of live items, then its folders below it, nested as My
// Work's are, and its Library with its Trash. Each row takes a Offline item dropped on it (the root, or that folder),
// carries its menu and renames in place.

import { useLayoutEffect } from 'react';
import { localChildren, localPath, type ThisBrowserFolder } from '../../this-browser';
import { FolderSolidIcon } from '../../ui/icons';
import { EllipsisTriggerButton, useRowMenu } from '../../ui/RowMenu';
import { InlineRenameInput } from '../../ui/InlineRenameInput';
import { SIDEBAR_LABELS } from '../../views';
import { useExplorer } from '../context';
import { BrowserIcon } from '../host';
import { SIDEBAR_RENAME_FIELD, SidebarRow } from '../Sidebar';
import { LocalFolderMenu, ThisBrowserSpaceMenu } from './LocalFolderMenu';
import { SpaceLibrary } from '../sidebar/SpaceLibraryRows';
import { LOCAL_ROW_KEY, localKey, useRenameLocalFolder, useThisBrowserSpace } from './space';

type Rename = { renamingId: string | null; setRenamingId: (id: string | null) => void };

export function ThisBrowserSpaceRow({
  expanded,
  toggle,
  rename,
}: {
  expanded: ReadonlySet<string>;
  toggle: (key: string) => void;
  rename: Rename;
}) {
  const { view, navigate, expansion } = useExplorer();
  const { live, folders, holds, trashed, readable } = useThisBrowserSpace();
  const menu = useRowMenu();
  const onView = view.kind === 'offline';
  // Its Trash, in its Library: a place inside it, as a folder is.
  const onTrash = view.kind === 'trash' && view.offline === true;
  const open = onView ? (view.folder ?? null) : null;
  // The current local folder's rows are open: each folder down to it (itself too). Offline's own row, a space, opens
  // and folds only when the person does it (one-explorer.md, Work Tracker 1420).
  const path = localPath(folders, open)
    .map((f) => localKey(f.id))
    .join('\n');
  useLayoutEffect(() => {
    if (onView && path) expansion.expand(...path.split('\n'));
  }, [onView, path, expansion]);
  const spaceOpen = expanded.has(LOCAL_ROW_KEY);
  if (!readable || (!holds && trashed === 0 && !onView && !onTrash)) return null;
  const roots = localChildren(folders, null);
  return (
    <SidebarRow
      icon={<BrowserIcon />}
      tone="teal"
      label={SIDEBAR_LABELS.thisBrowser}
      // Folded, it stands for the local folder open inside it, so the sidebar shows where you are.
      selected={(onView && (open === null || !spaceOpen)) || (onTrash && !spaceOpen)}
      onActivate={() => navigate({ kind: 'offline' })}
      depth={0}
      dropTo={{ local: null }}
      badge={live.length || undefined}
      badgeLabel={`${live.length} kept Offline`}
      // Always: its Library is inside it.
      expandable
      expanded={spaceOpen}
      onToggleExpand={() => toggle(LOCAL_ROW_KEY)}
      onContextMenu={menu.onContextMenu}
      trailing={
        <>
          <EllipsisTriggerButton
            {...menu.triggerProps}
            size="md"
            reveal
            tabIndex={-1}
            label={`Menu for ${SIDEBAR_LABELS.thisBrowser}`}
          />
          {menu.open ? (
            <ThisBrowserSpaceMenu
              anchor={menu.triggerRef.current}
              onClose={menu.close}
              onRename={rename.setRenamingId}
            />
          ) : null}
        </>
      }
    >
      {roots.map((f) => (
        <LocalFolderRow
          key={f.id}
          folder={f}
          folders={folders}
          depth={1}
          expanded={expanded}
          toggle={toggle}
          rename={rename}
          open={open}
        />
      ))}
      <SpaceLibrary space={OFFLINE_SPACE} depth={1} expanded={expanded} />
    </SidebarRow>
  );
}

const OFFLINE_SPACE = { offline: true } as const;

function LocalFolderRow({
  folder,
  folders,
  depth,
  expanded,
  toggle,
  rename,
  open,
}: {
  folder: ThisBrowserFolder;
  folders: readonly ThisBrowserFolder[];
  depth: number;
  expanded: ReadonlySet<string>;
  toggle: (key: string) => void;
  rename: Rename;
  open: string | null;
}) {
  const { navigate } = useExplorer();
  const commit = useRenameLocalFolder();
  const renaming = rename.renamingId === folder.id;
  const menu = useRowMenu({ disabled: renaming });
  const kids = localChildren(folders, folder.id);
  const key = localKey(folder.id);
  return (
    <SidebarRow
      icon={<FolderSolidIcon open={expanded.has(key)} />}
      label={folder.name}
      selected={open === folder.id}
      onActivate={() => navigate({ kind: 'offline', folder: folder.id })}
      depth={depth}
      dropTo={{ local: folder.id }}
      expandable={kids.length > 0}
      expanded={expanded.has(key)}
      onToggleExpand={() => toggle(key)}
      onContextMenu={renaming ? undefined : menu.onContextMenu}
      trailing={
        renaming ? null : (
          <>
            <EllipsisTriggerButton
              {...menu.triggerProps}
              size="md"
              reveal
              tabIndex={-1}
              label={`Menu for ${folder.name}`}
            />
            {menu.open ? (
              <LocalFolderMenu
                folder={folder}
                anchor={menu.triggerRef.current}
                onClose={menu.close}
                onRename={rename.setRenamingId}
              />
            ) : null}
          </>
        )
      }
      renaming={
        renaming ? (
          <InlineRenameInput
            initial={folder.name}
            ariaLabel={`Rename ${folder.name}`}
            onCommit={(name) => {
              rename.setRenamingId(null);
              commit(folder.id, name);
            }}
            onCancel={() => rename.setRenamingId(null)}
            className={SIDEBAR_RENAME_FIELD}
          />
        ) : null
      }
    >
      {kids.map((f) => (
        <LocalFolderRow
          key={f.id}
          folder={f}
          folders={folders}
          depth={depth + 1}
          expanded={expanded}
          toggle={toggle}
          rename={rename}
          open={open}
        />
      ))}
    </SidebarRow>
  );
}
