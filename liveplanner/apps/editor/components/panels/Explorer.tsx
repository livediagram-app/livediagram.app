'use client';

import { explorerLibrary } from '@/lib/explorer-library-host';
import { memo, useCallback, useEffect, useMemo } from 'react';
import {
  EXPLORER_POPOVER_HEIGHT,
  EXPLORER_POPOVER_WIDTH,
  ExplorerPanel,
  explorerPath,
  useOpenItem,
  type RenderAppLogo,
} from '@liveworkspace/explorer';
import { trackOrganise } from '@/lib/explorer-organise';
import { track } from '@/lib/telemetry';
import type { Item } from '@liveworkspace/index-client';
import Link from 'next/link';
import { BrandMark, ProductNavLinks } from '@liveplanner/ui';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { leaveArchivedItem } from '@liveworkspace/workbench/lib/archived';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { MovablePanel } from '@/components/primitives/MovablePanel';
import { SignInPrompt } from '@/components/chrome/SignInPrompt';
import { ExplorerHeaderMenu } from '@/components/panels/ExplorerHeaderMenu';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useSignedGuestId } from '@/hooks/persistence/useSignedGuestId';
import { useThisBrowserHost } from '@/hooks/persistence/useThisBrowserHost';
import { useIsOfflineProject } from '@/hooks/persistence/useIsOfflineProject';
import { useAppNavigation } from '@liveworkspace/workbench/hooks/navigation/useAppNavigation';
import { API_BASE, getSessionSharePassword } from '@/lib/api-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { explorerTeamsHost } from '@liveworkspace/workbench/lib/explorer-teams-host';
import { itemHref, newPlanHref, shareUrl, useTokenTeams } from '@/lib/explorer-host';
import { explorerShareHost } from '@/lib/explorer-share-host';
import { explorerCommunity } from '@/lib/explorer-community-host';
import { useCommunityEnabled } from '@liveworkspace/community-ui';
import { explorerInboxActions, explorerInboxHost } from '@/lib/explorer-inbox-host';
import { renderPlanThumbnail } from '@/lib/explorer-thumbnail';
import { trashOpenPlan } from '@/lib/project-delete-undo';
import { cloudSyncHost } from '@/components/dialogs/settings/settings-panel-host';
import { useMyWorkCalendarFeed } from '@/components/calendar-feed/my-work-calendar-feed';
import type { ExplorerProps } from './Explorer.types';

// The filter's logos: this app's own, and liveworkspace's for All.
const renderAppLogo: RenderAppLogo = (app) =>
  app === 'all' ? <BrandMark accentColor={PLATFORM_SITE.accent} /> : <BrandMark />;

// The popover hangs from its button and is never dragged.
const NO_MOVE = () => {};

