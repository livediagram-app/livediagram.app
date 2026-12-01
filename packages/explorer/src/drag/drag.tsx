'use client';

// Drag and drop in the Explorer (liveplanner's explorer-drag-mime, useProjectDropTarget, useExplorerDropTarget and
// TrashSidebarRow, docs/specs/013-workspace/folders.md "Drag-and-drop" and explorer-structure.md "Dragging to the
// Trash"). An item the person can manage drags from its row or card and drops on a folder (in the sidebar, the
// pane or the panel's rail), on My Work (its root) or on a team; the drop takes the Change Folder path (the same
// optimistic move and rollback) and says where it went, with an Undo. Anything that drags also drops on the Trash,
// which wakes as a target for the whole drag: an item through its own Delete (with its Undo), one of the person's
// folders through Delete Folder (with its confirmation). Folders are not moved by dragging. An item kept only in this
// browser (Offline, Home's Most Used and Recent) drags too, and each target means what it can for something the account
// doesn't hold (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on Home"): the Trash deletes it for good after
// a confirmation where the host can, and a place asks to sync it to the account first.
//
// Drags carry custom types, so dropping one outside any target (the page, the URL bar, another app) does nothing
// rather than navigating. A target can read only a drag's types until the drop, so what is being dragged is held
// here, for this Explorer, from dragstart to dragend; a drag from another tab or window carries the types but no
// session, and nothing takes it. The session is an external store, so a drag's start and end re-render only the
// targets (the Trash wakes while anything drags), never the rows and cards it starts from.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
} from 'react';
import type { Folder, Item } from '@liveworkspace/index-client';
import { useExplorer } from '../explorer/context';
import { useHostExtras } from '../explorer/host';
import { canManage } from '../explorer/menus';
import { openThisBrowserItem } from '../explorer/ThisBrowser';
import { moveThisBrowserItem, readThisBrowserStore, type ThisBrowserItem } from '../this-browser';
import { SIDEBAR_LABELS } from '../views';
import { useDragPayload, useDragStore, type Payload } from './store';
import { quoted } from '../quoted';

export const ITEM_DRAG_MIME = 'application/x-liveworkspace-item';
export const FOLDER_DRAG_MIME = 'application/x-liveworkspace-folder';
export const THIS_BROWSER_DRAG_MIME = 'application/x-liveworkspace-this-browser';

// How long a drag rests on an expandable row before it opens under it (spring-loaded folders open after about half
// a second to a second; long enough that a drag passing over a row on its way elsewhere never opens it).
export const DRAG_HOVER_OPEN_MS = 800;
// How long the Trash's swallow bounce lasts (the motion budget's ceiling).
const TRASH_GULP_MS = 250;
const TRASH_DROP_COPY = { waiting: 'Drop to Trash', over: 'Let go to trash it' } as const;

export type DropPlace = { teamId: string | null; folderId: string | null };
/** A place kept Offline (one-explorer.md "Offline, a Space"): one of its folders, or its root (null). Only an
 *  item kept in this browser drops there. */
export type LocalDropPlace = { local: string | null };

const isLocalPlace = (to: DropPlace | LocalDropPlace): to is LocalDropPlace => 'local' in to;

type SourceProps = {
  draggable?: true;
  onDragStart?: (e: DragEvent) => void;
  onDragEnd?: () => void;
};

/** What a row or card spreads to drag its item: only one the person manages, live, and not being renamed. */
export function useItemDrag(item: Item, renaming = false): SourceProps {
  const store = useDragStore();
  if (renaming || item.trashedAt !== null || !canManage(item)) return {};
  return {
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.setData(ITEM_DRAG_MIME, item.id);
      e.dataTransfer.effectAllowed = 'move';
      store.set({ kind: 'item', item });
    },
    onDragEnd: () => store.set(null),
  };
}

