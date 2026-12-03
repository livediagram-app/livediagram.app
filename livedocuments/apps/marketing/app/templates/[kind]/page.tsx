import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { pageMetadata } from '@livedocuments/ui';
import { TemplateDetail } from '@liveworkspace/marketing-site/components/TemplateDetail';
import {
  TEMPLATES_PATH,
  templatePageDescription,
  templatePageTitle,
  templatePath,
} from '@liveworkspace/marketing-site/lib/template-pages';

import { Breadcrumb } from '@/components/Breadcrumb';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import {
  PRODUCT,
  TEMPLATE_CLOSING_LEAD,
  TEMPLATE_PAGES,
  TEMPLATE_STEPS,
  TemplatePagePreview,
  comparisonFor,
  relatedTo,
  templatePage,
  useTemplateHref,
} from '@/lib/template-pages';

// One page per listed template at /templates/<kind> (docs/specs/019-marketing/marketing-site.md "Template pages"):
// @liveworkspace/marketing-site's TemplateDetail in this site's shell. Static export: only the listed kinds are
// generated, so a hidden template, a blank or an unknown kind 404s.
export const dynamicParams = false;

export function generateStaticParams() {
  return TEMPLATE_PAGES.map((p) => ({ kind: p.kind }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kind: string }>;
}): Promise<Metadata> {
  const page = templatePage((await params).kind);
  if (!page) return {};
  return pageMetadata({
    title: templatePageTitle(page, PRODUCT),
    description: templatePageDescription(page),
    path: templatePath(page.kind),
    // Its own card, the template's picture beside its name, is opengraph-image.tsx beside this page.
    ownOgImage: true,
  });
}

export default async function TemplatePageRoute({ params }: { params: Promise<{ kind: string }> }) {
  const page = templatePage((await params).kind);
  if (!page) notFound();
  return (
    <>
      <BreadcrumbJsonLd
        trail={[
          { name: 'Templates', path: TEMPLATES_PATH },
          { name: page.title, path: templatePath(page.kind) },
        ]}
      />
      <Header surface="Template" />
      <Breadcrumb items={[{ label: 'Templates', href: TEMPLATES_PATH }, { label: page.title }]} />
      <main>
        <TemplateDetail
          page={page}
          related={relatedTo(page)}
          product={PRODUCT}
          total={TEMPLATE_PAGES.length}
          useHref={useTemplateHref(page.kind, 'Template.Use')}
          closingHref={useTemplateHref(page.kind, 'Template.Closing')}
          Preview={TemplatePagePreview}
          steps={TEMPLATE_STEPS}
          closingLead={TEMPLATE_CLOSING_LEAD}
          comparison={comparisonFor(page)}
        />
      </main>
      <Footer />
    </>
  );
}
