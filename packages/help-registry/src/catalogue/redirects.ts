// The help paths that moved (liveworkspace/docs/specs/017-help/help-centre.md "Every old help path keeps working"):
// each old path answers 308 to its new one on the same address, before anything else, so a link people already
// shared keeps landing. The help Worker reads them from the build's manifest (apps/help scripts/build-scopes.mjs).
//
// Paths have no `/help` prefix and no slashes at either end; `to` empty is the help home, a `to` may carry a
// `#fragment`, and an absolute `to` (https://...) leaves the help centre (the policies live on liveworkspace.app). `apps` limits a redirect to
// those apps' addresses (one app retired a path another still has); without it, it holds on every address. A `from`
// ending in `/*` holds for everything under it too. Merge agents append the paths merging moved or retired.

import type { AppId } from '../apps';

export interface HelpRedirect {
  from: string;
  to: string;
  apps?: readonly AppId[];
}

export const HELP_REDIRECTS: readonly HelpRedirect[] = [
  // The moved pages each product's help kept as a noindex stub (@liveworkspace/help-site lib/moved.ts).
  { from: 'explorer/my-work', to: 'explorer/personal-space' },
  { from: 'explorer/unsorted', to: 'explorer/personal-space' },
  {
    from: 'palette/favourites',
    to: 'palette/toolbar-layout',
    apps: ['livediagram', 'livedesign', 'livehuddle'],
  },
  {
    from: 'palette/popular',
    to: 'palette/toolbar-layout',
    apps: ['livediagram', 'livedesign', 'livehuddle'],
  },
  { from: 'user-interface/power-user-mode', to: 'user-interface/settings' },
  {
    from: 'tabs/add-to-project',
    to: 'tabs/using-tabs#tabs-in-more-than-one-plan',
    apps: ['liveplanner'],
  },
  { from: 'policies/privacy-policy', to: 'https://www.liveworkspace.app/privacy' },
  { from: 'privacy-and-security/privacy-policy', to: 'https://www.liveworkspace.app/privacy' },
  { from: 'policies/terms', to: 'https://www.liveworkspace.app/terms' },
  // The apps' retired articles (each product help app's public/_redirects until the merge).
  { from: 'explorer/timeline', to: 'explorer/home' },
  { from: 'self-hosting/*', to: '', apps: ['livedocuments', 'livedesign'] },
  { from: 'self-hosting', to: '', apps: ['livedocuments', 'livedesign'] },
  { from: 'selection-modes/slide-deck/*', to: 'selection-modes', apps: ['livedesign'] },
  { from: 'selection-modes/slide-deck', to: 'selection-modes', apps: ['livedesign'] },
  {
    from: 'selection-modes/magnifier',
    to: 'selection-modes',
    apps: ['livedocuments', 'livedesign'],
  },
  {
    from: 'selection-modes/isometric-mode',
    to: 'selection-modes',
    apps: ['livedocuments', 'livedesign'],
  },
  { from: 'canvas/layers-organising', to: 'canvas/layers', apps: ['livedocuments', 'livedesign'] },
  {
    from: 'canvas/layers-visibility-and-locking',
    to: 'canvas/layers',
    apps: ['livedocuments', 'livedesign'],
  },
  { from: 'pages/tab-windows', to: 'pages', apps: ['livedocuments', 'livedesign'] },
  { from: 'canvas/links', to: 'canvas', apps: ['livedocuments'] },
  { from: 'canvas/notes', to: 'canvas', apps: ['livedocuments'] },
  { from: 'tabs/linking-tabs', to: 'tabs', apps: ['livedocuments'] },
  // liveknowledge's Knowledgebase Settings held only the Review Period, now changed from Page Health (owner 2026-11-21).
  {
    from: 'knowledgebase/knowledgebase-settings',
    to: 'knowledgebase/review-due-and-the-review-period',
    apps: ['liveknowledge'],
  },
  // liveknowledge connects agents from its own article (knowledgebase/connecting-an-agent), its tools a Knowledgebase's.
  {
    from: 'account-and-data/connect-ai-mcp',
    to: 'knowledgebase/connecting-an-agent',
    apps: ['liveknowledge'],
  },
  {
    from: 'account-and-data/connect-ai-mcp/ai-clients',
    to: 'knowledgebase/connecting-an-agent',
    apps: ['liveknowledge'],
  },
  // Webhooks, retired for Automations (liveworkspace/docs/specs/018-automations/automations.md): what was left of a
  // webhook is a connection, managed inside Automations. liveplanner's rules have their own article.
  {
    from: 'collaboration/webhooks',
    to: 'tools/automations#connections',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  { from: 'collaboration/webhooks', to: 'plan/automations', apps: ['liveplanner'] },
  {
    from: 'tools/webhooks',
    to: 'tools/automations#connections',
    apps: ['livediagram', 'livedocuments', 'livedesign', 'livehuddle'],
  },
  { from: 'tools/webhooks', to: 'plan/automations', apps: ['liveplanner'] },
  // liveworkspace.app's own help pages, which the one help centre replaced (liveworkspace/docs/specs/010-site/site.md
  // "Help"): the Explorer's guide (its landing, /help/explorer, and /help/explorer/folders keep their paths here) and
  // the Google Drive article.
  { from: 'google-drive', to: 'account-and-data/google-drive' },
  { from: 'explorer/teams', to: 'collaboration/teams' },
  { from: 'explorer/sharing', to: 'collaboration/sharing' },
  { from: 'explorer/signing-in', to: 'account-and-data/signing-in' },
  { from: 'explorer/moving', to: 'explorer/folders' },
  // livehuddle's element menus lost Rotation and Appearance (livehuddle docs/specs/002-project-scope/not-in-livehuddle.md
  // "Element looks, layers, opacity and rotation"): turning a piece and the menu that is left have their own articles.
  { from: 'canvas/rotation', to: 'palette/virtual-office/turning-furniture', apps: ['livehuddle'] },
  {
    from: 'canvas/colours-borders-opacity',
    to: 'user-interface/context-menus',
    apps: ['livehuddle'],
  },
  // livehuddle's element menus lost Appearance (Shadow, Text, Font) and a Space holds no text (livehuddle
  // docs/specs/002-project-scope/not-in-livehuddle.md "Element looks, layers, opacity and rotation", "Edit Text on the
  // selection toolbar", "The Write category"): the menu that is left has its own article.
  { from: 'canvas/shadows', to: 'user-interface/context-menus', apps: ['livehuddle'] },
  { from: 'canvas/text-and-fonts/*', to: 'user-interface/context-menus', apps: ['livehuddle'] },
  { from: 'canvas/text-and-fonts', to: 'user-interface/context-menus', apps: ['livehuddle'] },
  // livehuddle's Map is gone, and its corner docking with it (livehuddle docs/specs/002-project-scope/not-in-livehuddle.md
  // "The Map"): the article's old address lands on Panel Layout.
  { from: 'user-interface/minimap', to: 'user-interface/panel-layout', apps: ['livehuddle'] },
];

/** The redirect `path` (no slashes at either end) takes on `scope`'s address, or undefined. Exact paths win over
 *  prefixes. All Apps holds every app's pages (`pages`: its article and category paths), so there an app-limited
 *  redirect holds only for a path that is none of them, as the help Worker answers (apps/help src/help-scope.ts). */
export function redirectFor(
  redirects: readonly HelpRedirect[],
  path: string,
  scope: AppId | 'all',
  pages: ReadonlySet<string> = new Set(),
): HelpRedirect | undefined {
  const holds = (r: HelpRedirect) =>
    !r.apps || (scope === 'all' ? !pages.has(path) : r.apps.includes(scope));
  return (
    redirects.find((r) => holds(r) && r.from === path) ??
    redirects.find(
      (r) => holds(r) && r.from.endsWith('/*') && path.startsWith(`${r.from.slice(0, -2)}/`),
    )
  );
}
