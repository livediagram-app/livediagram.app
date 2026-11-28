// The Floor dialog's hero art (docs/specs/011-theme/floors.md "The Floor picker"), drawn in the dialog hero header's
// tokens: what the Space stands on. Faint grid lines fade in from the title's side; in the bottom right a floor of
// tiles is laid in perspective off the band's foot, and one tile, in the accent, settles into its place twice,
// motion allowing. The title mark is a floor tile seen from above.
import {
  HERO_MOTION,
  HERO_PLACE,
  HERO_SVG,
  heroTexture,
  type HeroArt,
} from '@liveworkspace/ui/dialog-hero';

// The floor's rows, far to near: each row's top edge y and its half-width at that edge, about the centre x.
const CX = 52;
const ROWS = [
  { y: 6, half: 26 },
  { y: 14, half: 34 },
  { y: 23, half: 42 },
  { y: 33, half: 50 },
];
// Columns: lines from the far edge to the near one, as fractions across.
const COLUMNS = [-1, -0.5, 0, 0.5, 1];

const at = (row: { half: number }, f: number) => CX + row.half * f;

const PIECES = (
  <svg
    {...HERO_SVG}
    width="96"
    height="30"
    viewBox="0 0 96 30"
    overflow="visible"
    className={HERO_PLACE.bottomRight}
    data-floor-art=""
  >
    {/* The floor's outline, filled. */}
    <path
      d={`M${at(ROWS[0]!, -1)} ${ROWS[0]!.y}H${at(ROWS[0]!, 1)}L${at(ROWS[3]!, 1)} ${ROWS[3]!.y}H${at(ROWS[3]!, -1)}Z`}
      fill="var(--hero-plate)"
      stroke="var(--hero-line)"
    />
    {/* The joints between the tiles. */}
    {ROWS.slice(1, 3).map((r) => (
      <path key={r.y} d={`M${at(r, -1)} ${r.y}H${at(r, 1)}`} stroke="var(--hero-mark)" />
    ))}
    {COLUMNS.slice(1, 4).map((f) => (
      <path
        key={f}
        d={`M${at(ROWS[0]!, f)} ${ROWS[0]!.y}L${at(ROWS[3]!, f)} ${ROWS[3]!.y}`}
        stroke="var(--hero-mark)"
      />
    ))}
    {/* The tile being laid, in the accent. */}
    <path
      d={`M${at(ROWS[1]!, 0)} ${ROWS[1]!.y}H${at(ROWS[1]!, 0.5)}L${at(ROWS[2]!, 0.5)} ${ROWS[2]!.y}H${at(ROWS[2]!, 0)}Z`}
      fill="var(--hero-accent)"
      className={HERO_MOTION.float}
    />
  </svg>
);

export const floorHeroArt: HeroArt = {
  name: 'floor',
  glyph: (
    <g
      fill="none"
      stroke="var(--hero-accent)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="14" height="14" rx="2" />
      <path d="M10 3v14M3 10h14" />
    </g>
  ),
  texture: heroTexture('grid', { fade: true }),
  pieces: PIECES,
};
