import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
// liveworkspace's sites (liveworkspace/docs/specs/010-site/site-switcher.md): the platform first, then each app. Every
// app's logo switcher lists them in this order, so a new app is one row here.

export type SiteId =
  | 'liveworkspace.app'
  | 'livediagram.app'
  | 'liveplanner.app'
  | 'livedocuments.app'
  | 'livedesign.app'
  | 'livehuddle.app'
  | 'liveknowledge.app';

export type Site = {
  id: SiteId;
  // The wordmark, lower case like the logos.
  name: string;
  url: string;
  // One line under the name: what the site is for.
  pitch: string;
  // The site's accent (its brand-500): its prism's tint, and "live" in its wordmark on dark.
  accent: string;
  // Its deep shade (brand-700): "live" in its wordmark on light, where the accent is too pale.
  deep: string;
  // Its light shade (brand-400): text in the site's colour on a dark page, where the accent itself can fall short of
  // WCAG AA (liveplanner's violet-500 on slate-900 is 4.1:1).
  light: string;
};

// Running the apps locally (the root AGENTS.md port blocks): each site's router, or the liveworkspace
// site, takes the first port of its block, so links between the apps stay on this machine. Next
// inlines NODE_ENV, so a dev server links locally and a build links to the live sites.
export const LOCAL_PORTS: Record<SiteId, number> = {
  'liveworkspace.app': 3000,
  'livediagram.app': 3100,
  'liveplanner.app': 3200,
  'livedocuments.app': 3300,
  'livedesign.app': 3400,
  'livehuddle.app': 3500,
  'liveknowledge.app': 3600,
};

// Declared here rather than through @types/node: the apps that compile this source don't all load
// Node's types, and the bundlers replace `process.env.NODE_ENV` by name at build time.
declare const process: { env: Record<string, string | undefined> } | undefined;

const LOCAL = typeof process !== 'undefined' && process.env.NODE_ENV === 'development';

/** A stack run in another port block names its own routers (site-switcher.md): `<site>=<origin>` pairs, comma
 *  separated, each a loopback `http` origin; anything else in it is ignored. A plain split, no pattern. */
export function parseLocalOrigins(text: string | undefined): Partial<Record<SiteId, string>> {
  const origins: Partial<Record<SiteId, string>> = {};
  for (const pair of (text ?? '').split(',')) {
    const at = pair.indexOf('=');
    if (at < 0) continue;
    const id = pair.slice(0, at).trim();
    if (!Object.hasOwn(LOCAL_PORTS, id)) continue;
    let url: URL;
    try {
      url = new URL(pair.slice(at + 1).trim());
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' || (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1'))
      continue;
    origins[id as SiteId] = url.origin;
  }
  return origins;
}

// Next inlines NEXT_PUBLIC_ variables by name, so this reads as written.
const LOCAL_ORIGINS = parseLocalOrigins(
  typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_LOCAL_ORIGINS : undefined,
);

/** A site's address: its live origin, or, when `local` (a dev server by default), the stack's own address for it or
 *  its block's first port. */
export function siteUrl(
  id: SiteId,
  live: string,
  local = LOCAL,
  origins: Partial<Record<SiteId, string>> = LOCAL_ORIGINS,
): string {
  if (!local) return live;
  return origins[id] ?? `http://localhost:${LOCAL_PORTS[id]}`;
}

export const PLATFORM_SITE: Site = {
  id: 'liveworkspace.app',
  name: 'liveworkspace',
  url: siteUrl('liveworkspace.app', 'https://www.liveworkspace.app'),
  pitch: 'One account across every app',
  accent: '#64748b',
  deep: '#334155',
  light: '#94a3b8',
};

/** liveworkspace.app's origin as seen from a page on `host`: staging's from a staging app (`staging.<app>`), else
 *  PLATFORM_SITE's (the local site on a dev server). For links from an app's pages to the account pages. */
export function workspaceOriginFor(host: string): string {
  return isStagingHost(host) ? 'https://staging.liveworkspace.app' : PLATFORM_SITE.url;
}

/** Whether `host` is a staging deployment's: `staging.<site>`. */
export function isStagingHost(host: string): boolean {
  return /^staging\./i.test(host);
}

