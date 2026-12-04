import { pageMetadata } from '@livediagram/ui';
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
  description: `${TEMPLATE_PAGES.length} free diagram and whiteboard templates: retros, flowcharts, mind maps, system architecture, strategy canvases and more, ready to edit together.`,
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
          title={`${TEMPLATE_PAGES.length} free diagram templates`}
          lede="Every template opens on a new canvas already drawn, ready to change and share. Pick a category, or open one to see what it holds."
        />
      </main>
      <Footer />
    </>
  );
}
