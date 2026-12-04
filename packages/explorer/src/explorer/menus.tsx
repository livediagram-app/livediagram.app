'use client';

// The ⋯ menus (liveplanner's ProjectEntryMenu and FolderActionsMenu): one row per verb, grouped, the same
// menu from a row, a card, the sidebar or the panel. What a row offers follows what the person may do:
// an item reached through a link can be opened, copied and dismissed, and renamed when
// the link edits; one in the Trash can be restored or deleted for good.

import { useEffect, type ReactNode } from 'react';
import type { Folder } from '@liveworkspace/index-client';
import type { ShownItem } from '../data/overlay';
import { MenuActionRow, MenuGroupSeparator, MenuHeader, PortalMenu } from '../ui/Menu';
import {
  DismissIcon,
  DuplicateIcon,
  FolderOutlineIcon,
  NewFolderIcon,
  OpenIcon,
  PencilIcon,
  RestoreIcon,
  ShareIcon,
  ClockIcon,
  ClockOffIcon,
  DefaultPinIcon,
  FolderOpenIcon,
  TrashIcon,
  ArchiveIcon,
} from '../ui/icons';
import { useExplorer } from './context';
import { kindWords } from '../words';
import { MY_WORK, rowsAbove } from './sidebar/expansion';
import { SIDEBAR_LABELS } from '../views';
import { VisibilityBadge } from './badges';
import { useExtras } from './extras';
import { useContainingPlace, useOpenContainingFolder } from './containing-folder';
import { thenReload } from './ThisBrowser';
import { useLibraryHost } from '../library/context';
import { HistoryIcon } from '../ui/library-icons';
import { preloadMenuDialogs } from './lazy-dialogs';
import { usePins } from './home/pins';
import { PinIcon, UnpinIcon } from './home/home-icons';

export function canManage(item: ShownItem): boolean {
  return item.access === 'edit' && !item.sharedVia;
}

/** Whether Move to Archived is the person's to offer (one-explorer.md "Archived"): a document they own, their own or
 *  a team one they made, not reached through a link, not archived already. */
export function canArchive(item: ShownItem, viewerId: string | null): boolean {
  return canManage(item) && viewerId !== null && item.ownerId === viewerId && !item.archivedAt;
}

