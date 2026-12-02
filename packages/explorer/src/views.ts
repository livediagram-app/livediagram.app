import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
// The Explorer's views and their addresses. The host app owns routing (Next.js in each app): it reads the
// view from its URL with `viewFromLocation`, renders <Explorer view=…>, and the Explorer asks it to go
// elsewhere through `onNavigate`. `explorerPath` gives each view's address for links, so a view can open
// in a new tab. Folder and team ids ride the query string, as liveplanner's do (a static export
// cannot enumerate ids).

// A list's filter lens (explorer-filters.md), the string the field and chips edit, as `?q=`. Absent or empty:
// unfiltered.
type Lensed = { q?: string };

export type ExplorerView =
  // Recent (Home's See More) and what was shared with you lately.
  | { kind: 'home' }
  // My Work: your root folders and the items in no folder.
  | ({ kind: 'all' } & Lensed)
  | ({ kind: 'recent' } & Lensed)
  // Shared with me: items reached through a link.
  | ({ kind: 'shared' } & Lensed)
  // A space's Trash, its Trash tab (one-explorer.md "A space's tabs"): My Work's with neither, a team's with `team`,
  // Offline's with `offline`.
  | { kind: 'trash'; team?: string; offline?: true }
  // The person's Archived: documents put away, out of every other list and closed until moved out.
  | { kind: 'archived' }
  // Open actions and unresolved threads, across every app.
  | { kind: 'inbox' }
  // Search results: every item the person can open, narrowed by the lens (words and filters).
  | { kind: 'search'; q: string }
  | ({ kind: 'folder'; id: string } & Lensed)
  // A team's view: at its root a tab (its Files, the default, People, Usage or, for admins, its Audit Log), or one of
  // its folders. Its Assets and Trash tabs are the team's Assets kinds and Trash below.
  | ({ kind: 'team'; id: string; folderId?: string; tab?: TeamTab } & Lensed)
  // The team invitations waiting for the person, each answered where teams are run.
  | { kind: 'invites' }
  // A space's Assets tab, one kind at a time (one-explorer.md "A space's tabs"): My Work's without `team`, a team's
  // with it. Its images, from the host's media source (only where the host has one).
  | { kind: 'gallery'; team?: string }
  // Its shape libraries and Library items (only where the host has them).
  | { kind: 'shape-libraries'; team?: string }
  // The walkthroughs on its items (only where the host records them).
  | { kind: 'walkthroughs'; team?: string }
  // What the host app keeps only in this browser (only where the host can read it: the app's own address), narrowed
  // by the lens in this browser, since the index never sees them. At its root, or in one of its own folders.
  | ({ kind: 'offline'; folder?: string } & Lensed);

/** How a view takes the lens: `scoped` (its breadcrumb is the place), `aggregate` (it lists every place), or
 *  null for a view that lists no items of its own (typing there opens Search results). */
/** The tabs a team's view itself shows at its root, in the order they are drawn; Files is the default and rides no
 *  `tab` in the address (one-explorer.md "A team's page"). Its Assets and Trash tabs are views of their own. An older
 *  link's `tab=library` is Files, by being no tab named here. */
export const TEAM_TABS = ['files', 'people', 'usage', 'audit'] as const;
export type TeamTab = (typeof TEAM_TABS)[number];
export const DEFAULT_TEAM_TAB: TeamTab = 'files';

function teamTabOf(raw: string | null | undefined): TeamTab {
  return TEAM_TABS.includes(raw as TeamTab) ? (raw as TeamTab) : DEFAULT_TEAM_TAB;
}

type LensViewKind = 'scoped' | 'aggregate';

const LENS_VIEWS: Partial<Record<ExplorerView['kind'], LensViewKind>> = {
  all: 'scoped',
  folder: 'scoped',
  team: 'scoped',
  recent: 'aggregate',
  shared: 'aggregate',
  search: 'aggregate',
  // One place, this browser: a Space token does not apply, as on any scoped view.
  offline: 'scoped',
};

export function lensViewOf(kind: ExplorerView['kind']): LensViewKind | null {
  return LENS_VIEWS[kind] ?? null;
}