/** What a folder card or row spreads to drag it to the Trash: one of the person's own, not being renamed. */
export function useFolderDrag(folder: Folder | null, renaming = false): SourceProps {
  const store = useDragStore();
  if (!folder || renaming || folder.teamId) return {};
  return {
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.setData(FOLDER_DRAG_MIME, folder.id);
      e.dataTransfer.effectAllowed = 'move';
      store.set({ kind: 'folder', folder });
    },
    onDragEnd: () => store.set(null),
  };
}

/** What a card of an item kept only in this browser spreads to drag it (to the Trash, or to a place to sync it). */
export function useThisBrowserDrag(item: ThisBrowserItem): SourceProps {
  const store = useDragStore();
  if (item.trashedAt !== null) return {};
  return {
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.setData(THIS_BROWSER_DRAG_MIME, item.id);
      e.dataTransfer.effectAllowed = 'move';
      store.set({ kind: 'local', item });
    },
    onDragEnd: () => store.set(null),
  };
}

const THIS_BROWSER_DROP_COPY = {
  trash: (name: string) => `${quoted(name)} is kept only in this browser. Open it to delete it.`,
  place: (name: string) =>
    `${quoted(name)} is kept only in this browser. Sign in and sync it to your account to put it in a folder.`,
} as const;

/** Moves an item kept in this browser into one of Offline's folders (null: its root), saying where with an
 *  Undo, as an account item's move does. The menu's Move to Folder and a drop both come here. */
export function useMoveLocal(): (item: ThisBrowserItem, folderId: string | null) => void {
  const { app, toast } = useExplorer();
  return useCallback(
    (item: ThisBrowserItem, folderId: string | null) => {
      const from = readThisBrowserStore(app).items.find((i) => i.id === item.id)?.folderId ?? null;
      if (!moveThisBrowserItem(app, item.id, folderId)) return;
      const folders = readThisBrowserStore(app).folders;
      const where = folderId
        ? (folders.find((f) => f.id === folderId)?.name ?? 'the folder')
        : SIDEBAR_LABELS.thisBrowser;
      toast.show(`Moved ${quoted(item.title || 'Untitled')} to ${where}.`, {
        tone: 'success',
        action: { label: 'Undo', run: () => void moveThisBrowserItem(app, item.id, from) },
      });
    },
    [app, toast],
  );
}

/** What a drop does with an item kept only in this browser, through Offline's own verbs: the Trash asks before
 *  deleting it for good (`remove`), and a place asks to sync it into the account first (`sync`, or `syncHref` on
 *  the page). Where the host has neither, the drop says why, rather than doing nothing. */
function useThisBrowserDrop() {
  const { openDialog, toast } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const moveLocal = useMoveLocal();
  return {
    toLocal: moveLocal,
    toTrash: (item: ThisBrowserItem) => {
      if (thisBrowser?.remove) return openDialog({ kind: 'delete-local', item });
      toast.show(THIS_BROWSER_DROP_COPY.trash(item.title || 'Untitled'), {
        action: thisBrowser
          ? { label: 'Open', run: () => openThisBrowserItem(thisBrowser, item) }
          : undefined,
      });
    },
    toPlace: (item: ThisBrowserItem, to: DropPlace) => {
      if (thisBrowser?.sync || thisBrowser?.syncHref)
        return openDialog({ kind: 'sync-local', item, to });
      toast.show(THIS_BROWSER_DROP_COPY.place(item.title || 'Untitled'));
    },
  };
}

const hasType = (e: DragEvent, type: string) => Array.from(e.dataTransfer.types).includes(type);

type DropHandlers = {
  onDragEnter: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
};

/**
 * Enter/leave bookkeeping for a target: a drag crossing into the target's own children fires enter (child) then
 * leave (target), so enters are counted against leaves to tell that from really leaving (relatedTarget is
 * unreliable on drag events).
 */