export function ItemMenu({
  item,
  anchor,
  onClose,
  extra,
}: {
  item: ShownItem;
  anchor: HTMLElement | null;
  onClose: () => void;
  /** Rows a surface adds before the destructive ones. */
  extra?: ReactNode;
}) {
  const { actions, openItem, setRenamingId, openDialog, reloadLists, viewerId } = useExplorer();
  const { slideOut } = useExtras();
  const host = useLibraryHost();
  const trashed = item.trashedAt !== null;
  // Share and Change Folder load as the menu opens, so a press on either opens it at once (lazy-dialogs.ts).
  useEffect(() => {
    if (!trashed) preloadMenuDialogs('item');
  }, [trashed]);
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const title = item.title || 'Untitled';
  const header = <MenuHeader title={title} aside={<VisibilityBadge item={item} />} />;
  // Open Containing Folder, under Open: where the item lives, unless that is on show or not the person's to see.
  const openFolder = useOpenContainingFolder(item.id, useContainingPlace(item));
  const containing = openFolder ? (
    <MenuActionRow
      label="Open Containing Folder"
      icon={<FolderOpenIcon />}
      onClick={run(openFolder)}
    />
  ) : null;

  if (trashed) {
    return (
      <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${title}`}>
        {header}
        <MenuActionRow
          label="Restore"
          icon={<RestoreIcon />}
          onClick={run(() => void actions.restore(item))}
        />
        {extra}
        <MenuGroupSeparator />
        <MenuActionRow
          label="Delete Forever"
          icon={<TrashIcon />}
          onClick={run(() => openDialog({ kind: 'purge-item', item }))}
        />
      </PortalMenu>
    );
  }

  const manage = canManage(item);
  const renames = item.access === 'edit';
  // Archived: closed until moved out, so its menu only names it, moves it out, or deletes it.
  if (item.archivedAt) {
    return (
      <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${title}`}>
        {header}
        <MenuActionRow label="Open" icon={<OpenIcon />} onClick={run(() => openItem(item))} />
        {containing}
        <MenuActionRow
          label="Rename"
          icon={<PencilIcon />}
          onClick={run(() => setRenamingId(item.id))}
        />
        <MenuActionRow
          label="Change Folder"
          icon={<FolderOutlineIcon />}
          onClick={run(() => openDialog({ kind: 'move-item', item }))}
        />
        {extra}
        <MenuGroupSeparator />
        <MenuActionRow
          label={`Delete ${kindWords(item.app).one}`}
          icon={<TrashIcon />}
          onClick={run(() => slideOut(item.id, () => void actions.trash(item)))}
        />
      </PortalMenu>
    );
  }
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${title}`}>
      {header}
      <MenuActionRow label="Open" icon={<OpenIcon />} onClick={run(() => openItem(item))} />
      {containing}
      {renames ? (
        <MenuActionRow
          label="Rename"
          icon={<PencilIcon />}
          onClick={run(() => setRenamingId(item.id))}
        />
      ) : null}
      <MenuActionRow
        label="Duplicate"
        icon={<DuplicateIcon />}
        onClick={run(() => void actions.duplicate(item, `${title} (copy)`))}
      />
      {manage ? (
        <MenuActionRow
          label="Change Folder"
          icon={<FolderOutlineIcon />}
          onClick={run(() => openDialog({ kind: 'move-item', item }))}
        />
      ) : null}
      {canArchive(item, viewerId) ? (
        <MenuActionRow
          label="Move to Archived"
          icon={<ArchiveIcon />}
          onClick={run(() => slideOut(item.id, () => void actions.archive(item)))}
        />
      ) : null}
      {manage ? (
        <MenuActionRow
          label="Share"
          icon={<ShareIcon />}
          onClick={run(() => openDialog({ kind: 'share', item }))}
        />
      ) : null}
      <MenuGroupSeparator />
      {host.history && !item.sharedVia ? (
        <MenuActionRow
          label="History"
          icon={<HistoryIcon />}
          onClick={run(() => openDialog({ kind: 'history', item }))}
        />
      ) : null}
      <PinRow item={item} run={run} />
      {/* The label says what the click does, and so the state: no badge anywhere else. */}
      <MenuActionRow
        label={item.hiddenFromRecent ? 'Show in Recent' : 'Hide from Recent'}
        icon={item.hiddenFromRecent ? <ClockOffIcon /> : <ClockIcon />}
        onClick={run(() => void actions.setHiddenFromRecent(item, !item.hiddenFromRecent))}
      />
      {/* The host's own verbs (an app's Take Offline and Sync, say), before the destructive ones. */}
      {host.itemMenu?.(item).map((verb) => (
        <MenuActionRow
          key={verb.id}
          label={verb.label}
          icon={verb.icon ?? null}
          onClick={run(() => thenReload(verb.onSelect(), reloadLists))}
        />
      ))}
      {extra}
      <MenuGroupSeparator />
      {item.sharedVia ? (
        <MenuActionRow
          label="Remove from Shared With Me"
          icon={<DismissIcon />}
          onClick={run(() => void actions.dismissShared(item))}
        />
      ) : manage ? (
        <MenuActionRow
          // The item's own kind: the All filter lists every app's, and a canvas isn't a plan.
          label={`Delete ${kindWords(item.app).one}`}
          icon={<TrashIcon />}
          // The row slides out, then goes to the Trash.
          onClick={run(() => slideOut(item.id, () => void actions.trash(item)))}
        />
      ) : null}
    </PortalMenu>
  );
}

export function FolderMenu({
  folder,
  anchor,
  onClose,
  onRename,
}: {
  folder: Folder;
  anchor: HTMLElement | null;
  onClose: () => void;
  // Where Rename (and a new subfolder's name) is typed: in the sidebar's row when opened there; else wherever the
  // folder is listed.
  onRename?: (folderId: string) => void;
}) {
  const { folders, setRenamingId, openDialog, navigate, expansion } = useExplorer();
  const rename = onRename ?? setRenamingId;
  // Move Folder and Use as Default load as the menu opens (lazy-dialogs.ts).
  useEffect(() => preloadMenuDialogs('folder'), []);
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const open = () =>
    navigate(
      folder.teamId
        ? { kind: 'team', id: folder.teamId, folderId: folder.id }
        : { kind: 'folder', id: folder.id },
    );
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${folder.name}`}>
      <MenuHeader title={folder.name} />
      <MenuActionRow label="Open" icon={<OpenIcon />} onClick={run(open)} />
      <MenuActionRow label="Rename" icon={<PencilIcon />} onClick={run(() => rename(folder.id))} />
      <MenuActionRow
        label="New Subfolder"
        icon={<NewFolderIcon />}
        onClick={run(() => {
          // The sidebar opens down to the parent, so the new row is in sight.
          expansion.expand(...rowsAbove(folder.id, folders.byId));
          void folders
            .create({ name: 'New Folder', parentId: folder.id, teamId: folder.teamId })
            .then((made) => made && rename(made.id));
        })}
      />
      <MenuActionRow
        label="Move Folder"
        icon={<FolderOutlineIcon />}
        onClick={run(() => openDialog({ kind: 'move-folder', folderId: folder.id }))}
      />
      <MenuActionRow
        label="Use as Default for…"
        icon={<DefaultPinIcon />}
        onClick={run(() => openDialog({ kind: 'use-as-default', folderId: folder.id }))}
      />
      <MenuGroupSeparator />
      <MenuActionRow
        label="Delete Folder"
        icon={<TrashIcon />}
        onClick={run(() => openDialog({ kind: 'delete-folder', folderId: folder.id }))}
      />
    </PortalMenu>
  );
}

