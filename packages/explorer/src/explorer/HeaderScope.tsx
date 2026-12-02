'use client';

// The header's scope toggle (liveworkspace/docs/specs/010-site/site.md "The Explorer", Which app; Work Tracker 1571):
// this app's items or every app's, beside the account menu, the one place on the Explorer's pages the scope changes.
// From `lg` the two-segment switch, each side the app's name or All Apps with its logo, one click either way (the
// Community page draws the same `AppScopeToggle`); below `lg`, where the header has no room for both names, the scope
// chip (ScopeChip.tsx), which opens a sheet of the two. Both are drawn and CSS shows one, so nothing moves as the page
// loads. Left out where the host shows no app filter (liveworkspace.app in no app, which shows every app already).

import { possessive } from '@liveworkspace/sites';
import { AppScopeToggle } from '@liveworkspace/ui';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { useHostExtras } from './host';
import { ScopeChip } from './ScopeChip';

export function HeaderScope() {
  const { showAppFilter } = useHostExtras();
  if (!showAppFilter) return null;
  return (
    <div data-header-scope="" className="flex min-w-0 shrink items-center">
      <div className="hidden lg:flex">
        <ScopeSwitch />
      </div>
      <div className="flex min-w-0 lg:hidden">
        <ScopeChip />
      </div>
    </div>
  );
}

/** The app's own name ("livediagram") beside All Apps, each with its logo and a hover card. */
function ScopeSwitch() {
  const { app, filter, setFilter, kind, renderAppLogo } = useExplorer();
  const { allLabel } = useHostExtras();
  const name = siteOf(app).name;
  return (
    <AppScopeToggle
      // Not "Show": a page's own Show chips (the Gallery's) keep that name.
      label="Which apps"
      value={filter}
      onChange={setFilter}
      app={{
        label: name,
        logo: renderAppLogo?.(app),
        description: `Only ${possessive(name)} ${kind.lowerMany}, on every page.`,
      }}
      all={{
        label: allLabel,
        logo: renderAppLogo?.('all'),
        description: 'Every app’s items, on every page.',
      }}
    />
  );
}