export const APP_SITES: readonly Site[] = [
  {
    id: 'livediagram.app',
    name: 'livediagram',
    url: siteUrl('livediagram.app', 'https://www.livediagram.app'),
    pitch: 'Diagram and draw together',
    accent: '#0ea5e9',
    deep: '#0369a1',
    light: '#38bdf8',
  },
  {
    id: 'liveplanner.app',
    name: 'liveplanner',
    url: siteUrl('liveplanner.app', 'https://www.liveplanner.app'),
    pitch: 'Plan the work together',
    accent: '#8b5cf6',
    deep: '#6d28d9',
    light: '#a78bfa',
  },
  {
    id: 'livedocuments.app',
    name: 'livedocuments',
    url: siteUrl('livedocuments.app', 'https://www.livedocuments.app'),
    pitch: 'Write and present together',
    accent: '#f59e0b',
    deep: '#b45309',
    light: '#fbbf24',
  },
  {
    id: 'livedesign.app',
    name: 'livedesign',
    url: siteUrl('livedesign.app', 'https://www.livedesign.app'),
    pitch: 'Design logos, wireframes, photos and 3D models together',
    accent: '#f43f5e',
    deep: '#be123c',
    light: '#fb7185',
  },
  {
    id: 'livehuddle.app',
    name: 'livehuddle',
    url: siteUrl('livehuddle.app', 'https://www.livehuddle.app'),
    pitch: 'Meet up in shared Spaces',
    accent: '#10b981',
    deep: '#047857',
    light: '#34d399',
  },
  {
    id: 'liveknowledge.app',
    name: 'liveknowledge',
    url: siteUrl('liveknowledge.app', 'https://www.liveknowledge.app'),
    pitch: 'A team knowledgebase, for people and for AI',
    accent: '#84cc16',
    deep: '#3f6212',
    light: '#a3e635',
  },
];

// Apps registered with every platform service but not launched (liveworkspace/docs/specs/002-architecture/
// integrating-an-app.md "Registered before launch"): accounts, the index, media and telemetry accept them, and no list a
// person sees reads this, so they show nowhere yet. Launch moves the row into APP_SITES. None today: livehuddle's
// launched (livehuddle/docs/specs/005-project-roadmap/build-plan.md step 8).
export const HELD_APP_SITES: readonly Site[] = [];

/** Every app the platform's services accept: the listed ones and the held ones. Never for a list people see. */
export const REGISTERED_APP_SITES: readonly Site[] = [...APP_SITES, ...HELD_APP_SITES];

export const SITES: readonly Site[] = [PLATFORM_SITE, ...APP_SITES];

// ---------- The apps' items, for the Explorer on liveworkspace.app ----------------------------------------------
// The Explorer lives once, at liveworkspace.app/explorer (liveworkspace/docs/specs/004-index/one-explorer.md). It lists every app's
// items, so it needs each app's word for one item, where the app opens one, where it makes one, and where its own
// offline view is. Keyed by the app's name as the index knows it (`@liveworkspace/index-client` APPS).

export type AppName =
  'livediagram' | 'liveplanner' | 'livedocuments' | 'livedesign' | 'livehuddle' | 'liveknowledge';

