import { templatePreviewSvg } from '@liveworkspace/marketing-site/lib/template-card';
import { PREVIEW_COLOURS, TEMPLATE_PAGES, TemplatePagePreview } from '@/lib/template-pages';

// A template's picture as a file of its own (docs/specs/019-marketing/marketing-site.md "Template pages"): the
// gallery's preview written out at build time, which the hub's and the related templates' tiles load lazily.

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return TEMPLATE_PAGES.map((p) => ({ kind: p.kind }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const svg = templatePreviewSvg(TemplatePagePreview, (await params).kind, PREVIEW_COLOURS);
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
}
