'use client';

// Pinned is Full (one-explorer.md "Pinned"): a seventh pin asks which of the six makes room. The six as a radio list
// (thumbnail and name), Replace (disabled until one is chosen) and Cancel. Replace takes the chosen pin's place, so
// the new pin keeps its position.

import { useId, useState } from 'react';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { pinsFullHeroArt } from '@liveworkspace/ui/dialog-hero-art/pins-full';
import { PINS_MAX, type Item } from '@liveworkspace/index-client';
import { Dialog, DialogFooter } from '../../ui/Dialog';
import { FOCUS_RING } from '../../ui/classes';
import { ItemIcon } from '../../ui/icons';
import { useExplorer } from '../context';
import { quoted } from '../../quoted';

export function PinsFullDialog({
  item,
  pins,
  onReplace,
  onClose,
}: {
  item: Item;
  pins: readonly Item[];
  onReplace: (replaceId: string) => void;
  onClose: () => void;
}) {
  const { renderThumbnail } = useExplorer();
  const titleId = useId();
  const [choice, setChoice] = useState<string | null>(null);
  const name = item.title || 'Untitled';
  const chosen = pins.find((p) => p.id === choice);
  return (
    <Dialog onClose={onClose} ariaLabel="Pinned is full" titleId={titleId} size="sm">
      <HeroDialogHeader
        art={pinsFullHeroArt}
        titleId={titleId}
        title="Pinned is Full"
        subtitle={`You can pin up to ${PINS_MAX} things. Choose one to unpin to make room for ${quoted(name)}.`}
        onClose={onClose}
      />
      <div
        role="radiogroup"
        aria-label="Pin to replace"
        className="grid grid-cols-1 gap-1.5 px-5 py-4"
      >
        {pins.map((pin) => {
          const on = pin.id === choice;
          const title = pin.title || 'Untitled';
          return (
            <button
              key={pin.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setChoice(pin.id)}
              onKeyDown={(e) => {
                // Arrow keys walk the group, as a radio group's do.
                const at = pins.indexOf(pin);
                const by =
                  e.key === 'ArrowDown' || e.key === 'ArrowRight'
                    ? 1
                    : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
                      ? -1
                      : 0;
                if (!by) return;
                e.preventDefault();
                const next = pins[(at + by + pins.length) % pins.length]!;
                setChoice(next.id);
                (
                  e.currentTarget.parentElement?.children[pins.indexOf(next)] as HTMLElement
                )?.focus();
              }}
              tabIndex={on || (choice === null && pin === pins[0]) ? 0 : -1}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-2 text-left transition duration-micro ${
                on
                  ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/30 dark:border-brand-400 dark:bg-brand-500/10'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800'
              } ${FOCUS_RING}`}
            >
              <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-white dark:border-slate-700 dark:bg-slate-900">
                {renderThumbnail?.(pin, 'card') ?? (
                  <span className="text-slate-300 dark:text-slate-600 [&_svg]:h-5 [&_svg]:w-5">
                    <ItemIcon />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {title}
              </span>
              <span
                aria-hidden
                className={`flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${
                  on
                    ? 'border-brand-600 dark:border-brand-400'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {on ? (
                  <span className="size-2 rounded-full bg-brand-600 dark:bg-brand-400" />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" disabled={!chosen} onClick={() => chosen && onReplace(chosen.id)}>
          {chosen ? `Replace ${chosen.title || 'Untitled'}` : 'Choose a Pin to Replace'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
