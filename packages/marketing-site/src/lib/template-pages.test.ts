import { describe, expect, it } from 'vitest';
import {
  fitDescription,
  relatedTemplates,
  resolveCssVars,
  standaloneSvg,
  svgAspect,
  svgDataUri,
  templateGroups,
  templatePageDescription,
  templatePageOf,
  templatePages,
  templatePageTitle,
  templateComparison,
  templatePath,
  templatePreviewPath,
  templateSitemap,
  templatesHubTitle,
  type TemplatePage,
} from './template-pages';

type Item = { kind: string; title: string; description: string; cats: string[] };
const item = (kind: string, cats: string[]): Item => ({
  kind,
  title: kind.toUpperCase(),
  description: `The ${kind} line.`,
  cats,
});
const ITEMS: Item[] = [
  item('a', ['flow']),
  item('b', ['flow', 'team']),
  item('c', ['team']),
  item('d', ['team', 'flow']),
  item('e', ['solo']),
  item('a', ['flow']),
];
const words = (kind: string) => ({
  useFor: `For the ${kind} job, when it comes up.`,
  usedBy: `People who do ${kind}.`,
});
const COPY = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((k) => [k, words(k)]));
const read = (t: Item) => ({
  kind: t.kind,
  title: t.title,
  line: t.description,
  categories: t.cats.map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1) })),
});
const PAGES = templatePages(ITEMS, read, COPY);
const page = (kind: string) => templatePageOf(PAGES, kind)!;

describe('templatePages', () => {
  it('keeps the order given, once each, with its copy', () => {
    expect(PAGES.map((p) => p.kind)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(page('b').copy).toEqual(words('b'));
  });

  it('groups by first category in the order asked for, the rest after, each run as given', () => {
    const ordered = templatePages(ITEMS, read, COPY, ['team', 'flow']);
    expect(ordered.map((p) => p.kind)).toEqual(['c', 'd', 'a', 'b', 'e']);
  });

  it('fails the build for a template with no copy', () => {
    expect(() => templatePages([item('z', ['flow'])], read, COPY)).toThrow(/"z" has no copy/);
  });

  it('finds no page for a kind it does not list', () => {
    expect(templatePageOf(PAGES, 'nope')).toBeNull();
  });
});

describe('paths', () => {
  it('puts each page and its picture under /templates', () => {
    expect(templatePath('mind map')).toBe('/templates/mind%20map');
    expect(templatePreviewPath('flowchart')).toBe('/templates/flowchart/preview.svg');
  });
});

describe('relatedTemplates', () => {
  it('leads with its first category, then the categories it shares, never itself', () => {
    expect(relatedTemplates(page('b'), PAGES).map((p) => p.kind)).toEqual(['a', 'c', 'd', 'e']);
    expect(relatedTemplates(page('c'), PAGES).map((p) => p.kind)).toEqual(['d', 'b', 'a', 'e']);
  });

  it('fills a category of one from the rest, up to the most asked for', () => {
    expect(relatedTemplates(page('e'), PAGES, 2).map((p) => p.kind)).toEqual(['a', 'b']);
  });

  it('fills past its categories from its own family first: kinds named alike', () => {
    const fam = (kind: string, cat: string): TemplatePage => ({
      ...page('a'),
      kind,
      categories: [{ id: cat, label: cat }],
    });
    const pages = [
      fam('model-key', 'print'),
      fam('wire-ride', 'travel'),
      fam('wire-shop', 'shop'),
      fam('solo', 'x'),
    ];
    expect(relatedTemplates(pages[1]!, pages).map((p) => p.kind)).toEqual([
      'wire-shop',
      'model-key',
      'solo',
    ]);
    expect(relatedTemplates(pages[3]!, pages).map((p) => p.kind)).toEqual([
      'model-key',
      'wire-ride',
      'wire-shop',
    ]);
  });
});

describe('templateGroups', () => {
  it('lists each template once, under its first category, categories in the order they come', () => {
    expect(
      templateGroups(PAGES).map((g) => [g.category.id, g.templates.map((t) => t.kind)]),
    ).toEqual([
      ['flow', ['a', 'b']],
      ['team', ['c', 'd']],
      ['solo', ['e']],
    ]);
  });

  it('leaves out a page with no category', () => {
    const loose: TemplatePage = { ...page('a'), kind: 'loose', categories: [] };
    expect(templateGroups([loose])).toEqual([]);
  });
});

describe('metadata words', () => {
  it('titles a page by what people search for, then the product', () => {
    expect(templatePageTitle(page('a'), 'livething')).toBe('Free A Template | livething');
    expect(templatesHubTitle('diagram', 'livething')).toBe('Free Diagram Templates | livething');
  });

  it('describes a page by its line, then who uses it', () => {
    expect(templatePageDescription(page('a'))).toBe('The a line. People who do a.');
  });

  it('drops who uses it when both are too long, and cuts a long line at a whole word', () => {
    const long: TemplatePage = {
      ...page('a'),
      copy: { ...page('a').copy, usedBy: 'x'.repeat(200) },
    };
    expect(templatePageDescription(long)).toBe('The a line.');
    const out = fitDescription(`${'word '.repeat(50)}end`);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('word…')).toBe(true);
    expect(fitDescription('x'.repeat(200)).length).toBe(160);
    const sentences = `${'First sentence that is long enough to count. '.repeat(3)}Then one more that runs past the end of the room.`;
    expect(fitDescription(sentences)).toBe(
      'First sentence that is long enough to count. '.repeat(3).trim(),
    );
  });
});