/** My Work's own menu, the same from the sidebar's row and the editor's panel: Open, New Folder at its root (opened
 *  renaming), and Use as Default for… (the root of My Work as where those creates land). */
export function MyWorkMenu({
  anchor,
  onClose,
  onOpen,
  onRename,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
  // Where Open goes: the Explorer's My Work by default (the panel shows its own My Work instead).
  onOpen?: () => void;
  // Where the new folder's name is typed: wherever the folder is listed by default (the sidebar types it in its row).
  onRename?: (folderId: string) => void;
}) {
  const { folders, navigate, expansion, openDialog, setRenamingId } = useExplorer();
  const rename = onRename ?? setRenamingId;
  // Use as Default loads as the menu opens (lazy-dialogs.ts).
  useEffect(() => preloadMenuDialogs('folder'), []);
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${SIDEBAR_LABELS.myWork}`}>
      <MenuHeader title={SIDEBAR_LABELS.myWork} />
      <MenuActionRow
        label="Open"
        icon={<OpenIcon />}
        onClick={run(onOpen ?? (() => navigate({ kind: 'all' })))}
      />
      <MenuActionRow
        label="New Folder"
        icon={<NewFolderIcon />}
        onClick={run(() => {
          expansion.expand(MY_WORK);
          void folders
            .create({ name: 'New Folder', parentId: null, teamId: null })
            .then((made) => made && rename(made.id));
        })}
      />
      <MenuActionRow
        label="Use as Default for…"
        icon={<DefaultPinIcon />}
        onClick={run(() => openDialog({ kind: 'use-as-default', folderId: null }))}
      />
    </PortalMenu>
  );
}

/** Pin to Home or Unpin from Home (one-explorer.md "Pinned"): any item the person can open, whatever their level. The
 *  pins are read once where nothing has read them yet; until then the row offers Pin, and the index answers for it. */
function PinRow({ item, run }: { item: ShownItem; run: (fn: () => void) => () => void }) {
  const pins = usePins();
  const { ensure } = pins;
  useEffect(() => ensure(), [ensure]);
  const pinned = pins.isPinned(item.id);
  return (
    <MenuActionRow
      label={pinned ? 'Unpin from Home' : 'Pin to Home'}
      icon={pinned ? <UnpinIcon /> : <PinIcon />}
      onClick={run(() => (pinned ? pins.unpin(item) : pins.pin(item)))}
    />
  );
}
