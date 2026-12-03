import { pageMetadata } from '@livedocuments/ui';
import { TemplatesHub } from '@liveworkspace/marketing-site/components/TemplatesHub';
import { templatesHubTitle } from '@liveworkspace/marketing-site/lib/template-pages';

import { Breadcrumb } from '@/components/Breadcrumb';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { NOUN, PRODUCT, TEMPLATE_GROUPS, TEMPLATE_PAGES } from '@/lib/template-pages';

// The template hub (docs/specs/019-marketing/marketing-site.md "Template pages"): every listed template by
// category, each a tile linking to its own page. @liveworkspace/marketing-site's TemplatesHub, in this site's shell.

export const metadata = pageMetadata({
  title: templatesHubTitle(NOUN, PRODUCT),
  description: `${TEMPLATE_PAGES.length} free document templates: pitch decks, résumés, reports, proposals, posters, social posts and cards, ready to write together.`,
  path: '/templates',
  type: 'website',
});

export default function TemplatesPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Templates" path="/templates" />
      <Header surface="Template" />
      <Breadcrumb items={[{ label: 'Templates' }]} />
      <main>
        <TemplatesHub
          groups={TEMPLATE_GROUPS}
          title={`${TEMPLATE_PAGES.length} free document templates`}
          lede="Every template opens as a new document already laid out, ready to change and share. Pick a category, or open one to see what it holds."
        />
      </main>
      <Footer />
    </>
  );
}
