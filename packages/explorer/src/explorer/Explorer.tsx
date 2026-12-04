'use client';

// <Explorer>: the One Explorer, the same in every app. The host renders it at its own /explorer, reads
// the view from its URL (viewFromLocation) and passes it in; the Explorer asks to go elsewhere through
// onNavigate and links items through itemHref, so it never touches the host's router. It shows this app's
// items or every app's (the filter), and New makes this app's kind. It draws the page as livediagram's
// Explorer does: the host's header (with the search field in its middle), then the sidebar and the pane, Home's hero
// heading the pane beside the sidebar.

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { EXPLORER_MAIN, EXPLORER_PANE } from '../ui/classes';
import { useItemCount } from '../data/useItemCount';
import { ToastProvider } from '../ui/Toasts';
import { LibraryHostProvider } from '../library/context';
import type { LibraryHostProps } from '../library/types';
import { explorerPath, sameView, type ExplorerView } from '../views';
import { appHasInbox } from '../inbox-apps';
import {
  ExplorerProvider,
  useExplorer as useExplorerContext,
  type NavigateOptions,
} from './context';
import { ExplorerDialogs } from './Dialogs';
import { useSyncPlaces } from './this-browser-space/useSyncPlaces';
import { HomeHero } from './HomeHero';
import { HomePane } from './HomePane';
import {
  GalleryView,
  InboxPane,
  ThisBrowserPane,
  InvitesPane,
  OfflineTrashPane,
  preloadExplorerPanesWhenIdle,
  SectionsDrawer,
  ShapeLibrariesView,
  WalkthroughsView,
} from './lazy-panes';
import { ItemsPane } from './ItemsPane';
import { SpacePage } from './space-tabs/SpacePage';
import { SearchField } from './SearchField';
import { HeaderScope } from './HeaderScope';
import { Sidebar } from './Sidebar';
import { SectionsBar } from './PhoneSections';
import { useHeroPresence } from './useHeroPresence';
import { ContainingFolderProvider } from './containing-folder';
import { HostExtrasProvider } from './host';
import { useThisBrowserItems } from './ThisBrowser';
import { WelcomeProvider } from '../welcome/context';
import { WorkKinds, type TemplateHref } from '../hero/WorkKinds';
import { ExtrasProvider } from './extras';
import { useIntentPrefetch } from './use-intent-prefetch';
import { TeamsProvider, useTeams } from '../teams/context';
import { DriveReconnectBanner, withDriveMarks } from '../drive/DriveMarks';
import { useDriveMarks } from '../drive/useDriveMarks';
import { quoted } from '../quoted';
import { useHeroHidden, useFilter } from './explorer-prefs';
import type { ExplorerProps } from './explorer-props';
export { type ExplorerProps } from './explorer-props';

export function Explorer({
  gallery,
  shapeLibraries,
  walkthroughs,
  imports,
  itemMenu,
  history,
  spaces,
  teamsHost,
  ...props
}: ExplorerProps) {
  return (
    <ToastProvider>
      <LibraryHostProvider
        gallery={gallery}
        shapeLibraries={shapeLibraries}
        walkthroughs={walkthroughs}
        imports={imports}
        itemMenu={itemMenu}
        history={history}
        spaces={spaces}
      >
        {/* The page reads the person's teams as it opens: the Invites badge and member counts. */}
        <TeamsProvider
          host={teamsHost}
          signedIn={props.signedIn ?? true}
          tokenTeams={props.teams}
          eager
        >
          <ExplorerInner {...props} />
        </TeamsProvider>
      </LibraryHostProvider>
    </ToastProvider>
  );
}

