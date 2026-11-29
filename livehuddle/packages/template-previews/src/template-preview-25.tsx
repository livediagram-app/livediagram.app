import { FURNITURE, Room, WALL } from './template-preview-23';
import {
  GRASS,
  PATH,
  PICKET,
  DECK,
  POOL,
  STAGE_FRONT,
  STAGE_TOP,
  TARMAC,
  VELVET,
  WOOD,
} from './template-preview-24';

// The site pieces the hand-drawn Spaces' groups share (the fenced lawn, a site scaled onto the 80 x 50 tile, rooms
// with their doorways, water and roads). The Campus Spaces it once drew are group 33's now, drawn from their builders'
// plans (template-preview-33.tsx).

export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Rect = readonly [x: number, y: number, w: number, h: number];

// A site `width` x `height` canvas px, scaled to fit 74 x 44 and centred on the tile.
export function site(width: number, height: number) {
  const k = Math.min(74 / width, 44 / height);
  const ox = (80 - width * k) / 2;
  const oy = (50 - height * k) / 2;
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    X: (v: number) => r(ox + v * k),
    Y: (v: number) => r(oy + v * k),
    L: (v: number) => r(v * k),
    width,
    height,
  };
}
export type Site = ReturnType<typeof site>;

// The lawn and its fence, open at the gate in the bottom run.
export function Lawn({ s, gate }: { s: Site; gate: number }) {
  const [l, t, r, b] = [s.X(0), s.Y(0), s.X(s.width), s.Y(s.height)];
  return (
    <>
      <rect x={l} y={t} width={r - l} height={b - t} rx="1.5" fill={GRASS} />
      <path
        d={`M${s.X(gate - 72)} ${b}H${l}V${t}H${r}V${b}H${s.X(gate + 72)}`}
        fill="none"
        stroke={PICKET}
        strokeWidth="0.8"
        strokeDasharray="1.2 0.8"
      />
    </>
  );
}

export const Paths = ({ s, paths }: { s: Site; paths: readonly Rect[] }) => (
  <>
    {paths.map(([x, y, w, h]) => (
      <rect key={`${x}-${y}`} x={s.X(x)} y={s.Y(y)} width={s.L(w)} height={s.L(h)} fill={PATH} />
    ))}
  </>
);

export const Rooms = ({ s, rooms }: { s: Site; rooms: readonly (readonly [...Rect, Side])[] }) => (
  <>
    {rooms.map(([x, y, w, h, door]) => (
      <Room key={`${x}-${y}`} x={s.X(x)} y={s.Y(y)} w={s.L(w)} h={s.L(h)} door={door} />
    ))}
  </>
);

// A stage: its top over its front edge.
export const Stage = ({ s, at: [x, y, w, h] }: { s: Site; at: Rect }) => (
  <>
    <rect x={s.X(x)} y={s.Y(y)} width={s.L(w)} height={s.L(h)} rx="0.8" fill={STAGE_TOP} />
    <rect x={s.X(x)} y={s.Y(y + h) - 1.4} width={s.L(w)} height="1.4" rx="0.4" fill={STAGE_FRONT} />
  </>
);

// Stage Curtains over a stage (docs/specs/009-elements/venue-pieces.md): a pelmet along its back and a drape either
// side, open in the middle.
export const Curtains = ({
  s,
  at: [x, y, w],
}: {
  s: Site;
  at: readonly [number, number, number];
}) => (
  <>
    <rect x={s.X(x)} y={s.Y(y)} width={s.L(w)} height="0.9" rx="0.3" fill={VELVET} />
    <rect x={s.X(x)} y={s.Y(y)} width="1.1" height={s.L(w / 3)} rx="0.4" fill={VELVET} />
    <rect x={s.X(x + w) - 1.1} y={s.Y(y)} width="1.1" height={s.L(w / 3)} rx="0.4" fill={VELVET} />
  </>
);

// A podium on a stage: a small wooden block.
export const Podium = ({ s, x, y }: { s: Site; x: number; y: number }) => (
  <rect x={s.X(x)} y={s.Y(y)} width="1.4" height="1.9" rx="0.3" fill={WOOD} />
);

// A swimming pool: its deck round the water.
export const SwimmingPool = ({ s, at: [x, y, w, h] }: { s: Site; at: Rect }) => (
  <>
    <rect x={s.X(x)} y={s.Y(y)} width={s.L(w)} height={s.L(h)} rx="0.4" fill={DECK} />
    <rect
      x={s.X(x) + 0.5}
      y={s.Y(y) + 0.5}
      width={s.L(w) - 1}
      height={s.L(h) - 1}
      rx="0.3"
      fill={POOL}
    />
  </>
);

// A car park: tarmac with a red car and a blue one in its outer bays.
export const CarPark = ({ s, at: [x, y, w, h] }: { s: Site; at: Rect }) => (
  <>
    <rect x={s.X(x)} y={s.Y(y)} width={s.L(w)} height={s.L(h)} rx="0.3" fill={TARMAC} />
    {[0.12, 0.88].map((t, i) => (
      <rect
        key={t}
        x={s.X(x + w * t) - 0.7}
        y={s.Y(y + h / 2) - 0.6}
        width="1.4"
        height="1.6"
        rx="0.4"
        fill={i ? 'rgb(37 99 235)' : 'rgb(220 38 38)'}
      />
    ))}
  </>
);

// Rows of seats facing a stage, one small square a seat.
export const Seats = ({ s, xs, ys }: { s: Site; xs: readonly number[]; ys: readonly number[] }) => (
  <>
    {ys.flatMap((y) =>
      xs.map((x) => (
        <rect
          key={`${x}-${y}`}
          x={s.X(x)}
          y={s.Y(y)}
          width="1.8"
          height="1.8"
          rx="0.4"
          fill={WALL}
        />
      )),
    )}
  </>
);

// Plain pieces (desks, tables, sofas) as rounded blocks.
export const Blocks = ({
  s,
  at,
  fill = FURNITURE,
}: {
  s: Site;
  at: readonly Rect[];
  fill?: string;
}) => (
  <>
    {at.map(([x, y, w, h]) => (
      <rect
        key={`${x}-${y}`}
        x={s.X(x)}
        y={s.Y(y)}
        width={s.L(w)}
        height={s.L(h)}
        rx="0.5"
        fill={fill}
      />
    ))}
  </>
);

export const Water = ({ s, at: [x, y, w, h] }: { s: Site; at: Rect }) => (
  <ellipse
    cx={s.X(x + w / 2)}
    cy={s.Y(y + h / 2)}
    rx={s.L(w / 2)}
    ry={s.L(h / 2)}
    fill="rgb(125 211 252)"
    stroke={WALL}
    strokeWidth="0.3"
  />
);
