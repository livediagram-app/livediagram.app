import {
  lucideArrowLeftRight,
  lucideArrowRight,
  lucideFolderPlus,
  lucideSparkles,
  lucideWorkflow,
} from '@liveworkspace/icons/lucide';
import { APP_SITES, type SiteId, PLATFORM_SITE } from '@liveworkspace/sites';
import { lucideGlyph, RAIL_CLEAR_PADDING } from '@liveworkspace/ui';
import {
  handoffSpans,
  type RouteStop,
  routeFor,
  type TogetherCard,
  togetherFor,
  togetherHref,
} from '../../lib/together';
import { TogetherArt } from './TogetherArt';

const ArrowIcon = lucideGlyph(lucideArrowRight, 14);
const BothWaysIcon = lucideGlyph(lucideArrowLeftRight, 14);
const SUITE_ICON: Record<string, ReturnType<typeof lucideGlyph>> = {
  'ask-ai': lucideGlyph(lucideSparkles, 20),
  automations: lucideGlyph(lucideWorkflow, 20),
  'start-a-project': lucideGlyph(lucideFolderPlus, 20),
};

// Each app's chip, in its own colours (literal, so Tailwind finds them), light and dark.
const CHIP: Record<string, string> = {
  'livediagram.app': 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  'liveplanner.app': 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
  'livedocuments.app': 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  'livedesign.app': 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  'livehuddle.app': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  'liveknowledge.app': 'bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-300',
};
const NEUTRAL_CHIP = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

// A card's width in the grid, by columns (literal, so Tailwind finds them).
const SM_SPAN = { 1: '', 2: 'sm:col-span-2' } as const;
const LG_SPAN = { 1: 'lg:col-span-1', 2: 'lg:col-span-2', 3: 'lg:col-span-3' } as const;

const CARD_LINK =
  'relative touch-target-y mt-auto inline-flex w-fit items-center gap-1.5 pt-4 text-sm font-semibold underline-offset-4 hover:underline';

// How work moves between the apps (liveworkspace/docs/specs/010-site/site.md "How work moves between them"): each
// handoff drawn as it happens, with the apps it joins named in their colours, then the features every app has in
// one band. liveworkspace.app shows every card; a product's landing page passes its `app` and shows the ones it
// takes part in, closing on a link to the whole set.
export function Together({ app }: { app?: SiteId } = {}) {
  const site = app ? APP_SITES.find((s) => s.id === app) : undefined;
  const { handoffs, suite } = togetherFor(app);
  const spans = handoffSpans(handoffs.length);
  return (
    <section id="together" className="relative scroll-mt-20">
      {/* On liveworkspace.app it follows a padded section; on a product's page it follows a story beat, so it pads its own top. */}
      <div
        className={`mx-auto max-w-7xl ${RAIL_CLEAR_PADDING} pb-20 sm:pb-28 ${site ? 'pt-20 sm:pt-28' : ''}`}
      >
        <p
          className={`text-sm font-semibold tracking-[.18em] uppercase ${site ? 'text-brand-700 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'}`}
        >
          Better together
        </p>
        <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          {site ? 'Works with your other apps' : 'Work moves between the apps.'}
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
          {site
            ? `${site.name} hands its work to the other liveworkspace apps and takes theirs in.`
            : 'Each app hands its work to the next, so nothing is typed twice and nothing goes stale.'}
        </p>
        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {handoffs.map((card, i) => (
            <li
              key={card.key}
              className={`group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${SM_SPAN[spans[i]!.sm]} ${LG_SPAN[spans[i]!.lg]}`}
            >
              <TogetherArt cardKey={card.key} app={app} />
              <div className="flex flex-1 flex-col p-6">
                <Route card={card} app={app} />
                <h3 className="mt-4 text-xl font-semibold text-slate-900 dark:text-white">
                  {card.title}
                </h3>
                <p className="mt-1.5 max-w-xl leading-relaxed text-slate-600 dark:text-slate-300">
                  {card.body}
                </p>
                <CardLink card={card} onPlatform={!site} />
              </div>
            </li>
          ))}
        </ul>
        {suite.length ? (
          <div className="mt-5 rounded-3xl bg-slate-900 p-6 text-white sm:p-8 dark:bg-slate-800/60 dark:ring-1 dark:ring-slate-700">
            <p className="text-sm font-semibold tracking-[.14em] text-slate-400 uppercase">
              Built into every app
            </p>
            <ul className="mt-6 grid gap-8 sm:grid-cols-3">
              {suite.map((card) => {
                const Icon = SUITE_ICON[card.key];
                return (
                  <li key={card.key} className="flex flex-col">
                    {Icon ? (
                      <span
                        aria-hidden
                        className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-white"
                      >
                        <Icon />
                      </span>
                    ) : null}
                    <h3 className="mt-4 text-lg font-semibold">{card.title}</h3>
                    <p className="mt-1.5 leading-relaxed text-slate-300">{card.body}</p>
                    <CardLink card={card} onPlatform={!site} onDark />
                  </li>
                );
              })}
            </ul>
            {site ? (
              <a
                href={`${PLATFORM_SITE.url}/#together`}
                className="relative touch-target-y mt-8 inline-flex items-center gap-1.5 font-semibold text-white underline-offset-4 hover:underline"
              >
                See how every app works together
                <span aria-hidden>→</span>
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

// A card's link, naming the feature ("How Send to Plan works").
function CardLink({
  card,
  onPlatform,
  onDark = false,
}: {
  card: TogetherCard;
  onPlatform: boolean;
  onDark?: boolean;
}) {
  return (
    <a
      href={togetherHref(card.link, onPlatform)}
      className={`${CARD_LINK} ${onDark ? 'text-white' : 'text-slate-900 dark:text-white'}`}
    >
      {card.link.label}
      <span aria-hidden>→</span>
    </a>
  );
}

// The apps a handoff joins, named in their own colours: where it starts, an arrow, where it lands.
function Route({ card, app }: { card: TogetherCard; app?: SiteId }) {
  const route = routeFor(card, app);
  const Icon = route.both ? BothWaysIcon : ArrowIcon;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold">
      {route.from.map((stop, i) => (
        <Stop key={i} stop={stop} />
      ))}
      {route.to ? (
        <>
          <span className="text-slate-400 dark:text-slate-500">
            <span aria-hidden>
              <Icon />
            </span>
            <span className="sr-only">{route.both ? 'and' : 'to'}</span>
          </span>
          {route.to.map((stop, i) => (
            <Stop key={i} stop={stop} />
          ))}
        </>
      ) : null}
    </p>
  );
}

function Stop({ stop }: { stop: RouteStop }) {
  const name =
    stop.kind === 'app'
      ? (APP_SITES.find((s) => s.id === stop.id)?.name ?? stop.id)
      : stop.kind === 'any'
        ? 'Any app'
        : 'Every app';
  const colours = stop.kind === 'app' ? (CHIP[stop.id] ?? NEUTRAL_CHIP) : NEUTRAL_CHIP;
  return (
    <span className={`rounded-full px-2.5 py-1 ${colours}`}>
      <span className="text-optical-line">{name}</span>
    </span>
  );
}
