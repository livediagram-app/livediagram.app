import type { ComponentType } from 'react';
import { ctaHref, type CtaSource } from '@liveplanner/api-schema';
import { TemplatePreview } from '@liveplanner/template-previews';
import {
  TEMPLATE_CATEGORIES,
  templateCategoryLabel,
  templateCreateHref,
} from '@liveplanner/templates';
import { SITE_URL } from '@liveplanner/ui';
import {
  relatedTemplates,
  templateComparison,
  templateGroups,
  templatePageOf,
  templatePages,
  templateSitemap,
  type TemplatePage,
} from '@liveworkspace/marketing-site/lib/template-pages';
import { COMPARISONS } from './alternatives';
import { galleryTemplates } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';

// liveplanner's template pages (docs/specs/019-marketing/marketing-site.md "Template pages"): every template the
// landing gallery lists on a category shelf (no hidden ones, no blanks), in the picker's category order, with its
// own copy (lib/template-copy.ts). The pages themselves are @liveworkspace/marketing-site's; this feeds them.

export const PRODUCT = 'liveplanner';
export const NOUN = 'plan';

export const TEMPLATE_PAGES: readonly TemplatePage[] = templatePages(
  galleryTemplates(),
  (t) => ({
    kind: t.kind,
    title: t.title,
    line: t.description,
    categories: t.categories.map((id) => ({ id, label: templateCategoryLabel(id) })),
  }),
  TEMPLATE_COPY,
  TEMPLATE_CATEGORIES.map((c) => c.id),
);

/** The gallery's own preview, for a page's hero, its preview.svg and its social card (every page is a real kind). */
export const TemplatePagePreview = TemplatePreview as ComponentType<{ kind: string }>;

export const TEMPLATE_GROUPS = templateGroups(TEMPLATE_PAGES);

export const templatePage = (kind: string) => templatePageOf(TEMPLATE_PAGES, kind);

export const relatedTo = (page: TemplatePage) => relatedTemplates(page, TEMPLATE_PAGES);

/** Use this template: the template made straight away, counted under the page's slot. */
export const templateUseHref = (kind: string, source: Extract<CtaSource, `Template.${string}`>) =>
  ctaHref(templateCreateHref(kind as Parameters<typeof templateCreateHref>[0]), source);

// The comparison that fits each category: Asana for projects and meetings, Jira for product work, Trello for personal, event and study boards, Monday.com for marketing, hiring, sales and support, Airtable for finance sheets.
const COMPARISON_BY_CATEGORY: Readonly<Record<string, string>> = {
  planning: 'asana',
  product: 'jira',
  meetings: 'asana',
  personal: 'trello',
  marketing: 'monday',
  hiring: 'monday',
  events: 'trello',
  sales: 'monday',
  support: 'monday',
  education: 'trello',
  finance: 'airtable',
};

export const comparisonFor = (page: TemplatePage) =>
  templateComparison(page, COMPARISON_BY_CATEGORY, COMPARISONS.alternatives);

/** How it works: from this page to working on it. */
export const TEMPLATE_STEPS = [
  'Press Use this template: a new plan opens with its tabs already set up.',
  'Change anything: the columns, the cards, the sheet and the form are all yours.',
  'Share the link and plan it together live, from any device.',
] as const;

export const TEMPLATE_CLOSING_LEAD =
  'It opens as a new plan with everything in place, free and ready to make your own.';

export const templatesSitemap = (now: Date) => templateSitemap(SITE_URL, TEMPLATE_PAGES, now);