export type AppItems = {
  // The site, for its name, address and colours.
  site: SiteId;
  // One item, and many: the word people see ("Plan", "Plans").
  noun: string;
  nouns: string;
  // The app's API's word for one item: its path segment (`/api/<apiNoun>s/…`), and a workbench's item scope with its
  // `<apiNoun>Id` (liveworkspace/docs/specs/011-workbench/workbench.md).
  apiNoun: 'document' | 'project' | 'design';
  // Where the app opens one item: `${url}${itemPath}<id>`.
  itemPath: string;
  // Where the app makes one: `${url}${newPath}` (`?folder=`, `?team=` and `?template=` ride on it).
  newPath: string;
  // The app's view of what is kept only in this browser (its offline items), when it has one: Offline in the
  // Explorer on the app's own address, `/explorer/offline`, which alone can read the app's list. The app's old
  // `/offline` page only redirects there.
  offlinePath: string | null;
  // Whether the app's editor runs Take Offline and Sync when the Explorer on the app's address hands one over, at
  // the item's own address (`<itemPath><id>?convert=take-offline|sync&item=<id>`, @liveworkspace/explorer/this-browser
  // `thisBrowserConvertHref`): it asks the person to confirm and moves the item with the app's own offline code.
  // False: the Explorer offers neither.
  offlineConversions: boolean;
  // The app's offline store (liveworkspace/docs/specs/004-index/one-explorer.md "Take Offline, Sync and Delete"): its
  // IndexedDB database (also its offline-ids BroadcastChannel's name) and object store. The editor opens them by these
  // names, and the Explorer page on the app's address deletes an offline item from them in place.
  offlineStore: OfflineStore;
  // Its share link: `${url}${sharePath}<code>`.
  sharePath: string;
  // What the Share dialog offers beyond a link's address, as the app serves it (address patterns on its site).
  share: AppShare;
  // The person's Library in the app's API, which the Explorer on liveworkspace.app reads by the workspace token: their
  // images (`GET`/`POST`, `GET usage`, `GET`/`DELETE <id>`; the media service behind it) and their shape libraries
  // (`GET`, `PUT`/`DELETE <id>`, `GET <id>/previews` for every shape drawn as an SVG; a Durable Object behind it).
  // Null where the app keeps none, and the Library leaves that page out.
  imagesPath: string | null;
  shapeLibrariesPath: string | null;
  // The person's own walkthroughs (`GET ?mine=1`, `GET <id>/media?d=`, `DELETE <id>?d=`; the media service behind it),
  // for the Library's Walkthroughs page (liveworkspace/docs/specs/006-media/walkthroughs.md "The Explorer's
  // Walkthroughs"). Null where the app records none.
  walkthroughsPath: string | null;
  // The app's Library door (liveworkspace/docs/specs/006-media/libraries.md "Each app's door": `GET`, `PUT`/`DELETE
  // <id>`), for a space's Shape Libraries page (libraries.md "In the Explorer"). Null where the app has no Library.
  libraryPath: string | null;
  // "Import from": the other tools the app reads files from, and its page that does it (`${url}${importPath}` with
  // `?source=<id>&what=items|libraries&folder=<id>`), which opens that source's import and comes back to the Explorer.
  // `libraries` marks a source whose files can also become shape libraries. Empty where the app imports nothing.
  imports: readonly AppImportSource[];
  importPath: string | null;
};

/** One tool an app imports from, by its id on the app's /import page. */
export type AppImportSource = { id: string; name: string; libraries?: boolean };

/** The Share dialog's extras an app serves, so the Explorer on liveworkspace.app offers them for its items without
 *  any of the app's code. Each is a pattern on the app's site: `:code` is a share link's code, `:id` an item's. */
export type AppShare = {
  // A pass's embed (an <iframe> at the link's level), or null when the app has none.
  embedPath: string | null;
  // A pass's live image, an SVG that redraws as the item changes; `?tab=<tab id>` picks a tab. Null when none.
  liveImagePath: string | null;
  // The live image's alt text in its Markdown and HTML snippets.
  liveImageAlt: string;
  // An item's tabs alone, so a pass can open one, read with the workspace token (`itemTabsPath`, answering
  // `{ tabs: [{ id, name, kind }] }`). Null: passes open every tab.
  tabsPath: string | null;
  // The app's help articles on sharing, under `${url}/help/`.
  help: {
    sharing: string;
    shareLinkExpiry: string;
    sharePasswords: string;
    requestApproval: string;
  };
  // An item's Community post as its owner manages it (`/api/<items>/:id/community`, the Share dialog's Community
  // tab; liveworkspace/docs/specs/007-community/community.md), or null while the app has no Community.
  communityPath: string | null;
};

// Every app's help centre keeps sharing under the same addresses (requestApproval is read only where the app has
// Approvals: livediagram, livedocuments and livedesign).
const SHARE_HELP = {
  sharing: 'collaboration/sharing',
  shareLinkExpiry: 'collaboration/sharing/share-link-expiry',
  sharePasswords: 'collaboration/sharing/share-passwords',
  requestApproval: 'collaboration/sharing/request-approval',
};

/** Where an app on the index kit serves an item's tabs alone (@liveworkspace/index-app tabs.ts). */
export const itemTabsPath = (itemsSegment: string) => `/api/${itemsSegment}/:id/tabs`;

// Every app serves its embeds and live images at the same addresses.
const shareOf = (tabsPath: string, alt: string, communityPath: string | null = null): AppShare => ({
  embedPath: '/embed?s=:code',
  liveImagePath: '/api/share/:code/image.svg',
  liveImageAlt: alt,
  tabsPath,
  help: SHARE_HELP,
  communityPath,
});

/** Where an app serves an item's Community post to its owner. */
const itemCommunityPath = (itemsSegment: string) => `/api/${itemsSegment}/:id/community`;

