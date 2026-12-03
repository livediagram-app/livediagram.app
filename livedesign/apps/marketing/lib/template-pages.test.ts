import { readFileSync } from 'node:fs';
import { TEMPLATES, isBlankTemplate } from '@livedesign/templates';
import { SITE_URL } from '@livedesign/ui';
import { describeTemplatePages } from '@liveworkspace/marketing-site/lib/template-pages-testing';
import { describe, expect, it } from 'vitest';
import sitemap from '../app/sitemap';
import { galleryTemplates } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';
import {
  PREVIEW_COLOURS,
  TEMPLATE_PAGES,
  TemplatePagePreview,
  comparisonFor,
} from './template-pages';

// docs/specs/019-marketing/marketing-site.md "Template pages".
describeTemplatePages({
  product: 'livedesign',
  site: SITE_URL,
  pages: TEMPLATE_PAGES,
  listed: galleryTemplates().map((t) => t.kind),
  unlisted: TEMPLATES.filter((t) => t.hidden || isBlankTemplate(t.kind)).map((t) => t.kind),
  copy: TEMPLATE_COPY,
  sitemap,
  Preview: TemplatePagePreview,
  colours: PREVIEW_COLOURS,
  themeCss: readFileSync(
    new URL('../../../packages/tailwind-config/theme.css', import.meta.url),
    'utf8',
  ),
});

describe('livedesign template comparisons', () => {
  it('links only comparison pages the site has, for the categories that name one', () => {
    const named = new Set([
      'branding',
      'shopping',
      'websites',
      'work',
      'social',
      'health',
      'travel',
      'media',
      'onboarding',
    ]);
    for (const page of TEMPLATE_PAGES) {
      const linked = comparisonFor(page);
      expect(linked !== null, page.kind).toBe(named.has(page.categories[0]!.id));
      if (linked) expect(linked.href).toMatch(/^\/alternatives\/[a-z-]+$/);
    }
  });
});
