import { FONT, TEAMMATE, YOU, at } from '@/components/art-tokens';
import { CursorMark } from '@/components/hero-cursor';
import {
  Box as PartBox,
  GREEN,
  isoKit,
  ORANGE,
  PLATE,
  SKY,
  type Faces,
  type P3,
} from '@/components/feature-art/model-parts';

// The 3D prints window (docs/specs/019-marketing/marketing-site.md "Story beats"): a model page
// (docs/specs/032-model/model-pages.md) seen from its 3D view's Home. The printer's build plate lands, its
// printer and surface printed in its front-left corner; a block goes on, a hole is put through it and grouped so it
// cuts; a name tag's letters rise; a wall hook joins them and is selected, its Move arrows out and the bar over it.
// The Import and Export card waits top right, and a teammate opens the print estimate: the time, the filament and
// what each colour costs. Every piece plays at its own --d (hero-scenes/pages.css). The parts keep their filament
// colours in both appearances, as the editor keeps a part's colour; the panels follow the appearance.

const MUTED = '#64748b';
const INK = '#1e293b';

// Where the plate's middle sits in the 3D view's Home, and how many viewBox units a model unit takes.
const O = { x: 222, y: 150 };
const S = 1.15;
const KIT = isoKit(O.x, O.y, S);
const { iso, pts, ring } = KIT;
const C = Math.cos(Math.PI / 6);
const HALF = 100;

// A text run laid flat on the plane z, along x, its letters standing toward +y: SVG's x along the run, its y
// running toward the viewer (−y in the model).
const flat = (x: number, y: number, z: number) => {
  const [e, f] = iso([x, y, z]);
  return `matrix(${(C * S).toFixed(4)} ${0.5 * S} ${(-C * S).toFixed(4)} ${0.5 * S} ${e.toFixed(1)} ${f.toFixed(1)})`;
};

// A part's box at the scene's scale, its edges drawn a little heavier than the cards'.
const Box = ({ from, to, faces }: { from: P3; to: P3; faces: Faces }) => (
  <PartBox kit={KIT} from={from} to={to} faces={faces} width={0.8} />
);

function Plate() {
  const grain = [];
  for (let i = -HALF + 20; i < HALF; i += 20) {
    grain.push(
      <polyline
        key={`x${i}`}
        points={pts([
          [i, -HALF, 0],
          [i, HALF, 0],
        ])}
      />,
      <polyline
        key={`y${i}`}
        points={pts([
          [-HALF, i, 0],
          [HALF, i, 0],
        ])}
      />,
    );
  }
  return (
    <g className="hm-pop" style={at(0.3)}>
      {/* Its edge, a few millimetres deep, under the two sides toward the viewer. */}
      <polygon
        fill={PLATE.edge}
        points={pts([
          [-HALF, -HALF, 0],
          [HALF, -HALF, 0],
          [HALF, HALF, 0],
          [HALF, HALF, -6],
          [HALF, -HALF, -6],
          [-HALF, -HALF, -6],
        ])}
      />
      <polygon
        fill={PLATE.top}
        points={pts([
          [-HALF, -HALF, 0],
          [HALF, -HALF, 0],
          [HALF, HALF, 0],
          [-HALF, HALF, 0],
        ])}
      />
      <g stroke={PLATE.grain} strokeWidth="0.7" fill="none">
        {grain}
      </g>
      {/* The plate button and its printer, surface and size, in the front-left corner. */}
      <g transform={flat(-HALF + 8, -HALF + 8, 0)} fill={PLATE.print} fontFamily={FONT}>
        <rect x="0" y="-6.5" width="7.5" height="7.5" rx="1.8" fill="none" stroke={PLATE.print} />
        <text x="12" y="0" fontSize="6" fontWeight="600">
          Bambu Lab A1 · Textured PEI · 256 x 256 mm
        </text>
      </g>
    </g>
  );
}

