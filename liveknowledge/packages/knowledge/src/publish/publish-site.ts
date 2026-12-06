// The pages of a public site (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P12, P15, P16,
// P22, P39 to P41): a published page under the masthead, in one centred column with its ways around in the margins and
// at its foot; the front page as the knowledgebase's home; the search page; the not found page.
// Everything is built from the published snapshot's own fields and escaped here; no script is ever written.
import { escapeHtml } from './publish-writing';
import { siteCss, type SiteLook } from './publish-site-css';
import {
  glyphHtml,
  iconHtml,
  titleOf,
  treeHtml,
  type IconArtOf,
  type SiteTreeEntry,
} from './publish-site-tree';
import {
  ancestorsOf,
  contentsHtml,
  elsewhereHtml,
  footerIndexHtml,
  insideHtml,
  leftRailHtml,
  readingMinutes,
  recentHtml,
  rightRailHtml,
  sectionTabsHtml,
  siteNav,
  type SiteNav,
} from './publish-site-nav';
import {
  ARROW_LEFT_SVG,
  ARROW_RIGHT_SVG,
  CLOSE_SVG,
  liveknowledgeMarkSvg,
  PAGES_SVG,
  SEARCH_SVG,
} from './publish-site-icons';

export {
  CATALOGUE_ICON_PREFIX,
  UNTITLED_PAGE,
  type IconArtOf,
  type SiteTreeEntry,
} from './publish-site-tree';

export type SiteView = {
  /** The origin the site is read at (`https://www.liveknowledge.app`), for canonical and social addresses. */
  origin: string;
  address: string;
  name: string;
  noindex: boolean;
  look: SiteLook;
  tree: SiteTreeEntry[];
  /** Draws a catalogue icon (`i:<id>`); without it only emoji icons show. */
  iconArt?: IconArtOf;
};

export type SitePage = {
  address: string;
  title: string;
  icon: string | null;
  html: string;
  description: string;
  savedAt: number;
  /** The names of the people who wrote it, only when the site shows them. */
  writers: string[];
  /** Its cover band as the snapshot drew it (the api's published-media.ts, blueprint P33); none is '' or absent. */
  cover?: string;
};

export type SiteSearchResult = { address: string; title: string; snippet: string };

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** A site's path: its front page, a page, or one of its own routes. */
export function sitePath(site: string, page: string | null = null): string {
  return page === null ? `/kb/${site}` : `/kb/${site}/${page}`;
}

/** The path of a page of the tree: the front page is the site's own. */
export const pagePath = (view: Pick<SiteView, 'address' | 'tree'>, address: string): string =>
  view.tree[0]?.address === address ? sitePath(view.address) : sitePath(view.address, address);

