import { ImageResponse } from 'next/og';

import { renderSocialCard } from '@livedocuments/ui';
import { templateCardOptions } from '@liveworkspace/marketing-site/lib/template-card';
import {
  PREVIEW_COLOURS,
  TEMPLATE_PAGES,
  TemplatePagePreview,
  templatePage,
} from '@/lib/template-pages';

// Each template page's own social card (docs/specs/019-marketing/marketing-site.md "Template pages"): the site's
// branded card with the template's category, name and line, its picture beside them. A static PNG per template at
// build time; the page's metadata leaves the brand card off (pageMetadata `ownOgImage`) so this is the one attached.

export const dynamic = 'force-static';
export const alt = 'A livedocuments template';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
  return TEMPLATE_PAGES.map((p) => ({ kind: p.kind }));
}

export default async function TemplateOpenGraphImage({
  params,
}: {
  params: Promise<{ kind: string }>;
}) {
  const page = templatePage((await params).kind)!;
  return new ImageResponse(
    renderSocialCard(templateCardOptions(page, TemplatePagePreview, PREVIEW_COLOURS)),
    {
      ...size,
    },
  );
}
