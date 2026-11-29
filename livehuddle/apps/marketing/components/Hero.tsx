import { ctaHref } from '@livehuddle/api-schema';
import { ChevronRightIcon } from '@livehuddle/ui';
import { BrowserWindow, workAddress } from '@liveworkspace/marketing-site/components/BrowserWindow';
import { featureHref } from '@liveworkspace/marketing-site/lib/feature-anchor';
import { SpaceCapture } from './SpaceCapture';

// The landing page's hero (docs/specs/019-marketing/marketing-site.md "Hero"): a band in the brand mark's colours
// (@livehuddle/ui hero-band.css, shared with the help centre) holding the promise badges, the news that Spaces are
// real 3D, the pitch and its two calls to action, and under them the Space itself: a real capture of the Team Pod at
// the stand-up, in a browser window rising out of the band's foot. Server-rendered and still, so the hero ships no
// JavaScript and no animation.
const BADGE =
  'inline-flex items-center gap-2 rounded-full border border-(--hero-chip-border) bg-(--hero-chip-bg) px-3.5 py-1.5 text-sm font-medium text-(--hero-chip-text)';

const PRIMARY =
  'inline-flex h-12 items-center gap-1.5 rounded-xl bg-(--hero-cta) pl-5 pr-4 text-base font-semibold text-white shadow-lg shadow-emerald-900/15 transition-colors hover:bg-(--hero-cta-hover) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--hero-ring-focus)';
const SECONDARY =
  'inline-flex h-12 items-center rounded-xl border border-(--hero-chip-border) bg-(--hero-chip-bg) px-5 text-base font-semibold text-(--hero-chip-text) transition-colors hover:border-(--hero-chip-border-hover) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--hero-ring-focus)';

// The news: a pill under the calls to action, straight to the 3D card. Optically centred (optical-alignment.md):
// its ends are two filled shapes the same distance in, the "New" chip and the arrow's disc, so the run sits on the
// pill's middle.
const NEWS =
  'group inline-flex items-center gap-2 rounded-full border border-(--hero-chip-border) bg-(--hero-chip-bg) p-1 text-sm font-medium text-(--hero-chip-text) transition-colors hover:border-(--hero-chip-border-hover) focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--hero-ring-focus)';

// The capture is drawn at the window's width: the page's 72rem less its gutters, or the screen's on a phone.
const CAPTURE_SIZES = '(min-width: 1152px) 1088px, calc(100vw - 32px)';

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
        <p className="mt-6">
          <a href={featureHref('spaces', 'See the Space in 3D')} className={NEWS}>
            <span className="rounded-full bg-(--hero-cta) px-2 py-0.5 text-xs font-semibold text-white">
              New
            </span>
            Spaces in real 3D
            <span
              aria-hidden
              className="grid size-5 place-items-center rounded-full bg-(--hero-cta) text-white"
            >
              <ChevronRightIcon
                size={12}
                className="transition-transform group-hover:translate-x-px"
              />
            </span>
          </a>
        </p>
      </div>
      {/* The Space itself, rising out of the band's foot: its lower edge is cut by the band, as a window standing
          on the floor below the fold. */}
      <div className="relative mx-auto mt-10 w-full max-w-6xl px-4 sm:mt-14 sm:px-8">
        <div className="-mb-20 sm:-mb-28 lg:-mb-36">
          <BrowserWindow address={workAddress('livehuddle.app', 'document', 'Team Pod')}>
            <SpaceCapture
              name="hero"
              sizes={CAPTURE_SIZES}
              priority
              className="block h-auto w-full"
            />
          </BrowserWindow>
        </div>
      </div>
      {/* The floor fades into the band's foot rather than stopping at a hard edge. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-(--hero-bg) sm:h-24"
      />
    </section>
  );
}
