// The ways around a public site (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P41): the
// masthead's sections and menus, the margins, the foot's subpages and siblings, the front page's Contents and Recently
// Updated, and the footer's index, all from the tree and with no script.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { DEFAULT_KNOWLEDGE_STYLE } from '@liveknowledge/document';
import { siteLook } from './publish-site-css';
import { renderSitePage, renderSiteSearch, type SitePage, type SiteView } from './publish-site';
import {
  MASTHEAD_SECTIONS,
  MENU_PAGES,
  MENU_SUBPAGES,
  outlineOf,
  readingMinutes,
  siteNav,
} from './publish-site-nav';
import type { SiteTreeEntry } from './publish-site-tree';

const day = (d: number) => Date.UTC(2026, 11, d);
const tree: SiteTreeEntry[] = [
  {
    address: 'welcome',
    title: 'Welcome',
    icon: null,
    parent: null,
    description: 'Hi',
    savedAt: day(1),
  },
  {
    address: 'eng',
    title: 'Engineering',
    icon: null,
    parent: null,
    description: 'How we build',
    savedAt: day(2),
  },
  {
    address: 'review',
    title: 'Code Review',
    icon: null,
    parent: 'eng',
    description: 'What to look for',
    savedAt: day(3),
  },
  {
    address: 'release',
    title: 'Release <Process>',
    icon: '🚀',
    parent: 'eng',
    description: 'Ship it',
    savedAt: day(5),
  },
  {
    address: 'hotfix',
    title: 'Hotfixes',
    icon: null,
    parent: 'release',
    description: 'Fast',
    savedAt: day(4),
  },
  {
    address: 'flags',
    title: 'Feature Flags',
    icon: null,
    parent: 'release',
    description: 'Dark',
    savedAt: day(2),
  },
  {
    address: 'people',
    title: 'People',
    icon: null,
    parent: null,
    description: '',
    savedAt: day(1),
  },
];

const view = (over: Partial<SiteView> = {}): SiteView => ({
  origin: 'https://www.liveknowledge.app',
  address: 'acme',
  name: 'Acme',
  noindex: false,
  look: siteLook(DEFAULT_KNOWLEDGE_STYLE),
  tree,
  ...over,
});

const page = (over: Partial<SitePage> = {}): SitePage => ({
  address: 'release',
  title: 'Release <Process>',
  icon: '🚀',
  html: '<p>One two three</p><h2 id="train">The train</h2><p>x</p><h3 id="cut">Cut &amp; ship</h3>',
  description: 'Ship it',
  savedAt: day(5),
  writers: [],
  ...over,
});

const between = (html: string, from: string, to: string) => {
  const at = html.indexOf(from);
  return at < 0 ? '' : html.slice(at, html.indexOf(to, at));
};

describe('the tree read once', () => {
  it('numbers the sections, their pages and subpages, and skips a front page with none of its own', () => {
    const nav = siteNav(tree, (a) => `/kb/acme/${a}`);
    expect(nav.numberOf.get('welcome')).toBeUndefined();
    expect(nav.numberOf.get('eng')).toBe('1');
    expect(nav.numberOf.get('release')).toBe('1.2');
    expect(nav.numberOf.get('flags')).toBe('1.2.2');
    expect(nav.numberOf.get('people')).toBe('2');
  });

  it('reads the headings of the drawn writing, and the minutes it takes', () => {
    expect(outlineOf(page().html)).toEqual([
      { id: 'train', text: 'The train', level: 2 },
      { id: 'cut', text: 'Cut &amp; ship', level: 3 },
    ]);
    expect(outlineOf('<h2>No id</h2><h4 id="x">Deep</h4>')).toEqual([]);
    expect(outlineOf('<h2 id="e"><br></h2><h3 id="k">Kept</h3><h2 id="o">Open')).toEqual([
      { id: 'k', text: 'Kept', level: 3 },
    ]);
    // A tag nested to survive one pass of stripping leaves no `<` behind.
    expect(outlineOf('<h2 id="n">a<scr<script>ipt>b</h2>')).toEqual([
      { id: 'n', text: 'aiptb', level: 2 },
    ]);
    expect(outlineOf('<h2 id="m"><scr<b>ipt>alert(1)</h2>')[0]!.text).not.toMatch(/[<>]/);
    expect(readingMinutes('<p>word</p>')).toBe(1);
    expect(readingMinutes(`<p>${'word '.repeat(1000)}</p>`)).toBe(5);
  });
});

