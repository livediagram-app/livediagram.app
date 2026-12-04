import { pageMetadata } from '@livehuddle/ui';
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
  description: `${TEMPLATE_PAGES.length} free virtual space templates: offices, campuses, venues, event halls, bars and homes, ready to walk into and meet in together.`,
  path: '/templates',
  type: 'website',
});

export default function TemplatesPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Templates" path="/templates" />
      <Header />
      <Breadcrumb items={[{ label: 'Templates' }]} />
      <main>
        <TemplatesHub
          groups={TEMPLATE_GROUPS}
          title={`${TEMPLATE_PAGES.length} free space templates`}
          lede="Every template opens as a new space with its rooms already built, ready to walk into with your people. Pick a category, or open one to see what it holds."
        />
      </main>
      <Footer />
    </>
  );
}