function useHover(accepts: (e: DragEvent) => boolean) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const reset = useCallback(() => {
    depth.current = 0;
    setOver(false);
  }, []);
  return {
    over,
    reset,
    enter: (e: DragEvent) => {
      if (!accepts(e)) return false;
      depth.current += 1;
      return true;
    },
    overIt: (e: DragEvent) => {
      if (!accepts(e)) return false;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!over) setOver(true);
      return true;
    },
    // True once the drag has really left.
    leave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current > 0) return false;
      setOver(false);
      return true;
    },
  };
}

/** Moves a dropped item to a place, the way Change Folder does; the move says so, with an Undo. */
function useDropMove() {
  const { actions, overlay } = useExplorer();
  return useCallback(
    async (dragged: Item, to: DropPlace): Promise<boolean> => {
      const item = overlay.apply(dragged);
      if (item.teamId === to.teamId && item.folderId === to.folderId) return false;
      return actions.move(item, to);
    },
    [actions, overlay],
  );
}

/**
 * A place that takes a dragged item: a folder, My Work, or a team (null takes nothing). While an item is over it,
 * `over` is true for the highlight; `onLongHover` runs once when the drag rests there DRAG_HOVER_OPEN_MS (a closed
 * row opens under it), and again only after the drag has left and come back.
 */
export function useDropTarget(
  to: DropPlace | LocalDropPlace | null,
  { onLongHover }: { onLongHover?: () => void } = {},
): { over: boolean; handlers: DropHandlers | Record<string, never> } {
  const store = useDragStore();
  const move = useDropMove();
  const local = useThisBrowserDrop();
  const accepts = (e: DragEvent) => {
    if (to === null) return false;
    const payload = store.get();
    const kind = payload?.kind;
    // A place kept Offline takes only its own items, and not where one already is.
    if (isLocalPlace(to))
      return (
        payload?.kind === 'local' &&
        hasType(e, THIS_BROWSER_DRAG_MIME) &&
        (payload.item.folderId ?? null) !== to.local
      );
    return (
      (kind === 'item' && hasType(e, ITEM_DRAG_MIME)) ||
      (kind === 'local' && hasType(e, THIS_BROWSER_DRAG_MIME))
    );
  };
  const hover = useHover(accepts);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opened = useRef(false);
  const longHover = useRef(onLongHover);
  useEffect(() => {
    longHover.current = onLongHover;
  });
  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => () => clearTimer(), []);
  // A drag that ends anywhere leaves the target as it was.
  const dragging = useSyncExternalStore(
    store.subscribe,
    () => store.get() !== null,
    () => false,
  );
  const { over, reset } = hover;
  useEffect(() => {
    if (!dragging && over) {
      clearTimer();
      opened.current = false;
      reset();
    }
  }, [dragging, over, reset]);

  if (to === null) return { over: false, handlers: {} };
  return {
    over: hover.over,
    handlers: {
      onDragEnter: (e) => void hover.enter(e),
      onDragOver: (e) => {
        if (!hover.overIt(e)) return;
        if (longHover.current && !timer.current && !opened.current) {
          timer.current = setTimeout(() => {
            timer.current = null;
            opened.current = true;
            longHover.current?.();
          }, DRAG_HOVER_OPEN_MS);
        }
      },
      onDragLeave: () => {
        if (!hover.leave()) return;
        clearTimer();
        opened.current = false;
      },
      onDrop: (e) => {
        if (!accepts(e)) return;
        e.preventDefault();
        // Take it so a host's own drop handling (a canvas under a floating panel) stands aside.
        e.stopPropagation();
        const payload = store.get();
        clearTimer();
        opened.current = false;
        reset();
        store.set(null);
        if (isLocalPlace(to)) {
          if (payload?.kind === 'local') local.toLocal(payload.item, to.local);
        } else if (payload?.kind === 'item') void move(payload.item, to);
        else if (payload?.kind === 'local') local.toPlace(payload.item, to);
      },
    },
  };
}

type TrashTargetState = 'rest' | 'waiting' | 'over' | 'gulp';

/** Whose Trash a target is (one-explorer.md "A space's Library"): My Work's (`team` null), a team's, or Offline's. */
export type TrashSpace = { team: string | null } | { offline: true };

