'use client';

// A space pane's Library button in the editor panel's header (one-explorer.md "The editor's panel"): it shows the
// space's Library in the pane. While something of that space drags, it is the space's Trash target instead: dashed
// with the bin ("Drop to Trash"), filled while the drag is over it ("Let go to trash it"), as the sidebar's Trash row.

import { Tooltip } from '@liveworkspace/ui';
import {
  TRASH_BIN,
  TRASH_OVER,
  TRASH_WAITING,
  useTrashTarget,
  type TrashSpace,
} from '../drag/drag';
import { LibraryIcon, TrashIcon } from '../ui/icons';
import { SIDEBAR_LABELS } from '../views';

const BUTTON =
  'flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 pointer-coarse:h-11 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white [&_svg]:size-4';

export function LibraryButton({ space, onOpen }: { space: TrashSpace; onOpen: () => void }) {
  const trash = useTrashTarget(space);
  const target = trash.state !== 'rest';
  return (
    <Tooltip label={target ? (trash.words ?? SIDEBAR_LABELS.trash) : SIDEBAR_LABELS.library}>
      <button
        type="button"
        aria-label={SIDEBAR_LABELS.library}
        data-header-action="library"
        data-trash-bin={trash.state}
        onClick={onOpen}
        {...trash.handlers}
        className={`${BUTTON} ${target ? 'px-2' : 'w-7 pointer-coarse:w-11'} ${
          trash.state === 'over'
            ? `${TRASH_OVER} font-semibold text-white hover:text-white`
            : trash.state === 'waiting'
              ? `${TRASH_WAITING} text-brand-800 dark:text-brand-200`
              : ''
        }`}
      >
        <span
          aria-hidden
          className={`flex transition-transform duration-short ease-out ${TRASH_BIN[trash.state]}`}
        >
          {target ? <TrashIcon /> : <LibraryIcon />}
        </span>
        {/* Mid-drag it says what it takes, as the sidebar's Trash row does. */}
        {target ? <span className="text-xs">{trash.words}</span> : null}
        <span role="status" aria-live="polite" className="sr-only">
          {trash.words ?? ''}
        </span>
      </button>
    </Tooltip>
  );
}
