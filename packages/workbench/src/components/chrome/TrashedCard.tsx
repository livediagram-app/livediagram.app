'use client';

// The deleted state (docs/specs/013-workspace/trash.md, "While a file is
// in the Trash"): shown when the open file, or the one a link points at,
// is in the Trash. Someone who may restore it gets Restore right here; a
// share-link visitor only learns that it was deleted. Same card shape as
// ApiErrorPage, so it drops into the same status chrome. The editor names the
// file in its own word (`noun`) through a thin binding of its own
// (components/chrome/<Noun>TrashedCard.tsx), so each product's card reads as it did.
import { explorerHref } from '../../lib/explorer-href';
import { useState } from 'react';
import { Button, TrashIcon, buttonClassName } from '@liveworkspace/ui';
import type { TrashReason } from '@liveworkspace/index-client';
import { trashDaysLeft } from '@liveworkspace/api-schema/trash';

// A file in the Trash, as the index says: when it went, why (deleted, or empty for too long), and when it is purged
// (its space's tier's date, Work Tracker 1582; absent or null, 30 days after it went).
export type TrashedFile = {
  trashedAt: number;
  reason: TrashReason | null;
  purgeAt?: number | null;
};

// `noun` is the product's word for the file, in lower case ('design', 'plan').
export function trashedCardHeading(
  row: Pick<TrashedFile, 'reason'> | null,
  noun: string,
): {
  label: string;
  title: string;
} {
  return row?.reason === 'empty'
    ? { label: 'In the Trash', title: `This ${noun} is in the Trash` }
    : { label: 'Deleted', title: `This ${noun} was deleted` };
}

export function daysLeftLabel(trashedAt: number, now: number, purgeAt?: number | null): string {
  const days = trashDaysLeft(trashedAt, now, purgeAt);
  if (days === 0) return 'Removed at the next clean-up';
  return days === 1 ? '1 day left' : `${days} days left`;
}

// The deleted card's lead for someone who may restore it, with the days left. `emptyDays` names how long an empty
// item waited, where the app moves empty items on a clock (livediagram's and livehuddle's empty-document cleanup).
export function trashedCardLead(row: TrashedFile, now: number, emptyDays?: number): string {
  const where =
    row.reason !== 'empty'
      ? 'It is in the Trash'
      : emptyDays === undefined
        ? 'It was empty, so it moved to the Trash'
        : `It was empty for ${emptyDays} days, so it moved to the Trash`;
  return `${where} (${daysLeftLabel(row.trashedAt, now, row.purgeAt).toLowerCase()}).`;
}

export type TrashedCardProps = {
  // The product's word for the file, in lower case: "This design was deleted".
  noun: string;
  restorable: TrashedFile | null;
  onRestore: () => Promise<void>;
  // How many days an empty item waits before it moves to the Trash, where the app says so on the card.
  emptyDays?: number;
};

export function TrashedCard({ noun, restorable, onRestore, emptyDays }: TrashedCardProps) {
  const [restoring, setRestoring] = useState(false);
  const [failed, setFailed] = useState(false);
  // One clock per mount keeps render pure.
  const [now] = useState(() => Date.now());
  const heading = trashedCardHeading(restorable, noun);

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div
        role="alert"
        className="pointer-events-auto flex max-w-md animate-pop-in flex-col items-center rounded-xl border border-slate-200 bg-white px-8 py-10 text-center shadow-lg shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
          <TrashIcon size={26} />
        </div>
        <p className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {heading.label}
        </p>
        <h1 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
          {heading.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {restorable
            ? `${trashedCardLead(restorable, now, emptyDays)} Restore it to put it back where it was.`
            : 'It is no longer available. If it is restored, this link works again.'}
        </p>
        {failed ? (
          <p className="mt-3 text-xs text-rose-600 dark:text-rose-400" role="status">
            Could not restore it. Please try again.
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {restorable ? (
            <Button
              size="md"
              disabled={restoring}
              onClick={() => {
                setRestoring(true);
                setFailed(false);
                onRestore().catch(() => {
                  setRestoring(false);
                  setFailed(true);
                });
              }}
              className="shadow-sm"
            >
              {restoring ? 'Restoring…' : 'Restore'}
            </Button>
          ) : null}
          <a
            href={explorerHref()}
            className={buttonClassName({ variant: 'secondary', size: 'md' })}
          >
            Go to Explorer
          </a>
        </div>
      </div>
    </div>
  );
}