/** A date as the site words it, in UTC: "21 November 2026". */
export function siteDate(at: number): string {
  const d = new Date(at);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** A list of names as the site says it: "Ana", "Ana and Ben", "Ana, Ben and Cai". */
export function namesList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

type Head = { title: string; description: string; canonical: string; image: string | null };

function head(view: SiteView, h: Head): string {
  const e = escapeHtml;
  const robots = view.noindex ? '<meta name="robots" content="noindex, nofollow">' : '';
  const image = h.image
    ? `<meta property="og:image" content="${e(h.image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:image" content="${e(h.image)}">`
    : '';
  const fonts = `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${e(view.look.fontsHref)}">`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(h.title)}</title><meta name="description" content="${e(h.description)}">${robots}
<link rel="canonical" href="${e(h.canonical)}"><meta name="color-scheme" content="light dark">
<meta property="og:type" content="article"><meta property="og:site_name" content="${e(view.name)}"><meta property="og:title" content="${e(h.title)}"><meta property="og:description" content="${e(h.description)}"><meta property="og:url" content="${e(h.canonical)}">${image}
<meta name="twitter:card" content="${h.image ? 'summary_large_image' : 'summary'}"><meta name="twitter:title" content="${e(h.title)}"><meta name="twitter:description" content="${e(h.description)}">
${fonts}<style>${siteCss(view.look)}</style></head>`;
}

/** The mark beside the name: its first character, in the accent. */
const initialOf = (name: string): string => (Array.from(name.trim())[0] ?? '').toUpperCase();

const navOf = (view: SiteView): SiteNav =>
  siteNav(view.tree, (address) => pagePath(view, address), view.iconArt);

// The masthead (P41): the name, the sections and their menus, the search and Contents. On a phone Contents is a
// label for the checkbox, so the drawer opens with no script; the skip link comes first, the checkbox next, so every
// part after it can follow its state.
function header(view: SiteView, nav: SiteNav, current: string | null, query = ''): string {
  const e = escapeHtml;
  const home = e(sitePath(view.address));
  return `<a class="skip" href="#main">Skip to the page</a><input type="checkbox" id="pages-toggle" class="pages-toggle" aria-label="Show the contents">
<header class="mast"><div class="mast-in">
<a class="brand" href="${home}"><span class="brand-mark" aria-hidden="true">${e(initialOf(view.name))}</span><span class="brand-name">${e(view.name)}</span></a>
${sectionTabsHtml(nav, current)}
<form class="search" role="search" method="get" action="${e(sitePath(view.address, 'search'))}">${SEARCH_SVG}<input type="search" name="q" value="${e(query)}" placeholder="Search" aria-label="Search ${e(view.name)}" maxlength="200"></form>
<a class="search-button" href="${e(sitePath(view.address, 'search'))}" aria-label="Search">${SEARCH_SVG}</a>
<a class="contents-link" href="${home}#contents">${PAGES_SVG}<span>Contents</span></a>
<label for="pages-toggle" class="pages-button">${PAGES_SVG}<span>Contents</span></label>
</div></header>`;
}

// The phone's drawer: the whole tree, and a scrim behind it that closes it.
function drawer(view: SiteView, current: string | null): string {
  const rows = treeHtml(view.tree, current, (address) => pagePath(view, address), view.iconArt);
  return `<nav class="side" aria-label="Contents"><div class="side-head"><span>Contents</span><label for="pages-toggle" class="side-close" aria-hidden="true">${CLOSE_SVG}</label></div>${rows}</nav><label for="pages-toggle" class="scrim" aria-hidden="true"></label>`;
}

const footer = (nav: SiteNav) =>
  `<footer class="foot">${footerIndexHtml(nav)}<div class="foot-badge"><a class="badge" href="https://www.liveknowledge.app" rel="noopener">${liveknowledgeMarkSvg()}<span>Published with <strong>liveknowledge</strong></span></a></div></footer>`;

// Previous and Next (P16): the direction with its arrow, then the page's title.
function pagerHtml(
  view: SiteView,
  previous: SiteTreeEntry | undefined,
  next: SiteTreeEntry | undefined,
): string {
  // The front page draws no pager, so every other page in the tree has one before it.
  if (!previous) return '';
  const e = escapeHtml;
  const card = (entry: SiteTreeEntry, way: 'previous' | 'next') =>
    `<a class="pager-card ${way}" rel="${way === 'previous' ? 'prev' : 'next'}" href="${e(pagePath(view, entry.address))}"><span class="way">${
      way === 'previous' ? `${ARROW_LEFT_SVG}Previous` : `Next${ARROW_RIGHT_SVG}`
    }</span><span class="to">${glyphHtml(entry.icon, view.iconArt)}<span class="text">${e(titleOf(entry.title))}</span></span></a>`;
  return `<nav class="pager" aria-label="Previous and next pages">${card(previous, 'previous')}${next ? card(next, 'next') : ''}</nav>`;
}

/** A published page, whole; the front page as the knowledgebase's home. */
export function renderSitePage(view: SiteView, page: SitePage): string {
  const e = escapeHtml;
  const nav = navOf(view);
  const title = titleOf(page.title);
  const front = view.tree[0]?.address === page.address;
  const path = pagePath(view, page.address);
  const entry = nav.byAddress.get(page.address) ?? {
    address: page.address,
    title: page.title,
    icon: page.icon,
    parent: null,
  };
  const crumbs = ancestorsOf(nav, page.address);
  const at = view.tree.findIndex((t) => t.address === page.address);
  const previous = at > 0 ? view.tree[at - 1] : undefined;
  const next = at >= 0 ? view.tree[at + 1] : undefined;
  const icon = iconHtml(page.icon, view.iconArt);
  const minutes = readingMinutes(page.html);
  const meta = [
    `Updated ${siteDate(page.savedAt)}`,
    `${minutes} min read`,
    ...(nav.childrenOf(page.address).length
      ? [
          `${nav.childrenOf(page.address).length} ${nav.childrenOf(page.address).length === 1 ? 'subpage' : 'subpages'}`,
        ]
      : []),
  ].join(' · ');
  const writers = page.writers.length
    ? `<span class="writer-mark" aria-hidden="true">${e(initialOf(page.writers[0]!))}</span><span>Written by ${e(namesList(page.writers))}<br>${e(meta)}</span>`
    : `<span>${e(meta)}</span>`;
  const docTitle = front && title === view.name ? view.name : `${title} · ${view.name}`;
  const cover = page.cover ?? '';
  const pathNav = crumbs.length
    ? `<nav class="path" aria-label="Breadcrumb"><ol>${crumbs.map((c) => `<li><a href="${e(pagePath(view, c.address))}">${e(titleOf(c.title))}</a></li>`).join('')}</ol></nav>`
    : '';
  const headHtml = front
    ? `<p class="eyebrow">${e(view.name)}</p>${icon ? `<p class="icon" aria-hidden="true">${icon}</p>` : ''}<h1>${e(title)}</h1><p class="home-meta">${e(
        [
          ...(page.writers.length ? [`Written by ${namesList(page.writers)}`] : []),
          `Updated ${siteDate(page.savedAt)}`,
        ].join(' · '),
      )}</p>
<form class="home-search" role="search" method="get" action="${e(sitePath(view.address, 'search'))}">${SEARCH_SVG}<input type="search" name="q" placeholder="Search ${view.tree.length} pages" aria-label="Search ${e(view.name)}" maxlength="200"><button type="submit">Search</button></form>`
    : `${pathNav}${icon ? `<p class="icon" aria-hidden="true">${icon}</p>` : ''}<h1>${e(title)}</h1><p class="byline">${writers}</p>`;
  const sheet = `<article class="sheet${front ? ' home' : ''}">${headHtml}<div class="writing">${page.html}</div></article>`;
  const layout = front
    ? `<div class="layout${cover ? ' over-cover' : ''}">${sheet}</div>`
    : `<div class="layout${cover ? ' over-cover' : ''}">${leftRailHtml(nav, page.address, page.html)}${sheet}${rightRailHtml(nav, page.address)}</div>`;
  const after = front
    ? `${contentsHtml(nav)}${recentHtml(nav)}`
    : `${insideHtml(nav, entry)}${elsewhereHtml(nav, entry)}${pagerHtml(view, previous, next)}`;
  return `${head(view, {
    title: docTitle,
    description: page.description || view.name,
    canonical: `${view.origin}${path}`,
    image: `${view.origin}/opengraph-image`,
  })}<body>${header(view, nav, page.address)}${drawer(view, page.address)}
<main id="main">${cover}${layout}<div class="after">${after}</div></main>${footer(nav)}</body></html>`;
}

// FTS5's marks around a matched word (sql/search.ts MATCH_START and MATCH_END): a <mark>, everything else escaped.
function markedHtml(text: string): string {
  let out = '';
  for (const c of text) {
    if (c === '\u0002') out += '<mark>';
    else if (c === '\u0003') out += '</mark>';
    else out += escapeHtml(c);
  }
  return out;
}

/** The search page: what was asked, and the published pages that match, each with where it sits. */
export function renderSiteSearch(
  view: SiteView,
  query: string,
  results: readonly SiteSearchResult[],
): string {
  const e = escapeHtml;
  const nav = navOf(view);
  const asked = query.trim();
  const count = results.length === 1 ? 'One page matches' : `${results.length} pages match`;
  const body = !asked
    ? '<p class="results-note">Type a word to search these pages.</p>'
    : results.length === 0
      ? `<p class="results-note">No page matches “${e(asked)}”.</p><p><a href="${e(sitePath(view.address))}">Back to the front page</a></p>`
      : `<p class="results-note">${count} “${e(asked)}”</p><ol class="results">${results
          .map((r) => {
            const where = ancestorsOf(nav, r.address)
              .map((a) => titleOf(a.title))
              .join(' › ');
            return `<li><a href="${e(pagePath(view, r.address))}">${where ? `<span class="r-where">${e(where)}</span>` : ''}<span class="r-title">${e(titleOf(r.title))}</span>${r.snippet ? `<span class="r-snippet">${markedHtml(r.snippet)}</span>` : ''}</a></li>`;
          })
          .join('')}</ol>`;
  const title = asked ? `Search: ${asked} · ${view.name}` : `Search · ${view.name}`;
  return `${head(view, {
    title,
    description: `Search ${view.name}`,
    canonical: `${view.origin}${sitePath(view.address, 'search')}`,
    image: null,
  })}<body>${header(view, nav, null, query)}${drawer(view, null)}
<main id="main"><div class="layout"><div class="sheet search-sheet"><h1>Search</h1><form class="home-search" role="search" method="get" action="${e(sitePath(view.address, 'search'))}">${SEARCH_SVG}<input type="search" name="q" value="${e(query)}" placeholder="Search" aria-label="Search ${e(view.name)}" maxlength="200"><button type="submit">Search</button></form>${body}</div></div></main>${footer(nav)}</body></html>`;
}

/** The page for an address that holds nothing: it names no knowledgebase. */
export function renderSiteNotFound(): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page Not Found</title><meta name="color-scheme" content="light dark"><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:ui-sans-serif,system-ui,sans-serif;background:#fff;color:#0f172a;padding:16px}
@media (prefers-color-scheme:dark){body{background:#0f172a;color:#e2e8f0}a{color:#a3e635}}
a{color:#4d7c0f}main{max-width:28rem;text-align:center}h1{font-size:1.6rem;margin:0 0 .5rem}p{color:#64748b}
</style></head><body><main><h1>Page Not Found</h1><p>This page isn't published, or the address has changed.</p><p><a href="https://www.liveknowledge.app">liveknowledge</a></p></main></body></html>`;
}
