'use client';

// The editor's floating Explorer panel, drawn as liveplanner's was before it moved onto the index
// (components/panels/Explorer.tsx with its explorer-panel/ and explorer-tree/ parts): the open item's card with the
// host's notice under it, then a rail of sections beside a pane (a row of chips over the pane when stacked). The
// pane names its section in full, offers New Folder and the space's Library (icons) in a space, and shows Home's Most
// Used and Recent, the Inbox, a space's folders and items or its Library (its pages and its Trash), or Offline. Only
// where the data comes from changed: it
// shares the full Explorer's data layer, so a rename or a move shows here at once and every list is one request a
// page, read only while its section is shown.

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { type App, type IndexClient, type Item } from '@liveworkspace/index-client';
import { ExplorerProvider } from '../explorer/context';
import { appHasInbox } from '../inbox-apps';
import { ExplorerDialogs } from '../explorer/Dialogs';
import { HostExtrasProvider, type ExplorerHostExtras } from '../explorer/host';
import { PeopleProvider } from '../explorer/extras';
import type { ExplorerAccounts } from '../data/accounts';
import {
  useThisBrowserFolders,
  useThisBrowserItems,
  useThisBrowserTrashed,
  type ThisBrowserHost,
} from '../explorer/ThisBrowser';
import { ToastProvider } from '../ui/Toasts';
import { LibraryHostProvider } from '../library/context';
import type { LibraryHostProps } from '../library/types';
import { useLatest } from '../ui/useLatest';
import { useReturnCount } from '../data/useReturnToTab';
import { sameView, type ExplorerView } from '../views';
import { ContainingFolderProvider } from '../explorer/containing-folder';
import type { TeamsHost } from '../data/teams';
import { TeamsProvider, useTeams } from '../teams/context';
import type { AppFilter } from '../words';

import type {
  ItemHref,
  LinkComponent,
  Placement,
  RenderAppLogo,
  RenderItemMark,
  RenderThumbnail,
  InboxHost,
  OrganiseTelemetry,
  ShareHost,
  ShareUrl,
  TeamRef,
} from '../types';
import {
  panelSectionGroups,
  sectionKey,
  type LibraryTab,
  usePanelSection,
  type PanelSection,
} from './sections';
import { withDriveMarks } from '../drive/DriveMarks';
import { useDriveMarks, type ExplorerDriveHost } from '../drive/useDriveMarks';
import { paneView, sectionOfView } from './panel-view';
import { CurrentItem, LocalCurrentItem, useLocalCurrent } from './CurrentItem';
import { Rail } from './Rail';
import { Pane } from './Pane';

export { NEW_BUTTON_CHIP, NEW_BUTTON_RAIL } from './Rail';
export { landOnPanelHome } from './TeamMembersDialog';

/**
 * How the panel lays out: `side`, the rail beside the pane (a desktop popover); `stacked`, a row of section chips
 * over the pane (a phone, or the narrow corner panel); `sheet`, stacked and filling a phone's sheet, the card
 * scrolling with the pane.
 */
export type PanelLayout = 'side' | 'stacked' | 'sheet';

/**
 * The editors' popover (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: its size and the
 * scrim"): up to 56rem wide, so the 15rem rail (with the current card at its top) has room and the pane's compact preview cards run four across, yet a
 * third of a 1280px window's canvas stays in sight; and up to 45rem tall. Each editor's MovablePanel takes these,
 * so the size lives once. The host keeps it 1rem inside the window.
 */
export const EXPLORER_POPOVER_WIDTH = 'w-[56rem]';
export const EXPLORER_POPOVER_HEIGHT = '45rem';

/**
 * The rail and pane's box per layout. `side` (a desktop or tablet popover) fills the popover, which the host sizes
 * (EXPLORER_POPOVER_WIDTH by EXPLORER_POPOVER_HEIGHT, kept inside the window), never shorter than 18rem; `sheet` fills a
 * phone's sheet, never shorter than 18rem; `stacked` (a narrow corner panel) is capped to leave the canvas room.
 */
export const PANEL_BODY: Record<PanelLayout, string> = {
  side: 'min-h-[18rem] flex-1',
  stacked: 'max-h-[max(14rem,calc(100dvh-30rem))] flex-col',
  sheet: 'min-h-[18rem] flex-1 flex-col',
};

