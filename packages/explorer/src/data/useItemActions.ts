'use client';

// What a person does to an item from the Explorer. Each change shows at once through the overlay (rename,
// hide from Recent, move, Trash, restore, dismiss) and is taken back, with a toast saying why, when
// the index refuses. A copy or an emptied Trash cannot be guessed, so those reload the lists instead. Every
// action is a stable function, so memoised rows keep their props.

import { useMemo } from 'react';
import {
  emptyWholeTrash,
  type App,
  type IndexClient,
  type Item,
} from '@liveworkspace/index-client';
import type { ItemOverlay, ItemPatch } from './overlay';
import { failureText } from './errors';
import type { ToastApi } from '../ui/Toasts';
import type { OrganiseTelemetry } from '../types';
import { isolated, quoted } from '../quoted';
import { daysUntilPurge, trashDaysWords } from '@liveworkspace/api-schema/trash';
import { proOn } from '@liveworkspace/subscription-ui/flag';

/** The move-to-Trash toast: how long it waits there with Pro on (its space's tier, Work Tracker 1582), the plain line
 *  with Pro off or from an index that gave no date. */
export function trashedToast(name: string, purgeAt: number | undefined, now = Date.now()): string {
  if (purgeAt === undefined || !proOn()) return `Moved ${name} to the Trash.`;
  return `Moved ${name} to the Trash for ${trashDaysWords(daysUntilPurge(purgeAt, now))}.`;
}

// Whose Trash an item sits in, as Trash events report it.
const trashOf = (item: { teamId: string | null }) => (item.teamId ? 'Team' : 'Personal');

export type ItemActions = {
  rename: (item: Item, title: string) => Promise<boolean>;
  /** Hide from Recent / Show in Recent: the person's own Recent and Home's Most Used. */
  setHiddenFromRecent: (item: Item, hidden: boolean) => Promise<boolean>;
  move: (item: Item, to: { folderId: string | null; teamId: string | null }) => Promise<boolean>;
  /** Move to Archived: out of every list but Archived and Search, closed until moved out (`move`). */
  archive: (item: Item) => Promise<boolean>;
  trash: (item: Item) => Promise<boolean>;
  restore: (item: Item) => Promise<boolean>;
  purge: (item: Item) => Promise<boolean>;
  duplicate: (item: Item, title: string) => Promise<Item | null>;
  dismissShared: (item: Item) => Promise<boolean>;
  /** Empties one Trash: the person's own or a team's, of one app or (`app` null) every app's. */
  emptyTrash: (where: { teamId: string | null; app: App | null }) => Promise<boolean>;
};

// The host's own Trash for an item it handles itself (the plan open in the editor, which must stop saving before it
// goes): its promise settles the action. null lets the Explorer trash it.
export type HostTrash = (item: Item) => Promise<boolean> | null;

// The host's word that an item just went to Archived (an account's, or one kept Offline): true when it took it,
// the item open in its editor, and leaves for the Explorer, which says so on arrival; false keeps the toast here.
export type HostArchived = (item: { id: string; title: string | null }) => boolean;