// A block with a round hole through it: the hole part stands in it striped, then they are grouped and it cuts.
function Block() {
  const hole = { x: -50, y: 50, r: 13 };
  return (
    <g>
      <g className="hm-pop" style={at(0.9)}>
        <Box from={[-78, 22, 0]} to={[-22, 78, 34]} faces={ORANGE} />
      </g>
      {/* The hole part, dark and striped while it is a part of its own. */}
      <g className="hm-select" style={at(1.5)}>
        <polygon
          points={ring(hole.x, hole.y, 48, hole.r)}
          fill="#334155"
          fillOpacity="0.55"
          stroke="#0f172a"
          strokeDasharray="3 2"
        />
        <text
          x={iso([hole.x, hole.y, 48])[0]}
          y={iso([hole.x, hole.y, 48])[1] - 15}
          textAnchor="middle"
          fontFamily={FONT}
          fontSize="8"
          fontWeight="700"
          fill={INK}
          className="fill-slate-800 dark:fill-slate-100"
        >
          Hole
        </text>
      </g>
      {/* Grouped, it cuts: the round hole down into the block. */}
      <g className="hm-fade" style={at(2.6)}>
        <polygon points={ring(hole.x, hole.y, 34, hole.r)} fill="#7c2d12" stroke="#9a3412" />
        <polygon points={ring(hole.x + 3, hole.y - 3, 34, hole.r - 3)} fill="#431407" />
      </g>
    </g>
  );
}

// A name tag, its letters raised 4 mm off it.
function NameTag() {
  const layers = [4.5, 5.5, 6.5, 7.5];
  return (
    <g>
      <g className="hm-pop" style={at(3.2)}>
        <Box from={[4, -80, 0]} to={[90, -40, 4]} faces={SKY} />
      </g>
      <g className="hm-fade" style={at(3.7)} fontFamily={FONT} fontWeight="800" fontSize="24">
        {layers.map((z) => (
          <text key={z} transform={flat(12, -71, z)} fill={SKY.line} textLength="70">
            BLOOM
          </text>
        ))}
        <text transform={flat(12, -71, 8)} fill="#ffffff" textLength="70">
          BLOOM
        </text>
      </g>
    </g>
  );
}

// A wall hook from Fixings: its back plate with a screw hole, the arm and its tip.
function Hook() {
  const screw = pts(
    Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return [44, 46 + Math.cos(a) * 4.5, 40 + Math.sin(a) * 4.5] as const;
    }),
  );
  return (
    <g className="hm-pop" style={at(4.3)}>
      <Box from={[36, 34, 0]} to={[44, 58, 54]} faces={GREEN} />
      <polygon points={screw} fill="#064e3b" />
      <Box from={[44, 34, 0]} to={[76, 58, 8]} faces={GREEN} />
      <Box from={[68, 34, 8]} to={[76, 58, 22]} faces={GREEN} />
    </g>
  );
}

// Where each of the bar's labels starts, as wide as it is.
const BAR_AT = [6, 50, 78, 111, 146];

