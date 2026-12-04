'use client';

// The Explorer's header on liveworkspace.app (liveworkspace/docs/specs/010-site/site.md "The Explorer"): the shared
// `liveworkspace | app` header (AppPageHeader.tsx), with the search box in the middle (on Home the hero holds it
// instead) and the scope toggle beside the account menu (Work Tracker 1571; none in no app). Search, Settings and Appearance are on the bottom bar (ExplorerBottomBar.tsx). Either way the account
// menu's Settings opens the Explorer's own Settings panel in place (`settings`).
//
// The logo's site switcher keeps the person on the Explorer: each site's row opens that site's Explorer at the same
// view (liveworkspace/docs/specs/010-site/site-switcher.md "On an Explorer page"), worked out from this page's address.

import { useMemo, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { explorerSwitchHref, type AppName } from '@liveworkspace/sites';
import type { SettingsControl } from '@/components/AccountControl';
import { AppPageHeader } from '@/components/AppPageHeader';

export function ExplorerHeader({
  app,
  search,
  scope = null,
  settings = null,
}: {
  app: AppName | null;
  search: ReactNode;
  // This app's items or every app's (@liveworkspace/explorer's HeaderScope), beside the account control.
  scope?: ReactNode;
  // The Explorer's Settings panel, for whoever has settings here (null: a guest on liveworkspace.app has none).
  settings?: SettingsControl | null;
}) {
  // Each site's row: its Explorer at this view, recomputed only when the view moves.
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const hrefFor = useMemo(() => explorerSwitchHref(pathname, query), [pathname, query]);
  return (
    <AppPageHeader
      app={app}
      center={search}
      end={scope}
      hrefFor={hrefFor}
      settings={settings}
      // ExplorerShell has SiteSubscription around the whole page.
      subscribed
      // The Explorer fills the window, so its header does too.
      wide
      marker="explorer"
    />
  );
}
