import { type ComparedTool, lookOf } from '@liveworkspace/comparisons';
import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livediagram/ui';
import type { CSSProperties } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { brandAppOf } from '@/components/landing/AppLogo';
import type { ListedApp } from '@/lib/apps';

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);

// The tile's ink: the app's deep shade on white, its light shade on a dark card.
const inks = (app: ListedApp) =>
  ({ '--lw-ink': app.deep, '--lw-ink-dark': app.light }) as CSSProperties;

const TILE =
  'group relative flex rounded-2xl border border-slate-200 bg-white/90 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lw-ink)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:hover:border-slate-600';

function Arrow() {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-hover:bg-[var(--lw-ink)] group-hover:text-white motion-reduce:transition-none dark:bg-slate-800 dark:text-slate-400 dark:group-hover:bg-[var(--lw-ink-dark)] dark:group-hover:text-slate-950">
      <ArrowIcon />
    </span>
  );
}

// One tool an app is compared with (site.md "Comparison"): its generic glyph in its own tone, never its logo,
// "vs <tool>" and the job it is compared at, linking straight to that comparison on the app's site.
export function ToolTile({ app, tool }: { app: ListedApp; tool: ComparedTool }) {
  const look = lookOf(tool.slug);
  const Icon = look.icon;
  return (
    <a
      href={`${app.url}/alternatives/${tool.slug}`}
      style={inks(app)}
      className={`${TILE} items-center gap-4 p-3.5 pr-4`}
    >
      <span
        aria-hidden
        className={`flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${look.panel} ${look.glyph}`}
      >
        {Icon && <Icon size={22} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold text-balance text-slate-900 dark:text-white">
          <span className="font-normal text-slate-500 dark:text-slate-400">vs </span>
          {tool.name}
        </span>
        <span className="mt-0.5 block text-sm leading-snug text-slate-500 dark:text-slate-400">
          {tool.job}
        </span>
      </span>
      <Arrow />
    </a>
  );
}

// An app with one or two tools shows each as a large "<app> vs <tool>" tile, so its panel isn't left
// half empty: the app's prism on its deep tile against the tool's glyph, on the tool's own wash.
export function FeatureToolTile({ app, tool }: { app: ListedApp; tool: ComparedTool }) {
  const look = lookOf(tool.slug);
  const Icon = look.icon;
  return (
    <a
      href={`${app.url}/alternatives/${tool.slug}`}
      style={inks(app)}
      className={`${TILE} flex-col overflow-hidden`}
    >
      <span
        aria-hidden
        className={`relative flex items-center justify-center gap-4 bg-gradient-to-br px-6 py-9 sm:py-12 ${look.panel}`}
      >
        <span className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgb(15_23_42/.12)_1px,transparent_1px)] [background-size:16px_16px] dark:opacity-30 dark:[background-image:radial-gradient(rgb(255_255_255/.18)_1px,transparent_1px)]" />
        <span
          className="relative flex size-16 items-center justify-center rounded-2xl shadow-md shadow-slate-900/10"
          style={{ backgroundColor: app.deep }}
        >
          <BrandMark
            app={brandAppOf(app.id) ?? 'livediagram'}
            tone="mono"
            className="size-9 text-white"
          />
        </span>
        <span className="relative rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold tracking-widest text-slate-500 uppercase ring-1 ring-slate-200 dark:bg-slate-900/85 dark:text-slate-400 dark:ring-slate-700">
          <span className="text-optical-line">vs</span>
        </span>
        <span
          className={`relative flex size-16 items-center justify-center rounded-2xl bg-white shadow-md shadow-slate-900/5 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700 ${look.glyph}`}
        >
          {Icon && <Icon size={28} />}
        </span>
      </span>
      <span className="flex items-center gap-4 p-5">
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold text-slate-900 dark:text-white">
            {app.name} <span className="font-normal text-slate-500 dark:text-slate-400">vs</span>{' '}
            {tool.name}
          </span>
          <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">
            {tool.job}
          </span>
        </span>
        <Arrow />
      </span>
    </a>
  );
}
