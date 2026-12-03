'use client';

// The pieces every part of Home's dashboard draws an item with (one-explorer.md "Home's dashboard"): the item's
// link, ⋯ menu, right-click, rename and drag (`useHomeItem`), its preview, the pin button, the red Live mark and the
// faces of who is in it. Each item shows once on Home, so a rename is drawn wherever its card is.

import { memo, type ReactNode } from 'react';
import type { ItemPresence } from '@liveworkspace/index-client';
import type { ShownItem } from '../../data/overlay';
import { useItemDrag } from '../../drag/drag';
import { FOCUS_RING, MUTED, RENAME_INPUT } from '../../ui/classes';
import { InlineRenameInput } from '../../ui/InlineRenameInput';
import { ItemIcon } from '../../ui/icons';
import { EllipsisTriggerButton, useRowMenu } from '../../ui/RowMenu';
import { Tooltip } from '@liveworkspace/ui';
import { AppMark, MadeByAiBadge } from '../badges';
import { useExplorer } from '../context';
import { ItemMenu } from '../menus';
import { useItemBits } from '../rows';
import { initials } from '../../library/person-name';
import { PinIcon, PinnedIcon } from './home-icons';
import { usePins } from './pins';

/** What makes an item live on Home: people in its call now, or someone else's edit within Live Now's window. */
export type LiveInfo =
  | { kind: 'call'; people: number; names: string[]; link: string }
  | { kind: 'edited'; name: string | null; at: number };

/** "Priya", "Priya and Sam", "Priya, Sam and Jo". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Who is in a call, in words: the first names it knows, or how many. */
export function callWords(call: Pick<ItemPresence, 'people' | 'names'>): string {
  const names = call.names.slice(0, Math.min(call.people, 3)).map((n) => n.split(/\s+/)[0]!);
  if (names.length === 0) return call.people === 1 ? '1 person' : `${call.people} people`;
  const more = call.people - names.length;
  return more > 0 ? `${names.join(', ')} and ${more} more` : joinNames(names);
}

export type HomeItemHandle = ReturnType<typeof useHomeItem>;

/** An item's link, menu, rename and drag, as every Home card has them. */
export function useHomeItem(item: ShownItem) {
  const { Link, renamingId } = useExplorer();
  const bits = useItemBits(item);
  const renaming = renamingId === item.id;
  const menu = useRowMenu({ disabled: renaming });
  const drag = useItemDrag(item, renaming);
  const title = item.title || 'Untitled';
  return { Link, bits, renaming, menu, drag, title };
}

/** The card's name, or the rename field while it is being renamed. */
export function HomeItemName({
  handle,
  item,
  className,
}: {
  handle: HomeItemHandle;
  item: ShownItem;
  className: string;
}) {
  if (handle.renaming)
    return (
      <InlineRenameInput
        initial={item.title}
        ariaLabel={`Rename ${handle.title}`}
        onCommit={handle.bits.commitRename}
        onCancel={handle.bits.cancelRename}
        className={`min-w-0 flex-1 ${RENAME_INPUT} ${className}`}
      />
    );
  return (
    <Tooltip label={handle.title}>
      <span className={`block min-w-0 truncate ${className}`}>{handle.title}</span>
    </Tooltip>
  );
}

/** The item's ⋯ button and its menu, on the card's corner. */
export function HomeItemMenu({
  handle,
  item,
  className = '',
  reveal = true,
}: {
  handle: HomeItemHandle;
  item: ShownItem;
  className?: string;
  reveal?: boolean;
}) {
  return (
    <>
      <EllipsisTriggerButton
        {...handle.menu.triggerProps}
        reveal={reveal}
        size="md"
        label={`Menu for ${handle.title}`}
        className={`bg-white/90 shadow-sm ring-1 ring-slate-200 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100 dark:bg-slate-900/90 dark:ring-slate-700 ${FOCUS_RING} ${className}`}
      />
      {handle.menu.open ? (
        <ItemMenu item={item} anchor={handle.menu.triggerRef.current} onClose={handle.menu.close} />
      ) : null}
    </>
  );
}

/** The item's preview from the host (its real thumbnail), or the item glyph where the host draws none. */
export const HomePreview = memo(function HomePreview({
  item,
  className = '',
}: {
  item: ShownItem;
  className?: string;
}) {
  const { renderThumbnail } = useExplorer();
  return (
    <span
      className={`flex items-center justify-center overflow-hidden bg-white dark:bg-slate-900 ${className}`}
    >
      {renderThumbnail?.(item, 'card') ?? (
        <span className="text-slate-300 dark:text-slate-600 [&_svg]:h-7 [&_svg]:w-7">
          <ItemIcon />
        </span>
      )}
    </span>
  );
});