describe('the masthead', () => {
  it('draws each section but the front page as a tab, the current one marked, with its menu', () => {
    const html = renderSitePage(view(), page());
    const tabs = between(html, '<nav class="sections"', '<form');
    expect(tabs).not.toContain('>Welcome<');
    expect(tabs).toContain(
      '<li class="tab here"><a class="tab-link" href="/kb/acme/eng" aria-current="true">Engineering</a>',
    );
    expect(tabs).toContain(
      '<a class="menu-page" href="/kb/acme/release">Release &lt;Process&gt;</a><ul><li><a href="/kb/acme/hotfix">Hotfixes</a>',
    );
    expect(tabs).toContain('All of Engineering →');
    // People has no pages, so no menu.
    expect(tabs).toContain(
      '<li class="tab"><a class="tab-link" href="/kb/acme/people">People</a></li>',
    );
  });

  it('keeps six tabs and moves the rest under More, and caps each menu', () => {
    const many: SiteTreeEntry[] = [{ address: 'home', title: 'Home', icon: null, parent: null }];
    for (let s = 0; s < MASTHEAD_SECTIONS + 2; s++) {
      many.push({ address: `s${s}`, title: `S${s}`, icon: null, parent: null });
      for (let p = 0; p < MENU_PAGES + 2; p++) {
        many.push({ address: `s${s}p${p}`, title: `P${p}`, icon: null, parent: `s${s}` });
        for (let k = 0; k < MENU_SUBPAGES + 2; k++)
          many.push({
            address: `s${s}p${p}k${k}`,
            title: `K${k}`,
            icon: null,
            parent: `s${s}p${p}`,
          });
      }
    }
    const html = renderSitePage(
      view({ tree: many }),
      page({ address: 's0p0', title: 'P0', icon: null }),
    );
    const tabs = between(html, '<nav class="sections"', '<form');
    expect(tabs.match(/<li class="tab[^"]*">/g)).toHaveLength(MASTHEAD_SECTIONS + 1);
    expect(tabs).toContain('href="/kb/acme#contents">More</a>');
    const first = between(tabs, '<div class="menu">', '</div>');
    expect(first.match(/class="menu-page"/g)).toHaveLength(MENU_PAGES);
    expect(between(first, '<ul><li>', '</ul>').match(/<li>/g)).toHaveLength(MENU_SUBPAGES);
  });
});

describe('a page', () => {
  it('reads its path, byline and minutes, and keeps its margins', () => {
    const html = renderSitePage(view(), page());
    expect(html).toContain(
      '<nav class="path" aria-label="Breadcrumb"><ol><li><a href="/kb/acme/eng">Engineering</a></li></ol></nav>',
    );
    expect(html).toContain('Updated 5 December 2026');
    expect(html).toContain('1 min read · 2 subpages');
    const left = between(html, '<aside class="rail rail-left">', '</aside>');
    expect(left).toContain('<li class="lv2 first"><a href="#train">The train</a></li>');
    expect(left).toContain('<li class="lv3"><a href="#cut">Cut &amp; ship</a></li>');
    expect(left).toContain('<a href="/kb/acme/hotfix">Hotfixes</a>');
    const right = between(html, '<aside class="rail rail-right">', '</aside>');
    expect(right).toContain('<p class="rail-head">In Engineering</p>');
    expect(right).toContain('<li class="here"><a href="/kb/acme/release" aria-current="page">');
  });

  it('lists a deeper page’s subpages as cards, then its siblings and Previous and Next', () => {
    const html = renderSitePage(view(), page());
    const inside = between(html, '<section class="inside"', '</section>');
    expect(inside).toContain('Inside Release &lt;Process&gt;');
    expect(inside).toContain('2 pages go deeper.');
    expect(inside).toContain(
      '<span class="card-title">Hotfixes</span><span class="card-blurb">Fast</span>',
    );
    expect(html).toContain(
      '<span class="elsewhere-head">Elsewhere in Engineering</span><a href="/kb/acme/review">Code Review</a></nav>',
    );
    expect(html).toContain('rel="prev" href="/kb/acme/review"');
    expect(html).toContain('rel="next" href="/kb/acme/hotfix"');
  });

  it('lists a section’s pages as numbered contents with their first words and dates', () => {
    const html = renderSitePage(
      view(),
      page({ address: 'eng', title: 'Engineering', icon: null, html: '<p>x</p>' }),
    );
    const inside = between(html, '<section class="inside"', '</section>');
    expect(inside).toContain(
      '<span class="c-num">1.2</span><span class="c-title"><span class="glyph" aria-hidden="true">🚀</span>Release &lt;Process&gt;</span><span class="c-when">5 Dec</span>',
    );
    expect(inside).toContain('<p class="c-blurb">Ship it</p>');
    expect(inside).toContain(
      '<li class="c-row c-sub"><a href="/kb/acme/flags"><span class="c-num">1.2.2</span>',
    );
    expect(html).not.toContain('class="elsewhere"');
  });

  it('draws empty margins and no foot lists for a page alone', () => {
    const alone = [{ address: 'only', title: 'Only', icon: null, parent: null }];
    const html = renderSitePage(
      view({ tree: alone }),
      page({ address: 'only', title: 'Only', html: '<p>x</p>' }),
    );
    expect(html).not.toContain('<nav class="sections"');
    expect(html).not.toContain('class="inside"');
    expect(html).not.toContain('class="pager"');
    expect(html).not.toContain('<nav class="index"');
  });

  it('keeps On This Page for a page with headings and no subpages, under a cover', () => {
    const cover = '<div class="cover"></div>';
    const html = renderSitePage(
      view(),
      page({ address: 'hotfix', title: 'Hotfixes', html: '<h2 id="a">A</h2>', cover }),
    );
    const rail = between(html, '<aside class="rail rail-left">', '</aside>');
    expect(rail).toContain('aria-label="On this page"');
    expect(rail).not.toContain('Inside this page');
    expect(html).toContain('<div class="layout over-cover"><aside');
    const front = renderSitePage(view(), page({ address: 'welcome', html: '<p>Hi</p>', cover }));
    expect(front).toContain(`${cover}<div class="layout over-cover"><article class="sheet home">`);
  });
});

describe('the front page', () => {
  it('is the home: the name over the title, a large search, Contents and Recently Updated', () => {
    const html = renderSitePage(
      view(),
      page({ address: 'welcome', title: 'Welcome', icon: null, html: '<p>Hi</p>' }),
    );
    expect(html).toContain(
      '<article class="sheet home"><p class="eyebrow">Acme</p><h1>Welcome</h1>',
    );
    expect(html).toContain('placeholder="Search 7 pages"');
    expect(html).not.toContain('class="rail rail-left"');
    const contents = between(html, '<section id="contents"', '</section>');
    expect(contents).toContain(
      '<span class="chapter-num">1</span><span class="chapter-title">Engineering</span>',
    );
    expect(contents).toContain('<span class="c-num">1.2.1</span>');
    expect(contents).not.toContain('c-blurb');
    const recent = between(html, 'aria-labelledby="recent-head"', '</section>');
    expect(recent.indexOf('Release &lt;Process&gt;')).toBeLessThan(recent.indexOf('Hotfixes'));
    expect(recent).toContain(
      '<span class="card-where">Engineering › Release &lt;Process&gt;</span>',
    );
    expect(recent.match(/class="card"/g)).toHaveLength(3);
    const top = renderSitePage(
      view({ tree: tree.map((t) => (t.address === 'eng' ? { ...t, savedAt: day(9) } : t)) }),
      page({ address: 'welcome', html: '<p>Hi</p>' }),
    );
    expect(between(top, 'aria-labelledby="recent-head"', '</section>')).toContain(
      '<span class="card-body"><span class="card-title">Engineering</span>',
    );
  });

  it('closes every page with the index of sections', () => {
    const html = renderSitePage(view(), page());
    const index = between(html, '<nav class="index"', '</nav>');
    expect(index).toContain(
      '<a class="index-head" href="/kb/acme/eng">Engineering</a><ul><li><a href="/kb/acme/review">Code Review</a></li>',
    );
  });
});

describe('search', () => {
  it('names where each result sits', () => {
    const html = renderSiteSearch(view(), 'ship', [
      { address: 'hotfix', title: 'Hotfixes', snippet: 'a \u0002ship\u0003' },
    ]);
    expect(html).toContain('One page matches “ship”');
    expect(html).toContain(
      '<span class="r-where">Engineering › Release &lt;Process&gt;</span><span class="r-title">Hotfixes</span><span class="r-snippet">a <mark>ship</mark></span>',
    );
  });
});

describe('cost', () => {
  it('draws a 500 page site within budget', () => {
    const big: SiteTreeEntry[] = [];
    for (let i = 0; i < 500; i++)
      big.push({
        address: `p${i}`,
        title: `Page ${i}`,
        icon: null,
        parent: i === 0 || i % 25 === 1 ? null : `p${i - (i % 25) + 1}`,
        description: 'words',
        savedAt: i,
      });
    let html = '';
    const took = cpuMsOf(() => {
      html = renderSitePage(
        view({ tree: big }),
        page({ address: 'p0', title: 'Page 0', html: '<p>x</p>' }),
      );
    });
    expect(took).toBeLessThan(cpuBudgetMs(250));
    expect(html.length).toBeLessThan(400_000);
  });
});
