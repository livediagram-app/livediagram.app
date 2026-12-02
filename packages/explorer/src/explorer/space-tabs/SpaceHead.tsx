'use client';

// The head of a space's page without a team's own header (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's tabs"): the space's disc, name and one line, then its Files, Assets (where the host keeps any) and Trash
// tabs. From its own chunk (lazy.ts), with the tab bar and its Trash target.

import type { ReactNode } from 'react';
import type { TrashSpace } from '../../drag/drag';
import { MUTED } from '../../ui/classes';
import type { SpaceTab } from './space';
import { SpaceTabs } from './SpaceTabs';
import { useAssetKinds, useSpaceTabNav } from './hooks';

export const TONES = {
  sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/25',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/25',
  brand:
    'bg-gradient-to-br from-brand-500 to-brand-700 text-white ring-transparent text-xl font-bold max-sm:text-lg',
} as const;

export function SpaceHead({
  space,
  tab,
  filesCount,
  title,
  titleAfter,
  line,
  icon,
  tone,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  filesCount: number | null;
  title: string;
  titleAfter?: ReactNode;
  line?: string;
  icon: ReactNode;
  tone: keyof typeof TONES;
}) {
  const kinds = useAssetKinds(space);
  const go = useSpaceTabNav(space);
  const tabs: SpaceTab[] = ['files', ...(kinds.length > 0 ? (['assets'] as const) : []), 'trash'];
  return (
    // At least the height of the block that stands in for it while its code lands (lazy.ts), so nothing below moves.
    <div className="flex min-h-[124px] flex-col gap-5 max-sm:min-h-[120px]" data-space-head="">
      <header className="flex min-w-0 items-center gap-4">
        <span
          aria-hidden
          className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl ring-1 max-sm:size-12 [&_svg]:size-7 ${TONES[tone]}`}
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="m-0 min-w-0 truncate text-2xl font-semibold tracking-tight text-slate-900 max-sm:text-xl dark:text-slate-100">
              <bdi>{title}</bdi>
            </h1>
            {titleAfter}
          </div>
          {line ? <p className={`m-0 truncate text-[13px] ${MUTED}`}>{line}</p> : null}
        </div>
      </header>
      <SpaceTabs
        space={space}
        label={title}
        tabs={tabs}
        current={tab}
        counts={{ files: filesCount }}
        onTab={(next) => {
          if (next !== tab) go(next);
        }}
      />
    </div>
  );
}
