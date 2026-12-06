// The public page's layout (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P16, P39, P40):
// the phone drawer's rows with the fold inside the row, the Previous and Next cards, the badge with its mark, and never
// a script. The masthead, margins and foot are publish-site-nav.test.ts (P41).
import { describe, expect, it } from 'vitest';
import { DEFAULT_KNOWLEDGE_STYLE } from '@liveknowledge/document';
import { siteCss, siteLook } from './publish-site-css';
import { renderSitePage, renderSiteSearch, type SitePage, type SiteView } from './publish-site';
import { liveknowledgeMarkSvg } from './publish-site-icons';

const view = (over: Partial<SiteView> = {}): SiteView => ({
  origin: 'https://www.liveknowledge.app',
  address: 'acme',
  name: 'acme <Help>',
  noindex: false,
  look: siteLook(DEFAULT_KNOWLEDGE_STYLE),
  tree: [
    { address: 'welcome', title: 'Welcome', icon: '👋', parent: null },
    { address: 'start', title: 'Getting Started', icon: null, parent: null },
    { address: 'install', title: 'Install', icon: null, parent: 'start' },
    { address: 'deeper', title: 'Going Deeper', icon: '🧭', parent: 'start' },
    { address: 'api', title: 'API', icon: null, parent: 'deeper' },
    { address: 'guides', title: 'Guides', icon: null, parent: null },
    { address: 'release', title: 'Release', icon: null, parent: 'guides' },
  ],
  ...over,
});

const page = (over: Partial<SitePage> = {}): SitePage => ({
  address: 'deeper',
  title: 'Going Deeper',
  icon: '🧭',
  html: '<p>Hello</p>',
  description: 'Hello',
  savedAt: Date.UTC(2026, 11, 3),
  writers: [],
  ...over,
});

const sideOf = (html: string) =>
  html.slice(
    html.indexOf('<nav class="side"'),
    html.indexOf('</nav>', html.indexOf('<nav class="side"')),
  );

