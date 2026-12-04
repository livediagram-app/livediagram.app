// The Report a Bug dialog's hero art (liveworkspace/docs/specs/007-community/bug-reports.md "The dialog";
// dialog-hero-header.md "Art"): a page with its text blocked out, a dashed frame picked around one part of it, and
// the bug in the accent crawling onto its corner, bobbing twice. The title mark is a bug.
// Every app's footer opens it (@liveworkspace/bug-report/ui), so it is shared art
// (@liveworkspace/ui/dialog-hero-art/bug-report).
import { HERO_MOTION, HERO_PLACE, HERO_SVG, heroTexture, type HeroArt } from '../hero-art';

/** A bug: a round body split down its back, a head, three legs a side, in the accent. */
export const BUG_REPORT_GLYPH = (
  <g
    stroke="var(--hero-accent)"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  >
    <path d="M7.4 5.6a2.6 2.6 0 0 1 5.2 0" />
    <rect x="6" y="6.4" width="8" height="10.4" rx="4" fill="var(--hero-accent)" />
    <path d="M10 8.2v7.4" stroke="var(--hero-wash)" />
    <path d="M6 9.6H3.4M6 12.6H3M6.4 15.4l-2.2 1.8M14 9.6h2.6M14 12.6h3M13.6 15.4l2.2 1.8" />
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
    {/* The page, its words blocked out. */}
    <path
      d="M14 31V9a5 5 0 0 1 5-5h50a5 5 0 0 1 5 5v22Z"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    <rect x="21" y="11" width="22" height="3.5" rx="1.75" fill="var(--hero-mark)" />
    <rect x="21" y="19" width="40" height="3" rx="1.5" fill="var(--hero-line)" />
    <rect x="21" y="25.5" width="30" height="3" rx="1.5" fill="var(--hero-line)" />
    {/* The part picked: a dashed frame around one line. */}
    <rect
      x="17.5"
      y="15.5"
      width="48"
      height="10"
      rx="3"
      fill="none"
      stroke="var(--hero-accent)"
      strokeDasharray="3 2.5"
    />
    {/* The bug, crawling onto the page's corner. */}
    <g className={HERO_MOTION.float}>
      <path
        d="M80.6 6.4a2.4 2.4 0 0 1 4.8 0"
        fill="none"
        stroke="var(--hero-accent)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect x="77.5" y="7" width="11" height="13" rx="5.5" fill="var(--hero-accent)" />
      <path d="M83 9.5v8.5" stroke="var(--hero-wash)" strokeWidth="1.3" strokeLinecap="round" />
      <path
        d="M77.5 11h-3M77.5 14.5h-3.4M78 18l-2.4 2M88.5 11h3M88.5 14.5h3.4M88 18l2.4 2"
        stroke="var(--hero-accent)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const bugReportHeroArt: HeroArt = {
  name: 'bug-report',
  glyph: BUG_REPORT_GLYPH,
  texture: heroTexture('dots', { fade: true }),
  pieces: PIECES,
};
