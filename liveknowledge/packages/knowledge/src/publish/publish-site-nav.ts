// The ways around a public site (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P41): the
// masthead's sections and their menus, the margins (On This Page, Inside This Page, the section's pages), the foot's
// subpages and siblings, the front page's Contents and Recently Updated, and the footer's index. Each is drawn from the
// tree alone, every value escaped here, and none needs a script: a menu opens on hover and keyboard focus.
import { escapeHtml } from './publish-writing';
import { glyphHtml, titleOf, type IconArtOf, type SiteTreeEntry } from './publish-site-tree';

/** Sections shown as masthead tabs; the rest go under More. */
export const MASTHEAD_SECTIONS = 6;
/** A section menu's pages, and each page's subpages under it. */
export const MENU_PAGES = 8;
export const MENU_SUBPAGES = 4;
/** The footer index's pages per section. */
export const FOOTER_PAGES = 6;
/** Recently Updated's pages. */
export const RECENT_PAGES = 3;
/** Reading speed for the byline's minutes. */
export const WORDS_PER_MINUTE = 200;

/** The tree read once per answer: children by parent, entries by address, contents numbers, and paths. */
export type SiteNav = {
  tree: readonly SiteTreeEntry[];
  front: string | null;
  childrenOf: (address: string | null) => SiteTreeEntry[];
  byAddress: Map<string, SiteTreeEntry>;
  /** "2", "2.3", "2.3.1": a page's place in Contents; the front page has none unless it has subpages. */
  numberOf: Map<string, string>;
  pathOf: (address: string) => string;
  artOf?: IconArtOf;
};

export function siteNav(
  tree: readonly SiteTreeEntry[],
  pathOf: (address: string) => string,
  artOf?: IconArtOf,
): SiteNav {
  const children = new Map<string | null, SiteTreeEntry[]>();
  const byAddress = new Map<string, SiteTreeEntry>();
  for (const entry of tree) {
    byAddress.set(entry.address, entry);
    const list = children.get(entry.parent) ?? [];
    list.push(entry);
    children.set(entry.parent, list);
  }
  const childrenOf = (address: string | null) => children.get(address) ?? [];
  const front = tree[0]?.address ?? null;
  const numberOf = new Map<string, string>();
  const number = (parent: string | null, prefix: string, depth: number) => {
    let n = 0;
    for (const entry of childrenOf(parent)) {
      // The front page is the home, not a chapter, unless it holds pages of its own.
      if (parent === null && entry.address === front && childrenOf(front).length === 0) continue;
      n += 1;
      const at = prefix ? `${prefix}.${n}` : String(n);
      numberOf.set(entry.address, at);
      if (depth < 8) number(entry.address, at, depth + 1);
    }
  };
  number(null, '', 1);
  return { tree, front, childrenOf, byAddress, numberOf, pathOf, artOf };
}

/** The top-level pages a reader browses by: every one but the front page, unless it holds pages. */
export const sectionsOf = (nav: SiteNav): SiteTreeEntry[] =>
  nav.childrenOf(null).filter((s) => s.address !== nav.front || nav.childrenOf(s.address).length);

/** A page's ancestors, the top first. */
export function ancestorsOf(nav: SiteNav, address: string): SiteTreeEntry[] {
  const out: SiteTreeEntry[] = [];
  for (let at = nav.byAddress.get(address)?.parent ?? null; at !== null;) {
    const entry = nav.byAddress.get(at);
    if (!entry || out.includes(entry)) break;
    out.unshift(entry);
    at = entry.parent;
  }
  return out;
}

const e = escapeHtml;
const link = (nav: SiteNav, entry: SiteTreeEntry, cls = '', extra = '') =>
  `<a${cls ? ` class="${cls}"` : ''} href="${e(nav.pathOf(entry.address))}"${extra}>${e(titleOf(entry.title))}</a>`;

/** A date as Recently Updated and the contents word it: "3 Dec". */
export function shortDate(at: number): string {
  const d = new Date(at);
  return `${d.getUTCDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()]}`;
}