// The selected hook: Move's arrows from its middle (x red, y green, z blue) and the bar over it.
function Selection() {
  const [cx, cy] = iso([56, 46, 22]);
  const [ex, ey] = iso([94, 46, 22]);
  const [nx, ny] = iso([56, 84, 22]);
  const tools = ['Move', 'Hole', 'Group', 'Mirror', 'Drop'];
  const left = cx - 58;
  const top = cy - 120;
  return (
    <g>
      <g className="hm-pop" style={at(5)} strokeWidth="2" strokeLinecap="round">
        <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="#ef4444" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#22c55e" />
        <line x1={cx} y1={cy} x2={cx} y2={cy - 46} stroke="#3b82f6" />
        <circle cx={ex} cy={ey} r="3.2" fill="#ef4444" />
        <circle cx={nx} cy={ny} r="3.2" fill="#22c55e" />
        <circle cx={cx} cy={cy - 46} r="3.2" fill="#3b82f6" />
      </g>
      <g className="hm-pop" style={at(5.3)}>
        <rect
          className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
          x={left}
          y={top}
          width="176"
          height="24"
          rx="7"
          fill="#ffffff"
          stroke="#e2e8f0"
        />
        {tools.map((tool, i) => {
          const x = left + (BAR_AT[i] ?? 0);
          const first = i === 0;
          return (
            <g key={tool}>
              {first ? (
                <rect
                  className="fill-brand-100 dark:fill-brand-500/20"
                  x={x - 2}
                  y={top + 4}
                  width="38"
                  height="16"
                  rx="4"
                  fill="#ffe4e6"
                />
              ) : null}
              <text
                x={x + (first ? 3 : 0)}
                y={top + 15.5}
                fontFamily={FONT}
                fontSize="8"
                fontWeight={first ? 700 : 500}
                fill={first ? '#be123c' : MUTED}
                className={
                  first
                    ? 'fill-brand-700 dark:fill-brand-300'
                    : 'fill-slate-500 dark:fill-slate-400'
                }
              >
                {first ? 'Move ▾' : tool}
              </text>
            </g>
          );
        })}
      </g>
    </g>
  );
}

// Import and Export, in their own card at the top right, beside Share.
function FileCard() {
  return (
    <g className="hm-pop" style={at(0.5)}>
      <rect
        className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
        x="470"
        y="-52"
        width="122"
        height="26"
        rx="7"
        fill="#ffffff"
        stroke="#e2e8f0"
      />
      <g
        fontFamily={FONT}
        fontSize="9"
        fontWeight="600"
        fill={INK}
        className="fill-slate-700 dark:fill-slate-200"
      >
        <text x="494" y="-35.5">
          Import
        </text>
        <text x="555" y="-35.5">
          Export
        </text>
      </g>
      <g
        fill="none"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={INK}
        className="stroke-slate-700 dark:stroke-slate-200"
      >
        <path d="M483 -34v-9M479.5 -39.5l3.5-3.5 3.5 3.5M478 -32.5h10" />
        <path d="M544 -43v9M540.5 -37.5l3.5 3.5 3.5-3.5M539 -32.5h10" />
      </g>
      <line
        className="stroke-slate-200 dark:stroke-slate-700"
        x1="531"
        x2="531"
        y1="-47"
        y2="-31"
        stroke="#e2e8f0"
      />
    </g>
  );
}

// Each colour's filament and cost, most first, as the estimate's panel lists them.
const FILAMENT = [
  { name: 'Orange', grams: '31 g', cost: '£0.62', swatch: ORANGE.left, d: 6.6 },
  { name: 'Green', grams: '14 g', cost: '£0.28', swatch: GREEN.left, d: 6.8 },
  { name: 'Blue', grams: '9 g', cost: '£0.18', swatch: SKY.left, d: 7 },
  { name: 'White', grams: '2 g', cost: '£0.04', swatch: '#f8fafc', d: 7.2 },
];

