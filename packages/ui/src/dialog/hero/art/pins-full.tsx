// The Pinned is Full dialog's hero art (liveworkspace/docs/specs/004-index/one-explorer.md "Pinned"): Home's six pins as
// a row of tiles rising from the bottom right edge, the one chosen to make room lifted a little out of its place in the
// accent, a ring spreading from it twice, and the new pin waiting low beside the row. All of it stays low, clear of the
// title's words and the close button. The title mark is a pin.
// The Explorer's dialog, in every app, so it lives here (@liveworkspace/ui/dialog-hero-art/pins-full).
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

/** A push pin, leaning, in the accent. */
export const PINS_FULL_GLYPH = (
  <g
    fill="none"
    stroke="var(--hero-accent)"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M11.9 3.1l5 5-2.8 1-3.2 3.2.4 3.7-1.6 1.6-6.3-6.3 1.6-1.6 3.7.4 3.2-3.2z" />
    <path d="M6.6 13.4L3 17" />
  </g>
);

// Three tiles over three, each 15 wide and 11 tall; the second of the top row is the one lifted out.
const TILES = [0, 1, 2].flatMap((col) => [0, 1].map((row) => ({ col, row })));
const tileX = (col: number) => 30 + col * 19;
const tileY = (row: number) => 7 + row * 13;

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
      d="M24 31V6a4 4 0 0 1 4-4h57a4 4 0 0 1 4 4v25Z"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {TILES.map(({ col, row }) =>
      col === 1 && row === 0 ? (
        <rect
          key={`${col}-${row}`}
          x={tileX(col) + 0.5}
          y={tileY(row) + 0.5}
          width="14"
          height="10"
          rx="2.5"
          fill="none"
          stroke="var(--hero-mark)"
          strokeDasharray="2 2"
        />
      ) : (
        <g key={`${col}-${row}`}>
          <rect
            x={tileX(col)}
            y={tileY(row)}
            width="15"
            height="11"
            rx="2.5"
            fill="var(--hero-wash)"
            stroke="var(--hero-line)"
          />
          <rect
            x={tileX(col) + 3}
            y={tileY(row) + 7}
            width="7"
            height="1.6"
            rx="0.8"
            fill="var(--hero-mark)"
          />
        </g>
      ),
    )}
    {/* The pin lifted a little out of its place to make room. */}
    <rect
      x={tileX(1) + 3}
      y="-3"
      width="15"
      height="11"
      rx="2.5"
      fill="var(--hero-paper)"
      stroke="var(--hero-accent)"
      strokeWidth="1.4"
    />
    <circle
      cx={tileX(1) + 10.5}
      cy="2.5"
      r="7"
      fill="none"
      stroke="var(--hero-accent)"
      strokeOpacity="0.5"
      className={HERO_MOTION.ring}
    />
    {/* The new pin, waiting low beside the row. */}
    <g transform="translate(8 15)" stroke="var(--hero-accent)" strokeWidth="1.4" fill="none">
      <path d="M8.6 1.2l3.6 3.6-2 .7-2.3 2.3.3 2.6-1.1 1.1-4.5-4.5 1.1-1.1 2.6.3 2.3-2.3z" />
      <path d="M4.8 8.6L2.3 11.1" strokeLinecap="round" />
    </g>
  </svg>
);

export const pinsFullHeroArt: HeroArt = {
  name: 'pins-full',
  glyph: PINS_FULL_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