// The editor's floating Explorer panel: the shared Explorer's panel (@liveworkspace/explorer, drawn as this panel
// always was, with the same lists, menus and dialogs as the /explorer page, from the index) inside the editor's
// movable panel, opened only as the canvas menu button's popover. The open plan shows on top, from the
// index and the editor's own title; every list is one request a page, loaded only once its section is chosen.
function ExplorerImpl({
  currentProjectId,
  currentTitle = null,
  inboxOpenAction = null,
  currentShareCode = null,
  onRenameCurrent,
  renameCurrentRequest = 0,
  onRenameCurrentHandled,
  onNewProject,
  menuActions,
  popoverOpen,
  onPopoverClose,
  popoverAnchor,
}: ExplorerProps) {
  const isMobile = useIsMobileViewport();
  const sheet = isMobile;
  const router = useAppNavigation();
  const { isSignedIn, authLoaded, accountUserId, accountDisplayName } = useAccountBootstrap();
  // The plans kept only in this browser, as the person (an account, or this browser's guest).
  const guestId = useSignedGuestId(authLoaded, accountUserId);
  const thisBrowser = useThisBrowserHost(
    accountUserId ?? guestId,
    !!accountUserId,
    currentProjectId ?? null,
  );
  // The Community tab for the person's own plans (lib/explorer-community-host.ts), a guest's included (with Sign
  // In to Share), so whether the Community is on is asked for a guest too.
  const communityOn = useCommunityEnabled(API_BASE);
  const shareHost = useMemo(
    () => ({
      ...explorerShareHost(accountUserId ?? null),
      community: explorerCommunity(
        accountUserId ? { id: accountUserId, name: accountDisplayName } : null,
        communityOn,
        guestId ?? null,
      ),
    }),
    [accountUserId, accountDisplayName, communityOn, guestId],
  );
  // A guest's too: their Offline items' rows are theirs (lib/explorer-inbox-host.tsx).
  const inboxOwner = accountUserId ?? guestId ?? null;
  const inboxBase = useMemo(() => explorerInboxHost(inboxOwner), [inboxOwner]);
  // The pane's verbs: this app's threads, and an action on the open plan's active tab.
  const inboxActions = useMemo(
    () =>
      explorerInboxActions(
        inboxOwner,
        currentProjectId && inboxOpenAction
          ? { itemId: currentProjectId, ...inboxOpenAction }
          : null,
        !!accountUserId,
      ),
    [inboxOwner, currentProjectId, inboxOpenAction, accountUserId],
  );
  // Subscribe to Calendar on My Work: the Inbox header's calendar door, an account's only
  // (docs/specs/026-plan/calendar-feed.md "The My Work feed").
  const myWorkFeed = useMyWorkCalendarFeed(isSignedIn ? (accountUserId ?? null) : null);
  const inboxHost = useMemo(
    () => ({ ...inboxBase, actions: inboxActions, headerActions: myWorkFeed.headerActions }),
    [inboxBase, inboxActions, myWorkFeed.headerActions],
  );
  // The person's teams, made and run in place (New Team, a team's Members) for a signed-in person.
  const teams = useTokenTeams(isSignedIn);
  // Google Drive's marks on the person's items (liveworkspace/docs/specs/005-drive/drive.md "The Explorer shows each item's sync"),
  // over the same Drive host as Settings' Cloud Sync: an account's only, made once per sign-in so the marks read keeps
  // one client. The panel mounts only while open, so nothing is asked before it opens.
  const drive = useMemo(() => (isSignedIn ? cloudSyncHost() : null), [isSignedIn]);

  // Open, the panel reaches under the palette strip: the trays just under it step aside (PaletteTray).
  const shown = popoverOpen === true;
  // Kept only in this browser? Then the index is not asked and the card is Offline's, with its Offline
  // pill, before the list has heard of it too (one-explorer.md "The Current card"). An opening asks the index again
  // while it had nothing for the plan (a new one registered since).
  const offline = useIsOfflineProject(currentProjectId ?? null);
  const current = useOpenItem(
    indexClient,
    currentProjectId,
    currentShareCode,
    getSessionSharePassword,
    { offline, open: shown },
  );
  useEffect(() => {
    if (!shown) return;
    document.body.setAttribute('data-explorer-open', '');
    return () => document.body.removeAttribute('data-explorer-open');
  }, [shown]);

  const trashCurrent = useCallback((item: Item) => trashOpenPlan(item.id, item.title), []);
  // Archived is closed: the item open here, once archived from the panel, leaves for the Explorer, which says so.
  const archivedCurrent = useCallback(
    (item: { id: string; title: string | null }) => leaveArchivedItem('liveplanner', item),
    [],
  );

  const go = (href: string) =>
    href.startsWith('/') ? router.push(href) : window.location.assign(href);

  return (
    <>
      <MovablePanel
        helpArticle="explorerPanel"
        title="Explorer"
        dataTourId="explorer"
        layoutChrome
        // Never faded by Panel opacity: its menus open outside it (docs/specs/007-editor/user-preferences.md).
        opaque
        // Only ever the menu button's popover: never placed in a corner or dragged.
        position={null}
        defaultCorner="top-left"
        // Roomy on a desktop or tablet: up to 54rem wide (kept 1rem inside the window) and 45rem tall (kept on the
        // canvas below its button, 24px short of its edge), over a dimmed scrim on every screen size. Every editor's
        // panel takes the one size from the package.
        popoverWidth={EXPLORER_POPOVER_WIDTH}
        popoverHeight={EXPLORER_POPOVER_HEIGHT}
        popoverScrim
        // On a phone it opens as a sheet: edge to edge, down to the tab bar.
        popoverSheet={sheet}
        onMoveTo={NO_MOVE}
        headerActions={
          sheet ? undefined : (
            <ExplorerHeaderMenu
              onNewProject={onNewProject}
              actions={menuActions}
              itemId={currentProjectId}
            />
          )
        }
        popoverOpen={popoverOpen}
        onPopoverClose={onPopoverClose}
        popoverAnchor={popoverAnchor}
        asPopover
        dismissOnOutside
      >
        <ExplorerPanel
          // History lives in the footer's Tools, for the open item (footer-tools-menu.md).
          history={false}
          walkthroughs={explorerLibrary.walkthroughs}
          // Each space's Library pages, a team's too, as liveworkspace.app's Explorer has them.
          spaces={explorerLibrary.spaces}
          renderAppLogo={renderAppLogo}
          app="liveplanner"
          client={indexClient}
          itemHref={itemHref}
          current={currentProjectId ? current : null}
          currentId={currentProjectId ?? null}
          currentTitle={currentTitle}
          currentOffline={offline}
          // The open plan stops saving before it goes, then the editor leaves for the Explorer and its Undo.
          onTrashCurrent={trashCurrent}
          onArchivedCurrent={archivedCurrent}
          // Renamed from the Explorer's current item, the editor's one rename since the header bar went (experiment).
          renameCurrentRequest={renameCurrentRequest}
          onRenameCurrentHandled={onRenameCurrentHandled}
          onRenameCurrent={
            onRenameCurrent
              ? (name: string) => {
                  track('Project', 'Renamed');
                  onRenameCurrent(name);
                }
              : undefined
          }
          onCreate={(placement) =>
            onNewProject && !placement.folderId && !placement.teamId
              ? onNewProject()
              : go(newPlanHref(placement))
          }
          // The whole Explorer, on this address (@liveworkspace/workbench/lib/explorer-href.ts), on the same view.
          onOpenExplorer={(view) => window.location.assign(explorerPath(view))}
          onOpenItem={(href) => go(href)}
          renderThumbnail={renderPlanThumbnail}
          drive={drive}
          Link={Link}
          teams={teams}
          teamsHost={isSignedIn ? explorerTeamsHost : null}
          viewerId={accountUserId ?? null}
          shareUrl={shareUrl}
          share={shareHost}
          inbox={inboxHost}
          // The plans kept only in this browser, which no index list holds: Offline on the rail, in place.
          thisBrowser={thisBrowser}
          onOrganise={trackOrganise}
          // Side by side in a desktop popover; a phone's sheet stacks the chips over the pane.
          layout={sheet ? 'sheet' : 'side'}
          open={shown}
          // The sign-in note under the card.
          notice={<SignInPrompt bar />}
          // The product's surfaces, which the editor header no longer carries as a menu.
          footer={
            <ProductNavLinks
              current="editor"
              className={`overflow-x-auto border-t border-slate-200 px-1.5 py-1 [scrollbar-width:none] dark:border-slate-700/70 ${sheet ? 'justify-evenly' : ''}`}
            />
          }
        />
        {myWorkFeed.dialog}
      </MovablePanel>
    </>
  );
}

export const Explorer = memo(ExplorerImpl);
