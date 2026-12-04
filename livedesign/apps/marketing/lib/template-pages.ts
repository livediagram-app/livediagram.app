import type { ComponentType } from 'react';
import { ctaHref, type CtaSource } from '@livedesign/api-schema';
import { TemplatePreview } from '@livedesign/template-previews';
import {
  TEMPLATE_CATEGORIES,
  templateCategoryLabel,
  templateCreateHref,
} from '@livedesign/templates';
import { SITE_URL } from '@livedesign/ui';
import {
  relatedTemplates,
  templateComparison,
  templateGroups,
  templatePageOf,
  templatePages,
  templateSitemap,
  type PreviewColours,
  type TemplatePage,
} from '@liveworkspace/marketing-site/lib/template-pages';
import { COMPARISONS } from './alternatives';
import { galleryTemplates } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';

// livedesign's template pages (docs/specs/019-marketing/marketing-site.md "Template pages"): every template the
// landing gallery lists on a category shelf (no hidden ones, no blanks), in the picker's category order, with its
// own copy (lib/template-copy.ts). The pages themselves are @liveworkspace/marketing-site's; this feeds them.

export const PRODUCT = 'livedesign';
export const NOUN = 'design';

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

/** The theme colours the previews use (the 3D models' ground, a highlight), written into the preview.svg files and
 * social cards, which have no stylesheet: the light brand ramp of packages/tailwind-config/theme.css, held to it by test. */
export const PREVIEW_COLOURS: PreviewColours = {
  'color-brand-50': '#fff1f2',
  'color-brand-300': '#fda4af',
  'color-brand-500': '#f43f5e',
};

export const TEMPLATE_GROUPS = templateGroups(TEMPLATE_PAGES);

export const templatePage = (kind: string) => templatePageOf(TEMPLATE_PAGES, kind);

export const relatedTo = (page: TemplatePage) => relatedTemplates(page, TEMPLATE_PAGES);

/** Use this template: the template made straight away, counted under the page's slot. */
export const templateUseHref = (kind: string, source: Extract<CtaSource, `Template.${string}`>) =>
  ctaHref(templateCreateHref(kind as Parameters<typeof templateCreateHref>[0]), source);

// The comparison that fits each category: Figma for the wireframes, logos and brand boards.
const COMPARISON_BY_CATEGORY: Readonly<Record<string, string>> = {
  branding: 'figma',
  shopping: 'figma',
  websites: 'figma',
  work: 'figma',
  social: 'figma',
  health: 'figma',
  travel: 'figma',
  media: 'figma',
  onboarding: 'figma',
};

export const comparisonFor = (page: TemplatePage) =>
  templateComparison(page, COMPARISON_BY_CATEGORY, COMPARISONS.alternatives);

/** How it works: from this page to working on it. */
export const TEMPLATE_STEPS = [
  'Press Use this template: a new design opens, already drawn.',
  'Change anything: the words, the shapes, the colours and the sizes are all yours.',
  'Share the link and design it together live.',
] as const;

export const TEMPLATE_CLOSING_LEAD =
  'It opens as a new design with everything in place, free and ready to make your own.';

export const templatesSitemap = (now: Date) => templateSitemap(SITE_URL, TEMPLATE_PAGES, now);
