// Template pages (each product's docs/specs/019-marketing/marketing-site.md "Template pages"): a hub at /templates and
// one page per listed template at /templates/<kind>, so a search for a template by its name ("retro board template")
// lands on a page about that template. The data half lives here, built once and fed each product's templates: the
// pages, their paths, related templates, their metadata words and their sitemap entries. The pages themselves are
// components/TemplatesHub.tsx and components/TemplatePage.tsx.

/** The words a template's page carries beyond its catalogue line, written for that template (the product's
 *  lib/template-copy.ts): never its name swapped into one sentence for all, which reads as a thin page. */
export type TemplatePageCopy = {
  /** What it is for: the job it does and when you reach for it. */
  useFor: string;
  /** Who uses it. */
  usedBy: string;
};

export type TemplateCategoryRef = { id: string; label: string };

export type TemplatePage = {
  kind: string;
  title: string;
  /** Its one line: the catalogue's description, the same the gallery card shows. */
  line: string;
  /** Its first category, then any it is cross-listed in. */
  categories: readonly TemplateCategoryRef[];
  copy: TemplatePageCopy;
};

export const TEMPLATES_PATH = '/templates';

/** A template's page. */
export const templatePath = (kind: string): `/${string}` =>
  `${TEMPLATES_PATH}/${encodeURIComponent(kind)}`;

/** A template's picture as a static file, written at build time by the product's preview.svg route. */
export const templatePreviewPath = (kind: string): `/${string}` =>
  `${templatePath(kind)}/preview.svg`;

/** A category's section on the hub. */
export const categoryAnchor = (id: string): string => `category-${id}`;

/**
 * The product's listed templates as pages, once each, grouped by their first category in `categoryOrder` (the
 * picker's) and otherwise in the order given. Every one needs its copy: a missing entry throws, so the build fails
 * rather than ship a page with nothing of its own to say.
 */
export function templatePages<T>(
  items: readonly T[],
  read: (item: T) => Omit<TemplatePage, 'copy'>,
  copy: Readonly<Record<string, TemplatePageCopy>>,
  categoryOrder: readonly string[] = [],
): TemplatePage[] {
  const seen = new Set<string>();
  const pages: TemplatePage[] = [];
  for (const item of items) {
    const page = read(item);
    if (seen.has(page.kind)) continue;
    seen.add(page.kind);
    const words = copy[page.kind];
    if (!words) throw new Error(`Template page "${page.kind}" has no copy (lib/template-copy.ts)`);
    pages.push({ ...page, copy: words });
  }
  const rank = (p: TemplatePage) => {
    const at = categoryOrder.indexOf(p.categories[0]?.id ?? '');
    return at === -1 ? categoryOrder.length : at;
  };
  // Array sort is stable, so each category keeps the order given.
  return pages.sort((a, b) => rank(a) - rank(b));
}

/** Where a page's comparison link goes: the alternatives page `byCategory` names for its first category, if the
 *  product has that page. */
export function templateComparison(
  page: TemplatePage,
  byCategory: Readonly<Record<string, string>>,
  alternatives: readonly { slug: string; name: string }[],
): { href: string; name: string } | null {
  const slug = byCategory[page.categories[0]?.id ?? ''];
  const found = slug ? alternatives.find((a) => a.slug === slug) : undefined;
  return found ? { href: `/alternatives/${found.slug}`, name: found.name } : null;
}

/** A page by its kind, or null for a kind with no page (hidden, a blank, or unknown): the route's 404. */
export function templatePageOf(pages: readonly TemplatePage[], kind: string): TemplatePage | null {
  return pages.find((p) => p.kind === kind) ?? null;
}

/**
 * Up to `max` templates to show beside one: its own first category first, then those sharing any category it is
 * listed in, then (for a category of one or two) the rest, each run in the pages' order, never itself.
 * Deterministic, so a build is the same every time.
 */
/** The word a kind's name starts with when it has more than one (`wireframe` of `wireframe-ride-app`), else null. */
const kindFamily = (kind: string): string | null =>
  kind.includes('-') ? kind.split('-')[0]! : null;

export function relatedTemplates(
  page: TemplatePage,
  pages: readonly TemplatePage[],
  max = 6,
): TemplatePage[] {
  const first = page.categories[0]?.id;
  const ids = new Set(page.categories.map((c) => c.id));
  const others = pages.filter((p) => p.kind !== page.kind);
  const sameFirst = others.filter((p) => p.categories[0]?.id === first);
  const shared = others.filter(
    (p) => !sameFirst.includes(p) && p.categories.some((c) => ids.has(c.id)),
  );
  const near = [...sameFirst, ...shared];
  // Past its categories, a template's own family first: kinds named alike (wireframe-ride-app, wireframe-travel-app)
  // are the same sort of thing, so a wireframe in a category of one is followed by wireframes, not by whatever the
  // catalogue lists first.
  const family = kindFamily(page.kind);
  const rest = others.filter((p) => !near.includes(p));
  const kin = family ? rest.filter((p) => kindFamily(p.kind) === family) : [];
  return [...near, ...kin, ...rest.filter((p) => !kin.includes(p))].slice(0, max);
}

