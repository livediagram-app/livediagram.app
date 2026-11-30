'use client';

// A space's Library items on its Shape Libraries page (liveworkspace/docs/specs/006-media/libraries.md "In the
// Explorer"): My Work's Personal items, or one team's, by folder, each tile its drawing and title. Whoever may tidy
// them (the person in My Work; a team's admins) renames and deletes one here; anyone else sees them to place from an
// editor's Library palette. One read on arrival.

import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog, EmptyState } from '@liveworkspace/ui';
import { ShapesIcon } from '../ui/library-icons';
import { isAbort } from '../data/errors';
import { quoted } from '../quoted';
import { RenameInput } from './ShapeLibrariesPane';
import type { SpaceLibraryHost, SpaceLibraryItem } from './types';

const TITLE_MAX = 120;

const BUTTON =
  'rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:text-slate-300 dark:hover:border-brand-500/60 dark:hover:text-brand-200';

type Loaded =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; items: SpaceLibraryItem[]; canTidy: boolean };

const previewSrc = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** The items by folder, folders by name (no folder first), each folder's newest first. */
export function itemsByFolder(
  items: readonly SpaceLibraryItem[],
): { folder: string; items: SpaceLibraryItem[] }[] {
  const by = new Map<string, SpaceLibraryItem[]>();
  for (const item of items) {
    const held = by.get(item.folder);
    if (held) held.push(item);
    else by.set(item.folder, [item]);
  }
  return [...by.entries()]
    .sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
    .map(([folder, list]) => ({
      folder,
      items: [...list].sort((a, b) => b.updatedAt - a.updatedAt),
    }));
}

export function SpaceLibraryItems({
  host,
  team,
  onMissing,
}: {
  host: SpaceLibraryHost;
  // The team whose items these are (its name in the empty state's words), or null for My Work's.
  team: { name: string } | null;
  // The Library door says the person is not in the team.
  onMissing?: () => void;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    host.list(controller.signal).then(
      (answer) => {
        if (controller.signal.aborted) return;
        if (answer === null) {
          onMissing?.();
          setLoaded({ status: 'ready', items: [], canTidy: false });
        } else setLoaded({ status: 'ready', ...answer });
      },
      (e: unknown) => {
        if (!isAbort(e) && !controller.signal.aborted) setLoaded({ status: 'failed' });
      },
    );
    return () => controller.abort();
  }, [host, version, onMissing]);
  const groups = useMemo(
    () => (loaded.status === 'ready' ? itemsByFolder(loaded.items) : []),
    [loaded],
  );
  const replace = (id: string, next: SpaceLibraryItem | null) =>
    setLoaded((l) =>
      l.status === 'ready'
        ? {
            ...l,
            items: next
              ? l.items.map((x) => (x.id === id ? next : x))
              : l.items.filter((x) => x.id !== id),
          }
        : l,
    );

  if (loaded.status === 'loading')
    return (
      <div
        role="status"
        aria-label="Loading Library items"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-slate-200 bg-slate-50 motion-safe:animate-pulse dark:border-slate-700 dark:bg-slate-900/40"
          />
        ))}
      </div>
    );
  if (loaded.status === 'failed')
    return (
      <div className="px-1 py-6 text-sm text-slate-600 dark:text-slate-300">
        The Library couldn’t be loaded.
        <button type="button" onClick={() => setVersion((v) => v + 1)} className={`ml-2 ${BUTTON}`}>
          Try Again
        </button>
      </div>
    );
  if (loaded.items.length === 0)
    return (
      <EmptyState
        compact
        icon={<ShapesIcon size={24} />}
        title="Nothing saved here yet"
        description={
          team
            ? `Select shapes in an editor and choose Save to Library, then ${team.name}, to share them with the team.`
            : 'Select shapes in an editor and choose Save to Library to keep them for later.'
        }
      />
    );
  return (
    <div className="flex flex-col gap-5" data-space-library="">
      {error ? (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : null}
      {groups.map((group) => (
        <section key={group.folder || '-'} aria-label={group.folder || 'No folder'}>
          {group.folder ? (
            <h3 className="mb-2 truncate text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
              {group.folder}
            </h3>
          ) : null}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {group.items.map((item) => (
              <ItemTile
                key={item.id}
                item={item}
                canTidy={loaded.canTidy}
                onRename={async (title) => {
                  await host.rename(item, title);
                  replace(item.id, { ...item, title });
                }}
                onDelete={async () => {
                  setError(null);
                  try {
                    await host.remove(item);
                    replace(item.id, null);
                  } catch {
                    setError(`${quoted(item.title)} couldn’t be deleted. Try again.`);
                  }
                }}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ItemTile({
  item,
  canTidy,
  onRename,
  onDelete,
}: {
  item: SpaceLibraryItem;
  canTidy: boolean;
  onRename: (title: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const title = item.title || 'Untitled';
  return (
    <li
      data-space-library-item={item.id}
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <span className="relative block h-16 overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-200 dark:bg-white dark:ring-slate-700">
        {item.preview ? (
          <img
            src={previewSrc(item.preview)}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain p-1"
          />
        ) : null}
      </span>
      {renaming ? (
        <RenameInput
          initial={item.title}
          label="Item name"
          max={TITLE_MAX}
          onRename={async (next) => {
            try {
              await onRename(next);
              return { ok: true };
            } catch {
              return { ok: false, error: 'That name didn’t save. Try again.' };
            }
          }}
          onDone={() => setRenaming(false)}
        />
      ) : (
        <p
          className="truncate text-xs font-medium text-slate-700 dark:text-slate-200"
          title={title}
        >
          {title}
        </p>
      )}
      {canTidy && !renaming ? (
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            className={BUTTON}
            onClick={() => setRenaming(true)}
            aria-label={`Rename ${title}`}
          >
            Rename
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${title}`}
          >
            Delete
          </button>
        </div>
      ) : null}
      {confirming ? (
        <ConfirmDialog
          open
          title={`Delete ${quoted(title)}?`}
          message="It leaves the Library for everyone it is shared with. What is already placed stays. This can’t be undone."
          confirmLabel="Delete"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            void onDelete();
          }}
        />
      ) : null}
    </li>
  );
}
