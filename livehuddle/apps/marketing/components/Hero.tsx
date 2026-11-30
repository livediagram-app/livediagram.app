import { ctaHref } from '@livehuddle/api-schema';
import { ChevronRightIcon } from '@livehuddle/ui';
import { HeroOffice } from './hero-office/HeroOffice';

// The landing page's hero (docs/specs/019-marketing/marketing-site.md "Hero"): a band in the brand mark's colours
// (@livehuddle/ui hero-band.css, shared with the help centre) holding the promise badges, the pitch and its two calls
// to action, and under them a Space with the team in it: the office drawn as the 3D view sees it, its furniture the
// editor's own, the team walking between the desks, the coffee machine and the stand-up (./hero-office). Server-
// rendered and moved by CSS alone, so the hero ships no JavaScript.
const BADGE =
  'inline-flex items-center gap-2 rounded-full border border-(--hero-chip-border) bg-(--hero-chip-bg) px-3.5 py-1.5 text-sm font-medium text-(--hero-chip-text)';

const PRIMARY =
  'inline-flex h-12 items-center gap-1.5 rounded-xl bg-(--hero-cta) pl-5 pr-4 text-base font-semibold text-white shadow-lg shadow-emerald-900/15 transition-colors hover:bg-(--hero-cta-hover) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--hero-ring-focus)';
const SECONDARY =
  'inline-flex h-12 items-center rounded-xl border border-(--hero-chip-border) bg-(--hero-chip-bg) px-5 text-base font-semibold text-(--hero-chip-text) transition-colors hover:border-(--hero-chip-border-hover) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--hero-ring-focus)';

export function Hero() {
  return (
    <section className="hero-band hero-tall relative overflow-hidden bg-(--hero-bg) text-(--hero-ink)">
      <div aria-hidden className="hero-band-dots pointer-events-none absolute inset-0" />
      {/* The band fills the first screen (hero-tall.css); its extra height is shared above and below the copy, so
          the capture always rises from the band's foot. */}
      <div className="hero-tall-copy relative mx-auto w-full max-w-6xl px-4 pt-12 text-center sm:px-6 sm:pt-16 lg:pt-20">
        {/* Two promises, each its own badge and each true today. A phone keeps the first, so the row stays one line. */}
        <ul aria-label="Our promises" className="flex justify-center gap-2.5">
          <li className={BADGE}>
            <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-500" />
            Free and open source
          </li>
          <li className={`${BADGE} max-sm:hidden`}>
            <span aria-hidden className="h-2 w-2 rounded-full bg-teal-500" />
            No sign-up to start
          </li>
        </ul>
        <h1 className="mx-auto mt-6 max-w-4xl text-balance text-[clamp(2.5rem,6.5vw,4.5rem)] font-semibold leading-[1.02] tracking-tight sm:mt-8">
          Meet your team in a Space
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-(--hero-muted) sm:mt-7 sm:text-xl">
          Walk in as your own character and the Space stands up around you in 3D: walls, windows,
          daylight, the team round the table. Talk to whoever is near you, keep a call private in a
          room, and share one link to bring everyone in.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:mt-10">
          <a href={ctaHref('/new', 'Home.Hero')} className={PRIMARY}>
            {/* The label's cap band, not its line box, sits on the button's middle (optical-alignment.md). */}
            <span className="text-optical-centre">Open a Space</span>
            <ChevronRightIcon size={18} aria-hidden />
          </a>
          <a href="/#templates" className={SECONDARY}>
            Browse Templates
          </a>
        </div>
      </div>
      {/* The office, standing on the band's foot, its walls rising out of the band. A phone shows its middle, the
          stand-up, at a size its words read at, and crops the wings. */}
      <div className="relative mx-auto mt-8 w-full max-w-6xl overflow-hidden px-4 sm:mt-10 sm:px-6">
        <HeroOffice className="relative left-1/2 w-[max(100%,860px)] -translate-x-1/2" />
      </div>
    </section>
  );
}