export function createItemActions({
  client,
  overlay,
  toast,
  reloadLists,
  hostTrash,
  hostArchived,
  onPlaced,
  onRenamed,
  placeName,
  onOrganise,
}: {
  client: IndexClient;
  overlay: ItemOverlay;
  toast: ToastApi;
  reloadLists: () => void;
  hostTrash?: HostTrash;
  hostArchived?: HostArchived;
  // After an item changed place (moved, to the Trash, back, gone): what folders hold has changed.
  onPlaced?: () => void;
  // After the index took a new title.
  onRenamed?: (item: Item, title: string) => void;
  // A place's name for "moved to" ("My Work", a folder's, a team's). Without it, a move says nothing.
  placeName?: (to: { folderId: string | null; teamId: string | null }) => string;
  // Trash and team-library events, once the index took the change (OrganiseTelemetry).
  onOrganise?: OrganiseTelemetry;
}): ItemActions {
  // Every toast names what it acted on.
  const named = (item: Item) => quoted(item.title || 'Untitled');
  // Patch, call, and on a refusal take the patch back and say why.
  async function optimistic(
    item: Item,
    patch: ItemPatch,
    call: () => Promise<unknown>,
    fallback: string,
  ): Promise<boolean> {
    const undo = overlay.patch(item.id, patch);
    try {
      await call();
      // Taken: the next read of the index stands in for the patch from here on.
      undo.settle();
      if ('folderId' in patch || 'trashedAt' in patch || 'archivedAt' in patch || 'gone' in patch)
        onPlaced?.();
      return true;
    } catch (e) {
      undo();
      toast.error(failureText(e, fallback, named(item)));
      return false;
    }
  }

  const actions: ItemActions = {
    rename: async (item, title) => {
      const next = title.trim();
      if (!next || next === item.title) return true;
      const ok = await optimistic(
        item,
        { title: next },
        () => client.updateItem(item.id, { title: next }),
        `Couldn’t rename ${named(item)}. Try again.`,
      );
      if (ok) onRenamed?.(item, next);
      return ok;
    },
    setHiddenFromRecent: (item, hidden) =>
      optimistic(
        item,
        { hiddenFromRecent: hidden },
        () => (hidden ? client.hideFromRecent(item.id) : client.showInRecent(item.id)),
        hidden
          ? `Couldn’t hide ${named(item)} from Recent.`
          : `Couldn’t show ${named(item)} in Recent again.`,
      ),
    move: async (item, to) => {
      // The index drops the folder when an item changes team; send the team only when it changes. Out of Archived,
      // naming the folder is the move out.
      const input =
        to.teamId === item.teamId
          ? { folderId: to.folderId }
          : { folderId: to.folderId, teamId: to.teamId };
      const from = { folderId: item.folderId, teamId: item.teamId };
      const ok = await optimistic(
        item,
        item.archivedAt
          ? { folderId: to.folderId, teamId: to.teamId, archivedAt: null }
          : { folderId: to.folderId, teamId: to.teamId },
        () => client.updateItem(item.id, input),
        `Couldn’t move ${named(item)}. Try again.`,
      );
      // Into a team, within or between teams, or out of one to My Work.
      if (ok && (item.teamId || to.teamId)) {
        onOrganise?.(
          item.teamId === null ? 'Team·Added' : to.teamId === null ? 'Team·Removed' : 'Team·Moved',
          null,
          item.app,
        );
      }
      // Said with an Undo that moves it back, from Change Folder and a drop alike; out of Archived, no Undo (back in
      // Archived is Move to Archived again, which would delete nothing new but is the person's own call).
      if (ok && placeName && item.archivedAt) {
        toast.show(`Moved ${named(item)} to ${isolated(placeName(to))}.`, { tone: 'success' });
      } else if (ok && placeName) {
        toast.show(`Moved ${named(item)} to ${isolated(placeName(to))}.`, {
          tone: 'success',
          action: {
            label: 'Undo',
            run: () => void actions.move({ ...item, ...to }, from),
          },
        });
      }
      return ok;
    },
    archive: async (item) => {
      const ok = await optimistic(
        item,
        // Archiving deletes everyone's Recent and link rows (one-explorer-contracts.md "Archived").
        {
          archivedAt: Date.now(),
          folderId: null,
          teamId: null,
          hiddenFromRecent: false,
          lastOpenedAt: null,
          hasLinks: false,
        },
        () => client.archiveItem(item.id),
        `Couldn’t move ${named(item)} to Archived. Try again.`,
      );
      // The item open in the editor is closed now: the host leaves for the Explorer, which says it there.
      if (ok && !hostArchived?.(item))
        toast.show(`Moved ${named(item)} to Archived.`, { tone: 'success' });
      return ok;
    },
    trash: async (item) => {
      const hosted = hostTrash?.(item);
      if (hosted) {
        const done = await hosted;
        if (!done) toast.error(`Couldn’t delete ${named(item)}. Try again.`);
        return done;
      }
      let moved: { purgeAt: number } | undefined;
      const ok = await optimistic(
        item,
        { trashedAt: Date.now(), trashReason: 'deleted' },
        async () => {
          moved = await client.deleteItem(item.id);
        },
        `Couldn’t delete ${named(item)}. Try again.`,
      );
      if (ok) {
        toast.show(trashedToast(named(item), moved?.purgeAt), {
          action: { label: 'Undo', run: () => void actions.restore(item) },
        });
      }
      return ok;
    },
    restore: async (item) => {
      const ok = await optimistic(
        item,
        { trashedAt: null, trashReason: null },
        () => client.restoreItem(item.id),
        `Couldn’t restore ${named(item)}. It is still in the Trash.`,
      );
      if (ok) onOrganise?.('Trash·Restored', trashOf(item), item.app);
      if (ok) toast.show(`${named(item)} restored.`, { tone: 'success' });
      return ok;
    },
    purge: async (item) => {
      const ok = await optimistic(
        item,
        { gone: true },
        () => client.deleteItem(item.id, { permanent: true }),
        `Couldn’t delete ${named(item)}. Try again.`,
      );
      if (ok) {
        onOrganise?.('Trash·Deleted', trashOf(item), item.app);
        toast.show(`${named(item)} deleted for good.`);
      }
      return ok;
    },
    duplicate: async (item, title) => {
      try {
        const { item: copy } = await client.copyItem(item.id, { title }, sharedAccess(item));
        reloadLists();
        toast.show(`Made ${quoted(copy.title)}.`, { tone: 'success' });
        return copy;
      } catch (e) {
        toast.error(failureText(e, `Couldn’t duplicate ${named(item)}. Try again.`, named(item)));
        return null;
      }
    },
    dismissShared: (item) =>
      optimistic(
        item,
        { gone: true },
        () => client.removeShared(item.id),
        `Couldn’t remove ${named(item)} from Shared With Me.`,
      ),
    emptyTrash: async ({ teamId, app }) => {
      try {
        const query: { team?: string; app?: App } = {};
        if (teamId) query.team = teamId;
        if (app) query.app = app;
        // The index purges a batch a call: asked again while one comes back full, so a big Trash empties too.
        const { purged } = await emptyWholeTrash(client.emptyTrash, query);
        onOrganise?.('Trash·Cleared', teamId ? 'Team' : 'Personal', app ?? undefined);
        reloadLists();
        toast.show(purged === 1 ? 'Deleted 1 item for good.' : `Deleted ${purged} items for good.`);
        return true;
      } catch (e) {
        toast.error(failureText(e, 'Couldn’t empty the Trash. Try again.'));
        return false;
      }
    },
  };
  return actions;
}

function sharedAccess(item: Item) {
  return item.sharedVia ? { code: item.sharedVia } : null;
}

export function useItemActions(deps: Parameters<typeof createItemActions>[0]): ItemActions {
  const {
    client,
    overlay,
    toast,
    reloadLists,
    hostTrash,
    hostArchived,
    onPlaced,
    onRenamed,
    placeName,
    onOrganise,
  } = deps;
  return useMemo(
    () =>
      createItemActions({
        client,
        overlay,
        toast,
        reloadLists,
        hostTrash,
        hostArchived,
        onPlaced,
        onRenamed,
        placeName,
        onOrganise,
      }),
    [
      client,
      overlay,
      toast,
      reloadLists,
      hostTrash,
      hostArchived,
      onPlaced,
      onRenamed,
      placeName,
      onOrganise,
    ],
  );
}
