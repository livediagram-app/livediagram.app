'use client';

// What a view says when it has nothing (liveplanner's ExplorerEmptyState), in the list's own words.

import type { App } from '@liveworkspace/index-client';
import type { ReactNode } from 'react';
import { TRASH_DAYS_MAX, TRASH_DAYS_PHRASE } from '@liveworkspace/api-schema/trash';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { EmptyState } from '@liveworkspace/ui';
import { FOCUS_RING, SOLID_BRAND_DARK_CONTROL } from '../ui/classes';
import {
  ClockIcon,
  FolderSolidIcon,
  InboxIcon,
  PlusIcon,
  MyWorkIcon,
  SearchIcon,
  ShareIcon,
  TeamIcon,
  TrashIcon,
  ArchiveIcon,
} from '../ui/icons';
import { ImageIcon, MailIcon, ShapesIcon, WalkthroughIcon } from '../ui/library-icons';
import { homeNothingLine } from '../data/viewLists';
import type { ExplorerView } from '../views';
import type { Words } from '../words';
import { BrowserIcon } from './host';
import { NewItemButton } from './NewChoices';

export function emptyCopy(
  view: ExplorerView,
  w: Words,
): { icon: ReactNode; title: string; description: string; cta: boolean } {
  switch (view.kind) {
    case 'all':
      return {
        icon: <MyWorkIcon />,
        title: `No ${w.lowerMany} yet`,
        description: `Create your first ${w.lowerOne} and it will appear here.`,
        cta: true,
      };
    case 'recent':
      return {
        icon: <ClockIcon />,
        title: `No recent ${w.lowerMany}`,
        description: `${w.many} show up here as you open them, newest first. Make your first one.`,
        cta: true,
      };
    case 'shared':
      return {
        icon: <ShareIcon />,
        title: 'Nothing shared with you yet',
        description: `Open a share link someone sends you and the ${w.lowerOne} lands here.`,
        cta: false,
      };
    case 'trash':
      return {
        icon: <TrashIcon />,
        title: 'Nothing in the Trash right now',
        // How long is the space's owner's tier's (Work Tracker 1582); with Pro off every Trash keeps 30 days.
        description: proOn()
          ? `Delete a ${w.lowerOne} and it is kept here for ${TRASH_DAYS_PHRASE}, so you can restore it.`
          : `Delete a ${w.lowerOne} and it is kept here for ${TRASH_DAYS_MAX} days, so you can restore it.`,
        cta: false,
      };
    case 'archived':
      return {
        icon: <ArchiveIcon />,
        title: 'Nothing Archived',
        description: `${w.many} you move to Archived rest here, out of every other list. Move one back with Change Folder to open it again.`,
        cta: false,
      };
    case 'inbox':
      return {
        icon: <InboxIcon />,
        title: 'You’re all caught up',
        description: `Nothing is waiting on you. Work assigned to you or by you, mentions, replies and new form responses land here, from every ${w.lowerOne}.`,
        cta: false,
      };
    case 'search':
      return view.q
        ? {
            icon: <SearchIcon />,
            title: `Nothing matches “${view.q}”`,
            description: 'Search looks at names and folders.',
            cta: false,
          }
        : {
            icon: <SearchIcon />,
            title: 'Search everything',
            description: `Type to find ${w.lowerMany} by name or folder, or filter them: made-by:ai, edited:7d.`,
            cta: false,
          };
    case 'folder':
      return {
        icon: <FolderSolidIcon open />,
        title: 'This folder is empty',
        description: `Add a ${w.lowerOne} or a subfolder to organise your work.`,
        cta: true,
      };
    case 'team':
      return {
        icon: <TeamIcon />,
        title: `No team ${w.lowerMany} yet`,
        description: `${w.many} here are open to everyone in the team.`,
        cta: true,
      };
    case 'invites':
      return {
        icon: <MailIcon />,
        // Only shown before anyone is signed in here, so it never says there are none.
        title: 'Your invitations are waiting',
        description: 'Sign in to see the team invitations waiting for you.',
        cta: false,
      };
    case 'gallery':
      return {
        icon: <ImageIcon />,
        title: 'No images yet',
        description: `Every image you add to a ${w.lowerOne} collects here, ready to reuse in any of them.`,
        cta: false,
      };
    case 'walkthroughs':
      return {
        icon: <WalkthroughIcon />,
        title: 'No walkthroughs yet',
        description: `Record one from Tools on any ${w.lowerOne}: it collects here to watch again or tidy away.`,
        cta: false,
      };
    case 'shape-libraries':
      return {
        icon: <ShapesIcon />,
        title: 'No shape libraries yet',
        description: 'Import a draw.io library and its shapes collect here.',
        cta: false,
      };
    case 'offline':
      return {
        icon: <BrowserIcon />,
        title: 'Nothing kept Offline',
        description: `${w.many} you keep only in this browser show up here.`,
        cta: false,
      };
    case 'home':
      return {
        icon: <ClockIcon />,
        title: `No ${w.lowerMany} yet`,
        description: homeNothingLine(w.lowerMany),
        cta: true,
      };
  }
}

/** livediagram's empty-state call to action: a solid brand button with a plus. */
export const EMPTY_CTA = `inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 ${SOLID_BRAND_DARK_CONTROL} ${FOCUS_RING}`;

export function EmptyPane({
  view,
  words,
  onCreate,
  createLabel,
  onCreateFolder,
  folderLabel = 'New Folder',
  children,
  compact = false,
}: {
  view: ExplorerView;
  compact?: boolean;
  words: Words;
  /** New, offered where the view's words call for it: the host's kind, or the chosen app's (NewItemButton). */
  onCreate?: (app?: App) => void;
  createLabel?: string;
  /** New Folder (New Subfolder inside a folder) beside New in one menu, as the header's Create offers them. */
  onCreateFolder?: () => void;
  folderLabel?: string;
  children?: ReactNode;
}) {
  const copy = emptyCopy(view, words);
  return (
    <EmptyState
      icon={copy.icon}
      title={copy.title}
      description={copy.description}
      compact={compact}
    >
      {copy.cta && onCreate ? (
        <NewItemButton
          label={createLabel ?? `New ${words.one}`}
          onCreate={onCreate}
          folder={onCreateFolder ? { label: folderLabel, onCreate: onCreateFolder } : undefined}
          icon={<PlusIcon size={14} />}
          className={EMPTY_CTA}
        />
      ) : null}
      {children}
    </EmptyState>
  );
}

export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    // A status, so its "Loading" name is allowed (axe's aria-prohibited-attr refuses a label on a plain div).
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800"
    >
      <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
        {Array.from({ length: count }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3">
            <span className="h-4 w-4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <span className="h-4 flex-1 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <span className="h-4 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          </li>
        ))}
      </ul>
    </div>
  );
}
