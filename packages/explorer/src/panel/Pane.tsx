'use client';

import { useRef, useState } from 'react';
import { useExplorer } from '../explorer/context';
import { MyWorkMenu } from '../explorer/menus';
import { InboxPane } from '../explorer/InboxPane';
import { ThisBrowserArchivedGroup } from '../explorer/ArchivedThisBrowser';
import { EllipsisTriggerButton, useRowMenu } from '../ui/RowMenu';
import { NewFolderIcon, TeamIcon } from '../ui/icons';
import { HeaderIconButton } from '../ui/HeaderIconButton';
import { BackBar } from '@liveworkspace/ui';
import { SIDEBAR_LABELS, type ExplorerView } from '../views';
import type { TrashSpace } from '../drag/drag';
import { useTeams } from '../teams/context';
import { siteOf, type AppFilter } from '../words';
import { libraryTabs, PanelLibrary } from './PanelLibrary';
import { useSpaceHosts } from '../library/context';
import { PanelThisBrowser } from './PanelThisBrowser';
import {
  isSpaceSection,
  sectionKey,
  sectionLabel,
  type LibraryTab,
  type PanelSection,
  type SpaceSection,
} from './sections';
import { HomeSection } from './HomeSection';
import { PlaceSection } from './PlaceSection';
import { LibraryButton } from './LibraryButton';
import { TeamMembersDialog } from './TeamMembersDialog';

// ---- The pane -------------------------------------------------------------------------------------------

export function Pane({
  section,
  folderId,
  onOpenFolder,
  currentId,
  onOpenExplorer,
  library,
  onLibrary,
}: {
  section: PanelSection;
  folderId: string | null;
  onOpenFolder: (id: string | null) => void;
  currentId: string | null;
  onOpenExplorer?: (view: ExplorerView) => void;
  // The space's Library open in the pane, on this tab; null for the space's own place.
  library: LibraryTab | null;
  onLibrary: (tab: LibraryTab | null) => void;
}) {
  const { teamName, folders, inboxHost } = useExplorer();
  const canRunTeams = useTeams().canRun;
  const [members, setMembers] = useState(false);
  const title = sectionLabel(section, (id) => teamName(id));
  const space = section.kind === 'mine' || section.kind === 'team';
  // The folder open, while it is still one of the space's (a folder deleted or moved away goes back to the root).
  const here =
    folderId && folders.byId.get(folderId)?.teamId === (section.kind === 'team' ? section.id : null)
      ? folderId
      : null;
  const pendingRename = useRef<((id: string) => void) | null>(null);
  // The Inbox's filter dropdown is drawn into the header row, beside the app filter.
  const [inboxSlot, setInboxSlot] = useState<HTMLElement | null>(null);
  const inLibrary = library !== null && isSpaceSection(section);
  // The space's Library's tabs, and the one shown: the one asked for while the space has it, else its first.
  const tabs = libraryTabs(
    useSpaceHosts(section.kind === 'team' ? section.id : null),
    section.kind === 'offline',
  );
  const tab = library && tabs.includes(library) ? library : tabs[0]!;
  const newFolder =
    space && !inLibrary
      ? () =>
          void folders
            .create({
              name: 'New Folder',
              parentId: here,
              teamId: section.kind === 'team' ? section.id : null,
            })
            .then((f) => f && pendingRename.current?.(f.id))
      : undefined;
  const body =
    section.kind === 'home' ? (
      <HomeSection currentId={currentId} onOpenExplorer={onOpenExplorer} />
    ) : section.kind === 'inbox' ? (
      <InboxPane compact filterSlot={inboxSlot} />
    ) : inLibrary ? (
      <div className="flex flex-col gap-1">
        <BackBar
          gap="tight"
          label={title}
          current={SIDEBAR_LABELS.library}
          onClick={() => onLibrary(null)}
        />
        <PanelLibrary space={section} tab={tab} setTab={onLibrary} />
      </div>
    ) : section.kind === 'offline' ? (
      <PanelThisBrowser />
    ) : (
      <>
        <PlaceSection
          section={section}
          folderId={here}
          onOpenFolder={onOpenFolder}
          currentId={currentId}
          rootLabel={title}
          pendingRename={pendingRename}
        />
        {/* Archived also lists what this browser archived (one-explorer.md "Archived"). */}
        {section.kind === 'archived' ? <ThisBrowserArchivedGroup /> : null}
      </>
    );
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* The section's name always shows in full: it takes the room, and wraps rather than truncates (a long team
          name); the actions are glyphs that never shrink. It keeps 5rem, so a short name (Inbox, beside its filter
          on a phone) never breaks inside the word. */}
      <div className="flex items-center gap-1 px-5 pb-3 pt-4 max-sm:px-4 max-sm:pb-1.5 max-sm:pt-2.5">
        <h3 className="mr-1 min-w-[5rem] flex-1 text-[15px] font-semibold leading-5 text-balance break-words text-slate-900 dark:text-slate-50">
          {title}
        </h3>
        {newFolder ? (
          <HeaderIconButton label={here ? 'New Subfolder' : 'New Folder'} onClick={newFolder}>
            <NewFolderIcon />
          </HeaderIconButton>
        ) : null}
        {isSpaceSection(section) && !inLibrary ? (
          <LibraryButton space={trashSpaceOf(section)} onOpen={() => onLibrary(tabs[0]!)} />
        ) : null}
        {section.kind === 'mine' ? (
          <MyWorkHeaderMenu onOpenRoot={() => onOpenFolder(null)} />
        ) : null}
        {section.kind === 'team' && canRunTeams ? (
          <HeaderIconButton label="Members" onClick={() => setMembers(true)}>
            <TeamIcon size={16} />
          </HeaderIconButton>
        ) : null}
        {/* The app's own doors in the Inbox's header (InboxHost.headerActions), before its filter. */}
        {section.kind === 'inbox'
          ? inboxHost?.headerActions?.map((a) => (
              <HeaderIconButton key={a.id} label={a.label} onClick={a.onClick} dataId={a.id}>
                {a.icon}
              </HeaderIconButton>
            ))
          : null}
        {section.kind === 'inbox' ? (
          <span
            ref={setInboxSlot}
            // The filter gives way before the name does: a native select narrows cleanly. With no app filter
            // beside it (the Inbox lists every app's rows), it has the row's room.
            className="flex min-w-0 max-w-[12rem] max-sm:max-w-[13rem]"
          />
        ) : null}
        {/* Offline holds only this app's items, a space's Library pages are the app's own (its Trash aside), and the
            Inbox lists every app's rows (one-explorer-contracts.md "Inbox"): none has an app filter. */}
        {section.kind === 'offline' ||
        section.kind === 'inbox' ||
        (inLibrary && tab !== 'trash') ? null : (
          <span className="ml-1 shrink-0">
            <FilterToggle />
          </span>
        )}
      </div>
      <div
        data-explorer-pane=""
        className="scrollbar-slim @container min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-5 pt-1 @[38rem]:px-4"
      >
        {/* Keyed by section: a pick slides the new section in (a fade alone under reduced motion). */}
        <div
          key={`${sectionKey(section)}${inLibrary ? ':library' : ''}`}
          className="animate-view-forward"
        >
          {body}
        </div>
      </div>
      {members && section.kind === 'team' ? (
        <TeamMembersDialog teamId={section.id} teamName={title} onClose={() => setMembers(false)} />
      ) : null}
    </div>
  );
}