export type ExplorerPanelProps = {
  app: App;
  client: IndexClient;
  itemHref: ItemHref;
  onCreate: (placement: Placement) => void;
  // The item open in the editor, shown on top and left out of Home's Most Used and Recent.
  current?: Item | null;
  // The id of the item open in the editor, known before `current` is read.
  currentId?: string | null;
  // The editor's own title for it, which follows its header's rename and a collaborator's or an agent's through its
  // live room: the card shows it over the copy read when the panel opened (one-explorer.md "The Current card").
  currentTitle?: string | null;
  // The editor's word that it is kept only in this browser: its card is Offline's, with the Offline pill,
  // even before Offline's list holds it.
  currentOffline?: boolean;
  // Trashes the item open in the editor, from any of the panel's menus: the host stops saving it first, then leaves
  // it (the Explorer offers the Undo). Settles true once it is in the Trash.
  onTrashCurrent?: (item: Item) => Promise<boolean>;
  // The item open in the editor went to Archived, from any of the panel's menus or Change Folder's Archived: it is
  // closed now, so the host leaves for the Explorer, which says so (one-explorer.md "Archiving the open item"). The
  // panel then says nothing itself.
  onArchivedCurrent?: (item: { id: string; title: string | null }) => void;
  // The item open in the editor took a new title, from its card or any menu: the editor's title follows.
  onRenameCurrent?: (title: string) => void;
  // The editor's Rename <Kind> command (one-explorer.md "Rename from the search"): above 0, the Current card opens its
  // name field once and calls onRenameCurrentHandled, and the host sets it back to 0.
  renameCurrentRequest?: number;
  onRenameCurrentHandled?: () => void;
  // Opens the full Explorer at a view (See all, a view only the page shows).
  onOpenExplorer?: (view: ExplorerView) => void;
  renderThumbnail?: RenderThumbnail;
  /** The host's own marks on an item, beside its name (RenderItemMark). */
  renderItemMark?: RenderItemMark;
  /** Google Drive's unseen-folder mark beside a name, as on the Explorer page (ExplorerDriveHost). */
  drive?: ExplorerDriveHost | null;
  /** The filter's logos, as on the Explorer page. */
  renderAppLogo?: RenderAppLogo;
  Link?: LinkComponent;
  onOpenItem?: (href: string, item: Item) => void;
  basePath?: string;
  teams?: TeamRef[];
  /** Making and running teams (createTeamsHost): New Team on the rail and a team's Members dialog. Passed for a
   *  signed-in person only; the panel asks nothing about teams until one of those opens. */
  teamsHost?: TeamsHost | null;
  viewerId?: string | null;
  shareUrl?: ShareUrl;
  // The Share dialog's tabs, embed, live image, help and telemetry.
  share?: ShareHost;
  /** The Inbox's extras: rows from items only this browser holds, card glyphs, a help article and telemetry. */
  inbox?: InboxHost;
  /** The app's items kept only in this browser, as the Explorer page's `thisBrowser`, with the editor's own `open`,
   *  `sync` and `remove`: an offline section on the rail (with their count) while there are any. */
  thisBrowser?: ThisBrowserHost | null;
  /** Folders, default folders, the Trash and team libraries changed from the panel, for the host's telemetry
   *  (OrganiseTelemetry); stable. */
  onOrganise?: OrganiseTelemetry;
  filter?: AppFilter;
  layout?: PanelLayout;
  // The panel is showing (a popover opened): a phone's sheet starts on Home each time.
  open?: boolean;
  // Under the current card: the host's onboarding notice (the sign-in bar).
  notice?: ReactNode;
  // Pinned under the rail and pane, outside their scroll (the product's links).
  footer?: ReactNode;
  /** Other people's names and Google pictures, as on the Explorer page (`createExplorerAccounts` over the app's
   *  router with the person's token): the Inbox's and history's avatars then show pictures. Without it, initials. */
  accounts?: ExplorerAccounts | null;
} & LibraryHostProps;

export function ExplorerPanel({
  gallery,
  shapeLibraries,
  walkthroughs,
  imports,
  itemMenu,
  history,
  spaces,
  teamsHost,
  thisBrowser = null,
  accounts = null,
  ...props
}: ExplorerPanelProps) {
  const extras = useMemo<ExplorerHostExtras>(
    () => ({ sidebarLinks: [], allLabel: 'All', showAppFilter: true, thisBrowser }),
    [thisBrowser],
  );
  return (
    <ToastProvider>
      <HostExtrasProvider value={extras}>
        <LibraryHostProvider
          gallery={gallery}
          shapeLibraries={shapeLibraries}
          walkthroughs={walkthroughs}
          imports={imports}
          itemMenu={itemMenu}
          history={history}
          spaces={spaces}
        >
          <TeamsProvider
            host={teamsHost}
            signedIn={Boolean(teamsHost)}
            tokenTeams={props.teams}
            eager={false}
          >
            <PeopleProvider accounts={accounts}>
              <PanelInner {...props} />
            </PeopleProvider>
          </TeamsProvider>
        </LibraryHostProvider>
      </HostExtrasProvider>
    </ToastProvider>
  );
}

