import { templatePreviewRoute } from '@liveworkspace/marketing-site/lib/template-card';
import { PREVIEW_COLOURS, TEMPLATE_PAGES, TemplatePagePreview } from '@/lib/template-pages';

// A template's picture as a file of its own (docs/specs/019-marketing/marketing-site.md "Template pages"): the
// gallery's preview written out at build time, which the hub's and the related templates' tiles load lazily.

export const { generateStaticParams, GET } = templatePreviewRoute(
  TEMPLATE_PAGES,
  TemplatePagePreview,
  PREVIEW_COLOURS,
);
