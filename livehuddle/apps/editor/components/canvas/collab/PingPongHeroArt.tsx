// The Ping-Pong game panel's hero art (docs/specs/009-elements/social-pieces.md "The game panel"), drawn in the dialog
// hero header's tokens: a game at the table. Rings spread from the bottom right like a ball's bounce, where a table
// seen from above rises from the band's foot, its centre line and net, a paddle at each end (the near one in the
// accent) and the ball over the net, bobbing twice, motion allowing. The title mark is a paddle and its ball.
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
    height="30"
    viewBox="0 0 96 30"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
    data-ping-pong-art=""
  >
    {/* The table top, rising from the band's foot, its centre line and the net across it. */}
    <rect
      x="16"
      y="9"
      width="64"
      height="24"
      rx="2.5"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <path d="M18 21H78" stroke="var(--hero-faint)" strokeWidth="1" />
    <path d="M48 6V33" stroke="var(--hero-mark)" strokeWidth="2" strokeLinecap="round" />
    {/* The far paddle, in the mark, and the near one, in the accent. */}
    <circle cx="10" cy="16" r="5" fill="var(--hero-mark)" />
    <path d="M6 20l-3.5 3.5" stroke="var(--hero-mark)" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="86" cy="22" r="5" fill="var(--hero-accent)" />
    <path d="M90 26l3.5 3.5" stroke="var(--hero-accent)" strokeWidth="2.2" strokeLinecap="round" />
    {/* The ball over the net. */}
    <circle
      cx="56"
      cy="4"
      r="2.75"
      fill="var(--hero-soft)"
      stroke="var(--hero-accent)"
      strokeWidth="1.25"
      className={HERO_MOTION.float}
    />
  </svg>
);

export const pingPongHeroArt: HeroArt = {
  name: 'ping-pong',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* A paddle's blade, filled, its short thick handle, and the ball beside it. */}
      <circle cx="8" cy="9" r="5.25" fill="var(--hero-accent)" />
      <path d="M11.75 12.75l3.75 3.75" strokeWidth="3" />
      <circle cx="15.75" cy="4.25" r="1.75" />
    </g>
  ),
  texture: heroTexture('rings', { from: 'bottom-right' }),
  pieces: PIECES,
};