function PanelInner({
  app,
  client,
  itemHref,
  onCreate,
  current = null,
  currentId = null,
  currentTitle = null,
  currentOffline = false,
  onTrashCurrent,
  onArchivedCurrent,
  onRenameCurrent,
  renameCurrentRequest = 0,
  onRenameCurrentHandled,
  onOpenExplorer,
  renderThumbnail,
  renderItemMark: hostItemMark,
  drive,
  renderAppLogo,
  Link,
  onOpenItem,
  basePath,
  viewerId,
  shareUrl,
  share,
  inbox: inboxHost,
  onOrganise,
  filter: initialFilter = 'app',
  layout = 'side',
  open = false,
  notice,
  footer,
}: Omit<ExplorerPanelProps, keyof LibraryHostProps | 'teamsHost' | 'teams' | 'thisBrowser'>) {
  const { teams } = useTeams();
  const driveMarks = useDriveMarks(drive);
  const renderItemMark = useMemo(
    () => withDriveMarks(hostItemMark, driveMarks),
    [hostItemMark, driveMarks],
  );
  const sheet = layout === 'sheet';
  const stacked = layout !== 'side';
  // Back on the page while the panel shows: the pane's lists read again, quietly, as the Current card does, so a rename
  // made in another tab shows on its row with no reopening (one-explorer.md, Work Tracker 1461).
  const returns = useReturnCount(open);
  const { host: localHost, live: thisBrowserLive } = useThisBrowserItems();
  const offlineCount = thisBrowserLive.length;
  // The rail shows Offline while it holds a live item, a local folder or something in its Trash, as the sidebar does.
  const localFolders = useThisBrowserFolders(localHost ? app : null).length;
  const localTrashed = useThisBrowserTrashed();
  // The open item when it is kept only in this browser (the editor says so, or the index has none for it): its card
  // comes from Offline, or from the editor's title while the list has not heard of it yet.
  const localCurrent = useLocalCurrent(
    current && !currentOffline ? null : currentId,
    thisBrowserLive,
    currentOffline,
    currentTitle,
  );
  // The item open in the editor: across the top when stacked, compact at the rail's head beside it.
  const currentCard = localCurrent ? (
    <LocalCurrentItem
      item={localCurrent}
      title={currentTitle}
      onRename={onRenameCurrent}
      compact={!stacked}
      renameRequest={renameCurrentRequest}
      onRenameRequestHandled={onRenameCurrentHandled}
    />
  ) : current ? (
    <CurrentItem
      item={current}
      title={currentTitle}
      compact={!stacked}
      renameRequest={renameCurrentRequest}
      onRenameRequestHandled={onRenameCurrentHandled}
    />
  ) : null;
  const groups = useMemo(
    () =>
      panelSectionGroups(teams, {
        thisBrowser: offlineCount > 0 || localFolders > 0 || localTrashed > 0,
        inbox: appHasInbox(app),
      }),
    [teams, offlineCount, localFolders, localTrashed, app],
  );
  const [section, pickSection] = usePanelSection(app, groups, { homeOnOpen: sheet, open });
  // The folder open in the pane, for the section it was opened in: another section starts at its root.
  const [openFolder, setOpenFolder] = useState<{ section: string; id: string | null }>({
    section: '',
    id: null,
  });
  const folderId = openFolder.section === sectionKey(section) ? openFolder.id : null;
  // The space's Library open in the pane, on its tab, for the section it was opened in (one-explorer.md "The editor's
  // panel"): another section starts at its place.
  const [openLibrary, setOpenLibrary] = useState<{ section: string; tab: LibraryTab } | null>(null);
  const library = openLibrary?.section === sectionKey(section) ? openLibrary.tab : null;
  const [filter, setFilter] = useState<AppFilter>(initialFilter);

  // The pane's view, which the shared menus read and navigate (a folder's Open).
  const view = paneView(section, folderId, library);
  const pick = useCallback(
    (next: PanelSection) => {
      pickSection(next);
      setOpenFolder({ section: sectionKey(next), id: null });
      setOpenLibrary(null);
    },
    [pickSection],
  );
  const navigate = useCallback(
    (v: ExplorerView) => {
      const at = sectionOfView(v);
      if (!at) {
        onOpenExplorer?.(v);
        return;
      }
      pickSection(at.section);
      setOpenFolder({ section: sectionKey(at.section), id: at.folderId });
      setOpenLibrary(
        at.libraryTab ? { section: sectionKey(at.section), tab: at.libraryTab } : null,
      );
    },
    [pickSection, onOpenExplorer],
  );
  // Open Containing Folder opens a place in the pane: hidden where the pane shows it already. A place is read as the
  // pane would draw it, so Offline's local folders are its one list.
  const here = useCallback(
    (place: ExplorerView) => {
      const at = sectionOfView(place);
      return (
        at !== null && sameView(paneView(at.section, at.folderId, at.libraryTab ?? null), view)
      );
    },
    [view],
  );

  const openId = currentId ?? current?.id ?? null;
  const hostTrash = useCallback(
    (item: Item) => (onTrashCurrent && item.id === openId ? onTrashCurrent(item) : null),
    [onTrashCurrent, openId],
  );
  const hostArchived = useCallback(
    (item: { id: string; title: string | null }) => {
      if (!onArchivedCurrent || item.id !== openId) return false;
      onArchivedCurrent(item);
      return true;
    },
    [onArchivedCurrent, openId],
  );

  const renamed = useLatest(onRenameCurrent);
  const onItemRenamed = useCallback(
    (item: Item, title: string) => {
      if (item.id === openId) renamed.current?.(title);
    },
    [openId, renamed],
  );

  return (
    <ExplorerProvider
      hostTrash={hostTrash}
      hostArchived={hostArchived}
      onItemRenamed={onItemRenamed}
      app={app}
      client={client}
      view={view}
      filter={filter}
      setFilter={setFilter}
      onNavigate={navigate}
      itemHref={itemHref}
      onCreate={onCreate}
      onOpenItem={onOpenItem}
      Link={Link}
      basePath={basePath}
      teams={teams}
      viewerId={viewerId}
      renderThumbnail={renderThumbnail}
      renderItemMark={renderItemMark}
      renderAppLogo={renderAppLogo}
      shareUrl={shareUrl}
      shareHost={share}
      inboxHost={inboxHost}
      onOrganise={onOrganise}
      returns={returns}
    >
      <ContainingFolderProvider here={here} root="[data-explorer-panel]">
        <div
          data-explorer-panel=""
          className={`flex min-h-0 flex-col ${stacked && !sheet ? '' : 'flex-1'}`}
        >
          {/* On a phone's sheet the card and the rail and pane scroll as one, over the pinned footer. Elsewhere this
            box is `contents`, adding nothing to the layout. */}
          <div
            data-explorer-sheet-scroll={sheet ? '' : undefined}
            className={
              sheet
                ? 'scrollbar-slim flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain'
                : 'contents'
            }
          >
            {/* Stacked (a phone, the narrow corner panel) the current card spans the top; beside a rail it heads the
              rail instead (owner, 2026-11-16), so the pane keeps the panel's height. */}
            <div className="flex flex-col gap-2 px-2.5 pb-2.5 pt-1 empty:hidden">
              {stacked ? currentCard : null}
              {notice}
            </div>
            {/* A rule under that top block only when it holds something: with nothing above, the popover header's own
              rule is the one line. */}
            <div
              data-panel-body={layout}
              className={`flex [:not(:empty)+&]:border-t border-slate-200 dark:border-slate-700/70 ${PANEL_BODY[layout]}`}
            >
              <Rail
                groups={groups}
                selected={section}
                onPick={pick}
                phone={stacked}
                offlineCount={offlineCount}
                top={stacked ? undefined : currentCard}
              />
              <Pane
                section={section}
                folderId={folderId}
                onOpenFolder={(id) => {
                  setOpenFolder({ section: sectionKey(section), id });
                  setOpenLibrary(null);
                }}
                currentId={current?.id ?? currentId}
                onOpenExplorer={onOpenExplorer}
                library={library}
                onLibrary={(tab) =>
                  setOpenLibrary(tab ? { section: sectionKey(section), tab } : null)
                }
              />
            </div>
          </div>
          {footer}
        </div>
      </ContainingFolderProvider>
      <ExplorerDialogs />
    </ExplorerProvider>
  );
}