/** A section's menu: its pages, each with its first subpages, then a link to the whole section. */
function menuHtml(nav: SiteNav, section: SiteTreeEntry): string {
  const pages = nav.childrenOf(section.address);
  if (!pages.length) return '';
  const cols = pages
    .slice(0, MENU_PAGES)
    .map((pg) => {
      const subs = nav.childrenOf(pg.address);
      return `<li>${link(nav, pg, 'menu-page')}${
        subs.length
          ? `<ul>${subs
              .slice(0, MENU_SUBPAGES)
              .map((s) => `<li>${link(nav, s)}</li>`)
              .join('')}</ul>`
          : ''
      }</li>`;
    })
    .join('');
  return `<div class="menu"><ul class="menu-pages">${cols}</ul><a class="menu-all" href="${e(nav.pathOf(section.address))}">All of ${e(titleOf(section.title))} →</a></div>`;
}

/** The masthead's section tabs, the current section marked; past six, a More tab lists the rest. */
export function sectionTabsHtml(nav: SiteNav, current: string | null): string {
  const sections = sectionsOf(nav);
  if (!sections.length) return '';
  const top = current ? (ancestorsOf(nav, current)[0] ?? nav.byAddress.get(current)) : undefined;
  const shown = sections.slice(0, MASTHEAD_SECTIONS);
  const rest = sections.slice(MASTHEAD_SECTIONS);
  const tabs = shown.map((s) => {
    const here = top?.address === s.address;
    return `<li class="tab${here ? ' here' : ''}">${link(nav, s, 'tab-link', here ? ' aria-current="true"' : '')}${menuHtml(nav, s)}</li>`;
  });
  if (rest.length)
    tabs.push(
      `<li class="tab"><a class="tab-link" href="${e(nav.pathOf(nav.front!))}#contents">More</a><div class="menu"><ul class="menu-pages">${rest
        .map((s) => `<li>${link(nav, s, 'menu-page')}</li>`)
        .join('')}</ul></div></li>`,
    );
  return `<nav class="sections" aria-label="Sections"><ul>${tabs.join('')}</ul></nav>`;
}

/** The page's headings from its own drawn writing (`<h2 id>`, `<h3 id>`), as On This Page's links. */
export function outlineOf(html: string): { id: string; text: string; level: 2 | 3 }[] {
  const out: { id: string; text: string; level: 2 | 3 }[] = [];
  let at = 0;
  while (out.length < 40) {
    const open = html.indexOf('<h', at);
    if (open < 0) break;
    at = open + 2;
    const level = html[open + 2];
    if ((level !== '2' && level !== '3') || !html.startsWith(' id="', open + 3)) continue;
    const idEnd = html.indexOf('"', open + 8);
    const close = html.indexOf(`</h${level}>`, idEnd);
    if (idEnd < 0 || close < 0) break;
    const tagEnd = html.indexOf('>', idEnd);
    // The writing escaped both: the id is kept as written, the text read back without its tags. The
    // text goes back into the page as HTML, so tags are stripped until none is left (a nested one,
    // `<scr<b>ipt>`, survives one pass); its own `<` and `>` arrive as entities, so any still there is
    // a broken tag's and is dropped too.
    let text = html.slice(tagEnd + 1, close);
    let prev: string;
    do {
      prev = text;
      text = text.replace(/<[^>]*>/g, '');
    } while (text !== prev);
    text = text.replace(/[<>]/g, '').trim();
    if (text) out.push({ id: html.slice(open + 8, idEnd), text, level: level === '2' ? 2 : 3 });
    at = close;
  }
  return out;
}

