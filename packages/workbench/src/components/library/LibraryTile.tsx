'use client';

// One item in the palette's Library (liveworkspace/docs/specs/006-media/libraries.md): its preview over its title. A
// click (or Enter / Space) places it at the middle of the view; a drag carries it to where it is dropped. Someone who may tidy it (its owner for Personal, an
// admin for a team) gets a More button on the tile's corner: Rename in place, or Delete after a confirm.

import { useState, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import type { LibraryItemSummary } from '@liveworkspace/media';
import { previewSrc } from '../../lib/library/library-groups';
import { LibraryItemMenu } from './LibraryItemMenu';

export type LibraryTileDrag = { mime: string; data: string };

export function LibraryTile({
  item,
  groupLabel,
  tidy,
  thumbnail,
  drag,
  onInsert,
  onRename,
  onDelete,
}: {
  item: LibraryItemSummary;
  groupLabel: string;
  // Whether the More button (Rename, Delete) shows.
  tidy: boolean;
  // The editor's own drawing, for an item with no stored preview (its own shape libraries).
  thumbnail?: ReactNode;
  // A drag payload the editor's canvas takes: the Library's (library-dnd.ts), or livediagram's own shape libraries'.
  drag?: LibraryTileDrag | null;
  onInsert: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(item.title);

  const commit = () => {
    const next = draft.trim();
    setRenaming(false);
    if (next && next !== item.title) onRename(next);
  };

  return (
    <div className="group relative">
      <button
        type="button"
        aria-label={`Insert ${item.title} from ${groupLabel}`}
        onClick={onInsert}
        draggable={drag ? true : undefined}
        onDragStart={
          drag
            ? (e) => {
                e.dataTransfer.setData(drag.mime, drag.data);
                e.dataTransfer.effectAllowed = 'copy';
              }
            : undefined
        }
        className="flex w-full flex-col items-center gap-1 rounded-md p-1 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <span className="relative flex h-12 w-full items-center justify-center overflow-hidden rounded bg-white ring-1 ring-slate-200 dark:ring-slate-700">
          {item.preview ? (
            // A data URL in a plain <img>: inert, the SVG never runs. Decorative: the button carries the name.
            // Absolutely placed, so a wide preview's own size never widens the palette's flyout.
            <img
              src={previewSrc(item.preview)}
              alt=""
              className="absolute inset-0 h-full w-full object-contain p-0.5"
            />
          ) : (
            (thumbnail ?? null)
          )}
        </span>
        {renaming ? null : (
          <span className="w-full truncate text-center text-[10px] leading-tight">
            {item.title}
          </span>
        )}
      </button>
      {renaming ? (
        <input
          aria-label={`Rename ${item.title}`}
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (isComposingKey(e)) {
              e.stopPropagation();
              return;
            }
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              e.stopPropagation();
              setDraft(item.title);
              setRenaming(false);
            }
          }}
          className="mt-0.5 w-full rounded border border-brand-400 bg-white px-1 py-0.5 text-center text-[10px] text-slate-800 focus:outline-none dark:bg-slate-800 dark:text-slate-100"
        />
      ) : null}
      {tidy && !renaming ? (
        <LibraryItemMenu
          title={item.title}
          className="absolute right-0.5 top-0.5"
          buttonClassName={(open) =>
            `flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-white/90 text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:text-slate-900 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 group-hover:opacity-100 [@media(hover:none)]:opacity-100 dark:bg-slate-900/90 dark:text-slate-300 dark:ring-slate-700 dark:hover:text-white ${
              open ? 'opacity-100' : 'opacity-0'
            }`
          }
          onRename={() => {
            setDraft(item.title);
            setRenaming(true);
          }}
          onDelete={onDelete}
        />
      ) : null}
    </div>
  );
}
