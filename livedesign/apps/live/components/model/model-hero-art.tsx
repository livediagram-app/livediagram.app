// The model dialogs' hero art (liveworkspace/docs/specs/004-index/dialog-hero-header.md), drawn in the hero header's
// tokens. 3D Print: the grid of a build plate fading toward the title, and in the bottom right a part on its plate
// with a nozzle above it laying the next layer, motion allowing. Make 3D from an Icon: a flat icon tile, a dashed
// arrow, and the same shape standing up as a solid, floating.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const PRINT_PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    className={HERO_PLACE.bottomRight}
    data-model-print-art=""
  >
    {/* The plate, seen from above and to one side. */}
    <path
      d="M14 27 48 19l34 8-34 6Z"
      fill="var(--hero-wash)"
      stroke="var(--hero-line)"
      strokeLinejoin="round"
    />
    {/* The part on it. */}
    <g stroke="var(--hero-line)" strokeLinejoin="round">
      <path d="M38 24.5V15l10-2.5 10 2.5v9.5L48 27Z" fill="var(--hero-plate)" />
      <path d="M38 15 48 17.5 58 15M48 17.5V27" fill="none" />
    </g>
    {/* The nozzle laying the next layer. */}
    <g className={HERO_MOTION.float}>
      <path
        d="M44 3h8v4l-2.5 3h-3L44 7Z"
        fill="var(--hero-plate)"
        stroke="var(--hero-mark)"
        strokeLinejoin="round"
      />
      <path d="M48 10.5v1.5" stroke="var(--hero-accent)" strokeWidth="1.5" strokeLinecap="round" />
    </g>
    <path
      d="M40 15.6 48 13.6"
      stroke="var(--hero-accent)"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const modelPrintHeroArt: HeroArt = {
  name: 'model-print',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 2.5 17 6.25v7.5L10 17.5 3 13.75v-7.5Z" fill="var(--hero-wash)" />
      <path d="M3 6.25 10 10l7-3.75M10 10v7.5" />
    </g>
  ),
  texture: heroTexture('grid'),
  pieces: PRINT_PIECES,
};

const ICON_PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="32"
    viewBox="0 0 96 32"
    className={HERO_PLACE.bottomRight}
    data-model-icon-art=""
  >
    {/* A flat icon. */}
    <rect
      x="6"
      y="8"
      width="20"
      height="20"
      rx="4"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path
      d="m11 22 4-5 3 3 4-6"
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Made 3D. */}
    <g
      fill="none"
      stroke="var(--hero-mark)"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M34 18h10" strokeDasharray="2.5 2.5" />
      <path d="M42.5 15l3.5 3-3.5 3" />
    </g>
    <g className={HERO_MOTION.float} strokeLinejoin="round">
      <path
        d="M58 25V12l14-5 14 5v13l-14 5Z"
        fill="var(--hero-plate)"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      <path
        d="M58 12 72 17l14-5M72 17v13"
        fill="none"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
      />
      <path
        d="m63 22 4-4 3 2 4-5"
        fill="none"
        stroke="var(--hero-mark)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const modelIconHeroArt: HeroArt = {
  name: 'model-icon',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="14" height="14" rx="3" fill="var(--hero-wash)" />
      <path d="m6.5 13 2.5-3 2 2 2.5-3.5" />
    </g>
  ),
  texture: heroTexture('dots'),
  pieces: ICON_PIECES,
};
