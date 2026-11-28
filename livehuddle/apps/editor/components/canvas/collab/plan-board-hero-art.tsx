// The Plan Board's hero art (docs/specs/009-elements/team-pieces.md "Plan Board"), for its reader and its Show on the
// Plan Board dialog, drawn in the dialog hero header's tokens: a dotted texture like the board's faint grid; in the
// bottom right a small framed board on its marker tray, three columns of card bars, one card in the accent settling
// in, motion allowing. Like the board itself it shows no plan's words. The title mark is three columns.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

const COLUMNS = [16, 40, 64] as const;

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="34"
    viewBox="0 0 96 34"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
    data-plan-board-art=""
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
    {COLUMNS.map((x) => (
      <g key={x}>
        <rect x={x} y="6" width="16" height="3" rx="1" fill="var(--hero-mark)" />
        <rect x={x} y="12" width="16" height="4" rx="1" fill="none" stroke="var(--hero-mark)" />
      </g>
    ))}
    <rect x="16" y="19" width="16" height="4" rx="1" fill="none" stroke="var(--hero-mark)" />
    <rect
      x="40"
      y="19"
      width="16"
      height="4"
      rx="1"
      fill="var(--hero-accent)"
      className={HERO_MOTION.float}
    />
  </svg>
);

export const planBoardHeroArt: HeroArt = {
  name: 'plan-board',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3.5" y="3.5" width="13" height="13" rx="2" />
      <path d="M7.5 6.5v5M10 6.5v7M12.5 6.5v3" />
    </g>
  ),
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
