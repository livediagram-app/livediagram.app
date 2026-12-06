import type { SiteId } from '@liveworkspace/sites';
import type { CSSProperties } from 'react';
import type { ListedApp } from '@/lib/apps';
import { AppMark } from './AppLogo';

// The hero's apps on a phone (liveworkspace/docs/specs/010-site/site.md "The front door"), where the hub picture is
// left out: a grid two across, each app a tile washed in its accent, with its prism, its name and what it is for,
// linking its site. Drawn only below `sm`; from there the first paragraph names the apps instead.
export function HeroAppGrid({
  apps,
  steps,
}: {
  apps: ListedApp[];
  steps: Partial<Record<SiteId, string>>;
}) {
  return (
    <ul className="mt-10 grid grid-cols-2 gap-2.5 text-left sm:hidden">
      {apps.map((app) => {
        const step = steps[app.id] ?? 'Work';
        return (
          <li key={app.id} className="min-w-0">
            <a
              href={app.url}
              style={
                {
                  '--lw-ink': app.deep,
                  '--lw-ink-dark': app.light,
                  backgroundImage: `linear-gradient(135deg, ${app.accent}1f, ${app.accent}08 60%, transparent)`,
                } as CSSProperties
              }
              className="flex h-full flex-col items-start gap-2.5 rounded-2xl border border-slate-200 bg-white/90 p-3.5 shadow-sm transition active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lw-ink)] motion-reduce:transition-none dark:border-slate-700/80 dark:bg-slate-900/80"
            >
              <AppMark app={app} className="size-7 shrink-0" />
              <span className="min-w-0 max-w-full">
                <span className="block text-[15px] leading-tight font-semibold break-words text-[var(--lw-ink)] dark:text-[var(--lw-ink-dark)]">
                  {app.name}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">
                  {step.charAt(0).toUpperCase() + step.slice(1)}
                </span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
