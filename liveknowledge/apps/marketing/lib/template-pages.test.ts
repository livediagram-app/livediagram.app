import { BLANK_TEMPLATE } from '@liveknowledge/templates';
import { SETUP_STRUCTURES } from '@liveknowledge/knowledge';
import { SITE_URL } from '@liveknowledge/ui';
import { describeTemplatePages } from '@liveworkspace/marketing-site/lib/template-pages-testing';
import { describe, expect, it } from 'vitest';
import sitemap from '../app/sitemap';
import { galleryShelves } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';
import { TEMPLATE_PAGES, TemplatePagePreview, comparisonFor } from './template-pages';

// docs/specs/019-marketing/marketing-site.md "Template pages".
describeTemplatePages({
  product: 'liveknowledge',
  site: SITE_URL,
  pages: TEMPLATE_PAGES,
  listed: galleryShelves().flatMap((s) => s.templates.map((t) => t.kind)),
  unlisted: [BLANK_TEMPLATE],
  copy: TEMPLATE_COPY,
  sitemap,
  Preview: TemplatePagePreview,
});

describe('liveknowledge template pages', () => {
  it('has a page for every structure the start offers', () => {
    expect(TEMPLATE_PAGES.map((p) => p.kind).sort()).toEqual(
      SETUP_STRUCTURES.map((s) => s.id).sort(),
    );
  });

  it('links a comparison the site has for every group', () => {
    for (const page of TEMPLATE_PAGES) {
      expect(comparisonFor(page)?.href, page.kind).toMatch(/^\/alternatives\/[a-z-]+$/);
    }
  });
});
