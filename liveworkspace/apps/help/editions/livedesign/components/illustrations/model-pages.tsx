// The 3D Model Pages illustration (liveworkspace/docs/specs/017-help/help-centre.md; drawing
// livedesign/docs/specs/032-model/model-pages.md). Real labels from ModelTools.tsx and ModelPartPanel.tsx: the 3D
// tools in the palette strip (Basic, Holes, Move, Snap, Import, Export), the selection bar, a plate with a block on it and
// a round hole through it, the Move arrows on the selection, and the Part panel's Kind, Size (mm) and Position (mm).

import { Button, Label, Panel, Scene, TextBar } from '@liveworkspace/help-site/art/primitives';

// Isometric, as the 3D view's Home is: x right and toward the viewer, y away, z up.
const C = Math.cos(Math.PI / 6);
const iso = (x: number, y: number, z: number, ox = 168, oy = 150): [number, number] => [
  ox + (x + y) * C,
  oy + (x - y) * 0.5 - z,
];
const pts = (list: [number, number, number][]) =>
  list
    .map(([x, y, z]) =>
      iso(x, y, z)
        .map((n) => n.toFixed(1))
        .join(','),
    )
    .join(' ');

function Plate() {
  const lines = [];
  for (let i = -90; i <= 90; i += 18) {
    lines.push(
      <polyline
        key={`x${i}`}
        points={pts([
          [i, -90, 0],
          [i, 90, 0],
        ])}
      />,
    );
    lines.push(
      <polyline
        key={`y${i}`}
        points={pts([
          [-90, i, 0],
          [90, i, 0],
        ])}
      />,
    );
  }
  return (
    <g>
      <polygon
        points={pts([
          [-90, -90, 0],
          [90, -90, 0],
          [90, 90, 0],
          [-90, 90, 0],
        ])}
        className="fill-slate-100 stroke-slate-300"
        strokeWidth={1.25}
      />
      <g className="stroke-slate-200" strokeWidth={0.75} fill="none">
        {lines}
      </g>
    </g>
  );
}

function Block() {
  // A block 80 x 60 x 30 with a round hole through its top.
  const [x0, x1, y0, y1, h] = [-40, 40, -30, 30, 30];
  const ring = (z: number, r: number) =>
    Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return iso(Math.cos(a) * r, Math.sin(a) * r, z)
        .map((n) => n.toFixed(1))
        .join(',');
    }).join(' ');
  return (
    <g strokeLinejoin="round">
      <polygon
        points={pts([
          [x0, y0, 0],
          [x1, y0, 0],
          [x1, y0, h],
          [x0, y0, h],
        ])}
        className="fill-orange-400 stroke-orange-600"
        strokeWidth={1}
      />
      <polygon
        points={pts([
          [x1, y0, 0],
          [x1, y1, 0],
          [x1, y1, h],
          [x1, y0, h],
        ])}
        className="fill-orange-600 stroke-orange-700"
        strokeWidth={1}
      />
      <polygon
        points={pts([
          [x0, y0, h],
          [x1, y0, h],
          [x1, y1, h],
          [x0, y1, h],
        ])}
        className="fill-orange-300 stroke-orange-500"
        strokeWidth={1}
      />
      <polygon points={ring(h, 15)} className="fill-orange-700 stroke-orange-800" strokeWidth={1} />
      <polygon points={ring(h - 10, 15)} className="fill-orange-800" opacity={0.6} />
    </g>
  );
}

// The bar over the selected part: Make Hole, Group, Duplicate, Mirror, Drop and Delete as small glyph squares, Make
// Hole lit.
function SelectionBar() {
  const [cx, cy] = iso(0, 0, 30);
  const n = 6;
  const w = n * 18 + 6;
  const left = cx - w / 2;
  const top = cy - 82;
  return (
    <g>
      <rect x={left} y={top} width={w} height={22} rx={6} className="fill-white stroke-slate-200" />
      {Array.from({ length: n }, (_, i) => (
        <rect
          key={i}
          x={left + 4 + i * 18}
          y={top + 4}
          width={14}
          height={14}
          rx={3}
          className={i === 0 ? 'fill-brand-500' : 'fill-slate-200'}
        />
      ))}
    </g>
  );
}

function MoveArrows() {
  const [cx, cy] = iso(0, 0, 30);
  const [ex, ey] = iso(44, 0, 30);
  const [nx, ny] = iso(0, 40, 30);
  return (
    <g strokeWidth={2} strokeLinecap="round">
      <line x1={cx} y1={cy} x2={ex} y2={ey} className="stroke-red-500" />
      <line x1={cx} y1={cy} x2={nx} y2={ny} className="stroke-green-500" />
      <line x1={cx} y1={cy} x2={cx} y2={cy - 46} className="stroke-blue-500" />
      <circle cx={cx} cy={cy - 46} r={3} className="fill-blue-500" />
      <circle cx={ex} cy={ey} r={3} className="fill-red-500" />
      <circle cx={nx} cy={ny} r={3} className="fill-green-500" />
    </g>
  );
}

function Field({ x, y, value }: { x: number; y: number; value: string }) {
  return (
    <g>
      <rect x={x} y={y + 4} width={36} height={16} rx={4} className="fill-white stroke-slate-200" />
      <Label x={x + 5} y={y + 15.5} size={9} tone="strong">
        {value}
      </Label>
    </g>
  );
}

export function ModelPagesScene() {
  const tools = ['Basic', 'Holes', 'Move', 'Snap', 'Import', 'Export'];
  // Each button as wide as its label at the art's 11px, plus its padding.
  const widths = tools.map((t) => Math.round(t.length * 6.8 + 16));
  let x = 20;
  return (
    <Scene w={440} h={270}>
      <rect
        x={14}
        y={12}
        width={widths.reduce((a, b) => a + b + 4, 8)}
        height={28}
        rx={9}
        className="fill-white stroke-slate-200"
      />
      {tools.map((t, i) => {
        const at = x;
        x += widths[i]! + 4;
        return (
          <Button
            key={t}
            x={at}
            y={16}
            w={widths[i]!}
            h={20}
            label={t}
            variant={t === 'Move' ? 'primary' : 'ghost'}
          />
        );
      })}
      <Plate />
      <Block />
      <MoveArrows />
      <SelectionBar />
      <Panel x={322} y={52} w={108} h={196} title="Part">
        <Label x={332} y={92} size={8} tone="muted">
          Kind
        </Label>
        <rect x={332} y={96} width={88} height={18} rx={5} className="fill-slate-100" />
        <rect
          x={334}
          y={98}
          width={42}
          height={14}
          rx={4}
          className="fill-white stroke-slate-200"
        />
        <Label x={355} y={108} size={8.5} anchor="middle" tone="strong">
          Solid
        </Label>
        <Label x={398} y={108} size={8.5} anchor="middle" tone="muted">
          Hole
        </Label>
        <Label x={332} y={132} size={8} weight={600} tone="body">
          Size (mm)
        </Label>
        <Field x={332} y={136} value="80" />
        <Field x={372} y={136} value="60" />
        <Label x={332} y={176} size={8} weight={600} tone="body">
          Position (mm)
        </Label>
        <Field x={332} y={180} value="0" />
        <Field x={372} y={180} value="0" />
        <TextBar x={332} y={222} w={70} tone="faint" />
      </Panel>
    </Scene>
  );
}
