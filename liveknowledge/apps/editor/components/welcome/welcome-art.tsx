// The welcome wizard's hero art (docs/specs/030-knowledgebase/welcome-wizard.md "The modal"): a module constant, so
// the band paints once; every colour is a hero token. The mark is a sparkle over an open book; on the band, a sparkle
// that bobs twice (motion allowing) over the three things the wizard sets, rising off the band's foot: a palette card
// of swatches (Theme), a shield with a tick (AI Editing) and a calendar page with a tick (Review Period).
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroStar,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

/** The title mark: an open book, a sparkle over its spine. */
const BOOK_GLYPH = (
  <g fill="none" stroke="var(--hero-accent)" strokeLinecap="round" strokeLinejoin="round">
    <path
      d="M10 7.2c-1.7-1.2-4-1.7-6.5-1.5v9.6c2.5-.2 4.8.3 6.5 1.5 1.7-1.2 4-1.7 6.5-1.5V5.7c-2.5-.2-4.8.3-6.5 1.5Z"
      strokeWidth="1.5"
    />
    <path d="M10 7.2v9.4" strokeWidth="1.5" />
    <path d={heroStar(10, 2.6, 2.1)} fill="var(--hero-accent)" strokeWidth="0.6" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    className={HERO_PLACE.bottomRight}
    data-welcome-hero=""
  >
    {/* The sparkle, bobbing over the three. */}
    <path className={HERO_MOTION.float} d={heroStar(6, 8, 4.5)} fill="var(--hero-accent)" />
    {/* Theme: a card of three swatches. */}
    <rect
      x="12"
      y="12"
      width="22"
      height="26"
      rx="4"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <circle cx="18.5" cy="19" r="3" fill="var(--hero-accent)" />
    <circle cx="27.5" cy="19" r="3" fill="var(--hero-soft)" />
    <circle cx="18.5" cy="27.5" r="3" fill="var(--hero-mark)" opacity="0.6" />
    <circle cx="27.5" cy="27.5" r="3" fill="var(--hero-line)" />
    {/* AI Editing: a shield with a tick. */}
    <path
      d="M48 8l9 3.4v6.6c0 5.6-3.8 9.6-9 11.5-5.2-1.9-9-5.9-9-11.5v-6.6Z"
      fill="var(--hero-plate)"
      stroke="var(--hero-accent)"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M44.2 18.8l2.8 2.8 5-5.4"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Review Period: a calendar page, its rings and a tick, running off the band's foot. */}
    <rect
      x="63"
      y="9"
      width="27"
      height="30"
      rx="4"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M63 16.5h27" stroke="var(--hero-line)" />
    <path d="M70 6.5v5M83 6.5v5" stroke="var(--hero-mark)" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M70.5 25.5l3.4 3.4 6.4-7"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const welcomeHeroArt: HeroArt = {
  name: 'knowledge-welcome',
  glyph: BOOK_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