export type TemplateGroup = { category: TemplateCategoryRef; templates: TemplatePage[] };

/** The hub's sections: each template under its first category only, the categories in the order they first come. */
export function templateGroups(pages: readonly TemplatePage[]): TemplateGroup[] {
  const groups = new Map<string, TemplateGroup>();
  for (const page of pages) {
    const category = page.categories[0];
    if (!category) continue;
    const group = groups.get(category.id) ?? { category, templates: [] };
    group.templates.push(page);
    groups.set(category.id, group);
  }
  return [...groups.values()];
}

/** The most a meta description shows in a search result before it is cut. */
export const META_DESCRIPTION_MAX = 160;

/** `text` as it is when it fits `max`; else cut after its last whole sentence that fits, or at the last whole word with an ellipsis. */
export function fitDescription(text: string, max = META_DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  // A whole sentence reads better than one cut short: end at the last full stop that keeps at least half the room.
  const sentence = clean.slice(0, max).lastIndexOf('. ');
  if (sentence >= max / 2) return clean.slice(0, sentence + 1);
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '')}…`;
}

/** A template page's title: what people search for, then the product. */
export const templatePageTitle = (page: TemplatePage, product: string): string =>
  `Free ${page.title} Template | ${product}`;

/** A template page's description: its line, then who uses it when both fit, else its line alone, fitted. */
export function templatePageDescription(page: TemplatePage): string {
  const both = `${page.line} ${page.copy.usedBy}`;
  return fitDescription(both.length <= META_DESCRIPTION_MAX ? both : page.line);
}

/** The hub's title, `noun` the product's own word for what it makes ("diagram"). */
export const templatesHubTitle = (noun: string, product: string): string =>
  `Free ${noun[0]!.toUpperCase()}${noun.slice(1)} Templates | ${product}`;

export type TemplateSitemapEntry = {
  url: string;
  lastModified: Date;
  changeFrequency: 'weekly' | 'monthly';
  priority: number;
};

/** The hub and every template page for the product's sitemap, from the same list the routes read. */
export function templateSitemap(
  base: string,
  pages: readonly TemplatePage[],
  lastModified: Date,
): TemplateSitemapEntry[] {
  return [
    { url: `${base}${TEMPLATES_PATH}`, lastModified, changeFrequency: 'weekly', priority: 0.8 },
    ...pages.map((p) => ({
      url: `${base}${templatePath(p.kind)}`,
      lastModified,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** A preview's markup (renderToStaticMarkup of the product's preview) as a file of its own: an <svg> a browser shows
 *  from an <img> and next/og's renderer reads, so it needs its namespace. */
export function standaloneSvg(markup: string): string {
  const svg = markup.trim();
  if (!svg.startsWith('<svg')) throw new Error('A template preview must render one <svg>');
  return svg.includes('xmlns=') ? svg : svg.replace('<svg', `<svg xmlns="${SVG_NS}"`);
}

/** A theme's colours by custom property name without its dashes (`color-brand-50`), for `resolveCssVars`. */
export type PreviewColours = Readonly<Record<string, string>>;

/**
 * `svg` with every `var(--name)` written in as its colour, or its own fallback (`var(--name, #fff)`). A preview drawn in
 * a page takes its theme from the page's stylesheet; written out as a file (an <img>'s preview.svg, the social card's
 * picture) it has none, and an unresolved variable paints black. One left unresolved throws, so a build fails rather
 * than ship one.
 */
export function resolveCssVars(svg: string, colours: PreviewColours = {}): string {
  return svg.replace(
    /var\(\s*--([\w-]+)\s*(?:,\s*([^)]+?)\s*)?\)/g,
    (match, name: string, fallback?: string) => {
      const colour = colours[name] ?? fallback;
      if (!colour) throw new Error(`A template preview uses ${match}, which no colour resolves`);
      return colour;
    },
  );
}

/** An SVG as a data URI, for next/og's <img>. */
export const svgDataUri = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** An SVG's own width over height, from its viewBox (or its width and height), for drawing it to scale. */
export function svgAspect(svg: string): number {
  const box = svg.match(/viewBox="[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/);
  const w = Number(box?.[1] ?? svg.match(/\bwidth="([\d.]+)"/)?.[1]);
  const h = Number(box?.[2] ?? svg.match(/\bheight="([\d.]+)"/)?.[1]);
  return w > 0 && h > 0 ? w / h : 1.6;
}