/** An app's offline store: its IndexedDB database (and offline-ids channel) and the object store of its items. */
export type OfflineStore = { db: string; store: string };

export const APP_ITEMS: Record<AppName, AppItems> = {
  livediagram: {
    site: 'livediagram.app',
    noun: 'Canvas',
    nouns: 'Canvases',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineStore: { db: 'livediagram-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: '/api/shape-libraries',
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [
      { id: 'microsoft-whiteboard', name: 'Microsoft Whiteboard' },
      { id: 'excalidraw', name: 'Excalidraw' },
      { id: 'drawio', name: 'draw.io', libraries: true },
    ],
    importPath: '/import',
    share: shareOf(itemTabsPath('documents'), 'livediagram tab', itemCommunityPath('documents')),
  },
  liveplanner: {
    site: 'liveplanner.app',
    noun: 'Plan',
    nouns: 'Plans',
    apiNoun: 'project',
    itemPath: '/project/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineStore: { db: 'liveplanner-offline', store: 'projects' },
    sharePath: '/project/shared?s=',
    imagesPath: null,
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: null,
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('projects'), 'liveplanner tab', itemCommunityPath('projects')),
  },
  livedocuments: {
    site: 'livedocuments.app',
    noun: 'Document',
    nouns: 'Documents',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineStore: { db: 'livedocuments-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('documents'), 'livedocuments tab', itemCommunityPath('documents')),
  },
  livedesign: {
    site: 'livedesign.app',
    noun: 'Design',
    nouns: 'Designs',
    apiNoun: 'design',
    itemPath: '/design/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineStore: { db: 'livedesign-offline', store: 'designs' },
    sharePath: '/design/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('designs'), 'livedesign tab', itemCommunityPath('designs')),
  },
  // Forked from livediagram, so its addresses are livediagram's; a person reads "Space"
  // (livehuddle/docs/specs/005-project-roadmap/open-decisions.md D6). No imports in the Explorer's Import from in v1,
  // and no Shape Libraries: they left livehuddle (livehuddle/docs/specs/013-workspace/shape-libraries.md, Work Tracker
  // #423 part 4).
  livehuddle: {
    site: 'livehuddle.app',
    noun: 'Space',
    nouns: 'Spaces',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineStore: { db: 'livehuddle-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: null,
    libraryPath: null,
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('documents'), 'livehuddle tab', itemCommunityPath('documents')),
  },
  // Forked from livedocuments, so its addresses are livedocuments'; a person reads "Knowledgebase", and what is inside one is a
  // page (liveknowledge/docs/specs/016-platform/platform-registration.md).
  liveknowledge: {
    site: 'liveknowledge.app',
    noun: 'Knowledgebase',
    nouns: 'Knowledgebases',
    apiNoun: 'document',
    itemPath: '/document/',
    newPath: '/new',
    offlinePath: '/explorer/offline',
    offlineConversions: true,
    offlineStore: { db: 'liveknowledge-offline', store: 'documents' },
    sharePath: '/document/shared?s=',
    imagesPath: '/api/images',
    shapeLibrariesPath: null,
    walkthroughsPath: '/api/walkthroughs',
    libraryPath: '/api/library',
    imports: [],
    importPath: null,
    share: shareOf(itemTabsPath('documents'), 'liveknowledge tab', itemCommunityPath('documents')),
  },
};

/** The listed apps, in APP_SITES' order: what every Explorer list, menu and filter shows. A held app is left out. */
export const APP_NAMES = (Object.keys(APP_ITEMS) as AppName[]).filter((app) =>
  APP_SITES.some((site) => site.id === APP_ITEMS[app].site),
);

/** Whether `value` names a listed app (one of APP_NAMES). A held app is not one until launch, so an address that
 *  names it (`?from=livehuddle`) shows nothing of it. */
export const isAppName = (value: unknown): value is AppName =>
  typeof value === 'string' && (APP_NAMES as readonly string[]).includes(value);

/** An app's site row, a held app's too. */
export function siteOfApp(app: AppName): Site {
  const id = APP_ITEMS[app].site;
  return REGISTERED_APP_SITES.find((s) => s.id === id) ?? PLATFORM_SITE;
}

/** A name in the possessive, the way the copy writes it: livediagram’s, but livedocuments’ (a name ending in s takes
 *  the apostrophe alone). */
export function possessive(name: string): string {
  return name.endsWith('s') ? `${name}’` : `${name}’s`;
}

/** The app a site serves (a held app's too), or null for liveworkspace itself. */
export function appOfSite(id: SiteId): AppName | null {
  return (Object.keys(APP_ITEMS) as AppName[]).find((app) => APP_ITEMS[app].site === id) ?? null;
}

// The Explorer's address on liveworkspace.app, and the query that names the app a visitor came from, so its header
// shows that app's logo and its lists open filtered to it.
export const EXPLORER_PATH = '/explorer';
export const EXPLORER_FROM_PARAM = 'from';

/** The liveworkspace Explorer, at `path` under /explorer (`''` for Home), opened from `from`. `search` and `hash`
 *  are kept as given (with or without their `?` and `#`), so a redirect keeps the whole address. */
export function explorerUrl(
  from: AppName | null,
  path = '',
  search = '',
  hash = '',
  origin = PLATFORM_SITE.url,
): string {
  const tail = path.replace(/^\/+/, '');
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  if (from) params.set(EXPLORER_FROM_PARAM, from);
  else params.delete(EXPLORER_FROM_PARAM);
  const query = params.toString();
  const fragment = hash.replace(/^#/, '');
  return `${origin}${EXPLORER_PATH}${tail ? `/${tail}` : ''}${query ? `?${query}` : ''}${
    fragment ? `#${fragment}` : ''
  }`;
}

// ---------- The site switcher on an Explorer page ---------------------------------------------------------------
// On the Explorer, the logo's switcher keeps the person on the Explorer: each site's row opens that site's Explorer at
// the same view (liveworkspace/docs/specs/010-site/site-switcher.md "On an Explorer page").

// Query that speaks only on arrival, or hands over to one app's editor: never carried to another site.
const EXPLORER_ARRIVAL_PARAMS = [
  EXPLORER_FROM_PARAM,
  'ended',
  'trashed',
  'title',
  'convert',
  'item',
];

/** Whether `site`'s Explorer has the view at `section` (the path under /explorer). Offline reads one app's
 *  offline list on its own origin, so liveworkspace.app has none; Images are every app's; Shapes and Walkthroughs are
 *  where an app keeps them (on liveworkspace.app, every app's). */
function explorerHasView(site: Site, section: string): boolean {
  const app = appOfSite(site.id);
  if (!app) return section !== 'offline';
  const items = APP_ITEMS[app];
  if (section === 'offline') return items.offlinePath !== null;
  // Images are the platform's: every app's Explorer shows them, read through another app's API where its own keeps
  // none (one-explorer.md "A space's tabs", Work Tracker 1572).
  if (section === 'images') return true;
  if (section === 'shape-libraries') return items.shapeLibrariesPath !== null;
  if (section === 'walkthroughs') return items.walkthroughsPath !== null;
  return true;
}

/** On an Explorer page (`pathname` `/explorer` or under it, `search` its query), each site's link to its own Explorer
 *  at the same view: the path and the query kept, arrival-only query dropped, Home where the site lacks the view.
 *  Null off the Explorer, where the switcher links each site's home. */
export function explorerSwitchHref(pathname: string, search = ''): ((site: Site) => string) | null {
  const path = withoutTrailingSlashes(pathname);
  if (path !== EXPLORER_PATH && !path.startsWith(`${EXPLORER_PATH}/`)) return null;
  const section = path.slice(EXPLORER_PATH.length + 1);
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  for (const key of EXPLORER_ARRIVAL_PARAMS) params.delete(key);
  const query = params.toString();
  const kept = `${path}${query ? `?${query}` : ''}`;
  return (site) => `${site.url}${explorerHasView(site, section) ? kept : EXPLORER_PATH}`;
}

export {
  appOfAnyOrigin,
  appOfOrigin,
  appOrigins,
  isLiveEmbedFrameRequest,
  liveEmbedFrameAncestors,
  siteHrefFrom,
  siteUrlFrom,
  siteUrlHere,
  stagingOrigin,
  type AppEnvironment,
  type AppSiteId,
} from './app-origins';

// The label every footer gives the platform-wide terms (liveworkspace/docs/specs/010-site/site.md "Privacy and
// terms"): one document for liveworkspace.app and every app, so each footer names it the same way.
export const TERMS_LABEL = 'Terms of Use';

/** The one public contact form every app's help and site links (a liveplanner form, filled in without an account). */
export const CONTACT_FORM_URL = 'https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj';
