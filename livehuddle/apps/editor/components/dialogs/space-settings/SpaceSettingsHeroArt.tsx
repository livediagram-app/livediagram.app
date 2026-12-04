// Space Settings' hero art (docs/specs/011-theme/space-settings.md "The screen"), drawn in the dialog hero header's
// tokens: a floor of tiles laid in perspective in the bottom right, a cloud drifting over it, and the sun, in the
// accent, rising into its place twice, motion allowing. The title mark is a sun over a floor.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

// The floor's rows, far to near: each row's top edge y and its half-width at that edge, about the centre x.
const CX = 70;
const ROWS = [
  { y: 22, half: 24 },
  { y: 28, half: 30 },
  { y: 35, half: 37 },
  { y: 43, half: 45 },
];
const COLUMNS = [-0.5, 0, 0.5];
const at = (row: { half: number }, f: number) => CX + row.half * f;
const far = ROWS[0]!;
const near = ROWS[3]!;

const PIECES = (
  <svg
    {...HERO_SVG}
    width="124"
    height="44"
    viewBox="0 0 124 44"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
    data-space-settings-art=""
  >
    {/* The floor, filled, and the joints between its tiles. */}
    <path
      d={`M${at(far, -1)} ${far.y}H${at(far, 1)}L${at(near, 1)} ${near.y}H${at(near, -1)}Z`}
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {ROWS.slice(1, 3).map((r) => (
      <path key={r.y} d={`M${at(r, -1)} ${r.y}H${at(r, 1)}`} stroke="var(--hero-mark)" />
    ))}
    {COLUMNS.map((f) => (
      <path
        key={f}
        d={`M${at(far, f)} ${far.y}L${at(near, f)} ${near.y}`}
        stroke="var(--hero-mark)"
      />
    ))}
    {/* A cloud over the floor's far edge. */}
    <path
      d="M88 14h14a4 4 0 000-8 6 6 0 00-11.4-1.6A4.6 4.6 0 0088 14z"
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {/* The sun, in the accent, rising into its place. */}
    <g className={HERO_MOTION.float}>
      <circle cx="46" cy="10" r="5" fill="var(--hero-accent)" />
      <path
        d="M46 1v2M37 10h2M53 10h2M39.6 3.6l1.4 1.4M52.4 3.6L51 5"
        stroke="var(--hero-accent)"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const spaceSettingsHeroArt: HeroArt = {
  name: 'space-settings',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="10" cy="5" r="2.2" />
      <path d="M5.5 10h9l2.5 8h-14z" />
      <path d="M4.3 14h11.4M10 10v8" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: PIECES,
};