/** The name row's lead: the app's mark (under All Apps), and Made by AI after the name. */
export function NameLead({ item, showApp }: { item: ShownItem; showApp: boolean }) {
  return showApp ? <AppMark app={item.app} size={14} /> : null;
}

export function AiMark({ item }: { item: ShownItem }) {
  return item.source === 'ai' ? (
    <span className="flex shrink-0">
      <MadeByAiBadge item={item} iconOnly />
    </span>
  ) : null;
}

/** Pin or Unpin, on a card (one-explorer.md "Pinned"): filled while pinned. */
export function PinButton({ item }: { item: ShownItem }) {
  const pins = usePins();
  const pinned = pins.isPinned(item.id);
  const title = item.title || 'Untitled';
  const label = pinned ? `Unpin ${title}` : `Pin ${title}`;
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pinned}
        data-pin-button=""
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pinned) pins.unpin(item);
          else pins.pin(item);
        }}
        className={`inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg transition duration-micro ${
          pinned
            ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/40'
            : 'bg-white/90 text-slate-500 ring-1 ring-slate-200 hover:text-slate-800 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:focus-visible:opacity-100 dark:bg-slate-900/90 dark:text-slate-400 dark:ring-slate-700 dark:hover:text-slate-100'
        } ${FOCUS_RING}`}
      >
        {pinned ? <PinnedIcon size={14} /> : <PinIcon size={14} />}
      </button>
    </Tooltip>
  );
}

/** The red Live mark on a pinned or continued item's preview: who is in its call, or who edited it just now. */
export function LiveMark({ live, now }: { live: LiveInfo; now: number }) {
  const text = live.kind === 'call' ? `${live.people} in the call` : 'Live';
  const tip =
    live.kind === 'call'
      ? `${callWords(live)} in the call now`
      : `${live.name ?? 'Someone'} edited it ${minutesAgo(live.at, now)}`;
  return (
    <Tooltip label={tip}>
      <span
        data-live-mark={live.kind}
        className="inline-flex items-center gap-1 rounded-full bg-white/95 px-1.5 py-0.5 text-[10.5px] font-bold leading-4 text-red-600 shadow-sm ring-1 ring-red-200 dark:bg-slate-900/95 dark:text-red-400 dark:ring-red-500/40"
      >
        <LivePulse />
        <span className="text-optical-line">
          {text}
          <span className="sr-only">{`: ${tip}`}</span>
        </span>
      </span>
    </Tooltip>
  );
}

/** A small red dot that pulses (still under reduced motion). */
export function LivePulse({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden className={`relative inline-flex size-1.5 shrink-0 ${className}`}>
      <span className="absolute inset-0 rounded-full bg-red-500 motion-safe:animate-ping motion-safe:opacity-60" />
      <span className="relative inline-flex size-1.5 rounded-full bg-red-500" />
    </span>
  );
}

/** "just now", "8 min ago", "1 hour ago". */
export function minutesAgo(at: number, now: number): string {
  const mins = Math.max(0, Math.floor((now - at) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
}

// A face's colour from the name, one of six calm tones, so a person keeps theirs on every visit.
const FACE_TONES = [
  'bg-orange-600',
  'bg-sky-700',
  'bg-violet-600',
  'bg-teal-700',
  'bg-pink-700',
  'bg-amber-700',
] as const;
const toneOf = (name: string) => {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return FACE_TONES[h % FACE_TONES.length]!;
};

/** Up to three faces, overlapping: the names a call or an edit gives (no picture: the index keeps names only). */
export function Faces({
  names,
  size = 22,
  ring = 'ring-white dark:ring-slate-800',
}: {
  names: readonly string[];
  size?: number;
  ring?: string;
}): ReactNode {
  const shown = names.slice(0, 3);
  if (shown.length === 0) return null;
  return (
    <span aria-hidden className="flex shrink-0 -space-x-1.5">
      {shown.map((name, i) => (
        <span
          key={`${name}-${i}`}
          className={`inline-flex items-center justify-center rounded-full font-bold text-white ring-2 ${ring} ${toneOf(name)}`}
          style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
        >
          <span className="text-optical-centre">{initials(name)}</span>
        </span>
      ))}
    </span>
  );
}

/** The quiet line under a card's name. */
export function ItemLine({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <span id={id} className={`block min-w-0 truncate text-xs leading-[18px] ${MUTED}`}>
      {children}
    </span>
  );
}
