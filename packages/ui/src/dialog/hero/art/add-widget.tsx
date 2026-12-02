// The Add Widget dialog's hero art (liveworkspace/docs/specs/004-index/one-explorer.md "Widgets you add"): Home's
// dashboard as a plate rising from the bottom right edge, a wide panel and two narrow ones in place, and a dashed slot
// at the top of the side column where a new widget, in the accent, is landing, a ring spreading from it twice. All of
// it stays low, clear of the title's words and the close button. The title mark is a panel with a plus.
// The Explorer's dialog, in every app, so it lives here (@liveworkspace/ui/dialog-hero-art/add-widget).
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

/** A panel with a plus, in the accent. */
export const ADD_WIDGET_GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="3" width="9" height="14" rx="2" />
    <rect x="14.5" y="3" width="3.5" height="5.5" rx="1.2" />
    <path d="M16.25 11.5v5.5M13.5 14.25H19" />
  </g>
);

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="30"
    viewBox="0 0 96 30"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
  >
    <path
      d="M20 31V6a4 4 0 0 1 4-4h61a4 4 0 0 1 4 4v25Z"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {/* The main column's wide panel. */}
    <rect
      x="25"
      y="7"
      width="36"
      height="24"
      rx="2.5"
      fill="var(--hero-wash)"
      stroke="var(--hero-line)"
    />
    <rect x="29" y="11" width="13" height="1.8" rx="0.9" fill="var(--hero-mark)" />
    <rect
      x="29"
      y="16"
      width="12"
      height="9"
      rx="1.5"
      fill="var(--hero-paper)"
      stroke="var(--hero-line)"
    />
    <rect
      x="44"
      y="16"
      width="12"
      height="9"
      rx="1.5"
      fill="var(--hero-paper)"
      stroke="var(--hero-line)"
    />
    {/* The side column: the dashed slot at its top, a panel under it. */}
    <rect
      x="65.5"
      y="7.5"
      width="18"
      height="9"
      rx="2.5"
      fill="none"
      stroke="var(--hero-mark)"
      strokeDasharray="2 2"
    />
    <rect
      x="65"
      y="20"
      width="19"
      height="11"
      rx="2.5"
      fill="var(--hero-wash)"
      stroke="var(--hero-line)"
    />
    <rect x="68" y="24" width="9" height="1.6" rx="0.8" fill="var(--hero-mark)" />
    {/* The new widget, landing in its slot. */}
    <rect
      x="68"
      y="-4"
      width="19"
      height="10"
      rx="2.5"
      fill="var(--hero-paper)"
      stroke="var(--hero-accent)"
      strokeWidth="1.4"
    />
    <path
      d="M77.5 -1.6v5.2M74.9 1h5.2"
      stroke="var(--hero-accent)"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <circle
      cx="77.5"
      cy="1"
      r="8"
      fill="none"
      stroke="var(--hero-accent)"
      strokeOpacity="0.5"
      className={HERO_MOTION.ring}
    />
  </svg>
);

export const addWidgetHeroArt: HeroArt = {
  name: 'add-widget',
  glyph: ADD_WIDGET_GLYPH,
  texture: heroTexture('grid', { fade: true }),
  pieces: PIECES,
};