/** The minutes a page takes to read, from its drawn writing; at least one. */
export function readingMinutes(html: string): number {
  let words = 0;
  let inTag = false;
  let inWord = false;
  for (let i = 0; i < html.length; i++) {
    const c = html.charCodeAt(i);
    if (c === 60) inTag = true;
    else if (c === 62) {
      inTag = false;
      inWord = false;
    } else if (!inTag) {
      const space = c === 32 || c === 10 || c === 9 || c === 13;
      if (!space && !inWord) words += 1;
      inWord = !space;
    }
  }
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** The left margin: On This Page (headings already escaped by the writing) and Inside This Page. */
export function leftRailHtml(nav: SiteNav, address: string, html: string): string {
  const outline = outlineOf(html);
  const kids = nav.childrenOf(address);
  if (!outline.length && !kids.length)
    return '<aside class="rail rail-left" aria-hidden="true"></aside>';
  const toc = outline.length
    ? `<nav class="rail-block" aria-label="On this page"><p class="rail-head">On this page</p><ol class="toc-rail">${outline
        .map(
          (h, i) =>
            `<li class="lv${h.level}${i === 0 ? ' first' : ''}"><a href="#${h.id}">${h.text}</a></li>`,
        )
        .join('')}</ol></nav>`
    : '';
  const inside = kids.length
    ? `<nav class="rail-block" aria-label="Inside this page"><p class="rail-head">Inside this page</p><ul class="kids-rail">${kids
        .map((k) => `<li>${link(nav, k)}</li>`)
        .join('')}</ul></nav>`
    : '';
  return `<aside class="rail rail-left"><div class="rail-stick">${toc}${inside}</div></aside>`;
}

/** The right margin, from 1600 px: the pages of the current section. */
export function rightRailHtml(nav: SiteNav, address: string): string {
  const top = ancestorsOf(nav, address)[0] ?? nav.byAddress.get(address);
  const pages = top ? nav.childrenOf(top.address) : [];
  if (!top || !pages.length) return '<aside class="rail rail-right" aria-hidden="true"></aside>';
  const onPath = new Set([address, ...ancestorsOf(nav, address).map((a) => a.address)]);
  return `<aside class="rail rail-right"><div class="rail-stick"><nav class="rail-block" aria-label="In ${e(titleOf(top.title))}"><p class="rail-head">In ${e(titleOf(top.title))}</p><ul class="section-rail">${pages
    .map(
      (pg) =>
        `<li${onPath.has(pg.address) ? ' class="here"' : ''}>${link(nav, pg, '', pg.address === address ? ' aria-current="page"' : '')}</li>`,
    )
    .join(
      '',
    )}</ul><a class="rail-all" href="${e(nav.pathOf(top.address))}">All of ${e(titleOf(top.title))} →</a></nav></div></aside>`;
}

// A contents row: its number, its title, and for a page its first words and when it was saved.
function contentsRow(nav: SiteNav, entry: SiteTreeEntry, full: boolean): string {
  const n = nav.numberOf.get(entry.address)!;
  const sub = n.split('.').length > 2;
  const blurb =
    full && !sub && entry.description ? `<p class="c-blurb">${e(entry.description)}</p>` : '';
  const when =
    full && entry.savedAt ? `<span class="c-when">${e(shortDate(entry.savedAt))}</span>` : '';
  return `<li class="c-row${sub ? ' c-sub' : ''}"><a href="${e(nav.pathOf(entry.address))}"><span class="c-num">${e(n)}</span><span class="c-title">${glyphHtml(entry.icon, nav.artOf)}${e(titleOf(entry.title))}</span>${when}</a>${blurb}</li>`;
}

// A page's pages and theirs, depth first, two levels below it.
function rowsUnder(nav: SiteNav, address: string, full: boolean, depth = 0): string {
  return nav
    .childrenOf(address)
    .map(
      (k) =>
        contentsRow(nav, k, full) + (depth < 1 ? rowsUnder(nav, k.address, full, depth + 1) : ''),
    )
    .join('');
}

/** The foot of a page with subpages: a section's numbered contents, or a deeper page's cards. */
export function insideHtml(nav: SiteNav, page: SiteTreeEntry): string {
  const kids = nav.childrenOf(page.address);
  if (!kids.length) return '';
  const title = e(titleOf(page.title));
  const count = kids.length === 1 ? 'One page goes deeper.' : `${kids.length} pages go deeper.`;
  if (page.parent === null)
    return `<section class="inside" aria-labelledby="inside-head"><h2 id="inside-head" class="foot-head">Inside ${title}</h2><p class="foot-sub">${count}</p><ol class="contents">${rowsUnder(nav, page.address, true)}</ol></section>`;
  return `<section class="inside" aria-labelledby="inside-head"><h2 id="inside-head" class="foot-head">Inside ${title}</h2><p class="foot-sub">${count}</p><div class="cards">${kids
    .map(
      (k, i) =>
        `<a class="card" href="${e(nav.pathOf(k.address))}"><span class="card-band b${i % 3}" aria-hidden="true"></span><span class="card-body"><span class="card-title">${glyphHtml(k.icon, nav.artOf)}${e(titleOf(k.title))}</span>${k.description ? `<span class="card-blurb">${e(k.description)}</span>` : ''}</span></a>`,
    )
    .join('')}</div></section>`;
}

/** Elsewhere in the parent: the page's siblings. */
export function elsewhereHtml(nav: SiteNav, page: SiteTreeEntry): string {
  if (page.parent === null) return '';
  const parent = nav.byAddress.get(page.parent);
  const siblings = nav.childrenOf(page.parent).filter((s) => s.address !== page.address);
  if (!parent || !siblings.length) return '';
  return `<nav class="elsewhere" aria-label="Elsewhere in ${e(titleOf(parent.title))}"><span class="elsewhere-head">Elsewhere in ${e(titleOf(parent.title))}</span>${siblings
    .map((s) => link(nav, s))
    .join('')}</nav>`;
}

/** The front page's Contents: every section numbered, each page and subpage under it. */
export function contentsHtml(nav: SiteNav): string {
  const sections = sectionsOf(nav);
  if (!sections.length) return '';
  return `<section id="contents" class="home-block" aria-labelledby="contents-head"><h2 id="contents-head" class="block-head">Contents</h2><div class="chapters">${sections
    .map(
      (s) =>
        `<div class="chapter"><a class="chapter-head" href="${e(nav.pathOf(s.address))}"><span class="chapter-num">${e(nav.numberOf.get(s.address)!)}</span><span class="chapter-title">${e(titleOf(s.title))}</span></a>${
          nav.childrenOf(s.address).length
            ? `<ol class="contents">${rowsUnder(nav, s.address, false)}</ol>`
            : ''
        }</div>`,
    )
    .join('')}</div></section>`;
}

/** The front page's Recently Updated: the pages saved last, with where they sit. */
export function recentHtml(nav: SiteNav): string {
  const recent = nav.tree
    .filter((t) => t.address !== nav.front && t.savedAt)
    .sort((a, b) => b.savedAt! - a.savedAt!)
    .slice(0, RECENT_PAGES);
  if (!recent.length) return '';
  return `<section class="home-block" aria-labelledby="recent-head"><h2 id="recent-head" class="block-head">Recently updated</h2><div class="cards">${recent
    .map((r) => {
      const where = ancestorsOf(nav, r.address)
        .map((a) => titleOf(a.title))
        .join(' › ');
      return `<a class="card" href="${e(nav.pathOf(r.address))}"><span class="card-body">${where ? `<span class="card-where">${e(where)}</span>` : ''}<span class="card-title">${glyphHtml(r.icon, nav.artOf)}${e(titleOf(r.title))}</span><span class="card-when">${e(shortDate(r.savedAt!))}</span></span></a>`;
    })
    .join('')}</div></section>`;
}

/** The footer's index: each section and its first pages. */
export function footerIndexHtml(nav: SiteNav): string {
  const sections = sectionsOf(nav);
  if (!sections.length) return '';
  return `<nav class="index" aria-label="Every section">${sections
    .map((s) => {
      const pages = nav.childrenOf(s.address);
      const more =
        pages.length > FOOTER_PAGES
          ? `<li><a class="index-more" href="${e(nav.pathOf(s.address))}">All ${pages.length} pages →</a></li>`
          : '';
      return `<div class="index-col">${link(nav, s, 'index-head')}${
        pages.length
          ? `<ul>${pages
              .slice(0, FOOTER_PAGES)
              .map((pg) => `<li>${link(nav, pg)}</li>`)
              .join('')}${more}</ul>`
          : ''
      }</div>`;
    })
    .join('')}</nav>`;
}
