import type { ComponentType, ReactNode } from 'react';
import {
  lucideArrowLeftRight,
  lucideArrowRight,
  lucideGoal,
  lucideListOrdered,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { buttonClassName, ButtonContent, lucideGlyph } from '@liveworkspace/ui';
import { BAND_CARD, BAND_LEAD, BAND_SECTION, BAND_TITLE } from '../lib/band-classes';
import { EYEBROW } from '../lib/eyebrow';
import { TEMPLATES_PATH, categoryAnchor, type TemplatePage } from '../lib/template-pages';
import { CtaLink } from './CtaLink';
import { PageHero } from './PageHero';
import { TemplateTile } from './TemplateTile';

// One template's page at /templates/<kind> (each product's docs/specs/019-marketing/marketing-site.md "Template
// pages"): the hero (its category, its name, its one line and Use this template, beside its picture drawn large), what
// it is for, who uses it and how it works, the comparison that fits where one does, related templates, and a closing
// Use this template. A server component with no script of its own; each product's app/templates/[kind]/page.tsx wraps
// it in its header, breadcrumb and footer and hands in the page, its preview, its links and its words.

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);
const ForIcon = lucideGlyph(lucideGoal, 20);
const WhoIcon = lucideGlyph(lucideUsers, 20);
const StepsIcon = lucideGlyph(lucideListOrdered, 20);
const CompareIcon = lucideGlyph(lucideArrowLeftRight, 20);

const BLOCK_ICON =
  'flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300';
const BLOCK_TITLE = 'mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100';
const BLOCK_TEXT = 'mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300';

export type TemplateComparison = {
  /** The comparison page (/alternatives/<slug>). */
  href: string;
  /** The other tool's name. */
  name: string;
};

export function TemplateDetail({
  page,
  related,
  product,
  total,
  useHref,
  closingHref,
  Preview,
  steps,
  closingLead,
  comparison,
}: {
  page: TemplatePage;
  related: readonly TemplatePage[];
  /** The product's name, as its wordmark writes it. */
  product: string;
  /** How many templates the hub lists. */
  total: number;
  /** Use this template in the hero (`Template.Use`) and in the closing band (`Template.Closing`). */
  useHref: string;
  closingHref: string;
  /** The product's preview of one template: the gallery's own drawing. */
  Preview: ComponentType<{ kind: string }>;
  /** How it works, the product's three steps from this page to working on it. */
  steps: readonly [string, string, string];
  /** The closing band's line under its heading. */
  closingLead: ReactNode;
  comparison?: TemplateComparison | null;
}) {
  const category = page.categories[0];
  return (
    <>
      <PageHero
        eyebrow={
          category ? (
            <a
              href={`${TEMPLATES_PATH}#${categoryAnchor(category.id)}`}
              className="rounded-full underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              {category.label}
            </a>
          ) : (
            'Template'
          )
        }
        title={`${page.title} template`}
        lede={page.line}
        art={
          <div className={`preview-motion-host p-3 ${BAND_CARD} shadow-sm`}>
            <div className="preview-art-tile preview-motion flex aspect-[8/5] items-center justify-center rounded-xl bg-slate-50 p-6 [&>svg]:h-full [&>svg]:w-full">
              <Preview kind={page.kind} />
            </div>
          </div>
        }
      >
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
          <CtaLink href={useHref}>
            Use this template
            <ArrowIcon aria-hidden />
          </CtaLink>
          <a
            href={TEMPLATES_PATH}
            className={buttonClassName({ variant: 'secondary', size: 'cta' })}
          >
            <ButtonContent>All templates</ButtonContent>
          </a>
        </div>
      </PageHero>

      <section
        aria-labelledby="template-about-title"
        className="mx-auto max-w-6xl px-6 py-16 sm:py-20"
      >
        <h2
          id="template-about-title"
          className="max-w-3xl text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
        >
          About the {page.title} template
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <div className={`p-6 ${BAND_CARD}`}>
            <span className={BLOCK_ICON}>
              <ForIcon aria-hidden />
            </span>
            <h3 className={BLOCK_TITLE}>What it is for</h3>
            <p className={BLOCK_TEXT}>{page.copy.useFor}</p>
          </div>
          <div className={`p-6 ${BAND_CARD}`}>
            <span className={BLOCK_ICON}>
              <WhoIcon aria-hidden />
            </span>
            <h3 className={BLOCK_TITLE}>Who uses it</h3>
            <p className={BLOCK_TEXT}>{page.copy.usedBy}</p>
          </div>
          <div className={`p-6 ${BAND_CARD}`}>
            <span className={BLOCK_ICON}>
              <StepsIcon aria-hidden />
            </span>
            <h3 className={BLOCK_TITLE}>How it works</h3>
            <ol className="mt-2 flex flex-col gap-2">
              {steps.map((step, i) => (
                <li
                  key={step}
                  className="flex gap-3 text-base leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  <span
                    aria-hidden
                    className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span className="text-optical-centre">{i + 1}</span>
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        {comparison ? (
          <a
            href={comparison.href}
            className="group mt-5 flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/60"
          >
            <span className={BLOCK_ICON}>
              <CompareIcon aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-slate-900 dark:text-slate-100">
                Coming from {comparison.name}?
              </span>
              <span className="block text-sm text-slate-600 dark:text-slate-400">
                See how {product} and {comparison.name} compare, and where each is the better pick.
              </span>
            </span>
            <span className="shrink-0 text-brand-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none dark:text-brand-300">
              <ArrowIcon aria-hidden />
            </span>
          </a>
        ) : null}
      </section>

      {related.length > 0 ? (
        <section aria-labelledby="template-related-title" className={BAND_SECTION}>
          <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <p className={EYEBROW}>Keep browsing</p>
                <h2 id="template-related-title" className={BAND_TITLE}>
                  Related templates
                </h2>
              </div>
              <a
                href={TEMPLATES_PATH}
                className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 pointer-coarse:min-h-11 dark:text-brand-300"
              >
                All {total} templates
                <ArrowIcon aria-hidden />
              </a>
            </div>
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {related.map((t) => (
                <li key={t.kind}>
                  <TemplateTile page={t} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section
        aria-labelledby="template-start-title"
        className="mx-auto max-w-3xl px-6 py-20 text-center sm:py-24"
      >
        <h2 id="template-start-title" className={`${BAND_TITLE} text-balance`}>
          Start from the {page.title} template
        </h2>
        <p className={BAND_LEAD}>{closingLead}</p>
        <div className="mt-8 flex justify-center">
          <CtaLink href={closingHref}>
            Use this template
            <ArrowIcon aria-hidden />
          </CtaLink>
        </div>
      </section>
    </>
  );
}
