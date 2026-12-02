// The model dialogs' hero art (liveworkspace/docs/specs/004-index/dialog-hero-header.md), drawn in the hero header's
// tokens. 3D Print: the grid of a build plate fading toward the title, and in the bottom right a part on its plate
// with a nozzle above it laying the next layer, motion allowing. An Icon made 3D: a flat icon tile, a dashed
// arrow, and the same shape standing up as a solid, floating. The cluster popovers (ModelClusterPopover): the print
// estimate, a stopwatch mark and a spool feeding a layered print, bobbing twice; View, a cube mark and a camera
// sighting the cube; Snap, a magnet mark and a block landing on a ruler's tick; Ask AI, the sparkle mark and a part on
// its plate with a sparkle over it, bobbing.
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

const STROKE = {
  fill: 'none',
  stroke: 'var(--hero-accent)',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export const modelEstimateHeroArt: HeroArt = {
  name: 'model-estimate',
  glyph: (
    <g {...STROKE}>
      <circle cx="10" cy="11" r="6" />
      <path d="M10 7.75V11l2 1.25M8 2.75h4" />
    </g>
  ),
  texture: heroTexture('baseline'),
  pieces: (
    <svg
      {...HERO_SVG}
      width="96"
      height="30"
      viewBox="0 0 96 30"
      className={`${HERO_PLACE.bottomRight} ${HERO_MOTION.float}`}
    >
      {/* A print, its layers stacked. */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={8 + i * 1.5}
          y={26 - (i + 1) * 4}
          width={34 - i * 3}
          height="3.2"
          rx="1"
          fill={i % 2 ? 'var(--hero-line)' : 'var(--hero-mark)'}
        />
      ))}
      {/* A spool, its filament running to the print. */}
      <circle
        cx="72"
        cy="15"
        r="11"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
        strokeWidth="1.5"
      />
      <circle cx="72" cy="15" r="6.5" fill="var(--hero-mark)" />
      <circle cx="72" cy="15" r="2.25" fill="var(--hero-paper)" />
      <path d="M61.5 18Q52 21 44 9" fill="none" stroke="var(--hero-mark)" strokeWidth="1.5" />
    </svg>
  ),
};

export const modelViewHeroArt: HeroArt = {
  name: 'model-view',
  glyph: (
    <g {...STROKE}>
      <path d="M10 2.75 16.5 6.5v7L10 17.25 3.5 13.5v-7Z" />
      <path d="M3.5 6.5 10 10.25l6.5-3.75M10 10.25v7" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="96"
      height="30"
      viewBox="0 0 96 30"
      className={HERO_PLACE.bottomRight}
    >
      {/* The cube. */}
      <path d="M64 2 78 8v14L64 29 50 22V8Z" fill="var(--hero-wash)" stroke="var(--hero-line)" />
      <path d="M50 8 64 15l14-7M64 15v14" fill="none" stroke="var(--hero-line)" />
      <path d="M64 2 78 8 64 15 50 8Z" fill="var(--hero-mark)" />
      {/* A camera, its sight lines to the cube. */}
      <rect x="8" y="12" width="16" height="11" rx="2.5" fill="var(--hero-mark)" />
      <path d="M24 15.5 30 12v11l-6-3.5Z" fill="var(--hero-mark)" />
      <path
        d="M31 14 52 9M31 21 58 17"
        fill="none"
        stroke="var(--hero-line)"
        strokeDasharray="2 2.5"
      />
    </svg>
  ),
};

export const modelSnapHeroArt: HeroArt = {
  name: 'model-snap',
  glyph: (
    <g {...STROKE}>
      <path d="M5 3v6.5a5 5 0 0 0 10 0V3M5 3h3.25v6.5a1.75 1.75 0 0 0 3.5 0V3H15" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="96"
      height="30"
      viewBox="0 0 96 30"
      className={HERO_PLACE.bottomRight}
    >
      {/* A ruler, a tick each step. */}
      <path d="M6 27h84" fill="none" stroke="var(--hero-line)" />
      <path
        d="M10 27v-4M22 27v-4M34 27v-4M46 27v-6M58 27v-4M70 27v-4M82 27v-4"
        fill="none"
        stroke="var(--hero-line)"
      />
      {/* The block, landing square on a tick. */}
      <g className={HERO_MOTION.float}>
        <rect x="46" y="6" width="24" height="13" rx="2" fill="var(--hero-mark)" />
      </g>
      <path d="M40 12.5h-12" fill="none" stroke="var(--hero-line)" strokeDasharray="2 2.5" />
    </svg>
  ),
};

