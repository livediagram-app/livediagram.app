import { ctaHref, type CtaSource } from '@liveknowledge/api-schema';
import { SETUP_STRUCTURES, STRUCTURE_GROUPS } from '@liveknowledge/knowledge';
import { SITE_URL } from '@liveknowledge/ui';
import {
  relatedTemplates,
  templateComparison,
  templateGroups,
  templatePageOf,
  templatePages,
  templateSitemap,
  type TemplatePage,
} from '@liveworkspace/marketing-site/lib/template-pages';
import { StructurePreview } from '@/components/StructurePreview';
import { COMPARISONS } from './alternatives';
import { galleryStructure, structureCreateHref } from './template-gallery';
import { TEMPLATE_COPY } from './template-copy';

// liveknowledge's template pages (docs/specs/019-marketing/marketing-site.md "Template pages"): every knowledgebase
// structure the landing gallery lists (Blank Knowledgebase, no structure, has no page), in the start's group order,
// with its own copy (lib/template-copy.ts). The pages themselves are @liveworkspace/marketing-site's; this feeds them.

export const PRODUCT = 'liveknowledge';
export const NOUN = 'knowledgebase';

const GROUP_NAMES = new Map(STRUCTURE_GROUPS.map((g) => [g.id, g.name]));

export const TEMPLATE_PAGES: readonly TemplatePage[] = templatePages(
  SETUP_STRUCTURES.map((s) => galleryStructure(s.id)!),
  (s) => ({
    kind: s.kind,
    title: s.title,
    line: s.line,
    categories: [{ id: s.group, label: GROUP_NAMES.get(s.group) ?? s.group }],
  }),
  TEMPLATE_COPY,
  STRUCTURE_GROUPS.map((g) => g.id),
);

/** The gallery's own picture of a structure, for a page's hero, its preview.svg and its social card. */
export const TemplatePagePreview = StructurePreview;

export const TEMPLATE_GROUPS = templateGroups(TEMPLATE_PAGES);

export const templatePage = (kind: string) => templatePageOf(TEMPLATE_PAGES, kind);

export const relatedTo = (page: TemplatePage) => relatedTemplates(page, TEMPLATE_PAGES);

/** Use this template: a new knowledgebase made from the structure, counted under the page's slot. */
export const useTemplateHref = (kind: string, source: Extract<CtaSource, `Template.${string}`>) =>
  ctaHref(structureCreateHref(kind), source);

// The comparison that fits each group: Confluence for the company, engineering and operations structures, Notion for
// product and personal ones, Guru for customer-facing ones, GitBook for education and community ones.
const COMPARISON_BY_CATEGORY: Readonly<Record<string, string>> = {
  team: 'confluence',
  engineering: 'confluence',
  operations: 'confluence',
  product: 'notion-wiki',
  personal: 'notion-wiki',
  support: 'guru',
  education: 'gitbook',
  community: 'gitbook',
};

export const comparisonFor = (page: TemplatePage) =>
  templateComparison(page, COMPARISON_BY_CATEGORY, COMPARISONS.alternatives);

/** How it works: from this page to writing in it. */
export const TEMPLATE_STEPS = [
  'Press Use this template: a new knowledgebase opens with its page tree already made.',
  'Fill it in: each page says what belongs there and gives you the headings to write under.',
  'Share the link and write it together live, then ask its AI what it says.',
] as const;

export const TEMPLATE_CLOSING_LEAD =
  'It opens as a new knowledgebase with every page in place, free and ready to fill in.';

export const templatesSitemap = (now: Date) => templateSitemap(SITE_URL, TEMPLATE_PAGES, now);
