// The app boards' hero art (docs/specs/009-elements/app-boards.md; team-pieces.md "Plan Board"), for a board's reader
// and its Show on the <Board> dialog. The Plan Board's, drawn in the dialog hero header's tokens: a dotted texture like the board's faint grid; in the
// bottom right a small framed board on its marker tray, three columns of card bars, one card in the accent settling
// in, motion allowing. Like the board itself it shows no plan's words. The title mark is three columns.
import type { ReactNode } from 'react';
import type { AppBoardKind } from '@livehuddle/document';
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

// Every other board's: the same small framed board on its tray, its face showing its app's kind of file in the hero's
// marks (two boxes joined for a canvas, lines of text for a document, a frame and a circle for a design, a heading over
// lines for a knowledgebase), one mark in the accent settling in, motion allowing. Never a file's words.
const FACES: Readonly<Record<Exclude<AppBoardKind, 'plan-board'>, ReactNode>> = {
  'diagram-board': (
    <>
      <rect x="16" y="9" width="18" height="10" rx="2" fill="none" stroke="var(--hero-mark)" />
      <path d="M34 14h22" stroke="var(--hero-mark)" />
      <rect
        x="56"
        y="9"
        width="22"
        height="10"
        rx="2"
        fill="var(--hero-accent)"
        className={HERO_MOTION.float}
      />
    </>
  ),
  'docs-board': (
    <>
      <rect x="16" y="7" width="40" height="3" rx="1" fill="var(--hero-mark)" />
      <path d="M16 14h62M16 18h56M16 22h60" stroke="var(--hero-mark)" />
      <rect
        x="62"
        y="6"
        width="16"
        height="5"
        rx="1"
        fill="var(--hero-accent)"
        className={HERO_MOTION.float}
      />
    </>
  ),
  'design-board': (
    <>
      <rect x="16" y="7" width="28" height="16" rx="2" fill="none" stroke="var(--hero-mark)" />
      <circle cx="62" cy="15" r="7" fill="var(--hero-accent)" className={HERO_MOTION.float} />
    </>
  ),
  'knowledge-board': (
    <>
      <rect x="16" y="6" width="10" height="17" rx="1" fill="none" stroke="var(--hero-mark)" />
      <rect
        x="32"
        y="7"
        width="30"
        height="3"
        rx="1"
        fill="var(--hero-accent)"
        className={HERO_MOTION.float}
      />
      <path d="M32 14h46M32 18h40M32 22h44" stroke="var(--hero-mark)" />
    </>
  ),
};

function boardArt(kind: Exclude<AppBoardKind, 'plan-board'>): HeroArt {
  return {
    name: kind,
    glyph: (
      <g
        fill="none"
        stroke="var(--hero-accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3.5" y="3.5" width="13" height="13" rx="2" />
        <path d="M6.5 7.5h7M6.5 10h5M6.5 12.5h6" />
      </g>
    ),
    texture: heroTexture('dots', { fade: true }),
    pieces: (
      <svg
        {...HERO_SVG}
        width="96"
        height="34"
        viewBox="0 0 96 34"
        overflow="visible"
        className={HERO_PLACE.bottomRight}
        data-app-board-art={kind}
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
        {FACES[kind]}
      </svg>
    ),
  };
}

const ARTS: Readonly<Record<AppBoardKind, HeroArt>> = {
  'diagram-board': boardArt('diagram-board'),
  'plan-board': planBoardHeroArt,
  'docs-board': boardArt('docs-board'),
  'design-board': boardArt('design-board'),
  'knowledge-board': boardArt('knowledge-board'),
};

/** A board's hero art, made once per board. */
export function appBoardHeroArt(kind: AppBoardKind): HeroArt {
  return ARTS[kind];
}
