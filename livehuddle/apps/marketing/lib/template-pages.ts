import type { ComponentType } from 'react';
import { ctaHref, type CtaSource } from '@livehuddle/api-schema';
import { TemplatePreview } from '@livehuddle/template-previews';
import {
  TEMPLATE_CATEGORIES,
  templateCategoryLabel,
  templateCreateHref,
} from '@livehuddle/templates';
import { SITE_URL } from '@livehuddle/ui';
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

// livehuddle's template pages (docs/specs/019-marketing/marketing-site.md "Template pages"): every template the
// landing gallery lists on a category shelf (no hidden ones, no blanks), in the picker's category order, with its
// own copy (lib/template-copy.ts). The pages themselves are @liveworkspace/marketing-site's; this feeds them.

export const PRODUCT = 'livehuddle';
export const NOUN = 'space';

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

// The comparison that fits each category: Gather for offices, campuses, venues and homes, Kumospace for events, social rooms and games rooms.
const COMPARISON_BY_CATEGORY: Readonly<Record<string, string>> = {
  office: 'gather',
  campus: 'gather',
  venues: 'gather',
  homes: 'gather',
  outdoor: 'gather',
  events: 'kumospace',
  recreation: 'kumospace',
  games: 'kumospace',
};

export const comparisonFor = (page: TemplatePage) =>
  templateComparison(page, COMPARISON_BY_CATEGORY, COMPARISONS.alternatives);

/** How it works: from this page to working on it. */
export const TEMPLATE_STEPS = [
  'Press Use this template: a new space opens with its rooms already built.',
  'Make it yours: move the rooms and furniture, or add your own.',
  'Share the link: people walk in and talk to whoever is near.',
] as const;

export const TEMPLATE_CLOSING_LEAD =
  'It opens as a new space with its rooms in place, free and ready to make your own.';

export const templatesSitemap = (now: Date) => templateSitemap(SITE_URL, TEMPLATE_PAGES, now);