/** Whether a space's Trash takes this drag: an item or folder of that space, or, Offline's, an item kept in this
 *  browser. So a drop always lands in the Trash of the space it came from. */
export function trashTakes(space: TrashSpace, payload: Payload | null): boolean {
  if (!payload) return false;
  if ('offline' in space) return payload.kind === 'local';
  if (payload.kind === 'item') return (payload.item.teamId ?? null) === space.team;
  if (payload.kind === 'folder') return (payload.folder.teamId ?? null) === space.team;
  return false;
}

/**
 * A space's Trash as a target: waiting (dashed, "Drop to Trash") while something of its space drags anywhere in this
 * Explorer, open ("Let go to trash it") while the drag is over it, and one short bounce as it swallows an item. Never
 * red: the Trash is undoable. A drag from another space leaves it at rest.
 */
export function useTrashTarget(space: TrashSpace): {
  state: TrashTargetState;
  words: string | null;
  handlers: DropHandlers;
} {
  const store = useDragStore();
  const { actions, openDialog } = useExplorer();
  const dragging = trashTakes(space, useDragPayload());
  const local = useThisBrowserDrop();
  const accepts = (e: DragEvent) =>
    trashTakes(space, store.get()) &&
    (hasType(e, ITEM_DRAG_MIME) ||
      hasType(e, FOLDER_DRAG_MIME) ||
      hasType(e, THIS_BROWSER_DRAG_MIME));
  const hover = useHover(accepts);
  const [gulp, setGulp] = useState(false);
  const { over, reset } = hover;
  useEffect(() => {
    if (!dragging && over) reset();
  }, [dragging, over, reset]);
  useEffect(() => {
    if (!gulp) return;
    const t = setTimeout(() => setGulp(false), TRASH_GULP_MS);
    return () => clearTimeout(t);
  }, [gulp]);

  const state: TrashTargetState = gulp
    ? 'gulp'
    : dragging && over
      ? 'over'
      : dragging
        ? 'waiting'
        : 'rest';
  const words =
    state === 'over' ? TRASH_DROP_COPY.over : state === 'waiting' ? TRASH_DROP_COPY.waiting : null;
  return {
    state,
    words,
    handlers: {
      onDragEnter: (e) => {
        if (hover.enter(e)) hover.overIt(e);
      },
      onDragOver: (e) => void hover.overIt(e),
      onDragLeave: () => void hover.leave(),
      onDrop: (e) => {
        if (!accepts(e)) return;
        e.preventDefault();
        e.stopPropagation();
        const payload = store.get();
        reset();
        store.set(null);
        if (!payload) return;
        if (payload.kind === 'item') {
          setGulp(true);
          void actions.trash(payload.item);
        } else if (payload.kind === 'local') {
          local.toTrash(payload.item);
        } else {
          openDialog({ kind: 'delete-folder', folderId: payload.folder.id });
        }
      },
    },
  };
}

// The highlight a table row wears while an item is over it (a box wears DROP_TARGET_RING): a row paints no
// box-shadow, so an inset outline and a tint.
export const DROP_ROW =
  'bg-brand-50 outline-2 -outline-offset-2 outline-brand-400 dark:bg-brand-500/15';

// The Trash row's looks while it waits and while a drag is over it.
export const TRASH_WAITING =
  'border-dashed !border-brand-400 bg-brand-50/70 dark:!border-brand-400/60 dark:bg-brand-400/10';
export const TRASH_OVER =
  '!border-brand-700 !bg-brand-700 shadow-[0_10px_24px_-10px_color-mix(in_oklab,var(--color-brand-700)_70%,transparent)] motion-safe:scale-[1.03] dark:!border-brand-600 dark:!bg-brand-600';
export const TRASH_BIN: Record<TrashTargetState, string> = {
  rest: '',
  waiting: '',
  over: 'text-white motion-safe:-rotate-12 motion-safe:scale-110',
  gulp: 'motion-safe:scale-125',
};
