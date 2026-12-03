import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { svgMarkup } from './svg-markup';
import { templatePreviewSvg } from './template-card';
import {
  META_DESCRIPTION_MAX,
  TEMPLATES_PATH,
  relatedTemplates,
  templatePageDescription,
  templatePageOf,
  templatePageTitle,
  templatePath,
  type PreviewColours,
  type TemplatePage,
  type TemplatePageCopy,
} from './template-pages';

// Every product's template pages test (docs/specs/019-marketing/marketing-site.md "Template pages"), run by its
// apps/marketing/lib/template-pages.test.ts: every listed template has a page with words of its own, nothing hidden or
// blank does, the metadata is unique, and the sitemap lists them all.
export function describeTemplatePages(f: {
  product: string;
  /** The site's canonical origin (SITE_URL). */
  site: string;
  pages: readonly TemplatePage[];
  /** Every kind the landing gallery lists on a category shelf: each needs a page. */
  listed: readonly string[];
  /** Kinds that must have no page: the hidden templates and the blanks. */
  unlisted: readonly string[];
  copy: Readonly<Record<string, TemplatePageCopy>>;
  /** The product's whole sitemap. */
  sitemap: () => readonly { url: string }[];
  /** The product's preview, which the preview.svg route and the social card write out with svgMarkup. */
  Preview: ComponentType<{ kind: string }>;
  /** The theme colours its previews use (`var(--color-brand-50)`), written into the files; none when they use none. */
  colours?: PreviewColours;
  /** The product's theme.css, whose light `@theme` block the colours must match. */
  themeCss?: string;
}): void {
  const kinds = f.pages.map((p) => p.kind);

  describe(`${f.product} template pages`, () => {
    it('gives every listed template a page, once', () => {
      expect([...kinds].sort()).toEqual([...new Set(f.listed)].sort());
      expect(new Set(kinds).size).toBe(kinds.length);
    });

    it('gives no hidden or blank template a page, and an unknown kind none', () => {
      for (const kind of f.unlisted) expect(templatePageOf(f.pages, kind), kind).toBeNull();
      expect(templatePageOf(f.pages, 'no-such-template')).toBeNull();
    });

    it('has copy for every page and none for a template without one', () => {
      expect(Object.keys(f.copy).sort()).toEqual([...kinds].sort());
    });

    it('writes each page its own copy, never one sentence for all', () => {
      for (const field of ['useFor', 'usedBy'] as const) {
        const words = f.pages.map((p) => p.copy[field]);
        expect(new Set(words).size, field).toBe(words.length);
        for (const p of f.pages) {
          expect(p.copy[field].length, `${p.kind} ${field}`).toBeGreaterThanOrEqual(30);
          expect(p.copy[field], `${p.kind} ${field}`).not.toMatch(/—/);
          expect(p.copy[field], `${p.kind} ${field}`).toMatch(/[.!?]$/);
        }
      }
    });

    it('gives every page a unique title and description, within what a search result shows', () => {
      const titles = f.pages.map((p) => templatePageTitle(p, f.product));
      const descriptions = f.pages.map(templatePageDescription);
      expect(new Set(titles).size).toBe(titles.length);
      expect(new Set(descriptions).size).toBe(descriptions.length);
      for (const d of descriptions) {
        expect(d.length, d).toBeGreaterThanOrEqual(50);
        expect(d.length, d).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
      }
    });

    it('relates every page to others, never itself', () => {
      for (const p of f.pages) {
        const related = relatedTemplates(p, f.pages);
        expect(related.length, p.kind).toBeGreaterThan(0);
        expect(
          related.map((r) => r.kind),
          p.kind,
        ).not.toContain(p.kind);
      }
    });

    it("writes every template's picture as React would, for its preview.svg and its social card", () => {
      for (const p of f.pages) {
        const element = createElement(f.Preview, { kind: p.kind });
        const markup = svgMarkup(element);
        expect(markup.startsWith('<svg'), p.kind).toBe(true);
        expect(markup, p.kind).toBe(renderToStaticMarkup(element));
      }
    });

    it('leaves no theme variable in a written-out picture, which would paint black', () => {
      for (const p of f.pages) {
        expect(templatePreviewSvg(f.Preview, p.kind, f.colours), p.kind).not.toMatch(/var\(/);
      }
    });

    it("writes in the theme's own light colours", () => {
      const light = f.themeCss?.match(/@theme\s*\{([^}]*)\}/)?.[1] ?? '';
      for (const [name, colour] of Object.entries(f.colours ?? {})) {
        expect(light, name).toContain(`--${name}: ${colour};`);
      }
    });

    it('lists the hub and every template page in the sitemap', () => {
      const urls = new Set(f.sitemap().map((e) => e.url));
      expect(urls.has(`${f.site}${TEMPLATES_PATH}`)).toBe(true);
      const missing = f.pages.filter((p) => !urls.has(`${f.site}${templatePath(p.kind)}`));
      expect(missing.map((p) => p.kind)).toEqual([]);
    });
  });
}