export const modelAiHeroArt: HeroArt = {
  name: 'model-ai',
  // A sparkle with a small one beside it, in the accent: every app's AI mark.
  glyph: (
    <g fill="var(--hero-accent)">
      <path d="M9 2.5c.4 2.9 1.6 4.1 4.5 4.5-2.9.4-4.1 1.6-4.5 4.5-.4-2.9-1.6-4.1-4.5-4.5 2.9-.4 4.1-1.6 4.5-4.5z" />
      <path d="M14.5 11c.25 1.6.9 2.25 2.5 2.5-1.6.25-2.25.9-2.5 2.5-.25-1.6-.9-2.25-2.5-2.5 1.6-.25 2.25-.9 2.5-2.5z" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="96"
      height="34"
      viewBox="0 0 96 34"
      className={`${HERO_PLACE.bottomRight} overflow-visible`}
    >
      {/* The plate, seen from above and to one side. */}
      <path
        d="M14 27 48 19l34 8-34 6Z"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
        strokeLinejoin="round"
      />
      {/* A part standing on it. */}
      <path d="M38 24v-9l10-3 10 3v9l-10 3Z" fill="var(--hero-mark)" />
      <path d="M38 15l10 3 10-3M48 18v9" fill="none" stroke="var(--hero-plate)" strokeWidth="1" />
      {/* The sparkle over its corner, bobbing. */}
      <g className={HERO_MOTION.float}>
        <path
          d="M68 3c.4 2.9 1.6 4.1 4.5 4.5-2.9.4-4.1 1.6-4.5 4.5-.4-2.9-1.6-4.1-4.5-4.5 2.9-.4 4.1-1.6 4.5-4.5z"
          fill="var(--hero-accent)"
        />
      </g>
    </svg>
  ),
};

export const modelPartsHeroArt: HeroArt = {
  name: 'model-parts',
  glyph: (
    <g {...STROKE}>
      <path d="m10 2.75 7 3.75-7 3.75-7-3.75Z" />
      <path d="m3 10 7 3.75L17 10M3 13.75l7 3.75 7-3.75" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="96"
      height="30"
      viewBox="0 0 96 30"
      className={`${HERO_PLACE.bottomRight} ${HERO_MOTION.float}`}
    >
      {/* Rows of a list, the middle one picked. */}
      <rect
        x="4"
        y="3"
        width="40"
        height="6"
        rx="2"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
      />
      <rect x="4" y="12" width="40" height="6" rx="2" fill="var(--hero-mark)" />
      <rect
        x="4"
        y="21"
        width="40"
        height="6"
        rx="2"
        fill="var(--hero-wash)"
        stroke="var(--hero-line)"
      />
      {/* The parts they name: a box and a cylinder on the plate. */}
      <path d="M58 11 66 7l8 4v9l-8 4-8-4Z" fill="var(--hero-mark)" />
      <path d="M58 11l8 4 8-4M66 15v9" fill="none" stroke="var(--hero-paper)" strokeWidth="1.25" />
      <ellipse cx="85" cy="12" rx="5" ry="2" fill="var(--hero-wash)" stroke="var(--hero-line)" />
      <path d="M80 12v10a5 2 0 0 0 10 0V12" fill="var(--hero-wash)" stroke="var(--hero-line)" />
    </svg>
  ),
};

// Plates: a stack of build plates mark, and three plates side by side, a part on two of them, the middle one lit.
export const modelPlatesHeroArt: HeroArt = {
  name: 'model-plates',
  glyph: (
    <g {...STROKE}>
      <path d="M3 13 10 16l7-3M3 9.5 10 12.5l7-3M10 4 3 7l7 3 7-3Z" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: (
    <svg
      {...HERO_SVG}
      width="96"
      height="30"
      viewBox="0 0 96 30"
      className={HERO_PLACE.bottomRight}
    >
      <rect x="4" y="18" width="26" height="8" rx="1.5" fill="none" stroke="var(--hero-line)" />
      <rect x="35" y="18" width="26" height="8" rx="1.5" fill="var(--hero-mark)" opacity="0.35" />
      <rect x="66" y="18" width="26" height="8" rx="1.5" fill="none" stroke="var(--hero-line)" />
      <rect x="11" y="10" width="10" height="8" rx="1" fill="none" stroke="var(--hero-line)" />
      <g className={HERO_MOTION.float}>
        <rect x="42" y="7" width="12" height="11" rx="1.5" fill="var(--hero-mark)" />
      </g>
    </svg>
  ),
};