// The print estimate: its stopwatch chip in the bottom-right cluster, and the panel it opens above it.
function Estimate() {
  const x = 444;
  const y = 70;
  const w = 148;
  return (
    <g fontFamily={FONT}>
      <g className="hm-pop" style={at(6.2)}>
        <rect
          className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
          x={x}
          y={y}
          width={w}
          height="196"
          rx="9"
          fill="#ffffff"
          stroke="#e2e8f0"
        />
        <text
          x={x + 12}
          y={y + 20}
          fontSize="10"
          fontWeight="700"
          fill={INK}
          className="fill-slate-800 dark:fill-slate-100"
        >
          Print estimate
        </text>
        <text
          x={x + 12}
          y={y + 44}
          fontSize="17"
          fontWeight="700"
          fill={INK}
          className="fill-slate-900 dark:fill-white"
        >
          1h 9m
        </text>
        <text
          x={x + w - 12}
          y={y + 44}
          textAnchor="end"
          fontSize="9"
          fill={MUTED}
          className="fill-slate-500 dark:fill-slate-400"
        >
          56 g · £1.12
        </text>
        <line
          className="stroke-slate-100 dark:stroke-slate-800"
          x1={x + 10}
          x2={x + w - 10}
          y1={y + 54}
          y2={y + 54}
          stroke="#f1f5f9"
        />
        <text
          x={x + 12}
          y={y + 68}
          fontSize="8"
          fontWeight="700"
          fill={MUTED}
          className="fill-slate-500 dark:fill-slate-400"
        >
          Filament
        </text>
      </g>
      {FILAMENT.map((f, i) => {
        const ry = y + 76 + i * 18;
        return (
          <g key={f.name} className="hm-pop" style={at(f.d)}>
            <rect
              x={x + 12}
              y={ry}
              width="11"
              height="11"
              rx="3"
              fill={f.swatch}
              stroke="#cbd5e1"
              strokeWidth="0.6"
            />
            <text
              x={x + 30}
              y={ry + 8.5}
              fontSize="9"
              fontWeight="600"
              fill={INK}
              className="fill-slate-700 dark:fill-slate-200"
            >
              {f.name}
            </text>
            <text
              x={x + w - 48}
              y={ry + 8.5}
              textAnchor="end"
              fontSize="9"
              fill={MUTED}
              className="fill-slate-500 dark:fill-slate-400"
            >
              {f.grams}
            </text>
            <text
              x={x + w - 12}
              y={ry + 8.5}
              textAnchor="end"
              fontSize="9"
              fontWeight="600"
              fill={INK}
              className="fill-slate-700 dark:fill-slate-200"
            >
              {f.cost}
            </text>
          </g>
        );
      })}
      {/* Optimise Model, kept in sight at the panel's foot. */}
      <g className="hm-pop" style={at(7.6)}>
        <rect
          className="fill-brand-700 dark:fill-brand-600"
          x={x + 10}
          y={y + 158}
          width={w - 20}
          height="28"
          rx="6"
          fill="#be123c"
        />
        <text
          x={x + w / 2}
          y={y + 175.5}
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="#ffffff"
        >
          Optimise Model
        </text>
      </g>
      {/* The stopwatch chip it opens from. */}
      <g className="hm-pop" style={at(5.8)}>
        <rect
          className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
          x={x + w - 78}
          y={y + 206}
          width="78"
          height="24"
          rx="7"
          fill="#ffffff"
          stroke="#e2e8f0"
        />
        <g
          fill="none"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinecap="round"
          className="stroke-slate-700 dark:stroke-slate-200"
        >
          <circle cx={x + w - 63} cy={y + 219.5} r="5.5" />
          <path d={`M${x + w - 63} ${y + 216.5}v3l2 1.2M${x + w - 65} ${y + 211.5}h4`} />
        </g>
        <text
          x={x + w - 52}
          y={y + 221.5}
          fontSize="9.5"
          fontWeight="700"
          fill={INK}
          className="fill-slate-800 dark:fill-slate-100"
        >
          1h 9m
        </text>
      </g>
    </g>
  );
}

export function ModelBoard() {
  const [hx, hy] = iso([56, 46, 30]);
  return (
    <>
      <Plate />
      <Block />
      <Hook />
      <NameTag />
      <Selection />
      <FileCard />
      <Estimate />
      {/* You, picking the hook up. */}
      <g
        className="hm-cursor"
        style={at(4.6, {
          '--sx': '20px',
          '--sy': '320px',
          '--cx': `${hx + 6}px`,
          '--cy': `${hy + 4}px`,
        })}
      >
        <CursorMark colour={YOU} label="TM" />
      </g>
      {/* The teammate, opening the print estimate. */}
      <g
        className="hm-cursor"
        style={at(5.9, {
          '--sx': '640px',
          '--sy': '330px',
          '--cx': '548px',
          '--cy': '294px',
        })}
      >
        <CursorMark colour={TEAMMATE} label="JR" />
      </g>
    </>
  );
}