describe('the drawer', () => {
  it('draws each page as one row, indented by its level', () => {
    const side = sideOf(renderSitePage(view(), page()));
    expect(side).toContain(
      '<li><a class="row" style="--level:1" href="/kb/acme"><span class="fold" aria-hidden="true"></span><span class="label"><span class="glyph" aria-hidden="true">👋</span><span class="text">Welcome</span></span></a></li>',
    );
    expect(side).toContain('style="--level:2" href="/kb/acme/install"');
    expect(side).toContain('<summary class="row current" style="--level:2">');
    expect(side).toContain('style="--level:3" href="/kb/acme/api"');
  });

  it('keeps the fold and its chevron inside the row, before the link', () => {
    const side = sideOf(renderSitePage(view(), page()));
    const rows = side.match(/<summary class="row[^"]*"[^>]*>.*?<\/summary>/g) ?? [];
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row).toMatch(
        /^<summary class="row[^"]*" style="--level:\d"><span class="fold" aria-hidden="true"><svg class="chevron"[^>]*>.*?<\/svg><\/span><a class="label" href="[^"]+"[^>]*>.*<\/a><\/summary>$/,
      );
    }
  });

  it('opens the folds on the way to the current page, and only those', () => {
    const side = sideOf(renderSitePage(view(), page({ address: 'api', title: 'API', icon: null })));
    expect(side.match(/<details open>/g)).toHaveLength(2);
    expect(side).toContain('<details><summary class="row" style="--level:1"><span class="fold"');
    expect(side).toContain('href="/kb/acme/api" aria-current="page"');
    expect(side).toContain('<a class="row current" style="--level:3"');
    expect(side.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('keeps an empty icon box only beside siblings with icons', () => {
    const side = sideOf(renderSitePage(view(), page()));
    // Getting Started sits beside Welcome's icon; Install beside Going Deeper's; Release has no sibling with one.
    expect(side).toContain(
      '<span class="glyph" aria-hidden="true"></span><span class="text">Getting Started</span>',
    );
    expect(side).toContain(
      '<span class="glyph" aria-hidden="true"></span><span class="text">Install</span>',
    );
    expect(side).toContain('<span class="label"><span class="text">Release</span>');
  });

  it('marks no page on the search page, and escapes every title and icon', () => {
    const search = renderSiteSearch(
      view({ tree: [{ address: 'x', title: '<b>', icon: '"><i>', parent: null }] }),
      'a',
      [],
    );
    expect(search).not.toContain('aria-current');
    expect(search).toContain('&lt;b&gt;');
    expect(search).toContain('&quot;&gt;&lt;i&gt;');
    expect(search).not.toContain('<b>');
  });
});

describe('the head, the cards and the badge', () => {
  it('draws the name beside its initial, the search with its magnifier, and the Contents drawer', () => {
    const html = renderSitePage(view(), page());
    expect(html).toContain(
      '<span class="brand-mark" aria-hidden="true">A</span><span class="brand-name">acme &lt;Help&gt;</span>',
    );
    expect(html).toContain('<svg class="search-icon"');
    expect(html).toContain(
      '<label for="pages-toggle" class="pages-button"><svg class="pages-icon"',
    );
    expect(html).toContain('<label for="pages-toggle" class="scrim" aria-hidden="true"></label>');
    // The skip link first, the checkbox before every part that follows its state.
    expect(html.indexOf('class="skip"')).toBeLessThan(html.indexOf('id="pages-toggle"'));
    expect(html.indexOf('id="pages-toggle"')).toBeLessThan(html.indexOf('<nav class="side"'));
    expect(renderSitePage(view({ name: '  ' }), page())).toContain(
      '<span class="brand-mark" aria-hidden="true"></span>',
    );
  });

  it('draws Previous and Next as cards with their direction, icon and title', () => {
    const html = renderSitePage(view(), page());
    expect(html).toContain(
      '<a class="pager-card previous" rel="prev" href="/kb/acme/install"><span class="way"><svg class="arrow"',
    );
    expect(html).toContain(
      'Previous</span><span class="to"><span class="text">Install</span></span></a>',
    );
    expect(html).toContain(
      '<a class="pager-card next" rel="next" href="/kb/acme/api"><span class="way">Next<svg class="arrow"',
    );
    // The front page is the home: Contents takes the pager's place.
    const front = renderSitePage(view(), page({ address: 'welcome', title: 'Welcome' }));
    expect(front).not.toContain('class="pager"');
    const last = renderSitePage(view(), page({ address: 'release', title: 'Release' }));
    expect(last).toContain('<span class="to"><span class="text">Guides</span></span>');
    expect(last).not.toContain('pager-card next');
  });

  it('closes with the badge and the liveknowledge mark', () => {
    const html = renderSitePage(view(), page());
    expect(html).toContain(
      `<div class="foot-badge"><a class="badge" href="https://www.liveknowledge.app" rel="noopener">${liveknowledgeMarkSvg()}<span>Published with <strong>liveknowledge</strong></span></a></div></footer>`,
    );
    expect(liveknowledgeMarkSvg()).toMatch(
      /^<svg class="badge-mark" width="18" height="18" aria-hidden="true"/,
    );
    expect(liveknowledgeMarkSvg()).toContain('id="lk-');
    expect(liveknowledgeMarkSvg()).toBe(liveknowledgeMarkSvg());
  });

  it('sends no script and loads nothing but the fonts', () => {
    for (const html of [renderSitePage(view(), page()), renderSiteSearch(view(), 'a', [])]) {
      expect(html).not.toMatch(/<script|javascript:|\son[a-z]+=/i);
      // Off the site: the fonts, the canonical address and the badge's link, nothing else.
      const external = (html.match(/(?:src|href)="(https?:\/\/[^/"]+)/g) ?? []).map((m) =>
        m.replace(/^(src|href)="/, ''),
      );
      expect(new Set(external)).toEqual(
        new Set([
          'https://fonts.gstatic.com',
          'https://fonts.googleapis.com',
          'https://www.liveknowledge.app',
        ]),
      );
    }
  });
});

