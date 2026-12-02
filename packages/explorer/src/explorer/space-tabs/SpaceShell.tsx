'use client';

// A space's page without a team's own header (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the
// space's disc, name and one line, then its Files, Assets (where the host keeps any) and Trash tabs, and the open tab.
// My Work's and Offline's pages, and a team's while accounts can't be asked for its details.

import type { ReactNode } from 'react';
import type { TrashSpace } from '../../drag/drag';
import { MUTED } from '../../ui/classes';
import type { SpaceTab } from './space';
import { SpaceTabs, useAssetKinds, useSpaceTabNav } from './SpaceTabs';

const TONES = {
  sky: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/25',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/25',
  brand:
    'bg-gradient-to-br from-brand-500 to-brand-700 text-white ring-transparent text-xl font-bold max-sm:text-lg',
} as const;

export function SpaceShell({
  space,
  tab,
  filesCount,
  title,
  titleAfter,
  line,
  icon,
  tone,
  children,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  filesCount: number | null;
  title: string;
  titleAfter?: ReactNode;
  line?: string;
  icon: ReactNode;
  tone: keyof typeof TONES;
  children: ReactNode;
}) {
  const kinds = useAssetKinds(space);
  const go = useSpaceTabNav(space);
  const tabs: SpaceTab[] = ['files', ...(kinds.length > 0 ? (['assets'] as const) : []), 'trash'];
  const key = 'offline' in space ? 'offline' : (space.team ?? 'personal');
  return (
    <div className="flex flex-col gap-5" data-space-page={key}>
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
      <div role="tabpanel" aria-labelledby={`space-tab-${tab}`} id={`space-panel-${tab}`}>
        {children}
      </div>
    </div>
  );
}
