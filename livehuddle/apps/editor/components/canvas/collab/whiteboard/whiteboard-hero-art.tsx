// The Whiteboard drawing view's hero art (docs/specs/009-elements/whiteboard.md "The drawing view"), drawn in the
// dialog hero header's tokens: a dotted texture like a board's faint grid; in the bottom right a small whiteboard on
// its tray with a box, an arrow and a squiggle on it, the squiggle in the accent, settling in twice, motion allowing.
// The title mark is a marker pen.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
    data-whiteboard-art=""
  >
    <rect
      x="6"
      y="2"
      width="84"
      height="27"
      rx="2.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M18 31h60" stroke="var(--hero-line)" strokeWidth="2" strokeLinecap="round" />
    <rect x="14" y="9" width="16" height="11" rx="1.5" fill="none" stroke="var(--hero-mark)" />
    <path
      d="M33 14.5h12M41 11.5l4 3-4 3"
      fill="none"
      stroke="var(--hero-mark)"
      strokeLinecap="round"
    />
    <path
      d="M52 19c3-8 6-8 8-2s5 6 8-1 5-6 8 0"
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="2"
      strokeLinecap="round"
      className={HERO_MOTION.float}
    />
  </svg>
);

export const whiteboardHeroArt: HeroArt = {
  name: 'whiteboard',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M13.5 3.5l3 3-8.5 8.5H5v-3z" />
      <path d="M11.5 5.5l3 3M4 17.5h12" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
