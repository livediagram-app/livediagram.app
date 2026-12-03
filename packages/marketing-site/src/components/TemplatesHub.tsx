import type { ReactNode } from 'react';
import { categoryAnchor, type TemplateGroup } from '../lib/template-pages';
import { PageHero } from './PageHero';
import { TemplateTile } from './TemplateTile';

// The template hub at /templates (each product's docs/specs/019-marketing/marketing-site.md "Template pages"): a hero
// naming how many templates there are, a row of category chips that jump down the page, then a section per category,
// each a grid of tiles linking to the templates' pages. A template sits under its first category only, so each is
// listed once. A server component with no script of its own; each product's app/templates/page.tsx wraps it in its
// header, breadcrumb and footer and hands in its groups and its words.

const CHIP =
  'inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 pointer-coarse:min-h-11 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-brand-500/60 dark:hover:text-brand-300';

export function TemplatesHub({
  groups,
  title,
  lede,
}: {
  groups: readonly TemplateGroup[];
  /** The h1: how many templates, in the product's own word ("91 free diagram templates"). */
  title: string;
  lede: ReactNode;
}) {
  return (
    <>
      <PageHero eyebrow="Templates" title={title} lede={lede}>
        <nav
          aria-label="Template categories"
          className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2"
        >
          {groups.map((g) => (
            <a key={g.category.id} href={`#${categoryAnchor(g.category.id)}`} className={CHIP}>
              {g.category.label}
              <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {g.templates.length}
              </span>
            </a>
          ))}
        </nav>
      </PageHero>
      <div className="mx-auto flex max-w-6xl flex-col gap-16 px-6 py-16 sm:gap-20 sm:py-20">
        {groups.map((g) => {
          const id = categoryAnchor(g.category.id);
          return (
            <section
              key={g.category.id}
              id={id}
              aria-labelledby={`${id}-title`}
              className="scroll-mt-24"
            >
              <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
                <h2
                  id={`${id}-title`}
                  className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
                >
                  {g.category.label}
                </h2>
                <p className="shrink-0 text-sm text-slate-600 tabular-nums dark:text-slate-400">
                  {g.templates.length === 1 ? '1 template' : `${g.templates.length} templates`}
                </p>
              </div>
              <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                {g.templates.map((t) => (
                  <li key={t.kind}>
                    <TemplateTile page={t} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
