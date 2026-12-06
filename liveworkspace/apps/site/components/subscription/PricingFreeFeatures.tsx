import { BrandMark, type BrandApp } from '@liveworkspace/brand';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import { APP_SITES } from '@liveworkspace/sites';
import { lucideGlyph } from '@liveworkspace/ui';
import type { ReactNode } from 'react';
import {
  assistantsArt,
  driveArt,
  importExportArt,
  liveArt,
  offlineArt,
  templatesArt,
} from './free-feature-art';

// Under the comparison (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page"): whatever the
// table does not list is free on every tier, shown at its best (owner, 2026-12-06): every app with no count of items,
// then the features people would expect to pay for, each with its own drawing. Examples, never the whole list (the
// table is the one place limits are written), and never a Pro-only feature.

const CheckIcon = lucideGlyph(lucideCheck, 14);

// Free's promises, beside the apps.
const PROMISES = [
  'No card to sign up',
  'No trial that runs out',
  'Export your work any time',
] as const;

type Feature = { title: string; body: string; art: () => ReactNode };

const FEATURES: readonly Feature[] = [
  {
    title: 'Work Together Live',
    body: 'Live cursors, comments and threads, with Editor, Participant and Viewer roles.',
    art: liveArt,
  },
  {
    title: 'Every Template',
    body: 'Start from any template in any app. None are locked.',
    art: templatesArt,
  },
  {
    title: 'Import and Export',
    body: 'Bring work in and take it out, in every format an app offers.',
    art: importExportArt,
  },
  {
    title: 'Works Offline',
    body: 'Keep working without a connection. It syncs when you are back.',
    art: offlineArt,
  },
  {
    title: 'Google Drive',
    body: 'Open files from your Drive and save them back to it.',
    art: driveArt,
  },
  {
    title: 'AI Assistants and Scripts',
    body: 'Connect Claude or any MCP assistant, or script your work from the CLI.',
    art: assistantsArt,
  },
];

// The explainers' frame (ToolExplainer): a soft brand wash and a faint dot grid behind a drawing.
function ArtPanel({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="relative h-32 overflow-hidden rounded-xl bg-gradient-to-b from-brand-50 to-white dark:from-brand-500/10 dark:to-slate-900">
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full text-brand-300/40 dark:text-brand-300/10"
      >
        <defs>
          <pattern id={`${id}-dots`} width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}-dots)`} />
      </svg>
      <div className="relative h-full px-3 pt-3">{children}</div>
    </div>
  );
}

const CARD =
  'rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900';

export function PricingFreeFeatures() {
  return (
    <section
      id="free"
      aria-labelledby="pricing-free"
      className="mt-16 scroll-mt-20 sm:mt-20"
      data-pricing-free=""
    >
      <h2
        id="pricing-free"
        className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100"
      >
        Everything Else Is Completely Free
      </h2>
      <p className="mt-2 max-w-2xl text-pretty text-slate-600 dark:text-slate-300">
        Anything not listed above is free for everyone, on every plan, with no limit to watch. Here
        is some of what Free gives you.
      </p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* The lead: every app, with no count of what you make in it. */}
        <li className={`${CARD} sm:col-span-2 lg:col-span-3`} data-free-feature="apps">
          <div className="flex h-full flex-col gap-5 p-3 sm:p-4 lg:flex-row lg:items-center lg:gap-8">
            <div className="lg:w-[36%]">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Every App, Unlimited Items
              </h3>
              <p className="mt-1.5 text-sm text-pretty text-slate-600 dark:text-slate-300">
                Make as many diagrams, plans, documents, designs, spaces and knowledgebases as you
                like. No plan counts them.
              </p>
              <ul className="mt-4 flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200">
                {PROMISES.map((promise) => (
                  <li key={promise} className="flex items-center gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                      <CheckIcon aria-hidden />
                    </span>
                    {promise}
                  </li>
                ))}
              </ul>
            </div>
            <ul className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3" aria-label="The apps">
              {APP_SITES.map((site) => (
                <li
                  key={site.name}
                  className="flex flex-col items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <BrandMark
                    app={site.name as BrandApp}
                    accentColor={site.accent}
                    className="size-7"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {site.name}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {site.pitch}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </li>
        {FEATURES.map((feature, index) => (
          <li key={feature.title} className={CARD} data-free-feature={feature.title}>
            <ArtPanel id={`free-${index}`}>{feature.art()}</ArtPanel>
            <div className="px-2.5 pb-2.5 pt-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                {feature.title}
              </h3>
              <p className="mt-1 text-sm text-pretty text-slate-600 dark:text-slate-300">
                {feature.body}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