describe('catalogue icons', () => {
  const artOf = (id: string) =>
    id === 'house'
      ? { markup: '<path d="M3 10l9-7 9 7"/>', colored: false }
      : id === 'brand'
        ? { markup: '<rect width="24" height="24" fill="#f00"/>', colored: true }
        : undefined;
  const iconView = (over: Partial<SiteView> = {}) =>
    view({
      iconArt: artOf,
      tree: [
        { address: 'home', title: 'Home', icon: 'i:house', parent: null },
        { address: 'brand', title: 'Brand', icon: 'i:brand', parent: 'home' },
        { address: 'lost', title: 'Lost', icon: 'i:gone', parent: null },
        { address: 'plain', title: 'Plain', icon: null, parent: null },
      ],
      ...over,
    });
  const LINE =
    '<svg class="art" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 10l9-7 9 7"/></svg>';

  it('draws a line icon as inline SVG in the row, the head and the cards', () => {
    const home = renderSitePage(
      iconView(),
      page({ address: 'home', title: 'Home', icon: 'i:house' }),
    );
    expect(sideOf(home)).toContain(
      `<span class="glyph" aria-hidden="true">${LINE}</span><span class="text">Home</span>`,
    );
    expect(home).toContain(`<p class="icon" aria-hidden="true">${LINE}</p><h1>Home</h1>`);
    const brand = renderSitePage(
      iconView(),
      page({ address: 'brand', title: 'Brand', icon: 'i:brand' }),
    );
    expect(brand).toContain(
      '<nav class="path" aria-label="Breadcrumb"><ol><li><a href="/kb/acme">Home</a></li></ol></nav>',
    );
    expect(brand).toContain(
      `<span class="to"><span class="glyph" aria-hidden="true">${LINE}</span><span class="text">Home</span></span>`,
    );
    // A coloured icon paints itself.
    expect(brand).toContain(
      '<p class="icon" aria-hidden="true"><svg class="art" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect',
    );
  });

  it('leaves out an id the art does not hold, and every catalogue icon without a resolver', () => {
    const html = renderSitePage(
      iconView(),
      page({ address: 'lost', title: 'Lost', icon: 'i:gone' }),
    );
    expect(html).not.toContain('<p class="icon"');
    expect(html).not.toContain('i:gone');
    // Lost keeps an empty box beside Home's icon.
    expect(sideOf(html)).toContain(
      '<span class="glyph" aria-hidden="true"></span><span class="text">Lost</span>',
    );
    const bare = renderSitePage(
      iconView({ iconArt: undefined }),
      page({ address: 'home', title: 'Home', icon: 'i:house' }),
    );
    expect(bare).not.toContain('<svg class="art"');
    expect(bare).not.toContain('i:house');
    expect(bare).not.toMatch(/<script|\son[a-z]+=/i);
  });
});

describe('the stylesheet', () => {
  it('draws the drawer, the fold and reduced motion from CSS alone', () => {
    const css = siteCss(siteLook(DEFAULT_KNOWLEDGE_STYLE));
    expect(css).toContain('.pages-toggle:checked~.side{transform:none;visibility:visible');
    expect(css).toContain('.pages-toggle:checked~.scrim{opacity:1;visibility:visible');
    expect(css).toContain('details[open]>summary .chevron{transform:rotate(90deg)}');
    expect(css).toContain('padding:0 6px 0 calc(8px + (var(--level,1) - 1) * 20px)');
    expect(css).toContain('@media (prefers-reduced-motion:reduce)');
    expect(css).not.toMatch(/url\(/);
  });
});