/** The lens string a view carries ('' for none). */
export function viewLens(view: ExplorerView): string {
  return 'q' in view ? (view.q ?? '') : '';
}

/** The view with this lens (collapsed whitespace; none when empty). A view with no lens is returned as it is. */
export function withLens(view: ExplorerView, q: string): ExplorerView {
  if (lensViewOf(view.kind) === null) return view;
  const lens = q.split(/\s+/).filter(Boolean).join(' ');
  if (view.kind === 'search') return { ...view, q: lens };
  const { q: _old, ...rest } = view as ExplorerView & Lensed;
  return (lens ? { ...rest, q: lens } : rest) as ExplorerView;
}

export type ExplorerViewKind = ExplorerView['kind'];

/** The views that list items (and folders): every view but those drawn by panes of their own. */
export type ItemsView = Exclude<
  ExplorerView,
  {
    kind: 'home' | 'inbox' | 'invites' | 'gallery' | 'shape-libraries' | 'walkthroughs' | 'offline';
  }
>;

export const DEFAULT_BASE_PATH = '/explorer';

const enc = encodeURIComponent;

/** The address of a view under `base` (default `/explorer`), its lens as `q` last. */
export function explorerPath(view: ExplorerView, base = DEFAULT_BASE_PATH): string {
  const b = withoutTrailingSlashes(base);
  const q = viewLens(view);
  const lens = (joiner: string) => (q ? `${joiner}q=${enc(q)}` : '');
  switch (view.kind) {
    case 'search':
      return `${b}/search${lens('?')}`;
    case 'folder':
      return `${b}/folder?id=${enc(view.id)}${lens('&')}`;
    case 'team': {
      if (view.folderId) {
        return `${b}/team?id=${enc(view.id)}&folder=${enc(view.folderId)}${lens('&')}`;
      }
      const tab = view.tab && view.tab !== DEFAULT_TEAM_TAB ? `&tab=${view.tab}` : '';
      return `${b}/team?id=${enc(view.id)}${tab}${lens('&')}`;
    }
    // livediagram's address for its gallery, kept so its links still land. A team's adds `?team=`.
    case 'gallery':
      return `${b}/images${view.team ? `?team=${enc(view.team)}` : ''}`;
    case 'shape-libraries':
    case 'walkthroughs':
      return `${b}/${view.kind}${view.team ? `?team=${enc(view.team)}` : ''}`;
    // My Work's Trash keeps the one Trash's old address, so an old link lands on it.
    case 'trash':
      if (view.offline) return `${b}/trash?space=offline`;
      return `${b}/trash${view.team ? `?team=${enc(view.team)}` : ''}`;
    case 'offline':
      return view.folder
        ? `${b}/offline?folder=${enc(view.folder)}${lens('&')}`
        : `${b}/offline${lens('?')}`;
    default:
      return `${b}/${view.kind}${lens('?')}`;
  }
}

/** Which view an address shows. Unknown addresses (the retired `/timeline` among them), and folder or team ones
 *  without an id, are Home. */
export function viewFromLocation(
  pathname: string,
  search: URLSearchParams | string = '',
  base = DEFAULT_BASE_PATH,
): ExplorerView {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const b = withoutTrailingSlashes(base);
  const path = withoutTrailingSlashes(pathname);
  const section = path.startsWith(`${b}/`) ? path.slice(b.length + 1) : '';
  const id = params.get('id');
  const q = params.get('q') ?? '';
  const lensed = (view: ExplorerView) => withLens(view, q);
  switch (section) {
    case 'all':
    case 'recent':
    case 'shared':
      return lensed({ kind: section });
    case 'trash': {
      if (params.get('space') === 'offline') return { kind: 'trash', offline: true };
      const team = params.get('team');
      return team ? { kind: 'trash', team } : { kind: 'trash' };
    }
    case 'archived':
    case 'inbox':
    case 'home':
    case 'invites':
      return { kind: section };
    case 'shape-libraries':
    case 'walkthroughs':
      return spaced(section, params.get('team'));
    case 'offline': {
      const folder = params.get('folder');
      return lensed(folder ? { kind: 'offline', folder } : { kind: 'offline' });
    }
    case 'images':
      return spaced('gallery', params.get('team'));
    case 'search':
      return { kind: 'search', q };
    // The old Unsorted view: My Work's root already lists what is in no folder. The old Favourites view, removed
    // (one-explorer.md "Favourites removed"), lands on My Work too.
    case 'unsorted':
    case 'favourites':
      return lensed({ kind: 'all' });
    // The old Generated view: Search results, made by AI.
    case 'generated':
      return { kind: 'search', q: 'made-by:ai' };
    case 'folder':
      return id ? lensed({ kind: 'folder', id }) : { kind: 'home' };
    case 'team': {
      if (!id) return { kind: 'home' };
      const folderId = params.get('folder');
      if (folderId) return lensed({ kind: 'team', id, folderId });
      const tab = teamTabOf(params.get('tab'));
      return lensed(tab === DEFAULT_TEAM_TAB ? { kind: 'team', id } : { kind: 'team', id, tab });
    }
    default:
      return { kind: 'home' };
  }
}

