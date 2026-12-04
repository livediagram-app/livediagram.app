// The gathering pieces' modal hero art (docs/specs/009-elements/gathering-pieces.md), drawn in the dialog hero header's
// tokens: the Board's (a corner of a chequered board with a knight on it, the knight in the accent, settling once,
// motion allowing; a crown for its mark), the Sing modal's (a microphone and three notes rising, the notes floating;
// a mic for its mark) and the Balloons' message (three balloons on their strings, one in the accent).
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const GLYPH_STROKE = {
  fill: 'none',
  stroke: 'var(--hero-accent)',
  strokeWidth: '1.8',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const BOARD_PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
  >
    <rect
      x="30"
      y="2"
      width="60"
      height="30"
      rx="2"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {[0, 1, 2, 3, 4, 5].map((c) =>
      [0, 1, 2].map((r) =>
        (c + r) % 2 === 0 ? (
          <rect
            key={`${c}${r}`}
            x={30 + c * 10}
            y={2 + r * 10}
            width="10"
            height="10"
            fill="var(--hero-soft)"
          />
        ) : null,
      ),
    )}
    <g className={HERO_MOTION.float}>
      <path
        d="M66 28h10l-1-4c2-3 2-8-2-11l-1-3-2 3c-3 1-5 3-5 6l3-1-2 4z"
        fill="var(--hero-accent)"
        stroke="var(--hero-line)"
        strokeLinejoin="round"
      />
    </g>
    <circle cx="44" cy="17" r="3.5" fill="var(--hero-mark)" />
  </svg>
);

export const chessHeroArt: HeroArt = {
  name: 'chess-board',
  glyph: (
    <g {...GLYPH_STROKE}>
      <path d="M4 15h12l1-8-4 3-3-5-3 5-4-3z" />
      <path d="M4 17.5h12" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: BOARD_PIECES,
};

const SING_PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
  >
    <path d="M70 30V18" stroke="var(--hero-line)" strokeWidth="2" strokeLinecap="round" />
    <path d="M62 31h16" stroke="var(--hero-line)" strokeWidth="2" strokeLinecap="round" />
    <rect
      x="65"
      y="4"
      width="10"
      height="15"
      rx="5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M66 9h8M66 12h8" stroke="var(--hero-mark)" strokeLinecap="round" />
    <g className={HERO_MOTION.float} fill="var(--hero-accent)">
      <circle cx="40" cy="22" r="3" />
      <path d="M43 22V10l6-2v3l-6 2" stroke="var(--hero-accent)" strokeWidth="1.4" />
      <circle cx="52" cy="14" r="2.5" />
      <path d="M54.5 14V5" stroke="var(--hero-accent)" strokeWidth="1.4" />
    </g>
  </svg>
);

export const karaokeHeroArt: HeroArt = {
  name: 'karaoke',
  glyph: (
    <g {...GLYPH_STROKE}>
      <rect x="7" y="2.5" width="6" height="9.5" rx="3" />
      <path d="M4.5 10a5.5 5.5 0 0 0 11 0M10 15.5V18" />
    </g>
  ),
  texture: heroTexture('rings', { from: 'bottom-right' }),
  pieces: SING_PIECES,
};

const BALLOON_PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
  >
    <path d="M58 20l6 13M72 18l-6 15M84 21l-18 12" fill="none" stroke="var(--hero-line)" />
    <ellipse cx="58" cy="12" rx="7" ry="8.5" fill="var(--hero-plate)" stroke="var(--hero-line)" />
    <g className={HERO_MOTION.float}>
      <ellipse cx="72" cy="9" rx="7" ry="8.5" fill="var(--hero-accent)" stroke="var(--hero-line)" />
    </g>
    <ellipse cx="85" cy="13" rx="6" ry="7.5" fill="var(--hero-soft)" stroke="var(--hero-line)" />
  </svg>
);

export const balloonsHeroArt: HeroArt = {
  name: 'balloons',
  glyph: (
    <g {...GLYPH_STROKE}>
      <ellipse cx="10" cy="8" rx="5" ry="6" />
      <path d="M10 14l-1 1.5h2zM10 15.5c-1 1.5 1 2.5 0 3" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: BALLOON_PIECES,
};
