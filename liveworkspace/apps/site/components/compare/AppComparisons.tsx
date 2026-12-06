import type { ComparedTool } from '@liveworkspace/comparisons';
import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livediagram/ui';
import { AppLogo } from '@/components/landing/AppLogo';
import type { ListedApp } from '@/lib/apps';
import { FeatureToolTile, ToolTile } from './ToolTile';

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);

// "Miro, XMind and 5 more", or every name when there are one or two.
export function namesLine(tools: readonly ComparedTool[]): string {
  const names = tools.map((t) => t.name);
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

// One app's comparisons (site.md "Comparison"), drawn like its section on the home page: a panel washed with its
// accent, its logo, the tools it is compared with and the way to all of them, beside a tile per tool.
export function AppComparisons({
  app,
  tools,
  index,
}: {
  app: ListedApp;
  tools: readonly ComparedTool[];
  index: number;
}) {
  const feature = tools.length <= 2;
  const headingId = `${app.name}-heading`;
  return (
    <section
      id={app.name}
      aria-labelledby={headingId}
      className="relative scroll-mt-24 overflow-hidden rounded-[2rem] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div
        aria-hidden
        className="absolute inset-0 opacity-70 dark:opacity-40"
        style={{
          background: `radial-gradient(60% 80% at ${index % 2 ? '100% 100%' : '0% 0%'}, ${app.accent}26, transparent 70%)`,
        }}
      />
      <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-14 lg:p-12">
        <div>
          <AppLogo app={app} />
          <h2
            id={headingId}
            className="mt-6 text-2xl font-semibold tracking-tight text-balance text-slate-900 sm:text-3xl dark:text-white"
          >
            {app.name} vs {namesLine(tools)}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {app.summary}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a
              href={`${app.url}/alternatives`}
              style={{ backgroundColor: app.deep, outlineColor: app.deep }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <span className="text-optical-line">
                {tools.length === 1 ? 'Read the Comparison' : 'See Every Comparison'}
              </span>
              <ArrowIcon />
            </a>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {tools.length === 1 ? '1 comparison' : `${tools.length} comparisons`}
            </span>
          </div>
        </div>
        <ul className={`grid gap-3 ${tools.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {tools.map((tool) => (
            <li key={tool.slug} className="min-w-0">
              {feature ? (
                <FeatureToolTile app={app} tool={tool} />
              ) : (
                <ToolTile app={app} tool={tool} />
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
