import { TEMPLATES, isBlankTemplate } from '@livediagram/templates';
import { SITE_URL } from '@livediagram/ui';
import { describeTemplatePages } from '@liveworkspace/marketing-site/lib/template-pages-testing';
import { describe, expect, it } from 'vitest';
import sitemap from '../app/sitemap';
import { galleryTemplates } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';
import { TEMPLATE_PAGES, TemplatePagePreview, comparisonFor, templatePage } from './template-pages';

// docs/specs/019-marketing/marketing-site.md "Template pages".
describeTemplatePages({
  product: 'livediagram',
  site: SITE_URL,
  pages: TEMPLATE_PAGES,
  listed: galleryTemplates().map((t) => t.kind),
  unlisted: TEMPLATES.filter((t) => t.hidden || isBlankTemplate(t.kind)).map((t) => t.kind),
  copy: TEMPLATE_COPY,
  sitemap,
  Preview: TemplatePagePreview,
});

describe('livediagram template comparisons', () => {
  it('links every category to a comparison page the site has', () => {
    for (const page of TEMPLATE_PAGES) expect(comparisonFor(page), page.kind).not.toBeNull();
    expect(comparisonFor(templatePage('system-architecture')!)?.name).toBe('Lucidchart');
    expect(comparisonFor(templatePage('retrospective')!)?.href).toBe('/alternatives/miro');
  });
});
