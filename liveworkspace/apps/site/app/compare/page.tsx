import { comparedTools } from '@liveworkspace/comparisons';
import type { Metadata } from 'next';
import { AppComparisons } from '@/components/compare/AppComparisons';
import { ComparePrinciples } from '@/components/compare/ComparePrinciples';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { AppMark, brandAppOf } from '@/components/landing/AppLogo';
import { listedApps } from '@/lib/apps';

// Comparison (liveworkspace/docs/specs/010-site/site.md): each app compares itself with the tools it
// answers on its own site (packages/comparisons/README.md), so this page only points at them. The
// old /alternatives addresses redirect here and to each app's pages (public/_redirects).
// Which tools each app is compared with comes from the package's directory, which each app's test holds to its list.

const TITLE = 'Comparison · liveworkspace';
const DESCRIPTION =
  'Honest, side-by-side comparisons of each liveworkspace app with the tools it answers, on each app’s own site.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/compare' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/compare',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

// Every listed app with comparisons, with its tools, in the shared order.
function comparingApps() {
  return listedApps().flatMap((app) => {
    const brand = brandAppOf(app.id);
    const tools = brand ? comparedTools(brand) : null;
    return tools?.length ? [{ app, tools }] : [];
  });
}

export default function ComparePage() {
  const apps = comparingApps();
  const total = apps.reduce((n, { tools }) => n + tools.length, 0);
  return (
    <>
      <Header />
      <main className="mx-auto max-w-7xl px-4 pt-14 pb-20 sm:px-6 sm:pt-20 sm:pb-28">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold tracking-[.18em] text-slate-500 uppercase dark:text-slate-400">
            Comparison
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance text-slate-900 sm:text-6xl dark:text-white">
            Weighing up another tool?
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-slate-600 sm:text-xl dark:text-slate-300">
            Each app sets itself side by side with the tools it answers, and every comparison says
            where the other tool is the better pick.
          </p>
          <p className="mt-4 text-sm font-medium text-slate-500 dark:text-slate-400">
            {total} comparisons across {apps.length} apps
          </p>
        </div>
        <nav aria-label="Apps" className="mt-8">
          <ul className="flex flex-wrap justify-center gap-2">
            {apps.map(({ app, tools }) => (
              <li key={app.id}>
                <a
                  href={`#${app.name}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pr-3.5 pl-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:text-slate-900 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:text-white"
                >
                  <AppMark app={app} className="size-5 shrink-0" />
                  <span className="text-optical-line">{app.name}</span>
                  <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-500 tabular-nums dark:bg-slate-800 dark:text-slate-400">
                    <span className="text-optical-line">{tools.length}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-14 flex flex-col gap-6 sm:mt-20 sm:gap-8">
          {apps.map(({ app, tools }, i) => (
            <AppComparisons key={app.id} app={app} tools={tools} index={i} />
          ))}
        </div>
        <ComparePrinciples />
      </main>
      <Footer />
    </>
  );
}