/** Whose Trash a space section's Library holds. */
function trashSpaceOf(section: SpaceSection): TrashSpace {
  if (section.kind === 'offline') return { offline: true };
  return { team: section.kind === 'team' ? section.id : null };
}

// My Work's menu in its pane's header: the sidebar's own (Open, New Folder, Use as Default for…), with Open and a new
// folder showing My Work's root here rather than leaving for the Explorer page.
function MyWorkHeaderMenu({ onOpenRoot }: { onOpenRoot: () => void }) {
  const { setRenamingId } = useExplorer();
  const menu = useRowMenu();
  return (
    <>
      <EllipsisTriggerButton {...menu.triggerProps} size="lg" label="Menu for My Work" />
      {menu.open ? (
        <MyWorkMenu
          anchor={menu.triggerRef.current}
          onClose={menu.close}
          onOpen={onOpenRoot}
          onRename={(id) => {
            onOpenRoot();
            setRenamingId(id);
          }}
        />
      ) : null}
    </>
  );
}

// This app's items, or every app's: the Explorer page's own filter, as two quiet words.
function FilterToggle() {
  const { app, filter, setFilter, renderAppLogo } = useExplorer();
  const option = (value: AppFilter, label: string) => {
    const logo = renderAppLogo?.(value === 'app' ? app : 'all');
    return (
      <button
        type="button"
        aria-pressed={filter === value}
        onClick={() => setFilter(value)}
        className={`flex h-6 cursor-pointer items-center rounded px-1.5 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-brand-500 ${
          filter === value
            ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-200'
            : // slate-600, not 500: the group's slate-100 ground left slate-500 at 4.3:1, under AA for this 11px text.
              'text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        {logo ? (
          <span aria-hidden className="mr-1 inline-flex shrink-0 [&_svg]:size-3.5">
            {logo}
          </span>
        ) : null}
        {label}
      </button>
    );
  };
  return (
    <div
      role="group"
      aria-label="Show"
      className="flex shrink-0 items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800"
    >
      {option('app', siteOf(app).name)}
      {option('all', 'All')}
    </div>
  );
}