describe('templateComparison', () => {
  const ALTS = [{ slug: 'miro', name: 'Miro' }];
  it('links the comparison its first category names, if the product has that page', () => {
    expect(templateComparison(page('a'), { flow: 'miro' }, ALTS)).toEqual({
      href: '/alternatives/miro',
      name: 'Miro',
    });
    expect(templateComparison(page('a'), { flow: 'gone' }, ALTS)).toBeNull();
    expect(templateComparison(page('c'), { flow: 'miro' }, ALTS)).toBeNull();
  });
});

describe('templateSitemap', () => {
  it('lists the hub and every page on the origin', () => {
    const when = new Date('2026-12-03');
    const entries = templateSitemap('https://www.example.test', PAGES, when);
    expect(entries[0]).toEqual({
      url: 'https://www.example.test/templates',
      lastModified: when,
      changeFrequency: 'weekly',
      priority: 0.8,
    });
    expect(entries.slice(1).map((e) => e.url)).toEqual(
      PAGES.map((p) => `https://www.example.test/templates/${p.kind}`),
    );
  });
});

describe('SVG files', () => {
  it('gives a preview its namespace once, and refuses anything but an <svg>', () => {
    const svg = standaloneSvg('<svg viewBox="0 0 80 50"><rect/></svg>');
    expect(svg).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 50"><rect/></svg>');
    expect(standaloneSvg(svg)).toBe(svg);
    expect(() => standaloneSvg('<div/>')).toThrow();
  });

  it('reads its aspect from the viewBox, then its size, else a gallery tile', () => {
    expect(svgAspect('<svg viewBox="0 0 80 50">')).toBe(1.6);
    expect(svgAspect('<svg width="30" height="60">')).toBe(0.5);
    expect(svgAspect('<svg>')).toBe(1.6);
  });

  it('encodes it as a data URI', () => {
    expect(svgDataUri('<svg/>')).toBe('data:image/svg+xml,%3Csvg%2F%3E');
  });
});

describe('resolveCssVars', () => {
  it('writes in each theme colour, else its own fallback, and leaves the rest alone', () => {
    const svg =
      '<svg><path style="fill:var(--color-brand-50);stroke:var( --line , #ccc )" fill="#fff"/></svg>';
    expect(resolveCssVars(svg, { 'color-brand-50': '#fff1f2' })).toBe(
      '<svg><path style="fill:#fff1f2;stroke:#ccc" fill="#fff"/></svg>',
    );
    expect(resolveCssVars('<svg/>')).toBe('<svg/>');
  });

  it('throws on a variable nothing resolves, so a build cannot ship it painted black', () => {
    expect(() => resolveCssVars('<path fill="var(--color-brand-300)"/>', {})).toThrow(
      /var\(--color-brand-300\)/,
    );
  });
});