/** A space's Assets kind: My Work's, or a team's with `team`. */
function spaced(
  kind: 'gallery' | 'shape-libraries' | 'walkthroughs',
  team: string | null,
): ExplorerView {
  return team ? { kind, team } : { kind };
}

/** The team whose space a view is in (a team's view, or a team's Assets kind or Trash); null for My Work's and the
 *  rest. */
export function teamOfView(view: ExplorerView): string | null {
  if (view.kind === 'team') return view.id;
  if (isSpaceLibraryView(view)) return view.team ?? null;
  return null;
}

/** A space's Assets kind or its Trash: a tab of the space's page that is a view of its own. */
export type SpaceLibraryView = Extract<
  ExplorerView,
  { kind: 'gallery' | 'shape-libraries' | 'walkthroughs' | 'trash' }
>;

export function isSpaceLibraryView(view: ExplorerView): view is SpaceLibraryView {
  return (
    view.kind === 'gallery' ||
    view.kind === 'shape-libraries' ||
    view.kind === 'walkthroughs' ||
    view.kind === 'trash'
  );
}

/** Whether two views show the same place, whatever their lens (the sidebar's highlight). */
export function sameView(a: ExplorerView, b: ExplorerView): boolean {
  return explorerPath(placeOf(a)) === explorerPath(placeOf(b));
}

/** A view without its lens, and a team's without its tab: the place it shows. */
function placeOf(view: ExplorerView): ExplorerView {
  const bare = withLens(view, '');
  if (bare.kind !== 'team' || !bare.tab) return bare;
  const { tab: _tab, ...rest } = bare;
  return rest;
}

// The sidebar's words, Title Case, as liveplanner's (sidebar-structure.ts).
export const SIDEBAR_LABELS = {
  home: 'Home',
  inbox: 'Inbox',
  shared: 'Shared With Me',
  myWork: 'My Work',
  library: 'Library',
  trash: 'Trash',
  archived: 'Archived',
  newTeam: 'New Team',
  invites: 'Invites',
  gallery: 'Image Gallery',
  shapeLibraries: 'Shape Libraries',
  walkthroughs: 'Walkthroughs',
  // The Explorer's place for items kept only in this browser: "Browser Storage" renamed to "Offline" by the owner on
  // 2026-11-19.
  thisBrowser: 'Offline',
} as const;

export const VIEW_TITLES: Record<Exclude<ExplorerViewKind, 'folder' | 'team'>, string> = {
  home: SIDEBAR_LABELS.home,
  inbox: SIDEBAR_LABELS.inbox,
  shared: SIDEBAR_LABELS.shared,
  all: SIDEBAR_LABELS.myWork,
  trash: SIDEBAR_LABELS.trash,
  archived: SIDEBAR_LABELS.archived,
  recent: 'Recent',
  search: 'Search results',
  invites: SIDEBAR_LABELS.invites,
  gallery: SIDEBAR_LABELS.gallery,
  'shape-libraries': SIDEBAR_LABELS.shapeLibraries,
  walkthroughs: SIDEBAR_LABELS.walkthroughs,
  offline: SIDEBAR_LABELS.thisBrowser,
};