function ExplorerInner({
  app,
  client,
  view: askedView,
  onNavigate,
  itemHref,
  onCreate,
  newApps,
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
  filter: controlledFilter,
  onFilterChange,
  toolbar,
  header,
  onOpenSearch,
  onPrepareSearch,
  templateHref,
  heroWords,
  heroHidden: controlledHeroHidden,
  onHideHero,
  helpHref,
  trashedOnArrival,
  archivedOnArrival,
  arrivedItem,
  onHome,
  onOrganise,
  lensTemplates,
  lensModes,
  defaultFolderOptions,
  onFolderShown,
  onLensSelected,
  welcome,
  sidebarLinks,
  thisBrowser,
  allLabel,
  showAppFilter,
  arrivalNotice,
  accounts,
  signedIn,
  signInHref,
  signUpHref,
  prefetchThumbnail,
  prefetchItem,
  onViewToggled,
}: Omit<ExplorerProps, keyof LibraryHostProps | 'teamsHost'>) {
  // An app with no Inbox (appHasInbox) opens Home at the Inbox's address, an old link or a bookmark.
  const view: ExplorerView =
    askedView.kind === 'inbox' && !appHasInbox(app) ? { kind: 'home' } : askedView;
  const shownTeams = useTeams().teams;
  const [filter, setFilter] = useFilter(app, controlledFilter, onFilterChange);
  const [heroHidden, hideHero] = useHeroHidden(app, controlledHeroHidden, onHideHero);
  const heroOnHome = view.kind === 'home' && !heroHidden;
  const hero = useHeroPresence(heroOnHome);
  // The phone's sidebar drawer, open for the view it was opened on: any change of view (a pick, Back, an address)
  // closes it, with no effect to run.
  const viewKey = explorerPath(view);
  const [navOpenAt, setNavOpenAt] = useState<string | null>(null);
  const navOpen = navOpenAt === viewKey;
  const drawerId = useId();
  const navigate = useCallback(
    (v: ExplorerView, href: string, options?: NavigateOptions) => {
      setNavOpenAt(null);
      if (options) onNavigate(v, href, options);
      else onNavigate(v, href);
    },
    [onNavigate],
  );
  const openNav = useCallback(() => {
    void SectionsDrawer.preload();
    setNavOpenAt(viewKey);
  }, [viewKey]);
  const closeNav = useCallback(() => setNavOpenAt(null), []);
  const driveMarks = useDriveMarks(drive);
  // An item's link pointed at or focused: the host fetches ahead what opening it needs (use-intent-prefetch.ts).
  const root = useRef<HTMLDivElement>(null);
  useIntentPrefetch(root, prefetchItem);
  // What Open Containing Folder would open is on show already: the row is hidden.
  // Keyed on the view's place, so a host that builds a new view object each render keeps the same function.
  const here = useCallback(
    (place: ExplorerView) => sameView(place, view),
    // oxlint-disable-next-line react/exhaustive-deps -- `view` is read through `viewKey`
    [viewKey],
  );
  const renderItemMark = useMemo(
    () => withDriveMarks(hostItemMark, driveMarks),
    [hostItemMark, driveMarks],
  );
  const extras = useMemo(
    () => ({
      sidebarLinks: sidebarLinks ?? [],
      allLabel: allLabel ?? 'All',
      showAppFilter: showAppFilter ?? true,
      thisBrowser: thisBrowser ?? null,
      ...(onOpenSearch ? { openSearch: onOpenSearch } : {}),
      ...(onPrepareSearch ? { prepareSearch: onPrepareSearch } : {}),
    }),
    [sidebarLinks, allLabel, showAppFilter, thisBrowser, onOpenSearch, onPrepareSearch],
  );
  return (
    <ExplorerProvider
      app={app}
      client={client}
      view={view}
      filter={filter}
      setFilter={setFilter}
      onNavigate={navigate}
      itemHref={itemHref}
      onCreate={onCreate}
      newApps={newApps}
      onOpenItem={onOpenItem}
      Link={Link}
      basePath={basePath}
      teams={shownTeams}
      viewerId={viewerId}
      renderThumbnail={renderThumbnail}
      renderItemMark={renderItemMark}
      renderAppLogo={renderAppLogo}
      shareUrl={shareUrl}
      shareHost={share}
      inboxHost={inboxHost}
      helpHref={helpHref}
      heroWords={heroWords}
      onHome={onHome}
      onOrganise={onOrganise}
      lensTemplates={lensTemplates}
      lensModes={lensModes}
      defaultFolderOptions={defaultFolderOptions}
      onFolderShown={onFolderShown}
      onLensSelected={onLensSelected}
    >
      <ExtrasProvider
        accounts={accounts}
        signedIn={signedIn}
        signInHref={signInHref}
        signUpHref={signUpHref}
        prefetchThumbnail={prefetchThumbnail}
        onViewToggled={onViewToggled}
      >
        <HostExtrasProvider value={extras}>
          <WelcomeProvider welcome={welcome} active={view.kind === 'home'}>
            {/* The item an editor's door came from, or Open Containing Folder's, marked in its place. */}
            <ContainingFolderProvider here={here} arrived={arrivedItem}>
              <div ref={root} data-explorer="" className="flex min-w-0 flex-1 flex-col">
                {/* The header and, on a phone, the sections bar under it: one sticky block, so they stay at the top
                  together as the page scrolls, never overlapping, whatever the host's header measures. */}
                <div data-explorer-top="" className="sticky top-0 z-40 shrink-0">
                  {header ? (
                    header({
                      search: heroOnHome ? null : <BarSearch toolbar={toolbar} />,
                      scope: <HeaderScope />,
                    })
                  ) : heroOnHome && !extras.showAppFilter ? null : (
                    // A banner landmark, as a host's header is: the scope toggle beside the box is in one.
                    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur dark:border-slate-700 dark:bg-slate-900/85">
                      <div className="min-w-0 flex-1 sm:mx-auto sm:max-w-md">
                        {heroOnHome ? null : <BarSearch toolbar={toolbar} />}
                      </div>
                      <HeaderScope />
                    </header>
                  )}
                  <SectionsBar open={navOpen} drawerId={drawerId} onOpen={openNav} />
                </div>
                <main className={EXPLORER_MAIN}>
                  {/* No box: the tree sits on the page. Hidden on a phone, where the drawer holds it. It stays on screen
                    as the pane scrolls: the aside itself is sticky (a sticky child of an aside no taller than it never
                    sticks), just under the header, no taller than the screen less the header and the bottom bar, and
                    a long tree scrolls inside it. */}
                  <aside
                    className="sticky top-24 hidden max-h-[calc(100dvh-9.5rem)] w-64 shrink-0 self-start overflow-y-auto overscroll-contain [scrollbar-width:thin] sm:block"
                    aria-label="Sections"
                  >
                    <div className="px-1 py-1">
                      <Sidebar />
                    </div>
                  </aside>
                  {navOpen ? <SectionsDrawer id={drawerId} onClose={closeNav} /> : null}
                  <section className={EXPLORER_PANE}>
                    {/* Home's hero heads the pane, beside the sidebar (owner, 2026-11-24): a band of its own on a
                      phone, flush to the screen's edges, and a rounded panel from `sm`. */}
                    {hero.mounted ? (
                      <div
                        data-home-hero-fold={hero.open ? 'open' : 'closed'}
                        inert={!hero.open}
                        aria-hidden={!hero.open || undefined}
                        className={`grid transition-[grid-template-rows,opacity,margin] duration-long ease-out motion-reduce:transition-none ${
                          hero.open
                            ? '-mx-4 -mt-8 mb-6 grid-rows-[1fr] opacity-100 sm:mx-0 sm:mt-0 sm:mb-8'
                            : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <HeroWithCount templateHref={templateHref} onHide={hideHero} />
                        </div>
                      </div>
                    ) : null}
                    <Pane view={view} hero={heroOnHome} />
                  </section>
                </main>
                {drive && driveMarks.needsReconnect ? (
                  <DriveReconnectBanner workspaceOrigin={drive.workspaceOrigin} />
                ) : null}
              </div>
            </ContainingFolderProvider>
          </WelcomeProvider>
          {/* Inside the host's extras: Offline's dialogs run its verbs. */}
          <ExplorerDialogs />
          <SyncPlaces />
        </HostExtrasProvider>
        {trashedOnArrival ? <ArrivalUndo trashed={trashedOnArrival} /> : null}
        {archivedOnArrival ? (
          <ArrivalNotice
            text={`Moved ${quoted(archivedOnArrival.title || 'Untitled')} to Archived.`}
            tone="success"
          />
        ) : null}
        {arrivalNotice ? <ArrivalNotice text={arrivalNotice} tone="warning" /> : null}
      </ExtrasProvider>
    </ExplorerProvider>
  );
}

/** Moves a handed-over Sync to the place it was asked for, once the index has it (useSyncPlaces). */
function SyncPlaces() {
  useSyncPlaces();
  return null;
}

/** The Trash toast for an item trashed before the page opened, with its Undo; offered once per item. */
function ArrivalUndo({ trashed }: { trashed: { id: string; title: string | null } }) {
  const { client, toast, reloadLists } = useExplorerContext();
  const offered = useRef<string | null>(null);
  useEffect(() => {
    if (offered.current === trashed.id) return;
    offered.current = trashed.id;
    const name = trashed.title || 'Untitled';
    toast.show(`Moved ${quoted(name)} to the Trash.`, {
      action: {
        label: 'Undo',
        run: () =>
          void client.restoreItem(trashed.id).then(
            () => {
              reloadLists();
              toast.show(`Restored ${quoted(name)}.`, { tone: 'success' });
            },
            () => toast.error(`Couldn’t restore ${quoted(name)}. It is in the Trash.`),
          ),
      },
    });
  }, [trashed, client, toast, reloadLists]);
  return null;
}

/** The host's word on arrival, said once: a warning (a revoked link), or the item it archived on the way here. */
function ArrivalNotice({ text, tone }: { text: string; tone: 'warning' | 'success' }) {
  const { toast } = useExplorerContext();
  const said = useRef<string | null>(null);
  useEffect(() => {
    if (said.current === text) return;
    said.current = text;
    // A revoked link is a warning: the person lost access to something, which is news, not their mistake.
    toast.show(text, { tone });
  }, [text, tone, toast]);
  return null;
}

/** The header's field, with the host's own controls beside it. */
function BarSearch({ toolbar }: { toolbar?: ReactNode }) {
  if (!toolbar) return <SearchField />;
  return (
    <div className="flex items-center gap-2">
      <SearchField />
      {toolbar}
    </div>
  );
}

/** The hero with My Work's count: asked for only while the hero is in the page. */
function HeroWithCount({
  templateHref,
  onHide,
}: {
  templateHref?: TemplateHref;
  onHide: () => void;
}) {
  const { client, app, filter, epoch } = useExplorerContext();
  const indexed = useItemCount(client, app, filter, true, epoch);
  // What this browser keeps is the person's too, and Most Used and Recent lists it: the pill counts it beside the index's.
  const { live: local } = useThisBrowserItems();
  const items = useMemo(
    () => (indexed && local.length ? { ...indexed, count: indexed.count + local.length } : indexed),
    [indexed, local.length],
  );
  // What the app makes, the same set on a first run as on any other visit.
  const kinds = useMemo(
    () => <WorkKinds app={app} all={filter === 'all'} templateHref={templateHref} />,
    [app, filter, templateHref],
  );
  return <HomeHero items={items} kinds={kinds} onHide={onHide} />;
}

const OFFLINE = { offline: true } as const;

function Pane({ view, hero }: { view: ExplorerView; hero: boolean }) {
  // The other sections' code, fetched once the page is idle so a move to one draws at once (lazy-panes.ts).
  useEffect(() => preloadExplorerPanesWhenIdle(), []);
  switch (view.kind) {
    case 'home':
      return <HomePane hero={hero} />;
    case 'inbox':
      return <InboxPane />;
    case 'invites':
      return <InvitesPane />;
    // A space's Assets tab, one kind at a time, and Offline's own tabs (one-explorer.md "A space's tabs"): the space's
    // page around them. My Work's and a team's Files and Trash draw theirs in ItemsPane, which counts the list.
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs': {
      const team = view.team ?? null;
      return (
        <SpacePage space={{ team }} tab="assets">
          {view.kind === 'gallery' ? (
            <GalleryView team={team} />
          ) : view.kind === 'shape-libraries' ? (
            <ShapeLibrariesView team={team} />
          ) : (
            <WalkthroughsView team={team} />
          )}
        </SpacePage>
      );
    }
    case 'offline':
      return view.folder ? (
        <ThisBrowserPane folder={view.folder} />
      ) : (
        <SpacePage space={OFFLINE} tab="files">
          <ThisBrowserPane folder={null} inSpacePage />
        </SpacePage>
      );
    case 'trash':
      // Offline's Trash is this browser's own; My Work's and a team's are index lists.
      return view.offline ? (
        <SpacePage space={OFFLINE} tab="trash">
          <OfflineTrashPane />
        </SpacePage>
      ) : (
        <ItemsPane view={view} />
      );
    default:
      return <ItemsPane view={view} />;
  }
}
